
import dotenv from 'dotenv';

dotenv.config();

export interface EnvConfig {
  PORT: number;
  NODE_ENV: string;
  DATABASE_URL: string;
  CORS_ORIGIN: string;
  JWT_SECRET: string;
  JWT_EXPIRES_IN: string;
  hasDatabaseConfig: boolean;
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

export const env: EnvConfig = {
  PORT: process.env.PORT ? parseInt(process.env.PORT, 10) : 5000,
  NODE_ENV: nodeEnv,
  DATABASE_URL: rawDatabaseUrl,
  CORS_ORIGIN: process.env.CORS_ORIGIN || 'http://localhost:5173',
  JWT_SECRET: configuredSecret || developmentSecret,
  JWT_EXPIRES_IN: process.env.JWT_EXPIRES_IN || '24h',
  hasDatabaseConfig: rawDatabaseUrl.length > 0,
};
