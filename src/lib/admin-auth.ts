import crypto from 'node:crypto';
import type { MiddlewareHandler } from 'hono';
import { trustedClientIp } from './client-ip.js';
import { getConfig } from './config.js';
import { ADMIN_MAX_FAILED_ATTEMPTS } from './constants.js';
import { checkRateLimit, isRateLimitReached } from './rate-limiter.js';

export const ADMIN_KEY_HEADER = 'x-api-key';
export const ADMIN_KEY_RECOMMENDED_LENGTH = 32;

function sha256(value: string): Buffer {
  return crypto.createHash('sha256').update(value, 'utf8').digest();
}

// Both sides are hashed first so the buffers always have the same length:
// the comparison then leaks nothing about the key's length and cannot throw.
export function isAdminKey(candidate: string | undefined, expected: string): boolean {
  if (!candidate) return false;
  return crypto.timingSafeEqual(sha256(candidate), sha256(expected));
}

// Slows down key guessing. Once an address has used up its wrong attempts, even
// the right key is refused, or the limit would not stop a guess from landing.
// Without the trusted header, callers may share one address and a stranger could
// lock the admin out, so there is no limit and the key's length is the defence.
export const requireAdminKey: MiddlewareHandler = async (c, next) => {
  const ip = trustedClientIp(c);
  const failuresKey = ip && `admin-failures:${ip}`;
  if (failuresKey && isRateLimitReached(failuresKey, ADMIN_MAX_FAILED_ATTEMPTS)) {
    return c.json({ error: 'Too many attempts' }, 429);
  }

  const candidate = c.req.header(ADMIN_KEY_HEADER);
  if (!isAdminKey(candidate, getConfig().ADMIN_API_KEY)) {
    // A request without a key is not a guess.
    if (candidate && failuresKey) checkRateLimit(failuresKey, ADMIN_MAX_FAILED_ATTEMPTS);
    return c.json({ error: 'Unauthorized' }, 401);
  }
  await next();
};

// A short key still starts the service (failing here would take production
// down), but the operator is told on every boot.
export function warnIfAdminKeyIsShort(adminKey: string): void {
  if (adminKey.length < ADMIN_KEY_RECOMMENDED_LENGTH) {
    console.warn(
      `[config] ADMIN_API_KEY is shorter than ${ADMIN_KEY_RECOMMENDED_LENGTH} characters. Replace it with a longer random value.`,
    );
  }
}
