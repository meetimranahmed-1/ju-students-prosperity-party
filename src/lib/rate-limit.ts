interface RateLimitEntry {
  timestamps: number[];
}

const store = new Map<string, RateLimitEntry>();

/**
 * Simple sliding-window in-memory rate limiter for public endpoints.
 * Default: max 5 requests per 15 minutes per IP key.
 */
export function checkRateLimit(
  key: string,
  maxRequests = 5,
  windowMs = 15 * 60 * 1000,
  now = Date.now()
): { allowed: boolean; remaining: number; retryAfterSeconds: number } {
  const entry = store.get(key) ?? { timestamps: [] };
  const windowStart = now - windowMs;

  const recent = entry.timestamps.filter((t) => t > windowStart);

  if (recent.length >= maxRequests) {
    const oldest = recent[0];
    const retryAfterSeconds = Math.max(1, Math.ceil((oldest + windowMs - now) / 1000));
    store.set(key, { timestamps: recent });
    return { allowed: false, remaining: 0, retryAfterSeconds };
  }

  recent.push(now);
  store.set(key, { timestamps: recent });

  return {
    allowed: true,
    remaining: Math.max(0, maxRequests - recent.length),
    retryAfterSeconds: 0,
  };
}

export function resetRateLimitStore() {
  store.clear();
}
