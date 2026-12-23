-- TailorFlow Native SQL Migration: 007_password_reset_tokens.sql
-- Description: Adds self-service password reset token storage and JWT session versioning.
--  1. Adds token_version to users so password resets immediately invalidate existing JWTs.
--  2. Creates password_reset_tokens table storing only SHA-256 token hashes (never plaintext).
--  3. Enforces single-use, expiration constraints, and at most one active token per user.

-- 1. Session Versioning on users table for immediate JWT invalidation on password reset
ALTER TABLE users
ADD COLUMN IF NOT EXISTS token_version INTEGER NOT NULL DEFAULT 0;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'chk_users_token_version_non_negative'
    ) THEN
        ALTER TABLE users
        ADD CONSTRAINT chk_users_token_version_non_negative CHECK (token_version >= 0);
    END IF;
END $$;

-- 2. Password Reset Tokens Table
-- Stores only SHA-256 hex digest (64 chars) of cryptographically secure reset tokens.
CREATE TABLE IF NOT EXISTS password_reset_tokens (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    token_hash VARCHAR(64) NOT NULL,
    expires_at TIMESTAMPTZ NOT NULL,
    used_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_password_reset_token_hash_format CHECK (token_hash ~ '^[0-9a-f]{64}$'),
    CONSTRAINT chk_password_reset_expires_after_created CHECK (expires_at > created_at)
);

-- Lookup & uniqueness by token hash
CREATE UNIQUE INDEX IF NOT EXISTS idx_password_reset_tokens_hash
    ON password_reset_tokens(token_hash);

-- At most one active (unused) reset token per user account at any time
CREATE UNIQUE INDEX IF NOT EXISTS idx_password_reset_tokens_one_active_per_user
    ON password_reset_tokens(user_id)
    WHERE used_at IS NULL;

-- Support efficient cleanup of expired tokens
CREATE INDEX IF NOT EXISTS idx_password_reset_tokens_expires_at
    ON password_reset_tokens(expires_at);
