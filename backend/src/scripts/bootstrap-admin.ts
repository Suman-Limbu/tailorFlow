import readline from 'node:readline/promises';
import { stdin as input, stdout as output } from 'node:process';
import { pool, closePool } from '../db/pool.js';
import { hashPassword } from '../utils/security.js';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

async function promptCredentials(): Promise<{
  fullName: string;
  email: string;
  phone: string | null;
  password: string;
}> {
  // Check environment variables first (protected non-interactive bootstrap)
  const envEmail = process.env.ADMIN_EMAIL?.trim();
  const envPassword = process.env.ADMIN_PASSWORD;
  const envName = process.env.ADMIN_NAME?.trim() || 'Shop Administrator';
  const envPhone = process.env.ADMIN_PHONE?.trim() || null;

  if (envEmail && envPassword) {
    if (!EMAIL_REGEX.test(envEmail)) {
      throw new Error('Invalid ADMIN_EMAIL environment variable format.');
    }
    if (envPassword.length < 8) {
      throw new Error('ADMIN_PASSWORD must be at least 8 characters long.');
    }
    if (envPhone && envPhone.length < 6) {
      throw new Error('ADMIN_PHONE must be at least 6 characters long if provided.');
    }
    return {
      fullName: envName,
      email: envEmail.toLowerCase(),
      phone: envPhone,
      password: envPassword,
    };
  }

  // Interactive prompt fallback
  if (!process.stdin.isTTY) {
    throw new Error(
      'Non-interactive environment detected and ADMIN_EMAIL / ADMIN_PASSWORD are not set.\n' +
      'Please run with environment variables, for example:\n' +
      '  $env:ADMIN_EMAIL="admin@tailorflow.com"; $env:ADMIN_PASSWORD="StrongPassword123!"; npm run bootstrap:admin'
    );
  }

  const rl = readline.createInterface({ input, output });

  try {
    console.log('\n--- TailorFlow Initial Admin Bootstrap ---\n');

    const nameInput = await rl.question('Admin Full Name [Shop Administrator]: ');
    const fullName = nameInput.trim() || 'Shop Administrator';

    let email = '';
    while (!email) {
      const emailInput = await rl.question('Admin Email: ');
      const trimmed = emailInput.trim().toLowerCase();
      if (!trimmed || !EMAIL_REGEX.test(trimmed)) {
        console.log('  Please enter a valid email address.');
      } else {
        email = trimmed;
      }
    }

    const phoneInput = await rl.question('Admin Phone (optional): ');
    const phone = phoneInput.trim() || null;
    if (phone && phone.length < 6) {
      throw new Error('Phone number must be at least 6 digits if provided.');
    }

    let password = '';
    while (!password) {
      const passInput = await rl.question('Admin Password (min 8 characters): ');
      if (!passInput || passInput.length < 8) {
        console.log('  Password must be at least 8 characters long.');
        continue;
      }
      const confirmInput = await rl.question('Confirm Admin Password: ');
      if (passInput !== confirmInput) {
        console.log('  Passwords do not match. Please try again.');
        continue;
      }
      password = passInput;
    }

    return { fullName, email, phone, password };
  } finally {
    rl.close();
  }
}

export async function bootstrapAdmin(): Promise<void> {
  if (!pool) {
    throw new Error('Database pool is not initialized.');
  }

  try {
    // 1. Guard: Check if an admin account already exists
    const existingAdminCheck = await pool.query<{
      id: string;
      email: string | null;
      full_name: string;
      is_active: boolean;
      created_at: string;
    }>(
      `SELECT id, email, full_name, is_active, created_at 
       FROM users 
       WHERE role = 'admin' 
       ORDER BY created_at ASC 
       LIMIT 1;`
    );

    if (existingAdminCheck.rows.length > 0) {
      const existing = existingAdminCheck.rows[0];
      console.warn('\n======================================================');
      console.warn('BOOTSTRAP REFUSED: An admin account already exists!');
      console.warn('======================================================');
      console.warn(`Admin Email : ${existing.email || '(None)'}`);
      console.warn(`Full Name   : ${existing.full_name}`);
      console.warn(`Status      : ${existing.is_active ? 'Active' : 'Inactive'}`);
      console.warn(`Created At  : ${existing.created_at}`);
      console.warn('To preserve system security, bootstrap will not create duplicate admin accounts.\n');
      return;
    }

    // 2. Gather credentials securely
    const credentials = await promptCredentials();

    // 3. Guard against duplicate email or phone with any existing user
    const duplicateCheck = await pool.query<{ id: string }>(
      `SELECT id FROM users 
       WHERE (email IS NOT NULL AND LOWER(email) = LOWER($1))
          OR ($2::varchar IS NOT NULL AND phone = $2);`,
      [credentials.email, credentials.phone]
    );

    if (duplicateCheck.rows.length > 0) {
      throw new Error(
        `A user account with email "${credentials.email}" or phone "${credentials.phone}" already exists.`
      );
    }

    // 4. Securely hash password using existing bcrypt security utility
    console.log('\nHashing credentials with bcrypt...');
    const passwordHash = await hashPassword(credentials.password);

    // 5. Insert new admin user with role = 'admin'
    const insertResult = await pool.query<{
      id: string;
      full_name: string;
      email: string | null;
      phone: string | null;
      role: string;
      is_active: boolean;
      created_at: string;
    }>(
      `INSERT INTO users (full_name, email, phone, password_hash, role, is_active)
       VALUES ($1, $2, $3, $4, 'admin', TRUE)
       RETURNING id, full_name, email, phone, role, is_active, created_at;`,
      [credentials.fullName, credentials.email, credentials.phone, passwordHash]
    );

    const admin = insertResult.rows[0];

    console.log('\n======================================================');
    console.log('   INITIAL ADMIN ACCOUNT BOOTSTRAPPED SUCCESSFULLY    ');
    console.log('======================================================');
    console.log(`User ID    : ${admin.id}`);
    console.log(`Full Name  : ${admin.full_name}`);
    console.log(`Email      : ${admin.email}`);
    console.log(`Phone      : ${admin.phone || '(None)'}`);
    console.log(`Role       : ${admin.role}`);
    console.log(`Active     : ${admin.is_active}`);
    console.log(`Created At : ${admin.created_at}`);
    console.log('======================================================\n');
  } finally {
    await closePool();
  }
}

// Execute directly if run as a script
if (process.argv[1]?.endsWith('bootstrap-admin.ts') || process.argv[1]?.endsWith('bootstrap-admin.js')) {
  bootstrapAdmin().catch((err: unknown) => {
    console.error('\n[Bootstrap Error]:', err instanceof Error ? err.message : err);
    process.exit(1);
  });
}
