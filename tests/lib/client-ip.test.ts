import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { Hono } from 'hono';
import {
  clientIp,
  reportTrustedHeaderOnce,
  resetTrustedHeaderReport,
  UNKNOWN_CLIENT_IP,
} from '../../src/lib/client-ip.js';

const app = new Hono();
app.get('/', (c) => {
  reportTrustedHeaderOnce(c);
  return c.text(clientIp(c));
});

async function seenAddress(headers: Record<string, string>): Promise<string> {
  return (await app.request('/', { headers })).text();
}

describe('clientIp', () => {
  beforeEach(() => vi.spyOn(console, 'warn').mockImplementation(() => {}));
  afterEach(() => vi.restoreAllMocks());

  it('returns the address set by the trusted proxy', async () => {
    expect(await seenAddress({ 'cf-connecting-ip': ' 203.0.113.7 ' })).toBe('203.0.113.7');
  });

  it('prefers the trusted header over X-Forwarded-For', async () => {
    expect(
      await seenAddress({ 'cf-connecting-ip': '203.0.113.7', 'x-forwarded-for': '1.1.1.1, 2.2.2.2' }),
    ).toBe('203.0.113.7');
  });

  it('falls back to the right-most X-Forwarded-For entry, which the nearest proxy appended', async () => {
    expect(await seenAddress({ 'x-forwarded-for': '1.1.1.1, 198.51.100.4' })).toBe('198.51.100.4');
    expect(await seenAddress({ 'x-forwarded-for': '198.51.100.4' })).toBe('198.51.100.4');
  });

  it.each([
    ['2001:db8:1:2:aaaa:bbbb:cccc:dddd', '2001:db8:1:2::/64'],
    ['2001:0DB8:0001:0002::1', '2001:db8:1:2::/64'],
    ['2001:db8::1', '2001:db8:0:0::/64'],
    ['::1', '0:0:0:0::/64'],
    ['2001:db8:1:3::1', '2001:db8:1:3::/64'],
    ['::ffff:203.0.113.7', '::ffff:203.0.113.7'],
  ])('treats an IPv6 /64 as one caller: %s', async (address, expected) => {
    expect(await seenAddress({ 'cf-connecting-ip': address })).toBe(expected);
    expect(await seenAddress({ 'x-forwarded-for': `1.1.1.1, ${address}` })).toBe(expected);
  });

  it('returns a shared value when no header gives an address', async () => {
    expect(await seenAddress({})).toBe(UNKNOWN_CLIENT_IP);
    expect(await seenAddress({ 'x-forwarded-for': ' , ' })).toBe(UNKNOWN_CLIENT_IP);
  });
});

describe('reportTrustedHeaderOnce', () => {
  let warn: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    resetTrustedHeaderReport();
    warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  });
  afterEach(() => vi.restoreAllMocks());

  it('logs once per process that the trusted header is present, without the address', async () => {
    await seenAddress({ 'cf-connecting-ip': '203.0.113.7' });
    await seenAddress({ 'cf-connecting-ip': '203.0.113.8' });

    expect(warn).toHaveBeenCalledTimes(1);
    expect(String(warn.mock.calls[0][0])).toContain('is present');
    expect(String(warn.mock.calls[0][0])).not.toContain('203.0.113');
  });

  it('logs that the trusted header is missing, without the fallback address', async () => {
    await seenAddress({ 'x-forwarded-for': '198.51.100.4' });

    expect(warn).toHaveBeenCalledTimes(1);
    expect(String(warn.mock.calls[0][0])).toContain('is missing');
    expect(String(warn.mock.calls[0][0])).not.toContain('198.51.100');
  });
});
