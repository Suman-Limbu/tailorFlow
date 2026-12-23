import http from 'node:http';
import crypto from 'node:crypto';
import { app } from './app.js';
import { pool, closePool } from './db/pool.js';
import { comparePassword, generateToken, hashPassword, hashResetToken } from './utils/security.js';
import {
  setEmailSenderForTesting,
  sendPasswordResetEmail,
  type PasswordResetEmailParams,
} from './services/email.service.js';
import { resetAllRateLimiters } from './middleware/rateLimit.js';
import { GENERIC_FORGOT_PASSWORD_MESSAGE } from './services/auth.service.js';

interface ApiResponse<T = any> {
  status: 'success' | 'error';
  message?: string;
  data?: T;
}

function extractTokenFromResetUrl(resetUrl: string): string {
  const url = new URL(resetUrl);
  const token = url.searchParams.get('token');
  if (!token) {
    throw new Error(`Reset URL did not contain a token parameter: ${resetUrl}`);
  }
  return token;
}

async function runTestSuite() {
  console.log('\n========================================================');
  console.log('   TAILORFLOW FORGOT & RESET PASSWORD SECURITY TESTS    ');
  console.log('========================================================\n');

  if (!pool) {
    throw new Error('Database pool not available. Configure DATABASE_URL before running tests.');
  }

  // Ensure migration 007 has been applied
  const tableCheck = await pool.query<{ exists: boolean }>(
    `SELECT EXISTS (
       SELECT 1 FROM information_schema.tables
       WHERE table_schema = 'public' AND table_name = 'password_reset_tokens'
     ) AS exists;`
  );
  if (!tableCheck.rows[0]?.exists) {
    throw new Error(
      'Table password_reset_tokens does not exist. Run "npm run migrate" to apply 007_password_reset_tokens.sql first.'
    );
  }

  const capturedEmails: PasswordResetEmailParams[] = [];
  setEmailSenderForTesting(async (params) => {
    capturedEmails.push(params);
    return { sent: true, providerMessageId: 'test-message-id' };
  });

  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, resolve));
  const address = server.address() as { port: number };
  const baseUrl = `http://localhost:${address.port}`;

  let passed = 0;
  let failed = 0;

  function assert(condition: boolean, testName: string, detail?: string) {
    if (condition) {
      console.log(`  [PASS] ${testName}`);
      passed++;
    } else {
      console.error(`  [FAIL] ${testName}${detail ? ` -> ${detail}` : ''}`);
      failed++;
    }
  }

  async function apiRequest<T = any>(
    path: string,
    options: {
      method?: string;
      body?: Record<string, any>;
      token?: string;
    } = {}
  ): Promise<{ status: number; headers: Headers; body: ApiResponse<T> }> {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };
    if (options.token) {
      headers['Authorization'] = `Bearer ${options.token}`;
    }

    const res = await fetch(`${baseUrl}${path}`, {
      method: options.method || 'GET',
      headers,
      body: options.body ? JSON.stringify(options.body) : undefined,
    });

    const body = (await res.json()) as ApiResponse<T>;
    return { status: res.status, headers: res.headers, body };
  }

  const ts = Date.now();
  const initialPassword = 'OldPassword123!';
  const newPasswordAdmin = 'NewAdminPass456!';
  const newPasswordTailor = 'NewTailorPass456!';
  const newPasswordCustomer = 'NewCustomerPass456!';

  const adminEmail = `reset_admin_${ts}@example.com`;
  const tailorEmail = `reset_tailor_${ts}@example.com`;
  const customerEmail = `reset_customer_${ts}@example.com`;
  const inactiveEmail = `reset_inactive_${ts}@example.com`;
  const unknownEmail = `reset_unknown_${ts}@example.com`;

  const createdUserIds: string[] = [];

  try {
    const initialHash = await hashPassword(initialPassword);

    const createUser = async (
      fullName: string,
      email: string,
      phone: string,
      role: 'admin' | 'tailor' | 'customer',
      isActive = true
    ): Promise<string> => {
      const res = await pool!.query<{ id: string }>(
        `INSERT INTO users (full_name, email, phone, password_hash, role, is_active)
         VALUES ($1, $2, $3, $4, $5, $6)
         RETURNING id;`,
        [fullName, email, phone, initialHash, role, isActive]
      );
      const id = res.rows[0].id;
      createdUserIds.push(id);
      return id;
    };

    const suffix = String(ts).slice(-6);
    const adminId = await createUser('Reset Admin', adminEmail, `9701${suffix}`, 'admin', true);
    const tailorId = await createUser('Reset Tailor', tailorEmail, `9702${suffix}`, 'tailor', true);
    const customerId = await createUser('Reset Customer', customerEmail, `9703${suffix}`, 'customer', true);
    await createUser('Reset Inactive', inactiveEmail, `9704${suffix}`, 'customer', false);

    // -------------------------------------------------------------
    // Scenario 1: Forgot password works identically for all roles + unknown + inactive
    // -------------------------------------------------------------
    console.log('--- Scenario 1: Forgot Password Across All Roles & Enumeration Protection ---');

    resetAllRateLimiters();
    capturedEmails.length = 0;

    const forgotAdminRes = await apiRequest('/api/auth/forgot-password', {
      method: 'POST',
      body: { email: adminEmail, role: 'customer', userId: customerId }, // extra fields must be ignored
    });
    const adminRawToken = extractTokenFromResetUrl(capturedEmails[0]?.resetUrl || '');
    assert(forgotAdminRes.status === 200, 'Admin forgot-password returns HTTP 200');
    assert(forgotAdminRes.body.message === GENERIC_FORGOT_PASSWORD_MESSAGE, 'Admin returns generic message');
    assert(capturedEmails.length === 1 && capturedEmails[0].to === adminEmail, 'Admin reset email targeted admin only');

    const forgotTailorRes = await apiRequest('/api/auth/forgot-password', {
      method: 'POST',
      body: { email: tailorEmail },
    });
    const tailorRawToken = extractTokenFromResetUrl(capturedEmails[1]?.resetUrl || '');
    assert(forgotTailorRes.status === 200, 'Tailor forgot-password returns HTTP 200');
    assert(forgotTailorRes.body.message === GENERIC_FORGOT_PASSWORD_MESSAGE, 'Tailor returns generic message');
    assert(capturedEmails.length === 2 && capturedEmails[1].to === tailorEmail, 'Tailor reset email targeted tailor only');

    const forgotCustomerRes = await apiRequest('/api/auth/forgot-password', {
      method: 'POST',
      body: { email: customerEmail, role: 'admin', userId: adminId }, // attempt escalation
    });
    const customerRawToken = extractTokenFromResetUrl(capturedEmails[2]?.resetUrl || '');
    assert(forgotCustomerRes.status === 200, 'Customer forgot-password returns HTTP 200');
    assert(forgotCustomerRes.body.message === GENERIC_FORGOT_PASSWORD_MESSAGE, 'Customer returns generic message');
    assert(capturedEmails.length === 3 && capturedEmails[2].to === customerEmail, 'Customer reset email targeted customer only');

    const forgotUnknownRes = await apiRequest('/api/auth/forgot-password', {
      method: 'POST',
      body: { email: unknownEmail },
    });
    assert(forgotUnknownRes.status === 200, 'Unknown email returns HTTP 200');
    assert(forgotUnknownRes.body.message === GENERIC_FORGOT_PASSWORD_MESSAGE, 'Unknown email returns identical generic message');
    assert(capturedEmails.length === 3, 'No email sent for unknown account');

    const forgotInactiveRes = await apiRequest('/api/auth/forgot-password', {
      method: 'POST',
      body: { email: inactiveEmail },
    });
    assert(forgotInactiveRes.status === 200, 'Inactive account returns HTTP 200');
    assert(forgotInactiveRes.body.message === GENERIC_FORGOT_PASSWORD_MESSAGE, 'Inactive account returns identical generic message');
    assert(capturedEmails.length === 3, 'No email sent for deactivated account');

    // Verify invalid email format rejected with 400
    resetAllRateLimiters();
    const badEmailRes = await apiRequest('/api/auth/forgot-password', {
      method: 'POST',
      body: { email: 'not-an-email' },
    });
    assert(badEmailRes.status === 400, 'Malformed email rejected with HTTP 400');

    // -------------------------------------------------------------
    // Scenario 2: Reset token stored as SHA-256 hash, never plaintext
    // -------------------------------------------------------------
    console.log('\n--- Scenario 2: Token Hashing & Invalidation of Previous Tokens ---');

    const expectedCustomerHash = hashResetToken(customerRawToken);
    const dbTokenCheck = await pool.query<{ token_hash: string; user_id: string }>(
      `SELECT token_hash, user_id FROM password_reset_tokens WHERE user_id = $1 AND used_at IS NULL;`,
      [customerId]
    );
    assert(dbTokenCheck.rows.length === 1, 'Exactly one active reset token exists for customer');
    assert(dbTokenCheck.rows[0]?.token_hash === expectedCustomerHash, 'Stored token matches SHA-256 hash');
    assert(dbTokenCheck.rows[0]?.token_hash !== customerRawToken, 'Plaintext token is NOT stored in database');

    // Request a second token for customer and verify first is invalidated
    resetAllRateLimiters();
    capturedEmails.length = 0;
    await apiRequest('/api/auth/forgot-password', {
      method: 'POST',
      body: { email: customerEmail },
    });
    const customerRawToken2 = extractTokenFromResetUrl(capturedEmails[0]?.resetUrl || '');
    assert(customerRawToken2 !== customerRawToken, 'New reset token is distinct from previous token');

    const activeAfterSecond = await pool.query<{ count: string }>(
      `SELECT COUNT(*) AS count FROM password_reset_tokens WHERE user_id = $1 AND used_at IS NULL;`,
      [customerId]
    );
    assert(activeAfterSecond.rows[0]?.count === '1', 'Only 1 active reset token remains after new request');

    const oldTokenAttempt = await apiRequest('/api/auth/reset-password', {
      method: 'POST',
      body: {
        token: customerRawToken,
        newPassword: newPasswordCustomer,
        confirmPassword: newPasswordCustomer,
      },
    });
    assert(oldTokenAttempt.status === 400, 'Superseded reset token is rejected with HTTP 400');

    // -------------------------------------------------------------
    // Scenario 3: Invalid token, expired token, validation errors
    // -------------------------------------------------------------
    console.log('\n--- Scenario 3: Invalid, Expired & Validation Checks ---');
    resetAllRateLimiters();

    const invalidTokenRes = await apiRequest('/api/auth/reset-password', {
      method: 'POST',
      body: {
        token: crypto.randomBytes(32).toString('base64url'),
        newPassword: 'ValidPassword123!',
        confirmPassword: 'ValidPassword123!',
      },
    });
    assert(invalidTokenRes.status === 400, 'Unknown/invalid token rejected with HTTP 400');

    const mismatchRes = await apiRequest('/api/auth/reset-password', {
      method: 'POST',
      body: {
        token: customerRawToken2,
        newPassword: 'ValidPassword123!',
        confirmPassword: 'DifferentPassword123!',
      },
    });
    assert(mismatchRes.status === 400, 'Mismatched password confirmation rejected with HTTP 400');

    const weakShortRes = await apiRequest('/api/auth/reset-password', {
      method: 'POST',
      body: {
        token: customerRawToken2,
        newPassword: 'Ab1',
        confirmPassword: 'Ab1',
      },
    });
    assert(weakShortRes.status === 400, 'Too-short password rejected with HTTP 400');

    const weakNoNumberRes = await apiRequest('/api/auth/reset-password', {
      method: 'POST',
      body: {
        token: customerRawToken2,
        newPassword: 'OnlyLettersPassword',
        confirmPassword: 'OnlyLettersPassword',
      },
    });
    assert(weakNoNumberRes.status === 400, 'Password without number rejected with HTTP 400');

    // Insert an explicitly expired token for tailor check
    const expiredRawToken = crypto.randomBytes(32).toString('base64url');
    const expiredTokenHash = hashResetToken(expiredRawToken);
    await pool.query(
      `UPDATE password_reset_tokens SET used_at = NOW() WHERE user_id = $1 AND used_at IS NULL;`,
      [tailorId]
    );
    await pool.query(
      `INSERT INTO password_reset_tokens (user_id, token_hash, created_at, expires_at)
       VALUES ($1, $2, NOW() - INTERVAL '40 minutes', NOW() - INTERVAL '10 minutes');`,
      [tailorId, expiredTokenHash]
    );

    const expiredAttempt = await apiRequest('/api/auth/reset-password', {
      method: 'POST',
      body: {
        token: expiredRawToken,
        newPassword: newPasswordTailor,
        confirmPassword: newPasswordTailor,
      },
    });
    assert(expiredAttempt.status === 400, 'Expired token rejected with HTTP 400');

    // Clean up expired tailor token and issue fresh one
    capturedEmails.length = 0;
    await apiRequest('/api/auth/forgot-password', {
      method: 'POST',
      body: { email: tailorEmail },
    });
    const freshTailorToken = extractTokenFromResetUrl(capturedEmails[0]?.resetUrl || '');

    // -------------------------------------------------------------
    // Scenario 4: Role isolation, password hashing & JWT invalidation
    // -------------------------------------------------------------
    console.log('\n--- Scenario 4: Role Isolation, Password Hashing & JWT Invalidation ---');
    resetAllRateLimiters();

    // Capture pre-reset JWTs for customer, tailor, and admin
    const preResetCustomerJwt = generateToken({
      userId: customerId,
      email: customerEmail,
      role: 'customer',
      tokenVersion: 0,
    });
    const preResetAdminJwt = generateToken({
      userId: adminId,
      email: adminEmail,
      role: 'admin',
      tokenVersion: 0,
    });

    // Customer token submits spoofed role='admin', email=adminEmail, userId=adminId
    const customerResetRes = await apiRequest('/api/auth/reset-password', {
      method: 'POST',
      body: {
        token: customerRawToken2,
        newPassword: newPasswordCustomer,
        confirmPassword: newPasswordCustomer,
        role: 'admin',
        email: adminEmail,
        userId: adminId,
        user_id: adminId,
        accountId: adminId,
      },
    });
    assert(customerResetRes.status === 200, 'Customer password reset succeeds with HTTP 200');

    // Verify customer's role stayed 'customer' and password was bcrypt-hashed
    const customerRow = await pool.query<{ password_hash: string; role: string; token_version: number }>(
      `SELECT password_hash, role, token_version FROM users WHERE id = $1;`,
      [customerId]
    );
    assert(customerRow.rows[0]?.role === 'customer', 'Customer role remains unchanged after reset');
    assert(customerRow.rows[0]?.password_hash.startsWith('$2'), 'New password stored as bcrypt hash');
    assert(
      await comparePassword(newPasswordCustomer, customerRow.rows[0].password_hash),
      'New password hash matches new password'
    );
    assert(customerRow.rows[0]?.token_version === 1, 'users.token_version incremented on reset');

    // Verify admin password was NOT affected by customer's spoofed reset request
    const adminRowUnchanged = await pool.query<{ password_hash: string; role: string }>(
      `SELECT password_hash, role FROM users WHERE id = $1;`,
      [adminId]
    );
    assert(
      await comparePassword(initialPassword, adminRowUnchanged.rows[0].password_hash),
      'Admin password was NOT altered by customer reset token with spoofed fields'
    );

    // Pre-reset customer JWT must now be rejected
    const oldJwtMe = await apiRequest('/api/auth/me', { token: preResetCustomerJwt });
    assert(oldJwtMe.status === 401, 'Pre-reset customer JWT is immediately invalidated (401)');

    // Admin JWT is unaffected
    const adminJwtMe = await apiRequest('/api/auth/me', { token: preResetAdminJwt });
    assert(adminJwtMe.status === 200, 'Unrelated admin JWT remains valid (200)');

    // Old password login fails, new password login succeeds
    const oldLoginRes = await apiRequest('/api/auth/login', {
      method: 'POST',
      body: { identifier: customerEmail, password: initialPassword },
    });
    assert(oldLoginRes.status === 401, 'Login with old password fails after reset');

    const newLoginRes = await apiRequest('/api/auth/login', {
      method: 'POST',
      body: { identifier: customerEmail, password: newPasswordCustomer },
    });
    assert(newLoginRes.status === 200, 'Login with new password succeeds after reset');
    const postResetJwt = newLoginRes.body.data?.token;
    const newJwtMe = await apiRequest('/api/auth/me', { token: postResetJwt });
    assert(newJwtMe.status === 200, 'Post-reset JWT works normally on /api/auth/me');

    // Reused token must be rejected
    const reuseRes = await apiRequest('/api/auth/reset-password', {
      method: 'POST',
      body: {
        token: customerRawToken2,
        newPassword: 'AnotherPassword123!',
        confirmPassword: 'AnotherPassword123!',
      },
    });
    assert(reuseRes.status === 400, 'Reused reset token is rejected with HTTP 400');

    // -------------------------------------------------------------
    // Scenario 5: Concurrent reset attempts cannot reuse same token
    // -------------------------------------------------------------
    console.log('\n--- Scenario 5: Concurrent Reset Race Protection ---');
    resetAllRateLimiters();

    const concurrentAttempts = await Promise.all(
      Array.from({ length: 5 }, (_, idx) =>
        apiRequest('/api/auth/reset-password', {
          method: 'POST',
          body: {
            token: freshTailorToken,
            newPassword: `TailorRacePass${idx}9!`,
            confirmPassword: `TailorRacePass${idx}9!`,
          },
        })
      )
    );
    const successCount = concurrentAttempts.filter((r) => r.status === 200).length;
    const rejectedCount = concurrentAttempts.filter((r) => r.status === 400).length;
    assert(successCount === 1, `Exactly 1 concurrent reset succeeds (got ${successCount})`);
    assert(rejectedCount === 4, `Exactly 4 concurrent resets fail (got ${rejectedCount})`);

    const tailorRow = await pool.query<{ role: string; token_version: number }>(
      `SELECT role, token_version FROM users WHERE id = $1;`,
      [tailorId]
    );
    assert(tailorRow.rows[0]?.role === 'tailor', 'Tailor role remains unchanged after concurrent reset');
    assert(tailorRow.rows[0]?.token_version === 1, 'Tailor token_version incremented exactly once');

    // Complete admin reset and verify role stays 'admin'
    const adminResetRes = await apiRequest('/api/auth/reset-password', {
      method: 'POST',
      body: {
        token: adminRawToken,
        newPassword: newPasswordAdmin,
        confirmPassword: newPasswordAdmin,
        role: 'customer',
      },
    });
    assert(adminResetRes.status === 200, 'Admin password reset succeeds with HTTP 200');
    const adminAfterRow = await pool.query<{ role: string; token_version: number }>(
      `SELECT role, token_version FROM users WHERE id = $1;`,
      [adminId]
    );
    assert(adminAfterRow.rows[0]?.role === 'admin', 'Admin role remains unchanged after reset');
    assert(adminAfterRow.rows[0]?.token_version === 1, 'Admin token_version incremented after reset');

    // -------------------------------------------------------------
    // Scenario 6: Unconfigured email provider does not pretend sent
    // -------------------------------------------------------------
    console.log('\n--- Scenario 6: Unconfigured Email Provider Safety ---');
    setEmailSenderForTesting(null);
    const unconfiguredResult = await sendPasswordResetEmail({
      to: unknownEmail,
      recipientName: 'Test User',
      resetUrl: 'http://localhost:5173/reset-password?token=never-logged',
      expiresInMinutes: 30,
    });
    assert(
      unconfiguredResult.sent === false && unconfiguredResult.reason === 'not_configured',
      'Email service reports sent=false/not_configured when provider credentials are absent'
    );

    // -------------------------------------------------------------
    // Scenario 7: Rate limiting on forgot-password and reset-password
    // -------------------------------------------------------------
    console.log('\n--- Scenario 7: Rate Limiting Enforcement ---');
    resetAllRateLimiters();
    setEmailSenderForTesting(async () => ({ sent: true, providerMessageId: 'rate-limit-test' }));

    // Email rate limit: max 3 per 15 min per email
    const emailLimitResults = [];
    for (let i = 0; i < 4; i++) {
      emailLimitResults.push(
        await apiRequest('/api/auth/forgot-password', {
          method: 'POST',
          body: { email: `rl_same_${ts}@example.com` },
        })
      );
    }
    assert(
      emailLimitResults.slice(0, 3).every((r) => r.status === 200),
      'First 3 forgot-password requests for same email succeed'
    );
    assert(
      emailLimitResults[3].status === 429 && Boolean(emailLimitResults[3].headers.get('retry-after')),
      '4th forgot-password request for same email is rate-limited (429 with Retry-After)'
    );

    // IP rate limit: max 5 per 15 min per IP (4 already sent above)
    const fifthRes = await apiRequest('/api/auth/forgot-password', {
      method: 'POST',
      body: { email: `rl_other1_${ts}@example.com` },
    });
    const sixthRes = await apiRequest('/api/auth/forgot-password', {
      method: 'POST',
      body: { email: `rl_other2_${ts}@example.com` },
    });
    assert(fifthRes.status === 200, '5th forgot-password request from same IP allowed');
    assert(sixthRes.status === 429, '6th forgot-password request from same IP rate-limited (429)');

    // Reset-password IP rate limit: max 10 per 15 min
    resetAllRateLimiters();
    const resetLimitResults = [];
    for (let i = 0; i < 11; i++) {
      resetLimitResults.push(
        await apiRequest('/api/auth/reset-password', {
          method: 'POST',
          body: {
            token: 'invalid-short',
            newPassword: 'ValidPassword123!',
            confirmPassword: 'ValidPassword123!',
          },
        })
      );
    }
    assert(resetLimitResults[9].status === 400, '10th reset-password request processed normally');
    assert(resetLimitResults[10].status === 429, '11th reset-password request rate-limited (429)');
  } finally {
    setEmailSenderForTesting(null);
    resetAllRateLimiters();

    for (const userId of createdUserIds) {
      await pool.query('DELETE FROM password_reset_tokens WHERE user_id = $1;', [userId]);
      await pool.query('DELETE FROM users WHERE id = $1;', [userId]);
    }

    server.close();
    await closePool();
  }

  console.log('\n========================================================');
  console.log(`TEST SUMMARY: ${passed} PASSED, ${failed} FAILED`);
  console.log('========================================================\n');

  if (failed > 0) {
    process.exit(1);
  }
}

runTestSuite().catch((err) => {
  console.error('Fatal test error:', err);
  process.exit(1);
});
