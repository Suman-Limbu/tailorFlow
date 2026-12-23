import dotenv from 'dotenv';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load backend/.env reliably regardless of current working directory
const backendEnvPath = path.resolve(__dirname, '..', '..', '.env');
if (fs.existsSync(backendEnvPath)) {
  dotenv.config({ path: backendEnvPath });
} else {
  dotenv.config();
}

export interface EnvConfig {
  PORT: number;
  NODE_ENV: string;
  DATABASE_URL: string;
  CORS_ORIGIN: string;
  FRONTEND_URL: string;
  JWT_SECRET: string;
  JWT_EXPIRES_IN: string;
  PASSWORD_RESET_TOKEN_EXPIRY_MINUTES: number;
  EMAIL_PROVIDER: 'none' | 'resend';
  EMAIL_FROM: string;
  RESEND_API_KEY: string;
  hasDatabaseConfig: boolean;
  hasEmailConfig: boolean;
}

const nodeEnv = process.env.NODE_ENV || 'development';

const rawDatabaseUrl = process.env.DATABASE_URL?.trim() || '';

const developmentSecret =
  'tailorflow-default-development-secret-key-replace-in-production-2026';

const configuredSecret = process.env.JWT_SECRET?.trim() || '';

if (nodeEnv === 'production') {
  if (!rawDatabaseUrl) {
    throw new Error('DATABASE_URL is required in production');
  }

  if (!configuredSecret || configuredSecret.length < 64) {
    throw new Error(
      'A strong JWT_SECRET of at least 64 characters is required in production'
    );
  }

  if (configuredSecret === developmentSecret) {
    throw new Error('Development JWT secret cannot be used in production');
  }
}

const corsOrigin = process.env.CORS_ORIGIN?.trim() || 'http://localhost:5173';
const rawFrontendUrl = (process.env.FRONTEND_URL?.trim() || corsOrigin).replace(/\/+$/, '');

const parsedResetExpiry = Number.parseInt(
  process.env.PASSWORD_RESET_TOKEN_EXPIRY_MINUTES || '30',
  10
);
const resetTokenExpiryMinutes =
  Number.isFinite(parsedResetExpiry) && parsedResetExpiry >= 5 && parsedResetExpiry <= 60
    ? parsedResetExpiry
    : 30;

const rawEmailProvider = (process.env.EMAIL_PROVIDER?.trim().toLowerCase() || '');
const emailFrom = process.env.EMAIL_FROM?.trim() || '';
const resendApiKey = process.env.RESEND_API_KEY?.trim() || '';

let emailProvider: 'none' | 'resend' = 'none';
if (rawEmailProvider === 'resend' || (!rawEmailProvider && resendApiKey)) {
  emailProvider = 'resend';
}

const hasEmailConfig =
  emailProvider === 'resend' && resendApiKey.length > 0 && emailFrom.length > 0;

export const env: EnvConfig = {
  PORT: process.env.PORT ? parseInt(process.env.PORT, 10) : 5000,
  NODE_ENV: nodeEnv,
  DATABASE_URL: rawDatabaseUrl,
  CORS_ORIGIN: corsOrigin,
  FRONTEND_URL: rawFrontendUrl,
  JWT_SECRET: configuredSecret || developmentSecret,
  JWT_EXPIRES_IN: process.env.JWT_EXPIRES_IN || '24h',
  PASSWORD_RESET_TOKEN_EXPIRY_MINUTES: resetTokenExpiryMinutes,
  EMAIL_PROVIDER: emailProvider,
  EMAIL_FROM: emailFrom,
  RESEND_API_KEY: resendApiKey,
  hasDatabaseConfig: rawDatabaseUrl.length > 0,
  hasEmailConfig,
};
