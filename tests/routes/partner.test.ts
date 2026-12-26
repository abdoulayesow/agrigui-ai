import crypto from 'node:crypto';
import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('../../src/lib/prisma.js', () => ({
  prisma: {
    partner: {
      findFirst: vi.fn(),
      findMany: vi.fn(),
      findUnique: vi.fn(),
      create: vi.fn(),
    },
    supplier: {
      findUnique: vi.fn(),
      update: vi.fn(),
    },
  },
}));

vi.mock('../../src/lib/config.js', () => ({
  getConfig: () => ({ ADMIN_API_KEY: 'admin_secret_key' }),
}));

import { prisma } from '../../src/lib/prisma.js';
import { app } from '../../src/index.js';
import { clearPartnerKeyCache } from '../../src/services/partner-auth.js';

const mockPrisma = vi.mocked(prisma);

const PLAINTEXT_KEY = 'ab'.repeat(32);
const HASHED_KEY = crypto.createHash('sha256').update(PLAINTEXT_KEY).digest('hex');

describe('partner routes', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    clearPartnerKeyCache();
    mockPrisma.partner.findMany.mockResolvedValue([{ apiKey: HASHED_KEY }] as never);
  });

  describe('PATCH /partner/suppliers/:id/stock', () => {
    it('returns 401 when no x-api-key header', async () => {
      const res = await app.request('/partner/suppliers/sup_1/stock', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ stockStatus: 'LOW_STOCK' }),
      });

      expect(res.status).toBe(401);
      const body = await res.json();
      expect(body.error).toBe('Unauthorized');
    });

    const patchStock = (key: string, body = JSON.stringify({ stockStatus: 'LOW_STOCK' })) =>
      app.request('/partner/suppliers/sup_1/stock', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', 'x-api-key': key },
        body,
      });

    it('returns 401 for a malformed key without any query', async () => {
      const res = await patchStock('invalid-key');

      expect(res.status).toBe(401);
      expect(mockPrisma.partner.findMany).not.toHaveBeenCalled();
      expect(mockPrisma.partner.findFirst).not.toHaveBeenCalled();
    });

    it('answers many unknown keys with a single query', async () => {
      for (const digit of ['0', '1', '2', '3']) {
        expect((await patchStock(digit.repeat(64))).status).toBe(401);
      }

      expect(mockPrisma.partner.findMany).toHaveBeenCalledTimes(1);
      expect(mockPrisma.partner.findFirst).not.toHaveBeenCalled();
    });

    it('returns 401 at once for a partner deactivated after the cache was filled', async () => {
      mockPrisma.partner.findFirst.mockResolvedValueOnce(null);

      expect((await patchStock(PLAINTEXT_KEY)).status).toBe(401);
      expect(mockPrisma.partner.findFirst).toHaveBeenCalledWith({
        where: { apiKey: HASHED_KEY, isActive: true },
      });
    });

    it('accepts a partner registered after the cache was filled', async () => {
      expect((await patchStock('0'.repeat(64))).status).toBe(401); // fills the cache

      mockPrisma.supplier.findUnique.mockResolvedValueOnce({ id: 'sup_1' } as never);
      mockPrisma.partner.create.mockImplementationOnce((async ({ data }: { data: { apiKey: string } }) => {
        // A request landing during the insert refills the cache with the old list.
        await patchStock('1'.repeat(64));
        mockPrisma.partner.findMany.mockResolvedValue([{ apiKey: data.apiKey }] as never);
        return { id: 'partner_2', ...data, isActive: true };
      }) as never);
      const registered = await app.request('/admin/partners', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-api-key': 'admin_secret_key' },
        body: JSON.stringify({ supplierId: 'sup_1' }),
      });
      const { apiKey } = await registered.json();

      mockPrisma.partner.findFirst.mockResolvedValueOnce({ id: 'partner_2', supplierId: 'sup_1' } as never);
      mockPrisma.supplier.update.mockResolvedValueOnce({ id: 'sup_1' } as never);
      expect((await patchStock(apiKey)).status).toBe(200);
    });

    it('returns 400 for a body that is not JSON', async () => {
      mockPrisma.partner.findFirst.mockResolvedValueOnce({ id: 'partner_1', supplierId: 'sup_1' } as never);

      expect((await patchStock(PLAINTEXT_KEY, '{not json')).status).toBe(400);
    });

    it('returns 403 when partner does not own the supplier', async () => {
      mockPrisma.partner.findFirst.mockResolvedValueOnce({
        id: 'partner_1',
        supplierId: 'sup_OTHER',
        apiKey: HASHED_KEY,
        isActive: true,
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      const res = await app.request('/partner/suppliers/sup_1/stock', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': PLAINTEXT_KEY,
        },
        body: JSON.stringify({ stockStatus: 'LOW_STOCK' }),
      });

      expect(res.status).toBe(403);
      const body = await res.json();
      expect(body.error).toBe('Forbidden');
    });

    it('returns 400 for invalid stock status', async () => {
      mockPrisma.partner.findFirst.mockResolvedValueOnce({
        id: 'partner_1',
        supplierId: 'sup_1',
        apiKey: HASHED_KEY,
        isActive: true,
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      const res = await app.request('/partner/suppliers/sup_1/stock', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': PLAINTEXT_KEY,
        },
        body: JSON.stringify({ stockStatus: 'INVALID' }),
      });

      expect(res.status).toBe(400);
      const body = await res.json();
      expect(body.error).toBe('Invalid request');
    });

    it('returns 200 and updates stock status', async () => {
      mockPrisma.partner.findFirst.mockResolvedValueOnce({
        id: 'partner_1',
        supplierId: 'sup_1',
        apiKey: HASHED_KEY,
        isActive: true,
        createdAt: new Date(),
        updatedAt: new Date(),
      });
      mockPrisma.supplier.update.mockResolvedValueOnce({
        id: 'sup_1',
        name: 'Agri-Plus',
        stockStatus: 'LOW_STOCK',
        lastStockUpdate: new Date(),
      } as never);

      const res = await app.request('/partner/suppliers/sup_1/stock', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': PLAINTEXT_KEY,
        },
        body: JSON.stringify({ stockStatus: 'LOW_STOCK' }),
      });

      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.stockStatus).toBe('LOW_STOCK');
      expect(mockPrisma.supplier.update).toHaveBeenCalledWith({
        where: { id: 'sup_1' },
        data: {
          stockStatus: 'LOW_STOCK',
          lastStockUpdate: expect.any(Date),
        },
        select: { id: true, name: true, stockStatus: true, lastStockUpdate: true },
      });
    });

    it('returns 500 when prisma.supplier.update throws', async () => {
      const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
      mockPrisma.partner.findFirst.mockResolvedValueOnce({
        id: 'partner_1',
        supplierId: 'sup_1',
        apiKey: HASHED_KEY,
        isActive: true,
        createdAt: new Date(),
        updatedAt: new Date(),
      });
      mockPrisma.supplier.update.mockRejectedValueOnce(new Error('DB connection lost'));

      const res = await app.request('/partner/suppliers/sup_1/stock', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': PLAINTEXT_KEY,
        },
        body: JSON.stringify({ stockStatus: 'LOW_STOCK' }),
      });

      expect(res.status).toBe(500);
      const body = await res.json();
      expect(body.error).toBe('Internal server error');
      expect(consoleSpy).toHaveBeenCalledWith(
        'Partner stock update error:',
        expect.any(Error),
      );
      consoleSpy.mockRestore();
    });
  });
});
