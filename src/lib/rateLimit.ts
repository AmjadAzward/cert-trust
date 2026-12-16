import crypto from 'node:crypto';

interface Bucket {
  timestamps: number[];
}

const buckets = new Map<string, Bucket>();

export interface RateLimitResult {
  allowed: boolean;
  limit: number;
  remaining: number;
  resetAt: number;
  retryAfterSeconds: number;
}

/**
 * In-memory sliding-window rate limiter for public endpoints.
 * Note: In multi-instance serverless deployments, pair with Redis/edge rate limiting
 * for global enforcement across instances.
 */
export function checkRateLimit(
  key: string,
  limit = 60,
  windowMs = 60_000,
  now = Date.now(),
): RateLimitResult {
  const windowStart = now - windowMs;
  const bucket = buckets.get(key) ?? { timestamps: [] };
  bucket.timestamps = bucket.timestamps.filter((t) => t > windowStart);

  if (bucket.timestamps.length >= limit) {
    const oldest = bucket.timestamps[0] ?? now;
    const resetAt = oldest + windowMs;
    const retryAfterSeconds = Math.max(1, Math.ceil((resetAt - now) / 1000));
    buckets.set(key, bucket);
    return {
      allowed: false,
      limit,
      remaining: 0,
      resetAt,
      retryAfterSeconds,
    };
  }

  bucket.timestamps.push(now);
  buckets.set(key, bucket);

  const resetAt = (bucket.timestamps[0] ?? now) + windowMs;
  return {
    allowed: true,
    limit,
    remaining: Math.max(0, limit - bucket.timestamps.length),
    resetAt,
    retryAfterSeconds: 0,
  };
}

export function resetRateLimitStore(): void {
  buckets.clear();
}

export function hashIpAddress(ip: string | null | undefined): string {
  const raw = (ip || 'unknown').split(',')[0]?.trim() || 'unknown';
  return crypto.createHash('sha256').update(raw, 'utf8').digest('hex').slice(0, 16);
}
