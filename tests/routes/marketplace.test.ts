import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('../../src/lib/prisma.js', () => ({
  prisma: {
    marketplaceBuyer: {
      findMany: vi.fn(),
    },
    auditLog: {
      create: vi.fn(),
    },
    crop: {
      findFirst: vi.fn(),
    },
    buyerContact: {
      create: vi.fn(),
    },
  },
}));

import { prisma } from '../../src/lib/prisma.js';
import { app } from '../../src/index.js';
import { isRateLimitReached, resetRateLimiter } from '../../src/lib/rate-limiter.js';
import { clearBuyerCache, resetClickAllowance } from '../../src/services/marketplace.js';
import { MARKETPLACE_GLOBAL_MAX_REQUESTS, MARKETPLACE_MAX_CLICKS_SAVED_PER_ADDRESS, RATE_LIMIT_MAX_MESSAGES } from '../../src/lib/constants.js';

const mockPrisma = vi.mocked(prisma);

beforeEach(() => {
  vi.resetAllMocks();
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  resetRateLimiter();
  clearBuyerCache();
  resetClickAllowance();
});

describe('GET /marketplace', () => {
  it('returns 400 when crop is missing', async () => {
    const res = await app.request('/marketplace?region=Kaolack');

    expect(res.status).toBe(400);
    const body = await res.text();
    expect(body).toContain('Lien invalide');
  });

  it('returns 400 when region is missing', async () => {
    const res = await app.request('/marketplace?crop=tomate');

    expect(res.status).toBe(400);
  });

  it('renders empty state when no buyers found', async () => {
    mockPrisma.marketplaceBuyer.findMany.mockResolvedValueOnce([] as never);

    const res = await app.request('/marketplace?crop=tomate&region=Kaolack');

    expect(res.status).toBe(200);
    const body = await res.text();
    expect(body).toContain('Nous construisons notre réseau');
    expect(body).toContain('Kaolack');
  });

  it('serves repeated views of any crop from one query, and writes nothing', async () => {
    mockPrisma.marketplaceBuyer.findMany.mockResolvedValue([] as never);

    for (const crop of ['tomate', 'riz', 'invented-crop', 'tomate']) {
      expect((await app.request(`/marketplace?crop=${crop}&region=Kaolack`)).status).toBe(200);
    }

    expect(mockPrisma.marketplaceBuyer.findMany).toHaveBeenCalledTimes(1);
    expect(mockPrisma.auditLog.create).not.toHaveBeenCalled();
  });

  it('still answers from the cache hours later', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    try {
      mockPrisma.marketplaceBuyer.findMany.mockResolvedValue([] as never);
      await app.request('/marketplace?crop=riz&region=Kaolack');
      vi.setSystemTime(Date.now() + 5 * 60 * 60 * 1000);
      await app.request('/marketplace?crop=riz&region=Kaolack');

      expect(mockPrisma.marketplaceBuyer.findMany).toHaveBeenCalledTimes(1);
    } finally {
      vi.useRealTimers();
    }
  });

  it('keeps a line break in the query from forging a server log line', async () => {
    mockPrisma.marketplaceBuyer.findMany.mockResolvedValue([] as never);

    await app.request('/marketplace?crop=riz%0A[admin]%20forged&region=Kaolack');

    const viewLine = vi.mocked(console.warn).mock.calls.map(String).find((l) => l.includes('[marketplace] view'));
    expect(viewLine).toBeDefined();
    expect(viewLine).not.toContain('\n');
  });

  it('renders buyer cards when buyers exist', async () => {
    const buyer = {
      id: 'buyer_1',
      name: 'Coopérative Diakhaye',
      kind: 'cooperative',
      regionId: 'reg_1',
      countryCode: 'SN',
      phoneNumber: '+221771234567',
      whatsappE164: '221771234567',
      note: 'Paiement le jour même',
      volumeMinKg: 200,
      paymentTerms: 'mobile money',
      isActive: true,
      createdAt: new Date(),
      updatedAt: new Date(),
      region: { id: 'reg_1', name: 'Kaolack', countryId: 'SN', createdAt: new Date(), updatedAt: new Date() },
      offerings: [
        {
          id: 'off_1',
          buyerId: 'buyer_1',
          cropId: 'crop_1',
          pricePerKg: 520,
          createdAt: new Date(),
          updatedAt: new Date(),
          crop: { id: 'crop_1', name: 'tomate', category: 'vegetable', createdAt: new Date(), updatedAt: new Date() },
        },
      ],
    };
    mockPrisma.marketplaceBuyer.findMany.mockResolvedValueOnce([buyer] as never);

    const res = await app.request('/marketplace?crop=tomate&region=Kaolack');

    expect(res.status).toBe(200);
    const body = await res.text();
    expect(body).toContain('Coopérative Diakhaye');
    expect(body).toContain('520');
    expect(body).toContain('Coopérative');
    expect(body).toContain('mobile money');
    expect(body).toContain('Paiement le jour même');
  });

  it('escapes buyer name to prevent HTML injection', async () => {
    const buyer = {
      id: 'buyer_x',
      name: '<script>alert(1)</script>',
      kind: 'wholesaler',
      regionId: 'reg_1',
      countryCode: 'SN',
      phoneNumber: '+221000000000',
      whatsappE164: '221000000000',
      note: null,
      volumeMinKg: null,
      paymentTerms: null,
      isActive: true,
      createdAt: new Date(),
      updatedAt: new Date(),
      region: { id: 'reg_1', name: 'Kaolack', countryId: 'SN', createdAt: new Date(), updatedAt: new Date() },
      offerings: [
        {
          id: 'off_1',
          buyerId: 'buyer_x',
          cropId: 'crop_1',
          pricePerKg: 400,
          createdAt: new Date(),
          updatedAt: new Date(),
          crop: { id: 'crop_1', name: 'tomate', category: 'vegetable', createdAt: new Date(), updatedAt: new Date() },
        },
      ],
    };
    mockPrisma.marketplaceBuyer.findMany.mockResolvedValueOnce([buyer] as never);

    const res = await app.request('/marketplace?crop=tomate&region=Kaolack');
    const body = await res.text();

    expect(body).not.toContain('<script>alert(1)</script>');
    expect(body).toContain('&lt;script&gt;');
  });
});

describe('GET /marketplace with HTML in the query', () => {
  const PAYLOAD = '</title><meta http-equiv="refresh" content="0;url=https://evil.example"><b>x</b>';

  beforeEach(() => {
    mockPrisma.marketplaceBuyer.findMany.mockResolvedValue([] as never);
  });

  it.each(['crop', 'region'])('escapes %s everywhere, the page title included', async (param) => {
    const query = new URLSearchParams({ crop: 'riz', region: 'Kindia', [param]: PAYLOAD });

    const body = await (await app.request(`/marketplace?${query}`)).text();

    expect(body).not.toContain('<meta http-equiv="refresh"');
    expect(body).not.toContain('<b>x</b>');
    expect(body.match(/<\/title>/g)).toHaveLength(1);
    expect(body).toMatch(/<title>[^<]*&lt;\/title&gt;[^<]*<\/title>/);
  });
});

describe('GET /marketplace/contact/:buyerId', () => {
  const CONTACT_URL = '/marketplace/contact/buyer_1?crop=tomate&region=Kaolack&u=caller-supplied';

  beforeEach(() => {
    mockPrisma.marketplaceBuyer.findMany.mockResolvedValue([
      { id: 'buyer_1', whatsappE164: '221771234567' },
    ] as never);
  });

  it('returns 404 for unknown buyers, with one query for all of them and no write', async () => {
    for (const id of ['nonexistent', 'other', 'third']) {
      expect((await app.request(`/marketplace/contact/${id}?crop=tomate&region=Kaolack`)).status).toBe(404);
    }

    expect(mockPrisma.marketplaceBuyer.findMany).toHaveBeenCalledTimes(1);
    expect(mockPrisma.auditLog.create).not.toHaveBeenCalled();
    expect(mockPrisma.buyerContact.create).not.toHaveBeenCalled();
  });

  it.each(['crop', 'region'])('returns 400 when %s is too long, without a query', async (param) => {
    const res = await app.request(`/marketplace/contact/buyer_1?${param}=${'x'.repeat(200)}`);

    expect(res.status).toBe(400);
    expect(mockPrisma.marketplaceBuyer.findMany).not.toHaveBeenCalled();
  });

  it('redirects to wa.me with prefilled message when buyer exists', async () => {
    const res = await app.request(CONTACT_URL);

    expect(res.status).toBe(302);
    const location = res.headers.get('location');
    expect(location).toMatch(/^https:\/\/wa\.me\/221771234567\?text=/);
    expect(decodeURIComponent(location!)).toContain('tomate');
    expect(decodeURIComponent(location!)).toContain('Kaolack');
  });

  it('counts saved clicks per client address', async () => {
    const clickFrom = (ip: string) => app.request(CONTACT_URL, { headers: { 'cf-connecting-ip': ip } });

    for (let i = 0; i < MARKETPLACE_MAX_CLICKS_SAVED_PER_ADDRESS + 1; i++) {
      expect((await clickFrom('9.9.9.9')).status).toBe(302);
    }
    await clickFrom('8.8.8.8');

    await vi.waitFor(() =>
      expect(mockPrisma.buyerContact.create).toHaveBeenCalledTimes(MARKETPLACE_MAX_CLICKS_SAVED_PER_ADDRESS + 1),
    );
  });

  it('logs a marketplace.contact_click audit event', async () => {
    await app.request(CONTACT_URL);

    await vi.waitFor(() =>
      expect(mockPrisma.auditLog.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            action: 'marketplace.contact_click',
            targetPhone: 'anonymous',
            metadata: expect.objectContaining({ buyerId: 'buyer_1', cropName: 'tomate' }),
          }),
        }),
      ),
    );
  });
});

describe('marketplace rate limiting', () => {
  const URL = '/marketplace?crop=tomate&region=Kaolack';
  const fromAddress = (ip: string, extra: Record<string, string> = {}) => ({
    headers: { 'cf-connecting-ip': ip, ...extra },
  });

  beforeEach(() => {
    mockPrisma.marketplaceBuyer.findMany.mockResolvedValue([] as never);
  });

  async function useUpAddressAllowance(ip: string, extra: Record<string, string> = {}) {
    for (let i = 0; i < RATE_LIMIT_MAX_MESSAGES; i++) {
      const ok = await app.request(URL, fromAddress(ip, extra));
      expect(ok.status).toBe(200);
    }
  }

  it('returns 429 once an address exceeds the request limit, without hitting the DB', async () => {
    await useUpAddressAllowance('9.9.9.9');
    clearBuyerCache();
    const dbCallsBefore = mockPrisma.marketplaceBuyer.findMany.mock.calls.length;

    const limited = await app.request(URL, fromAddress('9.9.9.9'));

    expect(limited.status).toBe(429);
    // The rejected request must not perform any DB work.
    expect(mockPrisma.marketplaceBuyer.findMany.mock.calls.length).toBe(dbCallsBefore);
  });

  it('ignores X-Forwarded-For, which the caller controls', async () => {
    await useUpAddressAllowance('9.9.9.9', { 'x-forwarded-for': '1.1.1.1' });

    const spoofed = await app.request(URL, fromAddress('9.9.9.9', { 'x-forwarded-for': '2.2.2.2' }));

    expect(spoofed.status).toBe(429);
  });

  it('returns 429 once all addresses together exceed the global limit', async () => {
    const addressesNeeded = MARKETPLACE_GLOBAL_MAX_REQUESTS / RATE_LIMIT_MAX_MESSAGES;
    for (let n = 0; n < addressesNeeded; n++) {
      await useUpAddressAllowance(`10.0.0.${n}`);
    }

    const fresh = await app.request(URL, fromAddress('10.0.1.1'));

    expect(fresh.status).toBe(429);
  });

  it('does not let a blocked address use up the global allowance', async () => {
    await useUpAddressAllowance('9.9.9.9');
    for (let i = 0; i < MARKETPLACE_GLOBAL_MAX_REQUESTS; i++) {
      await app.request(URL, fromAddress('9.9.9.9'));
    }

    const other = await app.request(URL, fromAddress('8.8.8.8'));

    expect(other.status).toBe(200);
  });

  it('does not let a globally refused request use up the caller\'s own allowance', async () => {
    for (let n = 0; n < MARKETPLACE_GLOBAL_MAX_REQUESTS / RATE_LIMIT_MAX_MESSAGES; n++) {
      await useUpAddressAllowance(`10.0.0.${n}`);
    }
    for (let i = 0; i < RATE_LIMIT_MAX_MESSAGES; i++) {
      expect((await app.request(URL, fromAddress('8.8.8.8'))).status).toBe(429);
    }

    expect(isRateLimitReached('ip:8.8.8.8')).toBe(false);
  });

  it('falls back to the right-most X-Forwarded-For entry without the trusted header', async () => {
    const viaProxy = (spoofed: string) => ({ headers: { 'x-forwarded-for': `${spoofed}, 198.51.100.4` } });
    for (let i = 0; i < RATE_LIMIT_MAX_MESSAGES; i++) {
      expect((await app.request(URL, viaProxy(`1.1.1.${i}`))).status).toBe(200);
    }

    expect((await app.request(URL, viaProxy('2.2.2.2'))).status).toBe(429);
  });
});
