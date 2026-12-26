import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { resetConfigCache } from '../../src/lib/config.js';

vi.mock('../../src/lib/prisma.js', () => ({
  prisma: {
    supplier: {
      findUnique: vi.fn(),
    },
    partner: {
      findUnique: vi.fn(),
      create: vi.fn(),
    },
    referral: {
      findMany: vi.fn(),
    },
    region: {
      findFirst: vi.fn(),
      findMany: vi.fn(),
    },
    crop: {
      findFirst: vi.fn(),
      findMany: vi.fn(),
    },
    marketPrice: {
      create: vi.fn(),
      findMany: vi.fn(),
    },
    diagnosisEvent: {
      count: vi.fn(),
      groupBy: vi.fn(),
    },
    allowedPhone: {
      findUnique: vi.fn(),
      findMany: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      count: vi.fn(),
    },
    accessRequest: {
      findUnique: vi.fn(),
      findMany: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      count: vi.fn(),
    },
    auditLog: {
      create: vi.fn().mockResolvedValue({}),
      findMany: vi.fn(),
      count: vi.fn(),
    },
  },
}));

vi.mock('../../src/services/conversation.js', () => ({
  routeMessage: vi.fn(),
}));

// Approve/deny notify the applicant over WhatsApp — never hit Meta's API from tests.
vi.mock('../../src/services/whatsapp.js', () => ({
  sendMessage: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('../../src/services/user-data.js', () => ({
  hasDataToReset: vi.fn(),
  resetUserData: vi.fn(),
  eraseProfile: vi.fn(),
}));

import { prisma } from '../../src/lib/prisma.js';
import { clearActiveNumberCache, mayUseDatabase } from '../../src/services/authorization.js';
import { hasDataToReset, resetUserData } from '../../src/services/user-data.js';
import { sendMessage } from '../../src/services/whatsapp.js';
import { app } from '../../src/index.js';

const mockPrisma = vi.mocked(prisma);

const TEST_ENV = {
  DATABASE_URL: 'postgresql://localhost/test',
  WHATSAPP_TOKEN: 'test_wa_token',
  WHATSAPP_VERIFY_TOKEN: 'my_verify_token',
  WHATSAPP_PHONE_NUMBER_ID: '999888777',
  CLAUDE_API_KEY: 'sk-ant-test',
  ADMIN_API_KEY: 'admin_secret_key',
  WHATSAPP_APP_SECRET: 'test_app_secret',
};

const ADMIN_HEADERS = {
  'Content-Type': 'application/json',
  'x-api-key': 'admin_secret_key',
};

describe('admin routes', () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    resetConfigCache();
    process.env = { ...originalEnv, ...TEST_ENV };
    vi.clearAllMocks();
  });

  afterEach(() => {
    process.env = { ...originalEnv };
    resetConfigCache();
  });

  describe('authentication', () => {
    it('returns 401 without API key', async () => {
      const res = await app.request('/admin/partners', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      });

      expect(res.status).toBe(401);
      const body = await res.json();
      expect(body.error).toBe('Unauthorized');
    });

    it('returns 401 with wrong API key', async () => {
      const res = await app.request('/admin/partners', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-api-key': 'wrong_key' },
        body: JSON.stringify({}),
      });

      expect(res.status).toBe(401);
    });
  });

  it('answers 400 to a body that is not JSON', async () => {
    const res = await app.request('/admin/partners', { method: 'POST', headers: ADMIN_HEADERS, body: '{nope' });

    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error: 'Invalid JSON' });
  });

  describe('POST /admin/partners', () => {
    it('registers a new partner', async () => {
      const supplier = {
        id: 'sup_1',
        name: 'Agri-Plus',
        phoneNumber: '221771112233',
        regionId: 'region_1',
        products: ['engrais'],
        isActive: true,
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      mockPrisma.supplier.findUnique.mockResolvedValueOnce(supplier as never);
      mockPrisma.partner.findUnique.mockResolvedValueOnce(null as never);
      mockPrisma.partner.create.mockResolvedValueOnce({
        id: 'partner_1',
        supplierId: 'sup_1',
        apiKey: 'partner_api_key_12345678',
        isActive: true,
        createdAt: new Date(),
        updatedAt: new Date(),
      } as never);

      const res = await app.request('/admin/partners', {
        method: 'POST',
        headers: ADMIN_HEADERS,
        body: JSON.stringify({
          supplierId: 'sup_1',
        }),
      });

      expect(res.status).toBe(201);
      const body = await res.json();
      expect(body.id).toBe('partner_1');
      expect(body.supplierId).toBe('sup_1');
      expect(body.apiKey).toEqual(expect.any(String));
      expect(body.isActive).toBe(true);
    });

    it('returns 400 for invalid body', async () => {
      const res = await app.request('/admin/partners', {
        method: 'POST',
        headers: ADMIN_HEADERS,
        body: JSON.stringify({ supplierId: '' }),
      });

      expect(res.status).toBe(400);
      const body = await res.json();
      expect(body.error).toBe('Invalid request');
    });

    it('returns 404 when supplier not found', async () => {
      mockPrisma.supplier.findUnique.mockResolvedValueOnce(null as never);

      const res = await app.request('/admin/partners', {
        method: 'POST',
        headers: ADMIN_HEADERS,
        body: JSON.stringify({
          supplierId: 'sup_nonexistent',
        }),
      });

      expect(res.status).toBe(404);
      const body = await res.json();
      expect(body.error).toBe('Supplier not found');
    });

    it('returns 409 when partner already exists', async () => {
      mockPrisma.supplier.findUnique.mockResolvedValueOnce({ id: 'sup_1' } as never);
      mockPrisma.partner.findUnique.mockResolvedValueOnce({
        id: 'partner_existing',
        supplierId: 'sup_1',
      } as never);

      const res = await app.request('/admin/partners', {
        method: 'POST',
        headers: ADMIN_HEADERS,
        body: JSON.stringify({
          supplierId: 'sup_1',
        }),
      });

      expect(res.status).toBe(409);
      const body = await res.json();
      expect(body.error).toContain('already registered');
    });
  });

  describe('GET /admin/referrals/:supplierId', () => {
    it('returns referral report', async () => {
      mockPrisma.supplier.findUnique.mockResolvedValueOnce({
        id: 'sup_1',
        name: 'Agri-Plus',
        regionId: 'region_1',
        partner: { id: 'partner_1' },
      } as never);
      mockPrisma.referral.findMany.mockResolvedValueOnce([
        { id: 'ref_1', profileId: 'prof_1', supplierId: 'sup_1', cropId: 'crop_1', crop: { name: 'riz' }, createdAt: new Date() },
        { id: 'ref_2', profileId: 'prof_2', supplierId: 'sup_1', cropId: 'crop_1', crop: { name: 'riz' }, createdAt: new Date() },
        { id: 'ref_3', profileId: 'prof_1', supplierId: 'sup_1', cropId: null, crop: null, createdAt: new Date() },
      ] as never);

      const res = await app.request('/admin/referrals/sup_1', {
        headers: { 'x-api-key': 'admin_secret_key' },
      });

      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.totalReferrals).toBe(3);
      expect(body.uniqueUsers).toBe(2);
      expect(body.cropBreakdown).toEqual({ 'riz': 2, 'non spécifié': 1 });
      expect(body.isPartner).toBe(true);
    });

    it('returns 404 for unknown supplier', async () => {
      mockPrisma.supplier.findUnique.mockResolvedValueOnce(null as never);

      const res = await app.request('/admin/referrals/sup_nonexistent', {
        headers: { 'x-api-key': 'admin_secret_key' },
      });

      expect(res.status).toBe(404);
    });

    it('filters by date range', async () => {
      mockPrisma.supplier.findUnique.mockResolvedValueOnce({
        id: 'sup_1',
        name: 'Agri-Plus',
        regionId: 'region_1',
        partner: null,
      } as never);
      mockPrisma.referral.findMany.mockResolvedValueOnce([] as never);

      const res = await app.request(
        '/admin/referrals/sup_1?from=2026-01-01&to=2026-02-01',
        { headers: { 'x-api-key': 'admin_secret_key' } },
      );

      expect(res.status).toBe(200);
      expect(mockPrisma.referral.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            supplierId: 'sup_1',
            createdAt: expect.objectContaining({
              gte: expect.any(Date),
              lte: expect.any(Date),
            }),
          }),
        }),
      );
    });

    it('returns isPartner false when no partner', async () => {
      mockPrisma.supplier.findUnique.mockResolvedValueOnce({
        id: 'sup_1',
        name: 'Agri-Plus',
        regionId: 'region_1',
        partner: null,
      } as never);
      mockPrisma.referral.findMany.mockResolvedValueOnce([] as never);

      const res = await app.request('/admin/referrals/sup_1', {
        headers: { 'x-api-key': 'admin_secret_key' },
      });

      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.isPartner).toBe(false);
    });
  });

  describe('POST /admin/market-prices', () => {
    const validBody = {
      countryCode: 'SN',
      region: 'Dakar',
      cropName: 'tomate',
      pricePerKg: 350,
      source: 'Marché Sandaga',
    };

    const mockRegion = { id: 'region_dakar', name: 'Dakar', countryId: 'SN' };
    const mockCrop = { id: 'crop_tomate', name: 'tomate', category: 'vegetable' };
    const mockCreated = {
      id: 'price_1',
      cropId: 'crop_tomate',
      regionId: 'region_dakar',
      pricePerKg: 350,
      source: 'Marché Sandaga',
      recordedAt: new Date('2026-03-03T08:00:00Z'),
      createdAt: new Date('2026-03-03T08:00:00Z'),
    };

    it('creates a market price and returns 201', async () => {
      mockPrisma.region.findFirst.mockResolvedValueOnce(mockRegion as never);
      mockPrisma.crop.findFirst.mockResolvedValueOnce(mockCrop as never);
      mockPrisma.marketPrice.create.mockResolvedValueOnce(mockCreated as never);

      const res = await app.request('/admin/market-prices', {
        method: 'POST',
        headers: ADMIN_HEADERS,
        body: JSON.stringify(validBody),
      });

      expect(res.status).toBe(201);
      const body = await res.json();
      expect(body.id).toBe('price_1');
      expect(body.cropName).toBe('tomate');
      expect(body.regionName).toBe('Dakar');
      expect(body.pricePerKg).toBe(350);
    });

    it('returns 400 for invalid body', async () => {
      const res = await app.request('/admin/market-prices', {
        method: 'POST',
        headers: ADMIN_HEADERS,
        body: JSON.stringify({ countryCode: 'SN' }),
      });

      expect(res.status).toBe(400);
      const body = await res.json();
      expect(body.error).toBe('Invalid request');
    });

    it('returns 404 when region not found', async () => {
      mockPrisma.region.findFirst.mockResolvedValueOnce(null as never);

      const res = await app.request('/admin/market-prices', {
        method: 'POST',
        headers: ADMIN_HEADERS,
        body: JSON.stringify(validBody),
      });

      expect(res.status).toBe(404);
      const body = await res.json();
      expect(body.error).toBe('Region not found');
    });

    it('returns 404 when crop not found', async () => {
      mockPrisma.region.findFirst.mockResolvedValueOnce(mockRegion as never);
      mockPrisma.crop.findFirst.mockResolvedValueOnce(null as never);

      const res = await app.request('/admin/market-prices', {
        method: 'POST',
        headers: ADMIN_HEADERS,
        body: JSON.stringify(validBody),
      });

      expect(res.status).toBe(404);
      const body = await res.json();
      expect(body.error).toBe('Crop not found');
    });

    it('defaults recordedAt to now when omitted', async () => {
      mockPrisma.region.findFirst.mockResolvedValueOnce(mockRegion as never);
      mockPrisma.crop.findFirst.mockResolvedValueOnce(mockCrop as never);
      mockPrisma.marketPrice.create.mockResolvedValueOnce(mockCreated as never);

      const bodyWithoutDate = { countryCode: 'SN', region: 'Dakar', cropName: 'tomate', pricePerKg: 350 };
      const res = await app.request('/admin/market-prices', {
        method: 'POST',
        headers: ADMIN_HEADERS,
        body: JSON.stringify(bodyWithoutDate),
      });

      expect(res.status).toBe(201);
      expect(mockPrisma.marketPrice.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            recordedAt: expect.any(Date),
          }),
        }),
      );
    });

    it('accepts optional source field', async () => {
      mockPrisma.region.findFirst.mockResolvedValueOnce(mockRegion as never);
      mockPrisma.crop.findFirst.mockResolvedValueOnce(mockCrop as never);
      mockPrisma.marketPrice.create.mockResolvedValueOnce({ ...mockCreated, source: null } as never);

      const bodyWithoutSource = { countryCode: 'SN', region: 'Dakar', cropName: 'tomate', pricePerKg: 350 };
      const res = await app.request('/admin/market-prices', {
        method: 'POST',
        headers: ADMIN_HEADERS,
        body: JSON.stringify(bodyWithoutSource),
      });

      expect(res.status).toBe(201);
    });
  });

  describe('GET /admin/market-prices', () => {
    const mockPrices = [
      {
        id: 'price_1',
        pricePerKg: 350,
        recordedAt: new Date('2026-03-03T08:00:00Z'),
        createdAt: new Date(),
        crop: { name: 'tomate' },
        region: { name: 'Dakar', countryId: 'SN' },
      },
      {
        id: 'price_2',
        pricePerKg: 250,
        recordedAt: new Date('2026-03-03T08:00:00Z'),
        createdAt: new Date(),
        crop: { name: 'oignon' },
        region: { name: 'Dakar', countryId: 'SN' },
      },
    ];

    it('returns list of market prices', async () => {
      mockPrisma.marketPrice.findMany.mockResolvedValueOnce(mockPrices as never);

      const res = await app.request('/admin/market-prices', {
        headers: { 'x-api-key': 'admin_secret_key' },
      });

      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body).toHaveLength(2);
      expect(body[0].crop.name).toBe('tomate');
    });

    it('passes countryCode filter to query', async () => {
      mockPrisma.marketPrice.findMany.mockResolvedValueOnce(mockPrices as never);

      const res = await app.request('/admin/market-prices?countryCode=SN', {
        headers: { 'x-api-key': 'admin_secret_key' },
      });

      expect(res.status).toBe(200);
      expect(mockPrisma.marketPrice.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            region: expect.objectContaining({ countryId: 'SN' }),
          }),
        }),
      );
    });

    it('passes region filter to query', async () => {
      mockPrisma.marketPrice.findMany.mockResolvedValueOnce(mockPrices as never);

      const res = await app.request('/admin/market-prices?region=Dakar', {
        headers: { 'x-api-key': 'admin_secret_key' },
      });

      expect(res.status).toBe(200);
      expect(mockPrisma.marketPrice.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            region: expect.objectContaining({
              name: { equals: 'Dakar', mode: 'insensitive' },
            }),
          }),
        }),
      );
    });

    it('respects limit parameter', async () => {
      mockPrisma.marketPrice.findMany.mockResolvedValueOnce([] as never);

      const res = await app.request('/admin/market-prices?limit=5', {
        headers: { 'x-api-key': 'admin_secret_key' },
      });

      expect(res.status).toBe(200);
      expect(mockPrisma.marketPrice.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ take: 5 }),
      );
    });
  });

  describe('PUT /admin/market-prices', () => {
    const mockRegion = { id: 'region_dakar', name: 'Dakar', countryId: 'SN' };
    const mockCropTomate = { id: 'crop_tomate', name: 'tomate', category: 'vegetable' };
    const mockCropRiz = { id: 'crop_riz', name: 'riz', category: 'cereal' };

    it('creates multiple prices in batch', async () => {
      mockPrisma.region.findMany.mockResolvedValueOnce([mockRegion] as never);
      mockPrisma.crop.findMany.mockResolvedValueOnce([mockCropTomate, mockCropRiz] as never);
      mockPrisma.marketPrice.create
        .mockResolvedValueOnce({} as never)
        .mockResolvedValueOnce({} as never);

      const res = await app.request('/admin/market-prices', {
        method: 'PUT',
        headers: ADMIN_HEADERS,
        body: JSON.stringify([
          { countryCode: 'SN', region: 'Dakar', cropName: 'tomate', pricePerKg: 350 },
          { countryCode: 'SN', region: 'Dakar', cropName: 'riz', pricePerKg: 250 },
        ]),
      });

      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.total).toBe(2);
      expect(body.created).toBe(2);
      expect(body.failed).toBe(0);
    });

    it('returns 400 for empty array', async () => {
      const res = await app.request('/admin/market-prices', {
        method: 'PUT',
        headers: ADMIN_HEADERS,
        body: JSON.stringify([]),
      });

      expect(res.status).toBe(400);
    });

    it('returns 400 for invalid body', async () => {
      const res = await app.request('/admin/market-prices', {
        method: 'PUT',
        headers: ADMIN_HEADERS,
        body: JSON.stringify({ not: 'an array' }),
      });

      expect(res.status).toBe(400);
    });

    it('reports partial failures when region not found', async () => {
      // Region "Dakar" exists but "Unknown" does not — pre-fetch returns only Dakar
      mockPrisma.region.findMany.mockResolvedValueOnce([mockRegion] as never);
      mockPrisma.crop.findMany.mockResolvedValueOnce([mockCropTomate, mockCropRiz] as never);
      mockPrisma.marketPrice.create.mockResolvedValueOnce({} as never);

      const res = await app.request('/admin/market-prices', {
        method: 'PUT',
        headers: ADMIN_HEADERS,
        body: JSON.stringify([
          { countryCode: 'SN', region: 'Unknown', cropName: 'tomate', pricePerKg: 350 },
          { countryCode: 'SN', region: 'Dakar', cropName: 'riz', pricePerKg: 250 },
        ]),
      });

      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.created).toBe(1);
      expect(body.failed).toBe(1);
      expect(body.results[0].status).toBe('region_not_found');
      expect(body.results[1].status).toBe('created');
    });

    it('reports crop_not_found failure', async () => {
      mockPrisma.region.findMany.mockResolvedValueOnce([mockRegion] as never);
      // No crops returned — "unknown_crop" won't match
      mockPrisma.crop.findMany.mockResolvedValueOnce([] as never);

      const res = await app.request('/admin/market-prices', {
        method: 'PUT',
        headers: ADMIN_HEADERS,
        body: JSON.stringify([
          { countryCode: 'SN', region: 'Dakar', cropName: 'unknown_crop', pricePerKg: 350 },
        ]),
      });

      expect(res.status).toBe(400);
      const body = await res.json();
      expect(body.created).toBe(0);
      expect(body.results[0].status).toBe('crop_not_found');
    });
  });

  describe('GET /admin/feedback-stats', () => {
    it('returns feedback stats with breakdown', async () => {
      mockPrisma.diagnosisEvent.count
        .mockResolvedValueOnce(10 as never) // total
        .mockResolvedValueOnce(7 as never); // withFeedback
      mockPrisma.diagnosisEvent.groupBy.mockResolvedValueOnce([
        { feedbackResult: 'oui', _count: { feedbackResult: 4 } },
        { feedbackResult: 'non', _count: { feedbackResult: 2 } },
        { feedbackResult: 'pas_sur', _count: { feedbackResult: 1 } },
      ] as never);

      const res = await app.request('/admin/feedback-stats', {
        headers: { 'x-api-key': 'admin_secret_key' },
      });

      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.totalDiagnoses).toBe(10);
      expect(body.totalWithFeedback).toBe(7);
      expect(body.responseRate).toBe(70);
      expect(body.breakdown).toEqual({
        oui: 4,
        non: 2,
        pas_sur: 1,
      });
    });

    it('returns 0% response rate when no diagnoses exist', async () => {
      mockPrisma.diagnosisEvent.count
        .mockResolvedValueOnce(0 as never)
        .mockResolvedValueOnce(0 as never);
      mockPrisma.diagnosisEvent.groupBy.mockResolvedValueOnce([] as never);

      const res = await app.request('/admin/feedback-stats', {
        headers: { 'x-api-key': 'admin_secret_key' },
      });

      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.totalDiagnoses).toBe(0);
      expect(body.responseRate).toBe(0);
      expect(body.breakdown).toEqual({});
    });
  });

  describe('POST /admin/allowed-phones', () => {
    it('creates a new allowed phone', async () => {
      mockPrisma.allowedPhone.findUnique.mockResolvedValueOnce(null as never);
      mockPrisma.allowedPhone.create.mockResolvedValueOnce({
        id: 'ap_1',
        phoneNumber: '221771234567',
        note: 'Test farmer',
        isActive: true,
        createdAt: new Date(),
        updatedAt: new Date(),
      } as never);

      const res = await app.request('/admin/allowed-phones', {
        method: 'POST',
        headers: ADMIN_HEADERS,
        body: JSON.stringify({ phoneNumber: '+221 77 123 45 67', note: 'Test farmer' }),
      });

      expect(res.status).toBe(201);
      const body = await res.json();
      expect(body.total).toBe(1);
      expect(body.results[0].phoneNumber).toBe('221771234567');
      expect(body.results[0].status).toBe('created');
    });

    it('reactivates a deactivated phone', async () => {
      mockPrisma.allowedPhone.findUnique.mockResolvedValueOnce({
        id: 'ap_1',
        phoneNumber: '221771234567',
        isActive: false,
        note: null,
      } as never);
      mockPrisma.allowedPhone.update.mockResolvedValueOnce({} as never);

      const res = await app.request('/admin/allowed-phones', {
        method: 'POST',
        headers: ADMIN_HEADERS,
        body: JSON.stringify({ phoneNumber: '221771234567' }),
      });

      expect(res.status).toBe(201);
      const body = await res.json();
      expect(body.results[0].status).toBe('reactivated');
    });

    it('returns already_exists for active phone', async () => {
      mockPrisma.allowedPhone.findUnique.mockResolvedValueOnce({
        id: 'ap_1',
        phoneNumber: '221771234567',
        isActive: true,
      } as never);

      const res = await app.request('/admin/allowed-phones', {
        method: 'POST',
        headers: ADMIN_HEADERS,
        body: JSON.stringify({ phoneNumber: '221771234567' }),
      });

      expect(res.status).toBe(201);
      const body = await res.json();
      expect(body.results[0].status).toBe('already_exists');
    });

    it('accepts an array of phones', async () => {
      mockPrisma.allowedPhone.findUnique
        .mockResolvedValueOnce(null as never)
        .mockResolvedValueOnce(null as never);
      mockPrisma.allowedPhone.create
        .mockResolvedValueOnce({} as never)
        .mockResolvedValueOnce({} as never);

      const res = await app.request('/admin/allowed-phones', {
        method: 'POST',
        headers: ADMIN_HEADERS,
        body: JSON.stringify([
          { phoneNumber: '221771111111' },
          { phoneNumber: '221772222222', note: 'Fatou' },
        ]),
      });

      expect(res.status).toBe(201);
      const body = await res.json();
      expect(body.total).toBe(2);
    });

    it('returns 400 for invalid body', async () => {
      const res = await app.request('/admin/allowed-phones', {
        method: 'POST',
        headers: ADMIN_HEADERS,
        body: JSON.stringify({ phoneNumber: '' }),
      });

      expect(res.status).toBe(400);
    });
  });

  describe('GET /admin/allowed-phones', () => {
    it('returns list of allowed phones', async () => {
      const mockPhones = [
        { id: 'ap_1', phoneNumber: '221771234567', note: 'Moussa', isActive: true, createdAt: new Date(), updatedAt: new Date() },
      ];
      mockPrisma.allowedPhone.findMany.mockResolvedValueOnce(mockPhones as never);
      mockPrisma.allowedPhone.count.mockResolvedValueOnce(1 as never);

      const res = await app.request('/admin/allowed-phones', {
        headers: { 'x-api-key': 'admin_secret_key' },
      });

      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.total).toBe(1);
      expect(body.phones).toHaveLength(1);
    });

    it('filters by active status', async () => {
      mockPrisma.allowedPhone.findMany.mockResolvedValueOnce([] as never);
      mockPrisma.allowedPhone.count.mockResolvedValueOnce(0 as never);

      const res = await app.request('/admin/allowed-phones?active=true', {
        headers: { 'x-api-key': 'admin_secret_key' },
      });

      expect(res.status).toBe(200);
      expect(mockPrisma.allowedPhone.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { isActive: true },
        }),
      );
    });

    it('respects limit and offset', async () => {
      mockPrisma.allowedPhone.findMany.mockResolvedValueOnce([] as never);
      mockPrisma.allowedPhone.count.mockResolvedValueOnce(0 as never);

      const res = await app.request('/admin/allowed-phones?limit=10&offset=5', {
        headers: { 'x-api-key': 'admin_secret_key' },
      });

      expect(res.status).toBe(200);
      expect(mockPrisma.allowedPhone.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ take: 10, skip: 5 }),
      );
    });
  });

  describe('DELETE /admin/allowed-phones/:phoneNumber', () => {
    it('soft-deactivates an existing phone', async () => {
      mockPrisma.allowedPhone.findUnique.mockResolvedValueOnce({
        id: 'ap_1',
        phoneNumber: '221771234567',
        isActive: true,
      } as never);
      mockPrisma.allowedPhone.update.mockResolvedValueOnce({
        phoneNumber: '221771234567',
        isActive: false,
      } as never);

      const res = await app.request('/admin/allowed-phones/221771234567', {
        method: 'DELETE',
        headers: { 'x-api-key': 'admin_secret_key' },
      });

      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.phoneNumber).toBe('221771234567');
      expect(body.isActive).toBe(false);
    });

    it('returns 404 for unknown phone', async () => {
      mockPrisma.allowedPhone.findUnique.mockResolvedValueOnce(null as never);

      const res = await app.request('/admin/allowed-phones/999999999999', {
        method: 'DELETE',
        headers: { 'x-api-key': 'admin_secret_key' },
      });

      expect(res.status).toBe(404);
    });

    it('normalizes phone number with + prefix', async () => {
      mockPrisma.allowedPhone.findUnique.mockResolvedValueOnce({
        id: 'ap_1',
        phoneNumber: '221771234567',
        isActive: true,
      } as never);
      mockPrisma.allowedPhone.update.mockResolvedValueOnce({
        phoneNumber: '221771234567',
        isActive: false,
      } as never);

      const res = await app.request('/admin/allowed-phones/+221771234567', {
        method: 'DELETE',
        headers: { 'x-api-key': 'admin_secret_key' },
      });

      expect(res.status).toBe(200);
      expect(mockPrisma.allowedPhone.findUnique).toHaveBeenCalledWith({
        where: { phoneNumber: '221771234567' },
      });
    });
  });

  describe('POST /admin/users/:phoneNumber/reset', () => {
    const PHONE = '221771234567';
    const reset = (mode: string) => app.request(`/admin/users/${PHONE}/reset`, {
      method: 'POST',
      headers: ADMIN_HEADERS,
      body: JSON.stringify({ mode }),
    });

    it('erases a person who has data but no account', async () => {
      vi.mocked(hasDataToReset).mockResolvedValueOnce(true);
      vi.mocked(resetUserData).mockResolvedValueOnce({ accessRequests: 1 });

      const res = await reset('full');

      expect(res.status).toBe(200);
      expect(hasDataToReset).toHaveBeenCalledWith(PHONE, 'full');
      expect(resetUserData).toHaveBeenCalledWith(PHONE, 'full');
    });

    it('returns 404 and changes nothing when there is nothing to erase', async () => {
      vi.mocked(hasDataToReset).mockResolvedValueOnce(false);

      expect((await reset('full')).status).toBe(404);
      expect(resetUserData).not.toHaveBeenCalled();
    });

    it('keeps the phone number out of the request log', async () => {
      const log = vi.spyOn(console, 'warn').mockImplementation(() => {});
      vi.mocked(hasDataToReset).mockResolvedValueOnce(false);

      await reset('full');

      const lines = log.mock.calls.flat().join('\n');
      expect(lines).toContain('/admin/users/[redacted]/reset');
      expect(lines).not.toContain(PHONE);
      log.mockRestore();
    });
  });

  describe('the list of numbers with access, held in memory', () => {
    const PHONE = '221771234567';

    const send = (method: string, path: string, body?: unknown) =>
      app.request(path, { method, headers: ADMIN_HEADERS, body: JSON.stringify(body) });

    async function expectReadAgainAfter(change: () => Response | Promise<Response>): Promise<void> {
      clearActiveNumberCache();
      mockPrisma.allowedPhone.findMany.mockResolvedValue([]);
      await mayUseDatabase(PHONE);
      await mayUseDatabase(PHONE);
      expect(mockPrisma.allowedPhone.findMany).toHaveBeenCalledTimes(1);

      expect((await change()).ok).toBe(true);

      await mayUseDatabase(PHONE);
      expect(mockPrisma.allowedPhone.findMany).toHaveBeenCalledTimes(2);
    }

    it('is read again after a number is added', async () => {
      mockPrisma.allowedPhone.findUnique.mockResolvedValueOnce(null);
      await expectReadAgainAfter(() => send('POST', '/admin/allowed-phones', { phoneNumber: PHONE }));
    });

    it('is read again when a batch stops half way', async () => {
      clearActiveNumberCache();
      mockPrisma.allowedPhone.findMany.mockResolvedValue([]);
      await mayUseDatabase(PHONE);
      const log = vi.spyOn(console, 'error').mockImplementation(() => {});
      mockPrisma.allowedPhone.findUnique
        .mockResolvedValueOnce(null)
        .mockRejectedValueOnce(new Error('database unavailable'));

      const res = await send('POST', '/admin/allowed-phones', [{ phoneNumber: PHONE }, { phoneNumber: '221770000002' }]);
      expect(res.status).toBe(500);

      await mayUseDatabase(PHONE);
      expect(mockPrisma.allowedPhone.findMany).toHaveBeenCalledTimes(2);
      log.mockRestore();
    });

    it('is read again after a request is approved', async () => {
      mockPrisma.accessRequest.findUnique.mockResolvedValueOnce({ id: 'req_1', phoneNumber: PHONE, state: 'PENDING' } as never);
      mockPrisma.allowedPhone.findUnique.mockResolvedValueOnce(null);
      await expectReadAgainAfter(() => send('POST', '/admin/access-requests/req_1/approve'));
    });

    it('is read again after access is withdrawn', async () => {
      mockPrisma.allowedPhone.findUnique.mockResolvedValueOnce({ phoneNumber: PHONE, isActive: true } as never);
      await expectReadAgainAfter(() => send('DELETE', `/admin/allowed-phones/${PHONE}`));
    });
  });

  describe('GET /admin/access-requests', () => {
    it('returns list of access requests', async () => {
      const mockRequests = [
        { id: 'req_1', phoneNumber: '221771234567', name: 'Moussa', state: 'PENDING', createdAt: new Date() },
      ];
      mockPrisma.accessRequest.findMany.mockResolvedValueOnce(mockRequests as never);
      mockPrisma.accessRequest.count.mockResolvedValueOnce(1 as never);

      const res = await app.request('/admin/access-requests', {
        headers: { 'x-api-key': 'admin_secret_key' },
      });

      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.total).toBe(1);
      expect(body.requests).toHaveLength(1);
    });

    it('filters by state', async () => {
      mockPrisma.accessRequest.findMany.mockResolvedValueOnce([] as never);
      mockPrisma.accessRequest.count.mockResolvedValueOnce(0 as never);

      const res = await app.request('/admin/access-requests?state=PENDING', {
        headers: { 'x-api-key': 'admin_secret_key' },
      });

      expect(res.status).toBe(200);
      expect(mockPrisma.accessRequest.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { state: 'PENDING' },
        }),
      );
    });

    it('respects limit and offset', async () => {
      mockPrisma.accessRequest.findMany.mockResolvedValueOnce([] as never);
      mockPrisma.accessRequest.count.mockResolvedValueOnce(0 as never);

      const res = await app.request('/admin/access-requests?limit=10&offset=5', {
        headers: { 'x-api-key': 'admin_secret_key' },
      });

      expect(res.status).toBe(200);
      expect(mockPrisma.accessRequest.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ take: 10, skip: 5 }),
      );
    });
  });

  describe('POST /admin/access-requests/:id/approve', () => {
    it('approves request and creates AllowedPhone', async () => {
      mockPrisma.accessRequest.findUnique.mockResolvedValueOnce({
        id: 'req_1',
        phoneNumber: '221771234567',
        name: 'Moussa',
        state: 'PENDING',
      } as never);
      mockPrisma.accessRequest.update.mockResolvedValueOnce({} as never);
      mockPrisma.allowedPhone.findUnique.mockResolvedValueOnce(null as never);
      mockPrisma.allowedPhone.create.mockResolvedValueOnce({} as never);

      const res = await app.request('/admin/access-requests/req_1/approve', {
        method: 'POST',
        headers: ADMIN_HEADERS,
      });

      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.state).toBe('APPROVED');
      expect(mockPrisma.allowedPhone.create).toHaveBeenCalled();
      expect(vi.mocked(sendMessage)).toHaveBeenCalledWith('221771234567', expect.objectContaining({ type: expect.any(String) }));
      expect(mockPrisma.auditLog.create).toHaveBeenCalledWith(
        expect.objectContaining({ data: expect.objectContaining({ action: 'request_approved' }) }),
      );
      expect(JSON.stringify(mockPrisma.auditLog.create.mock.calls)).not.toContain('Moussa');
    });

    it('returns 404 for unknown request', async () => {
      mockPrisma.accessRequest.findUnique.mockResolvedValueOnce(null as never);

      const res = await app.request('/admin/access-requests/nonexistent/approve', {
        method: 'POST',
        headers: ADMIN_HEADERS,
      });

      expect(res.status).toBe(404);
    });

    it('returns 409 for already approved request', async () => {
      mockPrisma.accessRequest.findUnique.mockResolvedValueOnce({
        id: 'req_1',
        state: 'APPROVED',
      } as never);

      const res = await app.request('/admin/access-requests/req_1/approve', {
        method: 'POST',
        headers: ADMIN_HEADERS,
      });

      expect(res.status).toBe(409);
    });
  });

  describe('POST /admin/access-requests/:id/deny', () => {
    it('denies request', async () => {
      mockPrisma.accessRequest.findUnique.mockResolvedValueOnce({
        id: 'req_1',
        phoneNumber: '221771234567',
        name: 'Moussa',
        state: 'PENDING',
      } as never);
      mockPrisma.accessRequest.update.mockResolvedValueOnce({} as never);

      const res = await app.request('/admin/access-requests/req_1/deny', {
        method: 'POST',
        headers: ADMIN_HEADERS,
      });

      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.state).toBe('DENIED');
      expect(mockPrisma.auditLog.create).toHaveBeenCalledWith(
        expect.objectContaining({ data: expect.objectContaining({ action: 'request_denied' }) }),
      );
      expect(JSON.stringify(mockPrisma.auditLog.create.mock.calls)).not.toContain('Moussa');
    });

    it('returns 404 for unknown request', async () => {
      mockPrisma.accessRequest.findUnique.mockResolvedValueOnce(null as never);

      const res = await app.request('/admin/access-requests/nonexistent/deny', {
        method: 'POST',
        headers: ADMIN_HEADERS,
      });

      expect(res.status).toBe(404);
    });

    it('returns 409 for already denied request', async () => {
      mockPrisma.accessRequest.findUnique.mockResolvedValueOnce({
        id: 'req_1',
        state: 'DENIED',
      } as never);

      const res = await app.request('/admin/access-requests/req_1/deny', {
        method: 'POST',
        headers: ADMIN_HEADERS,
      });

      expect(res.status).toBe(409);
    });
  });

  describe('GET /admin/audit-logs', () => {
    it('returns paginated audit logs', async () => {
      const mockLogs = [
        { id: 'log_1', action: 'phone_added', targetPhone: '221771234567', metadata: { note: 'Test' }, createdAt: new Date() },
        { id: 'log_2', action: 'request_approved', targetPhone: '224623098676', metadata: {}, createdAt: new Date() },
      ];
      mockPrisma.auditLog.findMany.mockResolvedValueOnce(mockLogs as never);
      mockPrisma.auditLog.count.mockResolvedValueOnce(2 as never);

      const res = await app.request('/admin/audit-logs?limit=25&offset=0', {
        headers: ADMIN_HEADERS,
      });

      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.logs).toHaveLength(2);
      expect(body.total).toBe(2);
      expect(body.limit).toBe(25);
      expect(body.offset).toBe(0);
    });

    it('filters by action type', async () => {
      mockPrisma.auditLog.findMany.mockResolvedValueOnce([] as never);
      mockPrisma.auditLog.count.mockResolvedValueOnce(0 as never);

      const res = await app.request('/admin/audit-logs?action=phone_added', {
        headers: ADMIN_HEADERS,
      });

      expect(res.status).toBe(200);
      expect(mockPrisma.auditLog.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ action: 'phone_added' }),
        }),
      );
    });

    it('filters by date range', async () => {
      mockPrisma.auditLog.findMany.mockResolvedValueOnce([] as never);
      mockPrisma.auditLog.count.mockResolvedValueOnce(0 as never);

      const res = await app.request('/admin/audit-logs?startDate=2026-03-01&endDate=2026-03-24', {
        headers: ADMIN_HEADERS,
      });

      expect(res.status).toBe(200);
      expect(mockPrisma.auditLog.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            createdAt: expect.objectContaining({
              gte: expect.any(Date),
              lte: expect.any(Date),
            }),
          }),
        }),
      );
    });

    it('requires authentication', async () => {
      const res = await app.request('/admin/audit-logs');
      expect(res.status).toBe(401);
    });
  });

  describe('audit logging on admin actions', () => {
    it('creates audit log when adding a phone', async () => {
      mockPrisma.allowedPhone.findUnique.mockResolvedValueOnce(null as never);
      mockPrisma.allowedPhone.create.mockResolvedValueOnce({} as never);

      await app.request('/admin/allowed-phones', {
        method: 'POST',
        headers: ADMIN_HEADERS,
        body: JSON.stringify({ phoneNumber: '221771234567', note: 'Test farmer' }),
      });

      expect(mockPrisma.auditLog.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          action: 'phone_added',
          targetPhone: expect.stringMatching(/^[a-f0-9]{64}$/),
        }),
      });
    });

    it('creates audit log when deactivating a phone', async () => {
      mockPrisma.allowedPhone.findUnique.mockResolvedValueOnce({
        phoneNumber: '221771234567',
        isActive: true,
        note: 'Test',
      } as never);
      mockPrisma.allowedPhone.update.mockResolvedValueOnce({} as never);

      await app.request('/admin/allowed-phones/221771234567', {
        method: 'DELETE',
        headers: ADMIN_HEADERS,
      });

      expect(mockPrisma.auditLog.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          action: 'phone_deactivated',
          targetPhone: expect.stringMatching(/^[a-f0-9]{64}$/),
        }),
      });
    });
  });
});
