import { describe, it, expect, vi, afterEach, beforeEach } from 'vitest';
import { Hono } from 'hono';

vi.mock('../../src/lib/config.js', () => ({
  getConfig: () => ({ ADMIN_API_KEY: 'admin_secret_key' }),
}));

import {
  isAdminKey,
  requireAdminKey,
  warnIfAdminKeyIsShort,
  ADMIN_KEY_RECOMMENDED_LENGTH,
} from '../../src/lib/admin-auth.js';
import { ADMIN_MAX_FAILED_ATTEMPTS } from '../../src/lib/constants.js';
import { resetRateLimiter } from '../../src/lib/rate-limiter.js';

describe('isAdminKey', () => {
  it('accepts the exact key', () => {
    expect(isAdminKey('admin_secret_key', 'admin_secret_key')).toBe(true);
  });

  it.each([
    ['a missing key', undefined],
    ['an empty key', ''],
    ['a wrong key of the same length', 'admin_secret_kez'],
    ['a shorter key', 'admin'],
    ['a longer key', 'admin_secret_key_and_more'],
    ['a candidate with non-ASCII characters', 'admin_secret_ké€'],
  ])('rejects %s without throwing', (_label, candidate) => {
    expect(isAdminKey(candidate, 'admin_secret_key')).toBe(false);
  });

});

describe('requireAdminKey', () => {
  const app = new Hono();
  app.get('/guarded', requireAdminKey, (c) => c.json({ ok: true }));

  it('returns 401 without the header', async () => {
    const res = await app.request('/guarded');
    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({ error: 'Unauthorized' });
  });

  it('returns 401 for a wrong key of a different length', async () => {
    const res = await app.request('/guarded', { headers: { 'x-api-key': 'x' } });
    expect(res.status).toBe(401);
  });

  it('lets the request through with the right key', async () => {
    const res = await app.request('/guarded', { headers: { 'x-api-key': 'admin_secret_key' } });
    expect(res.status).toBe(200);
  });
});

describe('requireAdminKey, wrong attempts', () => {
  const RIGHT_KEY = 'admin_secret_key';
  const app = new Hono();
  app.get('/guarded', requireAdminKey, (c) => c.json({ ok: true }));

  async function statusOf(headers: Record<string, string>): Promise<number> {
    return (await app.request('/guarded', { headers })).status;
  }

  async function failRepeatedly(headers: Record<string, string>) {
    for (let i = 0; i < ADMIN_MAX_FAILED_ATTEMPTS; i++) {
      expect(await statusOf(headers)).toBe(401);
    }
  }

  beforeEach(() => resetRateLimiter());

  it('blocks an address after too many wrong keys, even with the right one', async () => {
    await failRepeatedly({ 'cf-connecting-ip': '9.9.9.9', 'x-api-key': 'wrong' });

    expect(await statusOf({ 'cf-connecting-ip': '9.9.9.9', 'x-api-key': RIGHT_KEY })).toBe(429);
    expect(await statusOf({ 'cf-connecting-ip': '8.8.8.8', 'x-api-key': RIGHT_KEY })).toBe(200);
  });

  it('does not count successful requests or requests without a key', async () => {
    const from = { 'cf-connecting-ip': '9.9.9.9' };
    for (let i = 0; i <= ADMIN_MAX_FAILED_ATTEMPTS; i++) {
      expect(await statusOf({ ...from, 'x-api-key': RIGHT_KEY })).toBe(200);
      expect(await statusOf(from)).toBe(401);
    }

    expect(await statusOf({ ...from, 'x-api-key': RIGHT_KEY })).toBe(200);
  });

  it('never locks the admin out when the trusted header is missing', async () => {
    await failRepeatedly({ 'x-forwarded-for': '1.1.1.1', 'x-api-key': 'wrong' });

    expect(await statusOf({ 'x-forwarded-for': '1.1.1.1', 'x-api-key': RIGHT_KEY })).toBe(200);
  });
});

describe('warnIfAdminKeyIsShort', () => {
  afterEach(() => vi.restoreAllMocks());

  it('warns for a short key without printing it', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    warnIfAdminKeyIsShort('short-key');
    expect(warn).toHaveBeenCalledTimes(1);
    expect(String(warn.mock.calls[0][0])).not.toContain('short-key');
  });

  it('stays silent for a key of the recommended length', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    warnIfAdminKeyIsShort('k'.repeat(ADMIN_KEY_RECOMMENDED_LENGTH));
    expect(warn).not.toHaveBeenCalled();
  });
});
