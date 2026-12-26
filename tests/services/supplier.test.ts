import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('../../src/lib/prisma.js', () => ({
  prisma: {
    supplier: {
      findMany: vi.fn(),
    },
    referral: {
      createMany: vi.fn(),
    },
  },
}));

import { prisma } from '../../src/lib/prisma.js';
import {
  lookupSuppliersByRegion,
  formatSupplierResponse,
  handleSupplierLookup,
} from '../../src/services/supplier.js';
import type { SupplierIntent } from '../../src/lib/intent.js';

const mockPrisma = vi.mocked(prisma);

const mockSuppliers = [
  {
    id: 'sup_1',
    name: 'Agri-Plus Kaolack',
    phoneNumber: '221771112233',
    products: ['semences arachide', 'engrais NPK'],
    isActive: true,
    stockStatus: 'IN_STOCK' as const,
    lastStockUpdate: new Date(),
    regionId: 'region_1',
    region: { name: 'Kaolack' },
    createdAt: new Date(),
    updatedAt: new Date(),
  },
  {
    id: 'sup_2',
    name: 'Sénégal Intrants',
    phoneNumber: '221774445566',
    products: ['pesticides', 'herbicides', 'fongicides'],
    isActive: true,
    stockStatus: 'IN_STOCK' as const,
    lastStockUpdate: null,
    regionId: 'region_1',
    region: { name: 'Kaolack' },
    createdAt: new Date(),
    updatedAt: new Date(),
  },
];

describe('supplier service', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('lookupSuppliersByRegion', () => {
    it('queries with correct params', async () => {
      mockPrisma.supplier.findMany.mockResolvedValueOnce(mockSuppliers as never);

      await lookupSuppliersByRegion('Kaolack');

      expect(mockPrisma.supplier.findMany).toHaveBeenCalledWith({
        where: {
          isActive: true,
          region: { name: { equals: 'Kaolack', mode: 'insensitive' } },
        },
        include: {
          region: { select: { name: true } },
        },
        orderBy: { name: 'asc' },
      });
    });

    it('returns supplier results', async () => {
      mockPrisma.supplier.findMany.mockResolvedValueOnce(mockSuppliers as never);

      const result = await lookupSuppliersByRegion('Kaolack');

      expect(result).toHaveLength(2);
      expect(result[0].name).toBe('Agri-Plus Kaolack');
    });

    it('returns empty array for unknown region', async () => {
      mockPrisma.supplier.findMany.mockResolvedValueOnce([] as never);

      const result = await lookupSuppliersByRegion('UnknownRegion');

      expect(result).toEqual([]);
    });

    it('filters by product when provided', async () => {
      mockPrisma.supplier.findMany.mockResolvedValueOnce(mockSuppliers as never);

      const result = await lookupSuppliersByRegion('Kaolack', ['semence']);

      expect(result).toHaveLength(1);
      expect(result[0].name).toBe('Agri-Plus Kaolack');
    });

    it('returns all suppliers when no product filter', async () => {
      mockPrisma.supplier.findMany.mockResolvedValueOnce(mockSuppliers as never);

      const result = await lookupSuppliersByRegion('Kaolack');

      expect(result).toHaveLength(2);
    });
  });

  describe('formatSupplierResponse', () => {
    it('formats numbered list', () => {
      const result = formatSupplierResponse(mockSuppliers, 'Kaolack');

      expect(result).toContain('Fournisseurs d\'intrants — Kaolack');
      expect(result).toContain('1. Agri-Plus Kaolack');
      expect(result).toContain('2. Sénégal Intrants');
    });

    it('includes formatted phone numbers', () => {
      const result = formatSupplierResponse(mockSuppliers, 'Kaolack');

      expect(result).toContain('Tél : +221 77 111 22 33');
      expect(result).toContain('Tél : +221 77 444 55 66');
    });

    it('includes product lists', () => {
      const result = formatSupplierResponse(mockSuppliers, 'Kaolack');

      expect(result).toContain('Produits : semences arachide, engrais NPK');
      expect(result).toContain('Produits : pesticides, herbicides, fongicides');
    });

    it('includes footer message', () => {
      const result = formatSupplierResponse(mockSuppliers, 'Kaolack');

      expect(result).toContain('Contactez-les directement par WhatsApp ou téléphone.');
    });

    it('handles single supplier', () => {
      const result = formatSupplierResponse([mockSuppliers[0]], 'Kaolack');

      expect(result).toContain('1. Agri-Plus Kaolack');
      expect(result).not.toContain('2.');
    });

    it('includes stock badge for IN_STOCK supplier', () => {
      const result = formatSupplierResponse(mockSuppliers, 'Kaolack');

      expect(result).toContain('En stock');
    });

    it('includes stock badge for LOW_STOCK supplier', () => {
      const lowStockSupplier = { ...mockSuppliers[0], stockStatus: 'LOW_STOCK' as const };
      const result = formatSupplierResponse([lowStockSupplier], 'Kaolack');

      expect(result).toContain('Stock limité');
    });

    it('includes stock badge for OUT_OF_STOCK supplier', () => {
      const oosSupplier = { ...mockSuppliers[0], stockStatus: 'OUT_OF_STOCK' as const };
      const result = formatSupplierResponse([oosSupplier], 'Kaolack');

      expect(result).toContain('Rupture de stock');
    });
  });

  describe('handleSupplierLookup', () => {
    const baseContext = {
      profileId: 'user_1',
      region: 'Kaolack',
      crops: ['arachide', 'mil'],
    };

    it('returns suppliers for region from intent', async () => {
      mockPrisma.supplier.findMany.mockResolvedValueOnce(mockSuppliers as never);
      mockPrisma.referral.createMany.mockResolvedValueOnce({ count: 2 } as never);
      const intent: SupplierIntent = { products: [], regions: ['Thiès'] };

      const result = await handleSupplierLookup(baseContext, intent);

      expect(mockPrisma.supplier.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            region: { name: { equals: 'Thiès', mode: 'insensitive' } },
          }),
        }),
      );
      expect(result).toContain('Fournisseurs d\'intrants');
    });

    it('uses user region as fallback', async () => {
      mockPrisma.supplier.findMany.mockResolvedValueOnce(mockSuppliers as never);
      mockPrisma.referral.createMany.mockResolvedValueOnce({ count: 2 } as never);
      const intent: SupplierIntent = { products: [], regions: [] };

      await handleSupplierLookup(baseContext, intent);

      expect(mockPrisma.supplier.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            region: { name: { equals: 'Kaolack', mode: 'insensitive' } },
          }),
        }),
      );
    });

    it('asks for region when none available', async () => {
      const noRegionContext = { profileId: 'user_1', crops: [] };
      const intent: SupplierIntent = { products: [], regions: [] };

      const result = await handleSupplierLookup(noRegionContext, intent);

      expect(result).toContain('Veuillez préciser votre région');
      expect(mockPrisma.supplier.findMany).not.toHaveBeenCalled();
    });

    it('returns no-supplier message when none found', async () => {
      mockPrisma.supplier.findMany.mockResolvedValueOnce([] as never);
      const intent: SupplierIntent = { products: ['semence'], regions: ['Matam'] };

      const result = await handleSupplierLookup(baseContext, intent);

      expect(result).toContain('Aucun fournisseur trouvé à Matam');
      expect(result).toContain('semence');
    });

    it('filters by product keywords', async () => {
      mockPrisma.supplier.findMany.mockResolvedValueOnce(mockSuppliers as never);
      mockPrisma.referral.createMany.mockResolvedValueOnce({ count: 1 } as never);
      const intent: SupplierIntent = { products: ['semence'], regions: [] };

      const result = await handleSupplierLookup(baseContext, intent);

      expect(result).toContain('Agri-Plus Kaolack');
      expect(result).not.toContain('Sénégal Intrants');
    });

    it('creates referral records', async () => {
      mockPrisma.supplier.findMany.mockResolvedValueOnce([mockSuppliers[0]] as never);
      mockPrisma.referral.createMany.mockResolvedValueOnce({ count: 1 } as never);
      const intent: SupplierIntent = { products: [], regions: [] };

      await handleSupplierLookup(baseContext, intent);

      expect(mockPrisma.referral.createMany).toHaveBeenCalledWith({
        data: [{ profileId: 'user_1', supplierId: 'sup_1' }],
      });
    });

    it('handles DB error gracefully', async () => {
      const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
      mockPrisma.supplier.findMany.mockRejectedValueOnce(new Error('DB error'));
      const intent: SupplierIntent = { products: [], regions: [] };

      const result = await handleSupplierLookup(baseContext, intent);

      expect(result).toContain('erreur');
      expect(result).toContain('réessayer');
      consoleSpy.mockRestore();
    });

    it('does not fail when referral tracking errors', async () => {
      const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
      mockPrisma.supplier.findMany.mockResolvedValueOnce([mockSuppliers[0]] as never);
      mockPrisma.referral.createMany.mockRejectedValueOnce(new Error('Referral DB error'));
      const intent: SupplierIntent = { products: [], regions: [] };

      const result = await handleSupplierLookup(baseContext, intent);

      expect(result).toContain('Fournisseurs d\'intrants');
      consoleSpy.mockRestore();
    });

    it('sorts IN_STOCK before LOW_STOCK and OUT_OF_STOCK', async () => {
      const mixedSuppliers = [
        { ...mockSuppliers[1], stockStatus: 'OUT_OF_STOCK' as const, name: 'Z-Out' },
        { ...mockSuppliers[0], stockStatus: 'IN_STOCK' as const, name: 'A-InStock' },
      ];
      mockPrisma.supplier.findMany.mockResolvedValueOnce(mixedSuppliers as never);
      mockPrisma.referral.createMany.mockResolvedValueOnce({ count: 2 } as never);
      const intent: SupplierIntent = { products: [], regions: [] };

      const result = await handleSupplierLookup(baseContext, intent);

      const inStockPos = result.indexOf('A-InStock');
      const outPos = result.indexOf('Z-Out');
      expect(inStockPos).toBeLessThan(outPos);
    });

    it('adds warning when all suppliers are out of stock', async () => {
      const oosSuppliers = mockSuppliers.map((s) => ({
        ...s,
        stockStatus: 'OUT_OF_STOCK' as const,
      }));
      mockPrisma.supplier.findMany.mockResolvedValueOnce(oosSuppliers as never);
      mockPrisma.referral.createMany.mockResolvedValueOnce({ count: 2 } as never);
      const intent: SupplierIntent = { products: [], regions: [] };

      const result = await handleSupplierLookup(baseContext, intent);

      expect(result).toContain('rupture de stock');
      expect(result).toContain('région voisine');
    });
  });
});
