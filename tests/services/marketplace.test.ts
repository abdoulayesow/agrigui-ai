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

vi.mock('../../src/lib/config.js', () => ({
  getConfig: vi.fn(() => ({ PUBLIC_APP_URL: 'https://agrigui.improve-so.app' })),
}));

import { MARKETPLACE_MAX_CLICKS_SAVED_PER_ADDRESS, MARKETPLACE_MAX_CLICKS_SAVED_PER_DAY } from '../../src/lib/constants.js';
import { prisma } from '../../src/lib/prisma.js';
import {
  listBuyers,
  clearBuyerCache,
  findActiveBuyer,
  logMarketplaceView,
  resetClickAllowance,
  logMarketplaceContactClick,
  buildMarketplaceUrl,
  shouldOfferMarketplace,
} from '../../src/services/marketplace.js';

const mockPrisma = vi.mocked(prisma);

describe('marketplace service', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    clearBuyerCache();
    resetClickAllowance();
  });

  describe('listBuyers', () => {
    const buyer = (id: string, countryCode: string, region: string, crops: string[]) => ({
      id,
      countryCode,
      region: { name: region },
      offerings: crops.map((name) => ({ crop: { name } })),
    });

    beforeEach(() => {
      mockPrisma.marketplaceBuyer.findMany.mockResolvedValue([
        buyer('match', 'SN', 'Thiès', ['tomate', 'riz']),
        buyer('other-crop', 'SN', 'Thiès', ['riz']),
        buyer('other-region', 'SN', 'Dakar', ['tomate']),
        buyer('other-country', 'GN', 'Thiès', ['tomate']),
      ] as never);
    });

    it('reads active buyers only', async () => {
      await listBuyers('tomate', 'Thiès', 'SN');

      expect(mockPrisma.marketplaceBuyer.findMany).toHaveBeenCalledWith({
        where: { isActive: true },
        include: { region: true, offerings: { include: { crop: true } } },
        orderBy: [{ createdAt: 'desc' }],
      });
    });

    it('matches crop, region and country, and keeps only the offerings for the crop', async () => {
      const result = await listBuyers('tomate', 'Thiès', 'SN');

      expect(result.map((b) => b.id)).toEqual(['match']);
      expect(result[0].offerings.map((o) => o.crop.name)).toEqual(['tomate']);
    });

    it.each(['THIÈS', 'thiès', 'Thie\u0300s'])('matches the region written as %s', async (region) => {
      expect((await listBuyers('Tomate', region, 'SN')).map((b) => b.id)).toEqual(['match']);
    });

    it('does not change the cached buyers when it narrows their offerings', async () => {
      await listBuyers('tomate', 'Thiès', 'SN');

      expect((await listBuyers('riz', 'Thiès', 'SN')).map((b) => b.id)).toEqual(['match', 'other-crop']);
      expect((await findActiveBuyer('match'))?.offerings).toHaveLength(2);
      expect(mockPrisma.marketplaceBuyer.findMany).toHaveBeenCalledTimes(1);
    });

    it('returns empty array when no buyers match', async () => {
      expect(await listBuyers('coton', 'Dakar', 'SN')).toEqual([]);
    });
  });

  describe('logMarketplaceView', () => {
    it('logs to the server only', () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});

      logMarketplaceView('tomate', 'Kaolack', 'SN');

      expect(warn).toHaveBeenCalledTimes(1);
      logMarketplaceView('tomate\u0085\u2028[admin] forged', undefined, undefined);
      expect(warn.mock.calls[1][0]).not.toMatch(/[\u0080-\u009f\u2028]/);
      expect(mockPrisma.auditLog.create).not.toHaveBeenCalled();
      warn.mockRestore();
    });
  });

  describe('logMarketplaceContactClick', () => {
    it('stops all database work after the daily allowance, and starts again the next day', async () => {
      vi.useFakeTimers({ now: new Date('2026-12-25T10:00:00Z') });
      try {
        const click = (address: string) => logMarketplaceContactClick(address, 'buyer_1', 'tomate', 'Kaolack');
        for (let i = 0; i < MARKETPLACE_MAX_CLICKS_SAVED_PER_DAY + 5; i++) await click(`10.0.0.${i}`);

        expect(mockPrisma.buyerContact.create).toHaveBeenCalledTimes(MARKETPLACE_MAX_CLICKS_SAVED_PER_DAY);
        expect(mockPrisma.auditLog.create).toHaveBeenCalledTimes(MARKETPLACE_MAX_CLICKS_SAVED_PER_DAY);
        expect(mockPrisma.crop.findFirst).toHaveBeenCalledTimes(MARKETPLACE_MAX_CLICKS_SAVED_PER_DAY);

        vi.setSystemTime(new Date('2026-12-26T00:00:01Z'));
        await click('10.0.0.1');
        expect(mockPrisma.buyerContact.create).toHaveBeenCalledTimes(MARKETPLACE_MAX_CLICKS_SAVED_PER_DAY + 1);
      } finally {
        vi.useRealTimers();
      }
    });

    it('saves only a few clicks per address, so one caller cannot use up the day', async () => {
      for (let i = 0; i < MARKETPLACE_MAX_CLICKS_SAVED_PER_DAY; i++) {
        await logMarketplaceContactClick('9.9.9.9', 'buyer_1', 'tomate', 'Kaolack');
      }
      expect(mockPrisma.buyerContact.create).toHaveBeenCalledTimes(MARKETPLACE_MAX_CLICKS_SAVED_PER_ADDRESS);

      await logMarketplaceContactClick('8.8.8.8', 'buyer_1', 'tomate', 'Kaolack');
      expect(mockPrisma.buyerContact.create).toHaveBeenCalledTimes(MARKETPLACE_MAX_CLICKS_SAVED_PER_ADDRESS + 1);
    });

    it('writes audit log with buyer id and crop metadata', async () => {
      mockPrisma.crop.findFirst.mockResolvedValueOnce({ id: 'crop_tomate' } as never);

      await logMarketplaceContactClick('9.9.9.9', 'buyer_123', 'tomate', 'Kaolack');

      expect(mockPrisma.auditLog.create).toHaveBeenCalledWith({
        data: {
          action: 'marketplace.contact_click',
          targetPhone: 'anonymous',
          metadata: { buyerId: 'buyer_123', cropName: 'tomate', region: 'Kaolack' },
        },
      });
    });

    it('records a structured BuyerContact with the resolved crop', async () => {
      mockPrisma.crop.findFirst.mockResolvedValueOnce({ id: 'crop_tomate' } as never);

      await logMarketplaceContactClick('9.9.9.9', 'buyer_123', 'tomate', 'Kaolack');

      expect(mockPrisma.buyerContact.create).toHaveBeenCalledWith({
        data: {
          buyerId: 'buyer_123',
          cropId: 'crop_tomate',
          regionName: 'Kaolack',
        },
      });
    });

    it('never stores the client address, and leaves an unknown crop null', async () => {
      mockPrisma.crop.findFirst.mockResolvedValueOnce(null as never);

      await logMarketplaceContactClick('9.9.9.9', 'buyer_9', 'mil', 'Thiès');

      const written = JSON.stringify([
        mockPrisma.buyerContact.create.mock.calls,
        mockPrisma.auditLog.create.mock.calls,
      ]);
      expect(written).not.toContain('9.9.9.9');
      expect(mockPrisma.buyerContact.create.mock.calls[0][0].data.cropId).toBeNull();
    });

    it('leaves cropId null when no crop name is provided', async () => {
      await logMarketplaceContactClick('9.9.9.9', 'buyer_1', '', 'Kaolack');

      expect(mockPrisma.crop.findFirst).not.toHaveBeenCalled();
      expect(mockPrisma.buyerContact.create).toHaveBeenCalledWith({
        data: expect.objectContaining({ cropId: null }),
      });
    });
  });

  describe('buildMarketplaceUrl', () => {
    it('builds URL with encoded query params', () => {
      const url = buildMarketplaceUrl('tomate', 'Kaolack', 'GN');

      expect(url).toBe('https://agrigui.improve-so.app/marketplace?crop=tomate&region=Kaolack&country=GN');
    });

    it('encodes special characters in region name', () => {
      const url = buildMarketplaceUrl('riz', 'Saint-Louis', 'GN');

      expect(url).toContain('region=Saint-Louis');
    });

    it('encodes accented characters', () => {
      const url = buildMarketplaceUrl('arachide', 'Thiès', 'GN');

      expect(url).toMatch(/region=Thi%C3%A8s/);
    });
  });

  describe('shouldOfferMarketplace', () => {
    it('returns true for recent prices (within 30 days)', () => {
      const recent = new Date(Date.now() - 10 * 24 * 60 * 60 * 1000);

      expect(shouldOfferMarketplace(recent)).toBe(true);
    });

    it('returns true exactly at the 30-day boundary', () => {
      const boundary = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000 + 1000);

      expect(shouldOfferMarketplace(boundary)).toBe(true);
    });

    it('returns false for stale prices (older than 30 days)', () => {
      const stale = new Date(Date.now() - 45 * 24 * 60 * 60 * 1000);

      expect(shouldOfferMarketplace(stale)).toBe(false);
    });
  });
});
