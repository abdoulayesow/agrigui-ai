import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { checkRateLimit, isRateLimitReached, resetRateLimiter, stopRateLimiterCleanup } from '../../src/lib/rate-limiter.js';

describe('rate-limiter', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    resetRateLimiter();
  });

  afterEach(() => {
    stopRateLimiterCleanup();
    vi.useRealTimers();
  });

  it('allows messages under the limit', () => {
    for (let i = 0; i < 30; i++) {
      const result = checkRateLimit('+224620000001');
      expect(result.allowed).toBe(true);
    }
  });

  it('blocks the 31st message within the window', () => {
    for (let i = 0; i < 30; i++) {
      checkRateLimit('+224620000001');
    }
    const result = checkRateLimit('+224620000001');
    expect(result.allowed).toBe(false);
    expect(result.retryAfterMs).toBeGreaterThan(0);
  });

  it('returns retryAfterMs until oldest timestamp expires', () => {
    // Send 30 messages at time 0
    for (let i = 0; i < 30; i++) {
      checkRateLimit('+224620000001');
    }

    // Advance 2 minutes
    vi.advanceTimersByTime(2 * 60 * 1000);

    const result = checkRateLimit('+224620000001');
    expect(result.allowed).toBe(false);
    // Should be approximately 3 minutes (5 min window - 2 min elapsed)
    expect(result.retryAfterMs).toBeLessThanOrEqual(3 * 60 * 1000 + 100);
    expect(result.retryAfterMs).toBeGreaterThan(2 * 60 * 1000);
  });

  it('allows messages again after oldest timestamps expire', () => {
    for (let i = 0; i < 30; i++) {
      checkRateLimit('+224620000001');
    }

    // Advance past the 5-minute window
    vi.advanceTimersByTime(5 * 60 * 1000 + 1);

    const result = checkRateLimit('+224620000001');
    expect(result.allowed).toBe(true);
  });

  it('tracks separate phone numbers independently', () => {
    for (let i = 0; i < 30; i++) {
      checkRateLimit('+224620000001');
    }

    // Phone 1 is blocked
    expect(checkRateLimit('+224620000001').allowed).toBe(false);

    // Phone 2 is still allowed
    expect(checkRateLimit('+224620000002').allowed).toBe(true);
  });

  it('resetRateLimiter clears all state', () => {
    for (let i = 0; i < 30; i++) {
      checkRateLimit('+224620000001');
    }
    expect(checkRateLimit('+224620000001').allowed).toBe(false);

    resetRateLimiter();

    expect(checkRateLimit('+224620000001').allowed).toBe(true);
  });

  it('shouldSendReply is true on first block, false on subsequent blocks within 60s', () => {
    for (let i = 0; i < 30; i++) {
      checkRateLimit('+224620000001');
    }

    // First blocked message — should send reply
    const first = checkRateLimit('+224620000001');
    expect(first.allowed).toBe(false);
    expect(first.shouldSendReply).toBe(true);

    // Second blocked message immediately — should NOT send reply
    const second = checkRateLimit('+224620000001');
    expect(second.allowed).toBe(false);
    expect(second.shouldSendReply).toBe(false);

    // After 60s — should send reply again
    vi.advanceTimersByTime(60 * 1000);
    const third = checkRateLimit('+224620000001');
    expect(third.allowed).toBe(false);
    expect(third.shouldSendReply).toBe(true);
  });

  it('minimum retryAfterMs is 1000ms', () => {
    for (let i = 0; i < 30; i++) {
      checkRateLimit('+224620000001');
    }

    // Advance to just before expiry
    vi.advanceTimersByTime(5 * 60 * 1000 - 100);

    const result = checkRateLimit('+224620000001');
    expect(result.allowed).toBe(false);
    expect(result.retryAfterMs).toBeGreaterThanOrEqual(1000);
  });

  it('applies a custom limit to the key it is given', () => {
    expect(checkRateLimit('marketplace:all', 2).allowed).toBe(true);
    expect(checkRateLimit('marketplace:all', 2).allowed).toBe(true);
    expect(checkRateLimit('marketplace:all', 2).allowed).toBe(false);
  });

  it('reports a reached limit without recording a request', () => {
    expect(isRateLimitReached('marketplace:all', 1)).toBe(false);
    expect(isRateLimitReached('marketplace:all', 1)).toBe(false);
    checkRateLimit('marketplace:all', 1);
    expect(isRateLimitReached('marketplace:all', 1)).toBe(true);

    vi.advanceTimersByTime(5 * 60 * 1000 + 1);
    expect(isRateLimitReached('marketplace:all', 1)).toBe(false);
  });
});
