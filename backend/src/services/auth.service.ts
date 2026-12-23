import { env } from '../config/env.js';
import { pool } from '../db/pool.js';
import {
  hashPassword,
  comparePassword,
  generateToken,
  generateResetToken,
  hashResetToken,
} from '../utils/security.js';
import { isValidEmail, validatePasswordStrength } from '../utils/validation.js';
import { sendPasswordResetEmail } from './email.service.js';
import type { UserRole, AuthTokenPayload } from '../types/auth.js';

export const GENERIC_FORGOT_PASSWORD_MESSAGE =
  'If an account with that email address exists, we have sent instructions to reset your password.';

export const INVALID_RESET_TOKEN_MESSAGE =
  'This password reset link is invalid or has expired. Please request a new one.';

export interface ForgotPasswordInput {
  email: string;
}

export interface ResetPasswordInput {
  token: string;
  newPassword: string;
  confirmPassword: string;
}

export interface RegisterCustomerInput {
  full_name: string;
  email?: string;
  phone: string;
  password: string;
}

export interface LoginInput {
  identifier: string; // email or phone
  password: string;
}

export interface CreateStaffInput {
  full_name: string;
  email?: string;
  phone?: string;
  password: string;
  role: 'tailor' | 'admin';
}

export interface AuthResponse {
  user: {
    id: string;
    full_name: string;
    email: string | null;
    phone: string | null;
    role: UserRole;
    is_active: boolean;
    created_at?: string;
  };
  customerId?: string | null;
  token: string;
}

export class AuthError extends Error {
  statusCode: number;

  constructor(statusCode: number, message: string) {
    super(message);
    this.statusCode = statusCode;
    this.name = 'AuthError';
  }
}

/**
 * Register a new customer account.
 * - Always assigns role = 'customer' on the server.
 * - Enforces transactional consistency across users and customers tables.
 * - Links to an existing walk-in customer profile if matching phone/email exists.
 */
export async function registerCustomer(input: RegisterCustomerInput): Promise<AuthResponse> {
  const fullName = input.full_name?.trim();
  const email = input.email?.trim().toLowerCase() || null;
  const phone = input.phone?.trim();
  const password = input.password;

  // Validation
  if (!fullName || fullName.length < 2) {
    throw new AuthError(400, 'Full name must be at least 2 characters long.');
  }

  if (!phone || phone.length < 6) {
    throw new AuthError(400, 'A valid phone number is required.');
  }

  if (!password || password.length < 8) {
    throw new AuthError(400, 'Password must be at least 8 characters long.');
  }

  if (email) {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      throw new AuthError(400, 'Please provide a valid email address.');
    }
  }

  if (!pool) {
    throw new AuthError(503, 'Database service is currently unavailable.');
  }

  // Check for duplicate account in users
  const duplicateCheck = await pool.query<{ id: string }>(
    `SELECT id FROM users 
     WHERE (email IS NOT NULL AND LOWER(email) = LOWER($1))
        OR (phone IS NOT NULL AND phone = $2);`,
    [email, phone]
  );

  if (duplicateCheck.rows.length > 0) {
    throw new AuthError(409, 'An account with this email or phone number already exists.');
  }

  // Hash password using bcrypt
  const passwordHash = await hashPassword(password);

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    // 1. Create user account with server-enforced role = 'customer'
    const userResult = await client.query<{
      id: string;
      full_name: string;
      email: string | null;
      phone: string | null;
      role: UserRole;
      is_active: boolean;
      token_version: number;
      created_at: string;
    }>(
      `INSERT INTO users (full_name, email, phone, password_hash, role)
       VALUES ($1, $2, $3, $4, 'customer')
       RETURNING id, full_name, email, phone, role, is_active, token_version, created_at;`,
      [fullName, email, phone, passwordHash]
    );

    const newUserRow = userResult.rows[0];
    const { token_version: newUserTokenVersion, ...newUser } = newUserRow;

    // 2. Check for an existing unlinked customer profile (e.g. created for a walk-in customer)
    const existingCustomerResult = await client.query<{ id: string }>(
      `SELECT id FROM customers 
       WHERE (phone = $1 OR (email IS NOT NULL AND LOWER(email) = LOWER($2)))
         AND user_id IS NULL
       ORDER BY created_at ASC
       LIMIT 1;`,
      [phone, email]
    );

    let customerId: string;

    if (existingCustomerResult.rows.length > 0) {
      // Link to existing customer profile
      customerId = existingCustomerResult.rows[0].id;
      await client.query(
        `UPDATE customers 
         SET user_id = $1, 
             email = COALESCE(email, $2)
         WHERE id = $3;`,
        [newUser.id, email, customerId]
      );
    } else {
      // Create new customer profile
      const newCustomerResult = await client.query<{ id: string }>(
        `INSERT INTO customers (user_id, full_name, phone, email)
         VALUES ($1, $2, $3, $4)
         RETURNING id;`,
        [newUser.id, fullName, phone, email]
      );
      customerId = newCustomerResult.rows[0].id;
    }

    await client.query('COMMIT');

    // Generate signed JWT token
    const tokenPayload: AuthTokenPayload = {
      userId: newUser.id,
      email: newUser.email,
      role: newUser.role,
      customerId,
      tokenVersion: newUserTokenVersion,
    };
    const token = generateToken(tokenPayload);

    return {
      user: newUser,
      customerId,
      token,
    };
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

/**
 * Log in with email or phone + password.
 * Employs generic error responses to prevent account enumeration.
 */
export async function login(input: LoginInput): Promise<AuthResponse> {
  const identifier = input.identifier?.trim();
  const password = input.password;

  if (!identifier || !password) {
    throw new AuthError(400, 'Please provide both your email/phone and password.');
  }

  if (!pool) {
    throw new AuthError(503, 'Database service is currently unavailable.');
  }

  // Look up user by email or phone
  const userResult = await pool.query<{
    id: string;
    full_name: string;
    email: string | null;
    phone: string | null;
    password_hash: string;
    role: UserRole;
    is_active: boolean;
    token_version: number;
    customer_id: string | null;
  }>(
    `SELECT u.id, u.full_name, u.email, u.phone, u.password_hash, u.role, u.is_active, u.token_version, c.id AS customer_id
     FROM users u
     LEFT JOIN customers c ON c.user_id = u.id
     WHERE (u.email IS NOT NULL AND LOWER(u.email) = LOWER($1))
        OR (u.phone IS NOT NULL AND u.phone = $1)
     LIMIT 1;`,
    [identifier]
  );

  if (userResult.rows.length === 0) {
    // Generic error: do not leak whether account exists
    throw new AuthError(401, 'Invalid email/phone or password.');
  }

  const dbUser = userResult.rows[0];

  // Verify password using bcrypt
  const isMatch = await comparePassword(password, dbUser.password_hash);
  if (!isMatch) {
    throw new AuthError(401, 'Invalid email/phone or password.');
  }

  // Check whether the account is active
  if (!dbUser.is_active) {
    throw new AuthError(403, 'Account is deactivated. Please contact the administrator.');
  }

  const tokenPayload: AuthTokenPayload = {
    userId: dbUser.id,
    email: dbUser.email,
    role: dbUser.role,
    customerId: dbUser.customer_id,
    tokenVersion: dbUser.token_version,
  };
  const token = generateToken(tokenPayload);

  return {
    user: {
      id: dbUser.id,
      full_name: dbUser.full_name,
      email: dbUser.email,
      phone: dbUser.phone,
      role: dbUser.role,
      is_active: dbUser.is_active,
    },
    customerId: dbUser.customer_id,
    token,
  };
}

/**
 * Admin-only: Create a staff account (tailor or admin).
 */
export async function createStaffAccount(input: CreateStaffInput): Promise<{
  id: string;
  full_name: string;
  email: string | null;
  phone: string | null;
  role: UserRole;
  is_active: boolean;
}> {
  const fullName = input.full_name?.trim();
  const email = input.email?.trim().toLowerCase() || null;
  const phone = input.phone?.trim() || null;
  const password = input.password;
  const role = input.role;

  if (!['tailor', 'admin'].includes(role)) {
    throw new AuthError(400, 'Staff role must be tailor or admin.');
  }

  if (!fullName || fullName.length < 2) {
    throw new AuthError(400, 'Full name must be at least 2 characters.');
  }

  if (!password || password.length < 8) {
    throw new AuthError(400, 'Password must be at least 8 characters long.');
  }

  if (!email && !phone) {
    throw new AuthError(400, 'Either email or phone is required for staff accounts.');
  }

  if (!pool) {
    throw new AuthError(503, 'Database service is currently unavailable.');
  }

  // Check duplicate
  const duplicateCheck = await pool.query<{ id: string }>(
    `SELECT id FROM users 
     WHERE (email IS NOT NULL AND LOWER(email) = LOWER($1))
        OR (phone IS NOT NULL AND phone = $2);`,
    [email, phone]
  );

  if (duplicateCheck.rows.length > 0) {
    throw new AuthError(409, 'An account with this email or phone number already exists.');
  }

  const passwordHash = await hashPassword(password);

  const result = await pool.query<{
    id: string;
    full_name: string;
    email: string | null;
    phone: string | null;
    role: UserRole;
    is_active: boolean;
  }>(
    `INSERT INTO users (full_name, email, phone, password_hash, role)
     VALUES ($1, $2, $3, $4, $5)
     RETURNING id, full_name, email, phone, role, is_active;`,
    [fullName, email, phone, passwordHash, role]
  );

  return result.rows[0];
}

/**
 * Self-service Forgot Password request.
 * Works identically for admin, tailor, and customer accounts.
 * - Never accepts or exposes role, user ID, account existence, or account status.
 * - Generates a CSPRNG token and stores only its SHA-256 hash.
 * - Invalidates any prior active reset tokens for the account transactionally.
 * - Sends reset link via email service; handles delivery errors safely without failing response.
 */
export async function requestPasswordReset(input: ForgotPasswordInput): Promise<{ message: string }> {
  const email = typeof input.email === 'string' ? input.email.trim().toLowerCase() : '';

  if (!email || !isValidEmail(email)) {
    throw new AuthError(400, 'Please provide a valid email address.');
  }

  if (!pool) {
    throw new AuthError(503, 'Database service is currently unavailable.');
  }

  // Look up matching account across all roles (never filter by or reveal role)
  const userResult = await pool.query<{
    id: string;
    full_name: string;
    email: string;
    is_active: boolean;
  }>(
    `SELECT id, full_name, email, is_active
     FROM users
     WHERE email IS NOT NULL AND LOWER(email) = LOWER($1)
     LIMIT 1;`,
    [email]
  );

  // Unknown or inactive account: return the exact same generic response
  if (userResult.rows.length === 0) {
    if (env.NODE_ENV === 'development') {
      console.info('[auth forgot-password] No matching user record in users table; email not sent.');
    }
    return { message: GENERIC_FORGOT_PASSWORD_MESSAGE };
  }

  if (!userResult.rows[0].is_active) {
    if (env.NODE_ENV === 'development') {
      console.info('[auth forgot-password] Matching user account is inactive; email not sent.');
    }
    return { message: GENERIC_FORGOT_PASSWORD_MESSAGE };
  }

  const targetUser = userResult.rows[0];
  const rawToken = generateResetToken();
  const tokenHash = hashResetToken(rawToken);
  const expiresInMinutes = env.PASSWORD_RESET_TOKEN_EXPIRY_MINUTES;

  const client = await pool.connect();
  let tokenStored = false;
  try {
    await client.query('BEGIN');

    // Lock the user row so concurrent forgot-password/reset requests serialize cleanly
    const lockedUser = await client.query<{ id: string }>(
      `SELECT id
       FROM users
       WHERE id = $1 AND is_active = TRUE
       FOR UPDATE;`,
      [targetUser.id]
    );

    if (lockedUser.rows.length === 0) {
      await client.query('ROLLBACK');
      return { message: GENERIC_FORGOT_PASSWORD_MESSAGE };
    }

    // Invalidate all previously issued active reset tokens for this user
    await client.query(
      `UPDATE password_reset_tokens
       SET used_at = NOW()
       WHERE user_id = $1 AND used_at IS NULL;`,
      [targetUser.id]
    );

    // Store only the SHA-256 hash; DB clock computes expiry to avoid clock skew
    await client.query(
      `INSERT INTO password_reset_tokens (user_id, token_hash, expires_at)
       VALUES ($1, $2, NOW() + make_interval(mins => $3));`,
      [targetUser.id, tokenHash, expiresInMinutes]
    );

    await client.query('COMMIT');
    tokenStored = true;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }

  if (tokenStored) {
    const resetUrl = `${env.FRONTEND_URL}/reset-password?token=${encodeURIComponent(rawToken)}`;
    try {
      const emailResult = await sendPasswordResetEmail({
        to: targetUser.email,
        recipientName: targetUser.full_name,
        resetUrl,
        expiresInMinutes,
      });

      if (!emailResult.sent) {
        console.warn('[auth forgot-password] Password reset email was not delivered.', {
          reason: emailResult.reason ?? 'unknown',
          ...(emailResult.statusCode ? { statusCode: emailResult.statusCode } : {}),
        });
      } else if (env.NODE_ENV === 'development') {
        console.info('[auth forgot-password] Password reset email dispatched.', {
          statusCode: emailResult.statusCode ?? null,
          emailId: emailResult.providerMessageId ?? null,
        });
      }
    } catch (err: unknown) {
      // Never log the raw token or reset URL, and never reveal delivery state to client
      console.error(
        '[auth forgot-password email error]',
        err instanceof Error ? err.message : 'Unknown error'
      );
    }
  }

  return { message: GENERIC_FORGOT_PASSWORD_MESSAGE };
}

/**
 * Self-service Reset Password using a single-use reset token.
 * - Strictly identifies the target account solely from the database token row.
 * - Never modifies role, email, phone, or active status.
 * - Uses atomic conditional UPDATE within a transaction + row lock on users to prevent reuse/races.
 * - Increments users.token_version so all existing JWTs for that user are immediately invalidated.
 */
export async function resetPasswordWithToken(input: ResetPasswordInput): Promise<{ message: string }> {
  const rawToken = typeof input.token === 'string' ? input.token.trim() : '';
  const newPassword = input.newPassword;
  const confirmPassword = input.confirmPassword;

  if (!rawToken || rawToken.length < 16 || rawToken.length > 512) {
    throw new AuthError(400, INVALID_RESET_TOKEN_MESSAGE);
  }

  const passwordCheck = validatePasswordStrength(newPassword);
  if (!passwordCheck.valid) {
    throw new AuthError(400, passwordCheck.error || 'Password does not meet security requirements.');
  }

  if (typeof confirmPassword !== 'string' || confirmPassword !== newPassword) {
    throw new AuthError(400, 'Passwords do not match.');
  }

  if (!pool) {
    throw new AuthError(503, 'Database service is currently unavailable.');
  }

  const tokenHash = hashResetToken(rawToken);

  // Pre-check token validity before performing expensive bcrypt hashing
  const candidate = await pool.query<{ user_id: string }>(
    `SELECT user_id
     FROM password_reset_tokens
     WHERE token_hash = $1
       AND used_at IS NULL
       AND expires_at > NOW()
     LIMIT 1;`,
    [tokenHash]
  );

  if (candidate.rows.length === 0) {
    throw new AuthError(400, INVALID_RESET_TOKEN_MESSAGE);
  }

  const targetUserId = candidate.rows[0].user_id;

  // Hash new password outside the transaction to avoid holding DB locks during bcrypt work
  const newPasswordHash = await hashPassword(newPassword);

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    // Consistent lock order (users -> password_reset_tokens) prevents deadlocks with forgot-password
    const userLock = await client.query<{ id: string }>(
      `SELECT id
       FROM users
       WHERE id = $1 AND is_active = TRUE
       FOR UPDATE;`,
      [targetUserId]
    );

    if (userLock.rows.length === 0) {
      throw new AuthError(400, INVALID_RESET_TOKEN_MESSAGE);
    }

    // Atomically consume the single-use token only if it is still unused, unexpired, and belongs to this user
    const consumedToken = await client.query<{ id: string; user_id: string }>(
      `UPDATE password_reset_tokens
       SET used_at = NOW()
       WHERE token_hash = $1
         AND user_id = $2
         AND used_at IS NULL
         AND expires_at > NOW()
       RETURNING id, user_id;`,
      [tokenHash, targetUserId]
    );

    if (consumedToken.rows.length === 0) {
      throw new AuthError(400, INVALID_RESET_TOKEN_MESSAGE);
    }

    const accountId = consumedToken.rows[0].user_id;

    // Update ONLY password_hash and token_version (never role, email, phone, or is_active)
    const updatedUser = await client.query<{ id: string }>(
      `UPDATE users
       SET password_hash = $1,
           token_version = token_version + 1
       WHERE id = $2
         AND is_active = TRUE
       RETURNING id;`,
      [newPasswordHash, accountId]
    );

    if (updatedUser.rows.length === 0) {
      throw new AuthError(400, INVALID_RESET_TOKEN_MESSAGE);
    }

    // Defense-in-depth: invalidate any other outstanding reset tokens for this user
    await client.query(
      `UPDATE password_reset_tokens
       SET used_at = NOW()
       WHERE user_id = $1
         AND used_at IS NULL;`,
      [accountId]
    );

    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }

  return {
    message: 'Your password has been reset successfully. You can now sign in with your new password.',
  };
}
