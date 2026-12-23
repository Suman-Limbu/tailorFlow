import crypto from 'node:crypto';
import type { Request, Response, NextFunction } from 'express';

interface RateLimitBucket {
  timestamps: number[];
}

export interface RateLimitOptions {
  windowMs: number;
  maxRequests: number;
  message: string;
  keyGenerator: (req: Request) => string | null;
}

const activeStores: Map<string, RateLimitBucket>[] = [];

/**
 * Resets all in-memory rate limit buckets. Intended for automated testing.
 */
export function resetAllRateLimiters(): void {
  for (const store of activeStores) {
    store.clear();
  }
}

function hashKey(raw: string): string {
  return crypto.createHash('sha256').update(raw, 'utf8').digest('hex');
}

/**
 * Lightweight zero-dependency sliding-window rate limiter middleware.
 */
export function createRateLimiter(options: RateLimitOptions) {
  const store = new Map<string, RateLimitBucket>();
  activeStores.push(store);

  // Periodically prune expired buckets so memory stays bounded
  const cleanupTimer = setInterval(() => {
    const cutoff = Date.now() - options.windowMs;
    for (const [key, bucket] of store.entries()) {
      const remaining = bucket.timestamps.filter((ts) => ts > cutoff);
      if (remaining.length === 0) {
        store.delete(key);
      } else {
        bucket.timestamps = remaining;
      }
    }
  }, Math.max(options.windowMs, 60_000));
  cleanupTimer.unref();

  return (req: Request, res: Response, next: NextFunction): void => {
    const rawKey = options.keyGenerator(req);
    if (!rawKey) {
      next();
      return;
    }

    const now = Date.now();
    const cutoff = now - options.windowMs;
    const key = hashKey(rawKey);
    const existing = store.get(key);
    const timestamps = existing ? existing.timestamps.filter((ts) => ts > cutoff) : [];

    if (timestamps.length >= options.maxRequests) {
      const oldestInWindow = timestamps[0];
      const retryAfterSeconds = Math.max(1, Math.ceil((oldestInWindow + options.windowMs - now) / 1000));
      res.setHeader('Retry-After', String(retryAfterSeconds));
      res.setHeader('RateLimit-Limit', String(options.maxRequests));
      res.setHeader('RateLimit-Remaining', '0');
      res.status(429).json({
        status: 'error',
        message: options.message,
      });
      return;
    }

    timestamps.push(now);
    store.set(key, { timestamps });

    res.setHeader('RateLimit-Limit', String(options.maxRequests));
    res.setHeader('RateLimit-Remaining', String(Math.max(0, options.maxRequests - timestamps.length)));
    next();
  };
}

function getClientIp(req: Request): string {
  return req.ip || req.socket.remoteAddress || 'unknown';
}

export const forgotPasswordIpRateLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000, // 15 minutes
  maxRequests: 5,
  message: 'Too many password reset requests. Please try again later.',
  keyGenerator: (req) => `forgot-ip:${getClientIp(req)}`,
});

export const forgotPasswordEmailRateLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000, // 15 minutes
  maxRequests: 3,
  message: 'Too many password reset requests. Please try again later.',
  keyGenerator: (req) => {
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    return email ? `forgot-email:${email}` : null;
  },
});

export const resetPasswordIpRateLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000, // 15 minutes
  maxRequests: 10,
  message: 'Too many password reset attempts. Please try again later.',
  keyGenerator: (req) => `reset-ip:${getClientIp(req)}`,
});
