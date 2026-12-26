import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('../../src/lib/prisma.js', () => ({
  prisma: {
    marketPrice: {
      findFirst: vi.fn(),
      findMany: vi.fn(),
    },
  },
}));

import { prisma } from '../../src/lib/prisma.js';
import {
  lookupPrice,
  lookupPricesMultiRegion,
  lookupPricesAllRegions,
  formatSinglePriceResponse,
  formatComparisonResponse,
  handleMarketPrice,
} from '../../src/services/market-price.js';
import type { MarketPriceContext } from '../../src/services/market-price.js';
import type { MarketPriceIntent } from '../../src/lib/intent.js';

const mockPrisma = vi.mocked(prisma);

const makePriceRecord = (
  crop: string,
  region: string,
  pricePerKg: number,
  opts?: { source?: string; recordedAt?: Date },
) => ({
  id: `price_${crop}_${region}`,
  cropId: `crop_${crop}`,
  regionId: `region_${region}`,
  pricePerKg,
  source: opts?.source ?? 'ARM',
  recordedAt: opts?.recordedAt ?? new Date('2026-02-20'),
  createdAt: new Date(),
  crop: { name: crop },
  region: { name: region },
});

const baseContext: MarketPriceContext = {
  region: 'Kaolack',
  crops: ['arachide', 'mil'],
};

describe('market-price service', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('lookupPrice', () => {
    it('queries Prisma with case-insensitive crop and region', async () => {
      mockPrisma.marketPrice.findFirst.mockResolvedValueOnce(null as never);

      await lookupPrice('tomate', 'Thiès');

      expect(mockPrisma.marketPrice.findFirst).toHaveBeenCalledWith({
        where: {
          crop: { name: { equals: 'tomate', mode: 'insensitive' } },
          region: { name: { equals: 'Thiès', mode: 'insensitive' } },
        },
        orderBy: { recordedAt: 'desc' },
        include: {
          crop: { select: { name: true } },
          region: { select: { name: true } },
        },
      });
    });

    it('scopes the region by country when a countryCode is given (H7)', async () => {
      mockPrisma.marketPrice.findFirst.mockResolvedValueOnce(null as never);

      await lookupPrice('riz', 'Kankan', 'GN');

      expect(mockPrisma.marketPrice.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            crop: { name: { equals: 'riz', mode: 'insensitive' } },
            region: { name: { equals: 'Kankan', mode: 'insensitive' }, countryId: 'GN' },
          },
        }),
      );
    });

    it('returns latest price record', async () => {
      const price = makePriceRecord('tomate', 'Thiès', 350);
      mockPrisma.marketPrice.findFirst.mockResolvedValueOnce(price as never);

      const result = await lookupPrice('tomate', 'Thiès');

      expect(result).not.toBeNull();
      expect(result!.pricePerKg).toBe(350);
    });

    it('returns null when no price exists', async () => {
      mockPrisma.marketPrice.findFirst.mockResolvedValueOnce(null as never);

      const result = await lookupPrice('coton', 'Dakar');

      expect(result).toBeNull();
    });
  });

  describe('lookupPricesMultiRegion', () => {
    it('queries Prisma with multiple regions', async () => {
      mockPrisma.marketPrice.findMany.mockResolvedValueOnce([] as never);

      await lookupPricesMultiRegion('riz', ['Kaolack', 'Thiès']);

      expect(mockPrisma.marketPrice.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            crop: { name: { equals: 'riz', mode: 'insensitive' } },
            region: { name: { in: ['Kaolack', 'Thiès'], mode: 'insensitive' } },
          },
        }),
      );
    });

    it('deduplicates by region keeping latest', async () => {
      const prices = [
        makePriceRecord('riz', 'Kaolack', 300, { recordedAt: new Date('2026-02-20') }),
        makePriceRecord('riz', 'Kaolack', 280, { recordedAt: new Date('2026-02-15') }),
        makePriceRecord('riz', 'Thiès', 320, { recordedAt: new Date('2026-02-20') }),
      ];
      mockPrisma.marketPrice.findMany.mockResolvedValueOnce(prices as never);

      const result = await lookupPricesMultiRegion('riz', ['Kaolack', 'Thiès']);

      expect(result).toHaveLength(2);
      const regions = result.map((r) => r.region.name);
      expect(regions).toContain('Kaolack');
      expect(regions).toContain('Thiès');
    });

    it('returns empty array when no prices found', async () => {
      mockPrisma.marketPrice.findMany.mockResolvedValueOnce([] as never);

      const result = await lookupPricesMultiRegion('coton', ['Dakar']);

      expect(result).toEqual([]);
    });
  });

  describe('lookupPricesAllRegions', () => {
    it('queries Prisma for crop across all regions', async () => {
      mockPrisma.marketPrice.findMany.mockResolvedValueOnce([] as never);

      await lookupPricesAllRegions('riz');

      expect(mockPrisma.marketPrice.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            crop: { name: { equals: 'riz', mode: 'insensitive' } },
          },
        }),
      );
    });

    it('deduplicates by region keeping latest', async () => {
      const prices = [
        makePriceRecord('riz', 'Kaolack', 300, { recordedAt: new Date('2026-02-20') }),
        makePriceRecord('riz', 'Kaolack', 280, { recordedAt: new Date('2026-02-15') }),
        makePriceRecord('riz', 'Thiès', 320),
        makePriceRecord('riz', 'Saint-Louis', 290),
      ];
      mockPrisma.marketPrice.findMany.mockResolvedValueOnce(prices as never);

      const result = await lookupPricesAllRegions('riz');

      expect(result).toHaveLength(3);
    });
  });

  describe('formatSinglePriceResponse', () => {
    it('formats price with crop, region, CFA/kg, and date', () => {
      const price = makePriceRecord('tomate', 'Thiès', 350);

      const result = formatSinglePriceResponse(price);

      expect(result).toContain('Tomate');
      expect(result).toContain('Thiès');
      expect(result).toContain('350');
      expect(result).toContain('/kg');
      expect(result).toContain('2026');
    });

    it('includes source when available', () => {
      const price = makePriceRecord('riz', 'Kaolack', 300, { source: 'ARM' });

      const result = formatSinglePriceResponse(price);

      expect(result).toContain('Source : ARM');
    });

    it('omits source line when null', () => {
      const price = makePriceRecord('riz', 'Kaolack', 300, { source: undefined });
      price.source = null;

      const result = formatSinglePriceResponse(price);

      expect(result).not.toContain('Source');
    });
  });

  describe('formatComparisonResponse', () => {
    it('sorts by price ascending', () => {
      const prices = [
        makePriceRecord('riz', 'Thiès', 350),
        makePriceRecord('riz', 'Kaolack', 280),
        makePriceRecord('riz', 'Saint-Louis', 300),
      ];

      const result = formatComparisonResponse('riz', prices);

      // Filter to region price lines (contain " : " and "/kg", exclude "Meilleur" and "Écart")
      const priceLines = result
        .split('\n')
        .filter((l) => l.includes(' : ') && l.includes('/kg') && !l.startsWith('Meilleur') && !l.startsWith('Écart'));
      expect(priceLines[0]).toContain('Kaolack');
      expect(priceLines[priceLines.length - 1]).toContain('Thiès');
    });

    it('shows best price and ecart', () => {
      const prices = [
        makePriceRecord('riz', 'Kaolack', 280),
        makePriceRecord('riz', 'Thiès', 350),
      ];

      const result = formatComparisonResponse('riz', prices);

      expect(result).toContain('Meilleur prix');
      expect(result).toContain('Kaolack');
      expect(result).toContain('Écart');
    });

    it('returns no-data message for empty prices', () => {
      const result = formatComparisonResponse('riz', []);

      expect(result).toContain('Aucun prix disponible');
    });

    it('capitalizes crop name', () => {
      const prices = [makePriceRecord('tomate', 'Thiès', 400)];

      const result = formatComparisonResponse('tomate', prices);

      expect(result).toContain('Tomate');
    });
  });

  describe('handleMarketPrice', () => {
    it('returns single price for crop + region', async () => {
      const price = makePriceRecord('tomate', 'Thiès', 350);
      mockPrisma.marketPrice.findFirst.mockResolvedValueOnce(price as never);

      const intent: MarketPriceIntent = {
        type: 'single_price',
        crops: ['tomate'],
        regions: ['Thiès'],
      };

      const result = (await handleMarketPrice(baseContext, intent)).text;

      expect(result).toContain('Tomate');
      expect(result).toContain('Thiès');
      expect(result).toContain('350');
    });

    it('uses user region when no region in intent', async () => {
      const price = makePriceRecord('arachide', 'Kaolack', 250);
      mockPrisma.marketPrice.findFirst.mockResolvedValueOnce(price as never);

      const intent: MarketPriceIntent = {
        type: 'single_price',
        crops: ['arachide'],
        regions: [],
      };

      const result = (await handleMarketPrice(baseContext, intent)).text;

      expect(result).toContain('Kaolack');
      expect(result).toContain('250');
    });

    it('asks for region when none available', async () => {
      const context: MarketPriceContext = { crops: [], region: undefined };
      const intent: MarketPriceIntent = {
        type: 'single_price',
        crops: ['riz'],
        regions: [],
      };

      const result = (await handleMarketPrice(context, intent)).text;

      expect(result).toContain('préciser la région');
    });

    it('suggests crops when no crop in intent', async () => {
      const intent: MarketPriceIntent = {
        type: 'single_price',
        crops: [],
        regions: [],
      };

      const result = (await handleMarketPrice(baseContext, intent)).text;

      expect(result).toContain('Quel produit');
      expect(result).toContain('Kaolack');
    });

    it('returns generic crop prompt when no region or crop', async () => {
      const context: MarketPriceContext = { crops: [], region: undefined };
      const intent: MarketPriceIntent = {
        type: 'single_price',
        crops: [],
        regions: [],
      };

      const result = (await handleMarketPrice(context, intent)).text;

      expect(result).toContain('Veuillez préciser la culture');
    });

    it('returns not-available message when price not found', async () => {
      mockPrisma.marketPrice.findFirst.mockResolvedValueOnce(null as never);

      const intent: MarketPriceIntent = {
        type: 'single_price',
        crops: ['coton'],
        regions: ['Dakar'],
      };

      const result = (await handleMarketPrice(baseContext, intent)).text;

      expect(result).toContain('Prix non disponible');
      expect(result).toContain('coton');
      expect(result).toContain('Dakar');
    });

    it('returns comparison for multiple regions', async () => {
      const prices = [
        makePriceRecord('riz', 'Kaolack', 280),
        makePriceRecord('riz', 'Thiès', 320),
      ];
      mockPrisma.marketPrice.findMany.mockResolvedValueOnce(prices as never);

      const intent: MarketPriceIntent = {
        type: 'comparison',
        crops: ['riz'],
        regions: ['Kaolack', 'Thiès'],
      };

      const result = (await handleMarketPrice(baseContext, intent)).text;

      expect(result).toContain('Comparaison');
      expect(result).toContain('Kaolack');
      expect(result).toContain('Thiès');
    });

    it('returns not-available for comparison with no results', async () => {
      mockPrisma.marketPrice.findMany.mockResolvedValueOnce([] as never);

      const intent: MarketPriceIntent = {
        type: 'comparison',
        crops: ['coton'],
        regions: ['Dakar', 'Thiès'],
      };

      const result = (await handleMarketPrice(baseContext, intent)).text;

      expect(result).toContain('Aucun prix disponible');
    });

    it('auto-expands comparison with 1 region to all available markets', async () => {
      const allPrices = [
        makePriceRecord('riz', 'Kaolack', 280),
        makePriceRecord('riz', 'Thiès', 320),
        makePriceRecord('riz', 'Saint-Louis', 300),
      ];
      mockPrisma.marketPrice.findMany.mockResolvedValueOnce(allPrices as never);

      const intent: MarketPriceIntent = {
        type: 'comparison',
        crops: ['riz'],
        regions: ['Kaolack'],
      };

      const result = (await handleMarketPrice(baseContext, intent)).text;

      expect(result).toContain('Comparaison');
      expect(result).toContain('Kaolack');
      expect(result).toContain('Thiès');
      expect(result).toContain('Saint-Louis');
    });

    it('auto-expands comparison with 0 regions + user default to all markets', async () => {
      const allPrices = [
        makePriceRecord('riz', 'Kaolack', 280),
        makePriceRecord('riz', 'Thiès', 320),
      ];
      mockPrisma.marketPrice.findMany.mockResolvedValueOnce(allPrices as never);

      const intent: MarketPriceIntent = {
        type: 'comparison',
        crops: ['riz'],
        regions: [],
      };

      const result = (await handleMarketPrice(baseContext, intent)).text;

      expect(result).toContain('Comparaison');
      expect(result).toContain('Kaolack');
      expect(result).toContain('Thiès');
    });

    it('falls back to single price when auto-expand finds only 1 region', async () => {
      const singlePrice = [makePriceRecord('riz', 'Kaolack', 280)];
      mockPrisma.marketPrice.findMany.mockResolvedValueOnce(singlePrice as never);

      const intent: MarketPriceIntent = {
        type: 'comparison',
        crops: ['riz'],
        regions: [],
      };

      const result = (await handleMarketPrice(baseContext, intent)).text;

      expect(result).toContain('Kaolack');
      expect(result).toContain('280');
      expect(result).not.toContain('Comparaison');
    });

    it('returns no-data message when auto-expand finds no prices', async () => {
      mockPrisma.marketPrice.findMany.mockResolvedValueOnce([] as never);

      const intent: MarketPriceIntent = {
        type: 'comparison',
        crops: ['coton'],
        regions: [],
      };

      const result = (await handleMarketPrice(baseContext, intent)).text;

      expect(result).toContain('Aucun prix disponible');
    });

    it('returns error message on database failure', async () => {
      vi.spyOn(console, 'error').mockImplementation(() => {});
      mockPrisma.marketPrice.findFirst.mockRejectedValueOnce(new Error('DB down'));

      const intent: MarketPriceIntent = {
        type: 'single_price',
        crops: ['riz'],
        regions: ['Kaolack'],
      };

      const result = (await handleMarketPrice(baseContext, intent)).text;

      expect(result).toContain('erreur est survenue');
      expect(result).toContain('prix');
    });
  });
});
