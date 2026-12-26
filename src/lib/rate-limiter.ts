import {
  RATE_LIMIT_MAX_MESSAGES,
  RATE_LIMIT_WINDOW_MS,
  RATE_LIMIT_CLEANUP_INTERVAL_MS,
  RATE_LIMIT_STALE_MS,
} from './constants.js';

const RATE_LIMIT_REPLY_COOLDOWN_MS = 60 * 1000; // 1 reply per 60s per key

interface RateLimitBucket {
  timestamps: number[];
  lastActivity: number;
  replySentAt?: number;
}

const buckets = new Map<string, RateLimitBucket>();

export interface RateLimitResult {
  allowed: boolean;
  retryAfterMs?: number;
  shouldSendReply?: boolean;
}

// True when the next request for `key` would be refused. Records nothing, so a
// caller can test several limits before spending any of them.
export function isRateLimitReached(key: string, maxPerWindow: number = RATE_LIMIT_MAX_MESSAGES): boolean {
  const cutoff = Date.now() - RATE_LIMIT_WINDOW_MS;
  const recent = buckets.get(key)?.timestamps.filter((t) => t > cutoff) ?? [];
  return recent.length >= maxPerWindow;
}

// `key` is a phone number for messages, or a namespaced value such as `ip:…`.
export function checkRateLimit(key: string, maxPerWindow: number = RATE_LIMIT_MAX_MESSAGES): RateLimitResult {
  const now = Date.now();
  const cutoff = now - RATE_LIMIT_WINDOW_MS;

  let bucket = buckets.get(key);
  if (!bucket) {
    bucket = { timestamps: [], lastActivity: now };
    buckets.set(key, bucket);
  }

  // Filter to current window
  bucket.timestamps = bucket.timestamps.filter((t) => t > cutoff);
  bucket.lastActivity = now;

  if (bucket.timestamps.length >= maxPerWindow) {
    const retryAfterMs = bucket.timestamps[0] + RATE_LIMIT_WINDOW_MS - now;
    const shouldSendReply = !bucket.replySentAt || (now - bucket.replySentAt >= RATE_LIMIT_REPLY_COOLDOWN_MS);
    if (shouldSendReply) {
      bucket.replySentAt = now;
    }
    return { allowed: false, retryAfterMs: Math.max(retryAfterMs, 1000), shouldSendReply };
  }

  bucket.timestamps.push(now);
  return { allowed: true };
}

function cleanupStaleBuckets(): void {
  const now = Date.now();
  for (const [key, bucket] of buckets) {
    if (now - bucket.lastActivity > RATE_LIMIT_STALE_MS) {
      buckets.delete(key);
    }
  }
}

let cleanupInterval: ReturnType<typeof setInterval> | null = null;

function startCleanup(): void {
  if (cleanupInterval) return;
  cleanupInterval = setInterval(cleanupStaleBuckets, RATE_LIMIT_CLEANUP_INTERVAL_MS);
  if (typeof cleanupInterval === 'object' && 'unref' in cleanupInterval) {
    cleanupInterval.unref();
  }
}

export function stopRateLimiterCleanup(): void {
  if (cleanupInterval) {
    clearInterval(cleanupInterval);
    cleanupInterval = null;
  }
}

export function resetRateLimiter(): void {
  buckets.clear();
  stopRateLimiterCleanup();
}

// Start cleanup on module load
startCleanup();
