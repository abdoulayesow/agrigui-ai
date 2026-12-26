import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('../../src/lib/prisma.js', () => ({
  prisma: {
    priceAlert: {
      count: vi.fn(),
      create: vi.fn(),
      findFirst: vi.fn(),
      findMany: vi.fn(),
      update: vi.fn(),
      updateMany: vi.fn(),
    },
    crop: {
      findFirst: vi.fn(),
    },
    region: {
      findFirst: vi.fn(),
    },
    marketPrice: {
      findFirst: vi.fn(),
    },
    allowedPhone: {
      // Every phone has access unless a test says otherwise.
      findMany: vi.fn(({ where }: { where: { phoneNumber: { in: string[] } } }) =>
        Promise.resolve(where.phoneNumber.in.map((phoneNumber) => ({ phoneNumber })))),
    },
  },
}));

vi.mock('../../src/services/whatsapp.js', () => ({
  sendMessage: vi.fn(),
}));

import { prisma } from '../../src/lib/prisma.js';
import { sendMessage } from '../../src/services/whatsapp.js';
import {
  createPriceAlert,
  cancelAllAlerts,
  listUserAlerts,
  checkPriceAlerts,
  _resetPriceAlertRunning,
} from '../../src/services/price-alert.js';

const mockPrisma = vi.mocked(prisma);
const mockSendMessage = vi.mocked(sendMessage);

const mockCrop = { id: 'crop_riz', name: 'riz', category: 'cereal' };
const mockRegion = { id: 'region_dakar', name: 'Dakar', countryId: 'SN' };

describe('price-alert service', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    _resetPriceAlertRunning();
  });

  describe('createPriceAlert', () => {
    it('creates an alert when under limit', async () => {
      mockPrisma.priceAlert.count.mockResolvedValueOnce(0 as never);
      mockPrisma.crop.findFirst.mockResolvedValueOnce(mockCrop as never);
      mockPrisma.region.findFirst.mockResolvedValueOnce(mockRegion as never);
      mockPrisma.priceAlert.create.mockResolvedValueOnce({} as never);

      const result = await createPriceAlert('user_1', 'riz', 'Dakar', 300, 'above');

      expect(result).toContain('Alerte créée');
      expect(result).toContain('riz');
      expect(result).toContain('Dakar');
      expect(mockPrisma.priceAlert.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          profileId: 'user_1',
          cropId: 'crop_riz',
          regionId: 'region_dakar',
          targetPrice: 300,
          direction: 'above',
        }),
      });
    });

    it('rejects when at max alerts (3)', async () => {
      mockPrisma.priceAlert.count.mockResolvedValueOnce(3 as never);

      const result = await createPriceAlert('user_1', 'riz', 'Dakar', 300, 'above');

      expect(result).toContain('3 alertes actives');
      expect(mockPrisma.priceAlert.create).not.toHaveBeenCalled();
    });

    it('returns error for unknown crop', async () => {
      mockPrisma.priceAlert.count.mockResolvedValueOnce(0 as never);
      mockPrisma.crop.findFirst.mockResolvedValueOnce(null as never);

      const result = await createPriceAlert('user_1', 'banane_magique', 'Dakar', 300, 'above');

      expect(result).toContain('non reconnue');
    });

    it('returns error for unknown region', async () => {
      mockPrisma.priceAlert.count.mockResolvedValueOnce(0 as never);
      mockPrisma.crop.findFirst.mockResolvedValueOnce(mockCrop as never);
      mockPrisma.region.findFirst.mockResolvedValueOnce(null as never);

      const result = await createPriceAlert('user_1', 'riz', 'Narnia', 300, 'above');

      expect(result).toContain('non reconnue');
    });

    it('handles below direction', async () => {
      mockPrisma.priceAlert.count.mockResolvedValueOnce(0 as never);
      mockPrisma.crop.findFirst.mockResolvedValueOnce(mockCrop as never);
      mockPrisma.region.findFirst.mockResolvedValueOnce(mockRegion as never);
      mockPrisma.priceAlert.create.mockResolvedValueOnce({} as never);

      const result = await createPriceAlert('user_1', 'riz', 'Dakar', 200, 'below');

      expect(result).toContain('descend sous');
      expect(mockPrisma.priceAlert.create).toHaveBeenCalledWith({
        data: expect.objectContaining({ direction: 'below' }),
      });
    });
  });

  describe('cancelAllAlerts', () => {
    it('cancels all active alerts', async () => {
      mockPrisma.priceAlert.updateMany.mockResolvedValueOnce({ count: 2 } as never);

      const result = await cancelAllAlerts('user_1');

      expect(result).toContain('2 alerte(s) annulée(s)');
    });

    it('returns message when no active alerts', async () => {
      mockPrisma.priceAlert.updateMany.mockResolvedValueOnce({ count: 0 } as never);

      const result = await cancelAllAlerts('user_1');

      expect(result).toContain('aucune alerte active');
    });
  });

  describe('listUserAlerts', () => {
    it('lists active alerts formatted in French', async () => {
      mockPrisma.priceAlert.findMany.mockResolvedValueOnce([
        {
          id: 'alert_1',
          direction: 'above',
          targetPrice: 300,
          crop: { name: 'riz' },
          region: { name: 'Dakar', countryId: 'SN' },
        },
        {
          id: 'alert_2',
          direction: 'below',
          targetPrice: 200,
          crop: { name: 'tomate' },
          region: { name: 'Thiès', countryId: 'SN' },
        },
      ] as never);

      const result = await listUserAlerts('user_1');

      expect(result).toContain('Vos alertes de prix');
      expect(result).toContain('riz');
      expect(result).toContain('Dakar');
      expect(result).toContain('dépasse');
      expect(result).toContain('tomate');
      expect(result).toContain('descend sous');
    });

    it('returns empty message when no alerts', async () => {
      mockPrisma.priceAlert.findMany.mockResolvedValueOnce([] as never);

      const result = await listUserAlerts('user_1');

      expect(result).toContain('aucune alerte');
    });
  });

  describe('checkPriceAlerts', () => {
    const activeAlert = {
      id: 'alert_1',
      cropId: 'crop_riz',
      regionId: 'region_dakar',
      targetPrice: 300,
      direction: 'above',
      isActive: true,
      profile: { account: { phoneNumber: '+221771000001' } },
      crop: { name: 'riz' },
      region: { name: 'Dakar', countryId: 'SN' },
    };

    it('excludes alerts whose owner opted out of price alerts or all notifications', async () => {
      mockPrisma.priceAlert.findMany.mockResolvedValueOnce([] as never);

      await checkPriceAlerts();

      expect(mockPrisma.priceAlert.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            isActive: true,
            profile: { allNotificationsOptOut: false, priceAlertsOptOut: false },
          }),
        }),
      );
    });

    it('leaves the alert alone when the phone\'s access was withdrawn', async () => {
      mockPrisma.priceAlert.findMany.mockResolvedValueOnce([activeAlert] as never);
      mockPrisma.allowedPhone.findMany.mockResolvedValueOnce([]);

      await checkPriceAlerts();

      expect(mockPrisma.marketPrice.findFirst).not.toHaveBeenCalled();
      expect(mockSendMessage).not.toHaveBeenCalled();
      expect(mockPrisma.priceAlert.update).not.toHaveBeenCalled();
    });

    it('deactivates then sends message when threshold met (above)', async () => {
      mockPrisma.priceAlert.findMany.mockResolvedValueOnce([activeAlert] as never);
      mockPrisma.marketPrice.findFirst.mockResolvedValueOnce({
        pricePerKg: 350,
      } as never);
      mockPrisma.priceAlert.update.mockResolvedValueOnce({} as never);
      mockSendMessage.mockResolvedValueOnce(undefined as never);

      await checkPriceAlerts();

      // Deactivation happens before send (optimistic)
      expect(mockPrisma.priceAlert.update).toHaveBeenCalledWith({
        where: { id: 'alert_1' },
        data: { isActive: false, alertSentAt: expect.any(Date) },
      });
      expect(mockSendMessage).toHaveBeenCalledWith(
        '+221771000001',
        expect.objectContaining({
          type: 'text',
          text: expect.objectContaining({
            body: expect.stringContaining('Alerte prix'),
          }),
        }),
      );
    });

    it('does not trigger when price below threshold (above direction)', async () => {
      mockPrisma.priceAlert.findMany.mockResolvedValueOnce([activeAlert] as never);
      mockPrisma.marketPrice.findFirst.mockResolvedValueOnce({
        pricePerKg: 250,
      } as never);

      await checkPriceAlerts();

      expect(mockSendMessage).not.toHaveBeenCalled();
      expect(mockPrisma.priceAlert.update).not.toHaveBeenCalled();
    });

    it('triggers for below direction when price drops', async () => {
      const belowAlert = { ...activeAlert, direction: 'below', targetPrice: 200 };
      mockPrisma.priceAlert.findMany.mockResolvedValueOnce([belowAlert] as never);
      mockPrisma.marketPrice.findFirst.mockResolvedValueOnce({
        pricePerKg: 180,
      } as never);
      mockPrisma.priceAlert.update.mockResolvedValueOnce({} as never);
      mockSendMessage.mockResolvedValueOnce(undefined as never);

      await checkPriceAlerts();

      expect(mockPrisma.priceAlert.update).toHaveBeenCalled();
      expect(mockSendMessage).toHaveBeenCalled();
    });

    it('skips alerts with no market price data', async () => {
      mockPrisma.priceAlert.findMany.mockResolvedValueOnce([activeAlert] as never);
      mockPrisma.marketPrice.findFirst.mockResolvedValueOnce(null as never);

      await checkPriceAlerts();

      expect(mockSendMessage).not.toHaveBeenCalled();
    });

    it('continues processing if one alert fails', async () => {
      const secondAlert = { ...activeAlert, id: 'alert_2', profile: { account: { phoneNumber: '+221771000002' } } };
      mockPrisma.priceAlert.findMany.mockResolvedValueOnce([activeAlert, secondAlert] as never);
      mockPrisma.marketPrice.findFirst
        .mockResolvedValueOnce({ pricePerKg: 350 } as never);
      // Optimistic deactivation for alert_1 succeeds, then send fails, then re-activation succeeds
      // Optimistic deactivation for alert_2 succeeds, then send succeeds
      mockPrisma.priceAlert.update
        .mockResolvedValueOnce({} as never) // alert_1: deactivate
        .mockResolvedValueOnce({} as never) // alert_1: re-activate after send failure
        .mockResolvedValueOnce({} as never); // alert_2: deactivate
      mockSendMessage
        .mockRejectedValueOnce(new Error('WhatsApp error'))
        .mockResolvedValueOnce(undefined as never);

      await checkPriceAlerts();

      expect(mockSendMessage).toHaveBeenCalledTimes(2);
      // 3 updates: deactivate alert_1, re-activate alert_1, deactivate alert_2
      expect(mockPrisma.priceAlert.update).toHaveBeenCalledTimes(3);
      // First call: optimistic deactivation of alert_1
      expect(mockPrisma.priceAlert.update).toHaveBeenNthCalledWith(1, {
        where: { id: 'alert_1' },
        data: { isActive: false, alertSentAt: expect.any(Date) },
      });
      // Second call: re-activate alert_1 after send failure
      expect(mockPrisma.priceAlert.update).toHaveBeenNthCalledWith(2, {
        where: { id: 'alert_1' },
        data: { isActive: true, alertSentAt: null },
      });
      // Third call: deactivate alert_2 (send succeeded)
      expect(mockPrisma.priceAlert.update).toHaveBeenNthCalledWith(3, {
        where: { id: 'alert_2' },
        data: { isActive: false, alertSentAt: expect.any(Date) },
      });
    });

    it('handles re-activation failure gracefully when send fails', async () => {
      mockPrisma.priceAlert.findMany.mockResolvedValueOnce([activeAlert] as never);
      mockPrisma.marketPrice.findFirst.mockResolvedValueOnce({ pricePerKg: 350 } as never);
      mockPrisma.priceAlert.update
        .mockResolvedValueOnce({} as never) // deactivate succeeds
        .mockRejectedValueOnce(new Error('DB connection lost')); // re-activate fails
      mockSendMessage.mockRejectedValueOnce(new Error('WhatsApp error'));
      const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

      await checkPriceAlerts();

      // Both errors should be logged, not thrown
      expect(consoleSpy).toHaveBeenCalledWith(
        expect.stringContaining('Re-activation failed for alert alert_1'),
        expect.any(Error),
      );
      expect(consoleSpy).toHaveBeenCalledWith(
        expect.stringContaining('Send failed for alert alert_1'),
        expect.any(Error),
      );
      consoleSpy.mockRestore();
    });

    it('handles no active alerts gracefully', async () => {
      mockPrisma.priceAlert.findMany.mockResolvedValueOnce([] as never);

      await checkPriceAlerts();

      expect(mockSendMessage).not.toHaveBeenCalled();
    });

    it('triggers exactly at threshold boundary (price equals targetPrice)', async () => {
      // Above direction: price === targetPrice should trigger
      mockPrisma.priceAlert.findMany.mockResolvedValueOnce([activeAlert] as never);
      mockPrisma.marketPrice.findFirst.mockResolvedValueOnce({
        pricePerKg: 300, // exactly equals targetPrice
      } as never);
      mockPrisma.priceAlert.update.mockResolvedValueOnce({} as never);
      mockSendMessage.mockResolvedValueOnce(undefined as never);

      await checkPriceAlerts();

      expect(mockPrisma.priceAlert.update).toHaveBeenCalledWith({
        where: { id: 'alert_1' },
        data: { isActive: false, alertSentAt: expect.any(Date) },
      });
      expect(mockSendMessage).toHaveBeenCalled();
    });

    it('skips concurrent run via concurrency guard', async () => {
      // Simulate a long-running check by making findMany return a pending promise
      let resolveFirst!: (value: never[]) => void;
      const pendingPromise = new Promise<never[]>((resolve) => { resolveFirst = resolve; });
      mockPrisma.priceAlert.findMany.mockReturnValueOnce(pendingPromise as never);

      // Start first run (will hang on findMany)
      const firstRun = checkPriceAlerts();

      // Second run should skip immediately
      await checkPriceAlerts();

      // Resolve the first run
      resolveFirst([] as never[]);
      await firstRun;

      // findMany should only have been called once (second call was skipped)
      expect(mockPrisma.priceAlert.findMany).toHaveBeenCalledTimes(1);
    });
  });
});
