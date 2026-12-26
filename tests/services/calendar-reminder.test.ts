import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('../../src/lib/prisma.js', () => ({
  prisma: {
    profile: {
      findMany: vi.fn(),
      update: vi.fn(),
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

vi.mock('../../src/lib/country-config.js', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../src/lib/country-config.js')>()),
  getCurrentSeasonForCountry: vi.fn(),
  getRegionCrops: vi.fn(),
  toCountryCode: vi.fn((v: string) => v),
}));

import { prisma } from '../../src/lib/prisma.js';
import { sendMessage } from '../../src/services/whatsapp.js';
import { getCurrentSeasonForCountry, getRegionCrops } from '../../src/lib/country-config.js';
import { buildSeasonalReminder, sendSeasonalReminders } from '../../src/services/calendar-reminder.js';

const mockPrisma = vi.mocked(prisma);
const mockSendMessage = vi.mocked(sendMessage);
const mockGetSeason = vi.mocked(getCurrentSeasonForCountry);
const mockGetRegionCrops = vi.mocked(getRegionCrops);

const plantingSeason = {
  period: 'planting' as const,
  label: 'Semis',
  months: [6, 7],
  description: 'Début de la saison des pluies — semis des cultures pluviales',
};

const harvestSeason = {
  period: 'harvest' as const,
  label: 'Récolte',
  months: [10, 11],
  description: 'Période de récolte des cultures pluviales',
};

describe('calendar-reminder service', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('buildSeasonalReminder', () => {
    it('builds a planting season reminder', () => {
      mockGetSeason.mockReturnValueOnce(plantingSeason);
      mockGetRegionCrops.mockReturnValueOnce(['riz', 'tomate', 'oignon']);

      const result = buildSeasonalReminder('SN', 'Dakar', ['tomate', 'oignon']);

      expect(result).toContain('Rappel saisonnier');
      expect(result).toContain('Semis');
      expect(result).toContain('semer');
      expect(result).toContain('tomate, oignon');
      expect(result).toContain('Dakar');
      expect(result).toContain('stop rappels');
    });

    it('builds a harvest season reminder', () => {
      mockGetSeason.mockReturnValueOnce(harvestSeason);
      mockGetRegionCrops.mockReturnValueOnce(['riz', 'arachide']);

      const result = buildSeasonalReminder('SN', 'Kaolack', ['arachide']);

      expect(result).toContain('Récolte');
      expect(result).toContain('stockage');
      expect(result).toContain('arachide');
    });

    it('includes growing season advice', () => {
      mockGetSeason.mockReturnValueOnce({
        period: 'growing',
        label: 'Croissance',
        months: [7, 8, 9],
        description: 'Saison de croissance',
      });
      mockGetRegionCrops.mockReturnValueOnce(['riz']);

      const result = buildSeasonalReminder('SN', 'Saint-Louis', ['riz']);

      expect(result).toContain('ravageurs');
      expect(result).toContain('photo');
    });

    it('includes land preparation advice', () => {
      mockGetSeason.mockReturnValueOnce({
        period: 'land_preparation',
        label: 'Préparation',
        months: [6],
        description: 'Préparation des terres',
      });
      mockGetRegionCrops.mockReturnValueOnce(['mil']);

      const result = buildSeasonalReminder('SN', 'Diourbel', ['mil']);

      expect(result).toContain('parcelles');
      expect(result).toContain('semences');
    });

    it('includes dry season farming advice', () => {
      mockGetSeason.mockReturnValueOnce({
        period: 'dry_season_farming',
        label: 'Contre-saison',
        months: [11, 12, 1, 2],
        description: 'Cultures de contre-saison',
      });
      mockGetRegionCrops.mockReturnValueOnce(['tomate']);

      const result = buildSeasonalReminder('SN', 'Saint-Louis', ['tomate']);

      expect(result).toContain('maraîchage');
      expect(result).toContain('irrigation');
    });

    it('includes hot dry season advice', () => {
      mockGetSeason.mockReturnValueOnce({
        period: 'hot_dry_season',
        label: 'Saison sèche chaude',
        months: [3, 4, 5],
        description: 'Saison sèche chaude',
      });
      mockGetRegionCrops.mockReturnValueOnce(['arachide']);

      const result = buildSeasonalReminder('SN', 'Kaolack', ['arachide']);

      expect(result).toContain('Planifiez');
      expect(result).toContain('outils');
    });

    it('falls back to all user crops when none match the region', () => {
      mockGetSeason.mockReturnValueOnce(plantingSeason);
      mockGetRegionCrops.mockReturnValueOnce(['riz', 'tomate']);

      const result = buildSeasonalReminder('SN', 'Dakar', ['mangue', 'banane']);

      // User crops don't match region crops, so all user crops shown
      expect(result).toContain('mangue, banane');
    });
  });

  describe('sendSeasonalReminders', () => {
    const mockUsers = [
      {
        id: 'user_1',
        account: { phoneNumber: '+221771000001', countryId: 'SN' },
        region: { name: 'Dakar' },
        userCrops: [{ crop: { name: 'tomate' } }],
        lastReminderSentAt: null,
      },
      {
        id: 'user_2',
        account: { phoneNumber: '+221771000002', countryId: 'SN' },
        region: { name: 'Kaolack' },
        userCrops: [{ crop: { name: 'arachide' } }, { crop: { name: 'mil' } }],
        lastReminderSentAt: null,
      },
    ];

    it('sends reminders to eligible users', async () => {
      mockPrisma.profile.findMany.mockResolvedValueOnce(mockUsers as never);
      mockGetSeason.mockReturnValue(plantingSeason);
      mockGetRegionCrops.mockReturnValue(['tomate', 'arachide', 'mil']);
      mockSendMessage.mockResolvedValue(undefined as never);
      mockPrisma.profile.update.mockResolvedValue({} as never);

      await sendSeasonalReminders();

      expect(mockSendMessage).toHaveBeenCalledTimes(2);
      expect(mockSendMessage).toHaveBeenCalledWith(
        '+221771000001',
        expect.objectContaining({ type: 'text' }),
      );
      expect(mockSendMessage).toHaveBeenCalledWith(
        '+221771000002',
        expect.objectContaining({ type: 'text' }),
      );
    });

    it('queries only active, opted-in users with regions', async () => {
      mockPrisma.profile.findMany.mockResolvedValueOnce([] as never);

      await sendSeasonalReminders();

      expect(mockPrisma.profile.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            onboardingState: 'ACTIVE',
            remindersOptOut: false,
            regionId: { not: null },
          }),
        }),
      );
    });

    it('sends nothing to a phone whose access was withdrawn', async () => {
      mockPrisma.profile.findMany.mockResolvedValueOnce(mockUsers as never);
      mockPrisma.allowedPhone.findMany.mockResolvedValueOnce([{ phoneNumber: '221771000002' }] as never);
      mockGetSeason.mockReturnValue(plantingSeason);
      mockGetRegionCrops.mockReturnValue(['tomate', 'arachide', 'mil']);

      await sendSeasonalReminders();

      expect(mockSendMessage.mock.calls.map((call) => call[0])).toEqual(['+221771000002']);
    });

    it('skips users with no crops', async () => {
      mockPrisma.profile.findMany.mockResolvedValueOnce([
        { ...mockUsers[0], userCrops: [] },
      ] as never);

      await sendSeasonalReminders();

      expect(mockSendMessage).not.toHaveBeenCalled();
    });

    it('skips users with no region', async () => {
      mockPrisma.profile.findMany.mockResolvedValueOnce([
        { ...mockUsers[0], region: null },
      ] as never);

      await sendSeasonalReminders();

      expect(mockSendMessage).not.toHaveBeenCalled();
    });

    it('continues if one user send fails', async () => {
      mockPrisma.profile.findMany.mockResolvedValueOnce(mockUsers as never);
      mockGetSeason.mockReturnValue(plantingSeason);
      mockGetRegionCrops.mockReturnValue(['tomate', 'arachide']);
      mockSendMessage
        .mockRejectedValueOnce(new Error('WhatsApp error'))
        .mockResolvedValueOnce(undefined as never);
      mockPrisma.profile.update.mockResolvedValue({} as never);

      await sendSeasonalReminders();

      expect(mockSendMessage).toHaveBeenCalledTimes(2);
    });

    it('returns early if DB query fails', async () => {
      mockPrisma.profile.findMany.mockRejectedValueOnce(new Error('DB down'));

      await expect(sendSeasonalReminders()).resolves.toBeUndefined();
      expect(mockSendMessage).not.toHaveBeenCalled();
    });
  });
});
