import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { WebhookMessage } from '../../src/types/whatsapp.js';

// Mock prisma
vi.mock('../../src/lib/prisma.js', () => ({
  prisma: {
    $transaction: vi.fn(),
    phoneAccount: {
      update: vi.fn(),
    },
    profile: {
      update: vi.fn(),
    },
    region: {
      findUnique: vi.fn(),
      findFirst: vi.fn(),
    },
    crop: {
      findMany: vi.fn(),
    },
    userCrop: {
      createMany: vi.fn(),
      deleteMany: vi.fn(),
    },
  },
}));

// Mock whatsapp service
vi.mock('../../src/services/whatsapp.js', () => ({
  sendMessage: vi.fn(),
}));

import { prisma } from '../../src/lib/prisma.js';
import { sendMessage } from '../../src/services/whatsapp.js';
import { handleOnboarding, parseCropsFromText, findRegionFromCoordinates, sendCropPrompt, resendPendingStep } from '../../src/services/onboarding.js';

const mockPrisma = vi.mocked(prisma);
const mockSendMessage = vi.mocked(sendMessage);

function makeUser(overrides: Record<string, unknown> = {}) {
  return {
    id: 'user_1',
    accountId: 'acct_1',
    phoneNumber: '221771234567',
    displayName: 'Moussa',
    onboardingState: 'NEW',
    countryId: 'SN',
    regionId: null,
    region: null,
    userCrops: [],
    ...overrides,
  };
}

function makeTextMessage(text: string): WebhookMessage {
  return {
    from: '221771234567',
    id: 'wamid.test123',
    timestamp: '1700000000',
    type: 'text',
    text: { body: text },
  };
}

function makeButtonReply(id: string, title: string): WebhookMessage {
  return {
    from: '221771234567',
    id: 'wamid.test123',
    timestamp: '1700000000',
    type: 'interactive',
    interactive: {
      type: 'button',
      button_reply: { id, title },
    },
  };
}

function makeListReply(id: string, title: string): WebhookMessage {
  return {
    from: '221771234567',
    id: 'wamid.test123',
    timestamp: '1700000000',
    type: 'interactive',
    interactive: {
      type: 'list',
      list_reply: { id, title },
    },
  };
}

describe('onboarding service', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockPrisma.phoneAccount.update.mockResolvedValue({} as never);
    mockPrisma.profile.update.mockResolvedValue({} as never);
  });

  describe('NEW state', () => {
    it('auto-detects Senegal from +221 phone and sends welcome then zone list', async () => {
      const user = makeUser({ onboardingState: 'NEW', phoneNumber: '221771234567' });
      const message = makeTextMessage('Bonjour');

      await handleOnboarding(user, message);

      // First call: set countryId on the PhoneAccount
      expect(mockPrisma.phoneAccount.update).toHaveBeenCalledWith({
        where: { id: 'acct_1' },
        data: { countryId: 'SN' },
      });

      // Two messages: plain text welcome + interactive zone list
      expect(mockSendMessage).toHaveBeenCalledTimes(2);
      const [phone1, welcome] = mockSendMessage.mock.calls[0];
      expect(phone1).toBe('221771234567');
      expect(welcome.type).toBe('text');
      const [, zoneList] = mockSendMessage.mock.calls[1];
      expect(zoneList.type).toBe('interactive');
      if (zoneList.type === 'interactive') {
        expect(zoneList.interactive.type).toBe('list');
      }

      // State should go directly to LOCATION_SET (no LANGUAGE_SET step)
      expect(mockPrisma.profile.update).toHaveBeenCalledWith({
        where: { id: 'user_1' },
        data: { onboardingState: 'LOCATION_SET' },
      });
    });

    it('shows country selection for unknown phone prefix', async () => {
      const user = makeUser({ onboardingState: 'NEW', phoneNumber: '33612345678' });
      const message = makeTextMessage('Bonjour');

      await handleOnboarding(user, message);

      expect(mockSendMessage).toHaveBeenCalledOnce();
      const [, payload] = mockSendMessage.mock.calls[0];
      expect(payload.type).toBe('interactive');
      if (payload.type === 'interactive') {
        expect(payload.interactive.type).toBe('button');
        if ('action' in payload.interactive && 'buttons' in payload.interactive.action) {
          expect(payload.interactive.action.buttons).toHaveLength(3);
          expect(payload.interactive.action.buttons[0].reply.id).toBe('country_SN');
          expect(payload.interactive.action.buttons[1].reply.id).toBe('country_GN');
          expect(payload.interactive.action.buttons[2].reply.id).toBe('country_CI');
        }
      }

      expect(mockPrisma.profile.update).toHaveBeenCalledWith({
        where: { id: 'user_1' },
        data: { onboardingState: 'COUNTRY_SET' },
      });
    });

    it('auto-detects Guinea from +224 phone', async () => {
      const user = makeUser({ onboardingState: 'NEW', phoneNumber: '+224621000101' });
      const message = makeTextMessage('Bonjour');

      await handleOnboarding(user, message);

      expect(mockPrisma.phoneAccount.update).toHaveBeenCalledWith({
        where: { id: 'acct_1' },
        data: { countryId: 'GN' },
      });
    });

    it('auto-detects Ivory Coast from +225 phone', async () => {
      const user = makeUser({ onboardingState: 'NEW', phoneNumber: '+2250101000101' });
      const message = makeTextMessage('Bonjour');

      await handleOnboarding(user, message);

      expect(mockPrisma.phoneAccount.update).toHaveBeenCalledWith({
        where: { id: 'acct_1' },
        data: { countryId: 'CI' },
      });
    });
  });

  describe('COUNTRY_SET state', () => {
    it('saves country from button reply and sends welcome then zone list', async () => {
      const user = makeUser({ onboardingState: 'COUNTRY_SET' });
      const message = makeButtonReply('country_GN', '🇬🇳 Guinée');

      await handleOnboarding(user, message);

      // Country is now on phoneAccount; onboarding state is on profile — two separate calls
      expect(mockPrisma.phoneAccount.update).toHaveBeenCalledWith({
        where: { id: 'acct_1' },
        data: { countryId: 'GN' },
      });
      expect(mockPrisma.profile.update).toHaveBeenCalledWith({
        where: { id: 'user_1' },
        data: { onboardingState: 'LOCATION_SET' },
      });

      // Welcome text sent first (contains country name), zone list sent second
      expect(mockSendMessage).toHaveBeenCalledTimes(2);
      const [, welcome] = mockSendMessage.mock.calls[0];
      if (welcome.type === 'text') {
        expect(welcome.text.body).toContain('Guinée');
      }
    });

    it('accepts text "guinée" as fallback for country selection', async () => {
      const user = makeUser({ onboardingState: 'COUNTRY_SET' });
      const message = makeTextMessage('guinée');

      await handleOnboarding(user, message);

      expect(mockPrisma.phoneAccount.update).toHaveBeenCalledWith({
        where: { id: 'acct_1' },
        data: { countryId: 'GN' },
      });
      expect(mockPrisma.profile.update).toHaveBeenCalledWith({
        where: { id: 'user_1' },
        data: { onboardingState: 'LOCATION_SET' },
      });
      expect(mockSendMessage).toHaveBeenCalledTimes(2);
      const [, welcome] = mockSendMessage.mock.calls[0];
      if (welcome.type === 'text') {
        expect(welcome.text.body).toContain('Guinée');
      }
    });

    it('accepts text "senegal" (without accent) as fallback', async () => {
      const user = makeUser({ onboardingState: 'COUNTRY_SET' });
      const message = makeTextMessage('senegal');

      await handleOnboarding(user, message);

      expect(mockPrisma.phoneAccount.update).toHaveBeenCalledWith({
        where: { id: 'acct_1' },
        data: { countryId: 'SN' },
      });
      expect(mockPrisma.profile.update).toHaveBeenCalledWith({
        where: { id: 'user_1' },
        data: { onboardingState: 'LOCATION_SET' },
      });
      expect(mockSendMessage).toHaveBeenCalledTimes(2);
      const [, welcome] = mockSendMessage.mock.calls[0];
      if (welcome.type === 'text') {
        expect(welcome.text.body).toContain('Sénégal');
      }
    });

    it('accepts text "cote d\'ivoire" as fallback', async () => {
      const user = makeUser({ onboardingState: 'COUNTRY_SET' });
      const message = makeTextMessage('cote d\'ivoire');

      await handleOnboarding(user, message);

      expect(mockPrisma.phoneAccount.update).toHaveBeenCalledWith({
        where: { id: 'acct_1' },
        data: { countryId: 'CI' },
      });
      expect(mockPrisma.profile.update).toHaveBeenCalledWith({
        where: { id: 'user_1' },
        data: { onboardingState: 'LOCATION_SET' },
      });
      expect(mockSendMessage).toHaveBeenCalledTimes(2);
      const [, welcome] = mockSendMessage.mock.calls[0];
      if (welcome.type === 'text') {
        expect(welcome.text.body).toContain('Côte d\'Ivoire');
      }
    });

    it('sends retry with text option hint on unrecognized input', async () => {
      const user = makeUser({ onboardingState: 'COUNTRY_SET' });
      const message = makeTextMessage('France');

      const result = await handleOnboarding(user, message);

      expect(result).toContain('Veuillez choisir votre pays');
      expect(result).toContain('tapant le nom');
    });
  });

  describe('LOCATION_SET state', () => {
    it('saves region from list reply and sends crop prompt', async () => {
      const user = makeUser({ onboardingState: 'LOCATION_SET', countryId: 'SN' });
      const message = makeListReply('Kaolack', 'Kaolack');
      mockPrisma.region.findFirst.mockResolvedValueOnce({
        id: 'region_kaolack',
        name: 'Kaolack',
      } as never);

      await handleOnboarding(user, message);

      expect(mockPrisma.profile.update).toHaveBeenCalledWith({
        where: { id: 'user_1' },
        data: { regionId: 'region_kaolack', onboardingState: 'CROPS_SET' },
      });

      expect(mockSendMessage).toHaveBeenCalledOnce();
      const [, payload] = mockSendMessage.mock.calls[0];
      if (payload.type === 'text') {
        expect(payload.text.body).toContain('Kaolack');
        expect(payload.text.body).toContain('arachide');
      }
    });

    it('matches region from text input (case-insensitive)', async () => {
      const user = makeUser({ onboardingState: 'LOCATION_SET', countryId: 'SN' });
      const message = makeTextMessage('kaolack');
      mockPrisma.region.findFirst.mockResolvedValueOnce({
        id: 'region_kaolack',
        name: 'Kaolack',
      } as never);

      await handleOnboarding(user, message);

      expect(mockPrisma.profile.update).toHaveBeenCalledWith({
        where: { id: 'user_1' },
        data: { regionId: 'region_kaolack', onboardingState: 'CROPS_SET' },
      });
    });

    it('captures an inline sub-location from "Région, village" free text', async () => {
      const user = makeUser({ onboardingState: 'LOCATION_SET', countryId: 'SN' });
      const message = makeTextMessage('Kaolack, Ndoffane');
      mockPrisma.region.findFirst.mockResolvedValueOnce({
        id: 'region_kaolack',
        name: 'Kaolack',
      } as never);

      await handleOnboarding(user, message);

      expect(mockPrisma.profile.update).toHaveBeenCalledWith({
        where: { id: 'user_1' },
        data: { regionId: 'region_kaolack', onboardingState: 'CROPS_SET', subLocation: 'Ndoffane' },
      });
    });

    it('matches the region from the pre-comma part, not a region word in the village', async () => {
      // "route de Dakar" must NOT hijack the region away from Kaolack.
      const user = makeUser({ onboardingState: 'LOCATION_SET', countryId: 'SN' });
      const message = makeTextMessage('Kaolack, route de Dakar');
      mockPrisma.region.findFirst.mockResolvedValueOnce({
        id: 'region_kaolack',
        name: 'Kaolack',
      } as never);

      await handleOnboarding(user, message);

      expect(mockPrisma.region.findFirst).toHaveBeenCalledWith({
        where: { name: 'Kaolack', countryId: 'SN' },
      });
      expect(mockPrisma.profile.update).toHaveBeenCalledWith({
        where: { id: 'user_1' },
        data: {
          regionId: 'region_kaolack',
          onboardingState: 'CROPS_SET',
          subLocation: 'route de Dakar',
        },
      });
    });

    it('does not set a sub-location for a plain region name', async () => {
      const user = makeUser({ onboardingState: 'LOCATION_SET', countryId: 'SN' });
      const message = makeTextMessage('Kaolack');
      mockPrisma.region.findFirst.mockResolvedValueOnce({
        id: 'region_kaolack',
        name: 'Kaolack',
      } as never);

      await handleOnboarding(user, message);

      expect(mockPrisma.profile.update).toHaveBeenCalledWith({
        where: { id: 'user_1' },
        data: { regionId: 'region_kaolack', onboardingState: 'CROPS_SET' },
      });
    });

    it('sends retry on unrecognized region', async () => {
      const user = makeUser({ onboardingState: 'LOCATION_SET', countryId: 'SN' });
      const message = makeTextMessage('Paris');

      await handleOnboarding(user, message);

      expect(mockSendMessage).toHaveBeenCalledOnce();
      const [, payload] = mockSendMessage.mock.calls[0];
      if (payload.type === 'text') {
        expect(payload.text.body).toContain('Je n\'ai pas reconnu cette région');
      }
      // Should NOT update onboarding state
      expect(mockPrisma.profile.update).not.toHaveBeenCalled();
    });

    it('does not match a short region name inside an unrelated word (M6)', async () => {
      // Ivory Coast has a region "Man"; "allemand" must NOT resolve to it.
      const user = makeUser({ onboardingState: 'LOCATION_SET', countryId: 'CI' });
      const message = makeTextMessage('allemand');

      await handleOnboarding(user, message);

      // Region was never resolved → no DB lookup, no state change, retry sent.
      expect(mockPrisma.region.findFirst).not.toHaveBeenCalled();
      expect(mockPrisma.profile.update).not.toHaveBeenCalled();
    });

    it('lets a returning user cancel a region change and return to ACTIVE (H6)', async () => {
      const user = makeUser({
        onboardingState: 'LOCATION_SET',
        countryId: 'SN',
        regionId: 'region_kaolack',
        userCrops: [{ crop: { name: 'riz' } }],
      });
      const message = makeTextMessage('annuler');

      await handleOnboarding(user, message);

      expect(mockPrisma.profile.update).toHaveBeenCalledWith({
        where: { id: 'user_1' },
        data: { onboardingState: 'ACTIVE' },
      });
      const [, payload] = mockSendMessage.mock.calls[0];
      if (payload.type === 'text') {
        expect(payload.text.body).toContain('annulé');
      }
    });

    it('shows Guinea regions for GN user selecting zone', async () => {
      const user = makeUser({ onboardingState: 'LOCATION_SET', countryId: 'GN' });
      const message = makeListReply('zone_basse_guinee', 'Basse-Guinée');

      await handleOnboarding(user, message);

      expect(mockSendMessage).toHaveBeenCalledOnce();
      const [, payload] = mockSendMessage.mock.calls[0];
      expect(payload.type).toBe('interactive');
      if (payload.type === 'interactive') {
        if ('action' in payload.interactive && 'sections' in payload.interactive.action) {
          const rows = payload.interactive.action.sections[0].rows;
          const titles = rows.map((r: { title: string }) => r.title);
          expect(titles).toContain('Boké');
          expect(titles).toContain('Kindia');
          expect(titles).toContain('Fria');
          expect(titles).toHaveLength(10); // Basse-Guinée has 10 prefectures
        }
      }
    });

    it('skips crop prompt and confirms for existing user with crops', async () => {
      const user = makeUser({
        onboardingState: 'LOCATION_SET',
        countryId: 'SN',
        userCrops: [
          { crop: { id: 'crop_1', name: 'arachide' } },
          { crop: { id: 'crop_2', name: 'mil' } },
        ],
      });
      const message = makeListReply('Kaolack', 'Kaolack');
      mockPrisma.region.findFirst.mockResolvedValueOnce({
        id: 'region_kaolack',
        name: 'Kaolack',
      } as never);

      await handleOnboarding(user, message);

      // Should set onboardingState back to ACTIVE, not CROPS_SET
      expect(mockPrisma.profile.update).toHaveBeenCalledWith({
        where: { id: 'user_1' },
        data: { regionId: 'region_kaolack', onboardingState: 'ACTIVE' },
      });

      // Should send a confirmation message containing region name and existing crops
      expect(mockSendMessage).toHaveBeenCalledOnce();
      const [, payload] = mockSendMessage.mock.calls[0];
      if (payload.type === 'text') {
        expect(payload.text.body).toContain('Kaolack');
        expect(payload.text.body).toContain('arachide');
        expect(payload.text.body).toContain('mil');
      }
    });

    it('proceeds to crop prompt for new user with no crops', async () => {
      const user = makeUser({
        onboardingState: 'LOCATION_SET',
        countryId: 'SN',
        userCrops: [],
      });
      const message = makeListReply('Kaolack', 'Kaolack');
      mockPrisma.region.findFirst.mockResolvedValueOnce({
        id: 'region_kaolack',
        name: 'Kaolack',
      } as never);

      await handleOnboarding(user, message);

      // Should set onboardingState to CROPS_SET for initial onboarding
      expect(mockPrisma.profile.update).toHaveBeenCalledWith({
        where: { id: 'user_1' },
        data: { regionId: 'region_kaolack', onboardingState: 'CROPS_SET' },
      });

      // Should send crop prompt (contains crop suggestions for the region)
      expect(mockSendMessage).toHaveBeenCalledOnce();
      const [, payload2] = mockSendMessage.mock.calls[0];
      if (payload2.type === 'text') {
        expect(payload2.text.body).toContain('Kaolack');
        expect(payload2.text.body).toContain('arachide');
      }
    });

    it('resolves region from GPS location pin', async () => {
      const user = makeUser({ onboardingState: 'LOCATION_SET', countryId: 'SN' });
      const message: WebhookMessage = {
        from: '221771234567',
        id: 'wamid.loc',
        timestamp: '1700000000',
        type: 'location',
        location: { latitude: 14.15, longitude: -16.07 },
      };
      mockPrisma.region.findFirst.mockResolvedValueOnce({
        id: 'region_kaolack',
        name: 'Kaolack',
      } as never);

      await handleOnboarding(user, message);

      expect(mockPrisma.region.findFirst).toHaveBeenCalledWith({
        where: { name: 'Kaolack', countryId: 'SN' },
      });
      expect(mockPrisma.profile.update).toHaveBeenCalledWith({
        where: { id: 'user_1' },
        data: { regionId: 'region_kaolack', onboardingState: 'CROPS_SET' },
      });
    });
  });

  describe('LOCATION_SET state: region edit by GPS pin', () => {
    it('updates the region and keeps the crops, like a list pick', async () => {
      const user = makeUser({
        onboardingState: 'LOCATION_SET',
        countryId: 'SN',
        userCrops: [{ crop: { id: 'crop_1', name: 'arachide' } }],
      });
      mockPrisma.region.findFirst.mockResolvedValueOnce({ id: 'region_kaolack', name: 'Kaolack' } as never);

      await handleOnboarding(user, {
        from: '221771234567', id: 'wamid.loc', timestamp: '1700000000', type: 'location',
        location: { latitude: 14.15, longitude: -16.07 },
      });

      expect(mockPrisma.profile.update).toHaveBeenCalledWith({
        where: { id: 'user_1' },
        data: { regionId: 'region_kaolack', onboardingState: 'ACTIVE' },
      });
      const [, payload] = mockSendMessage.mock.calls[0];
      expect(payload).toEqual({ type: 'text', text: { body: expect.stringContaining('Région mise à jour') } });
    });
  });

  describe('findRegionFromCoordinates', () => {
    it('returns Kaolack for coordinates near Kaolack', () => {
      const result = findRegionFromCoordinates(14.15, -16.07, 'SN');
      expect(result).toBe('Kaolack');
    });

    it('returns Dakar for coordinates near Dakar', () => {
      const result = findRegionFromCoordinates(14.72, -17.47, 'SN');
      expect(result).toBe('Dakar');
    });

    it('returns Conakry for coordinates near Conakry (Guinea)', () => {
      const result = findRegionFromCoordinates(9.64, -13.58, 'GN');
      expect(result).toBe('Conakry');
    });

    it('returns Abidjan for coordinates near Abidjan (Ivory Coast)', () => {
      const result = findRegionFromCoordinates(5.36, -4.01, 'CI');
      expect(result).toBe('Abidjan');
    });

    it('returns nearest region for coordinates between regions', () => {
      // Coordinates closer to Louga (15.61, -16.22) than Saint-Louis (16.02, -16.49)
      const result = findRegionFromCoordinates(15.6, -16.0, 'SN');
      expect(result).toBe('Louga');
    });

    it('matches nearest region from offset coordinates (not exact centroid)', () => {
      // ~0.15° offset from Kaolack centroid (14.15, -16.07)
      const result = findRegionFromCoordinates(14.28, -15.92, 'SN');
      expect(result).toBe('Kaolack');
    });

    it('returns null for coordinates far outside the country', () => {
      // Paris coordinates — should not match any Senegal region
      const result = findRegionFromCoordinates(48.86, 2.35, 'SN');
      expect(result).toBeNull();
    });
  });

  describe('parseCropsFromText', () => {
    it('never logs what the person typed', () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
      parseCropsFromText('Awa Diop 77 000 00 01', ['arachide']);
      expect(warn).toHaveBeenCalled();
      expect(JSON.stringify(warn.mock.calls)).not.toMatch(/Awa|77 000/);
      warn.mockRestore();
    });

    const knownCrops = ['banane', 'mangue', 'arachide', 'mil', 'tomate', 'oignon', 'riz', 'laitue'];

    it('splits on "et" (French conjunction)', () => {
      const result = parseCropsFromText('banane et mangue', knownCrops);
      expect(result).toEqual(['banane', 'mangue']);
    });

    it('splits "arachide et mil" into 2 matches', () => {
      const result = parseCropsFromText('arachide et mil', knownCrops);
      expect(result).toEqual(['arachide', 'mil']);
    });

    it('splits on "/" separator', () => {
      const result = parseCropsFromText('tomate/oignon', knownCrops);
      expect(result).toEqual(['tomate', 'oignon']);
    });

    it('splits on "+" separator', () => {
      const result = parseCropsFromText('riz + mil', knownCrops);
      expect(result).toEqual(['riz', 'mil']);
    });

    it('handles mixed separators', () => {
      const result = parseCropsFromText('riz, tomate et oignon/mil', knownCrops);
      expect(result).toEqual(['riz', 'tomate', 'oignon', 'mil']);
    });

    it('does NOT split "laitue" on embedded "et"', () => {
      const result = parseCropsFromText('laitue', knownCrops);
      expect(result).toEqual(['laitue']);
    });

    it('splits on "and" (English conjunction)', () => {
      const result = parseCropsFromText('banane and mangue', knownCrops);
      expect(result).toEqual(['banane', 'mangue']);
    });
  });

  describe('demo mode', () => {
    it('sends persona buttons when user types "demo"', async () => {
      const user = makeUser({ onboardingState: 'NEW' });
      const message = makeTextMessage('demo');

      await handleOnboarding(user, message);

      expect(mockSendMessage).toHaveBeenCalledOnce();
      const [, payload] = mockSendMessage.mock.calls[0];
      expect(payload.type).toBe('interactive');
      if (payload.type === 'interactive') {
        expect(payload.interactive.type).toBe('button');
        if ('action' in payload.interactive && 'buttons' in payload.interactive.action) {
          expect(payload.interactive.action.buttons).toHaveLength(2);
          expect(payload.interactive.action.buttons[0].reply.id).toBe('demo_mamadou');
          expect(payload.interactive.action.buttons[1].reply.id).toBe('demo_aissatou');
        }
      }
    });

    it('sends persona buttons when user types "essai"', async () => {
      const user = makeUser({ onboardingState: 'COUNTRY_SET' });
      const message = makeTextMessage('essai');

      await handleOnboarding(user, message);

      expect(mockSendMessage).toHaveBeenCalledOnce();
      const [, payload] = mockSendMessage.mock.calls[0];
      expect(payload.type).toBe('interactive');
      if (payload.type === 'interactive') {
        expect(payload.interactive.type).toBe('button');
      }
    });

    it('sends persona buttons when user types "/demo"', async () => {
      const user = makeUser({ onboardingState: 'LOCATION_SET' });
      const message = makeTextMessage('/demo');

      await handleOnboarding(user, message);

      expect(mockSendMessage).toHaveBeenCalledOnce();
      const [, payload] = mockSendMessage.mock.calls[0];
      expect(payload.type).toBe('interactive');
      if (payload.type === 'interactive') {
        expect(payload.interactive.type).toBe('button');
      }
    });

    it('applies Mamadou persona on button reply', async () => {
      const user = makeUser({ onboardingState: 'NEW' });
      const message = makeButtonReply('demo_mamadou', 'Mamadou (Kindia)');

      mockPrisma.region.findFirst.mockResolvedValueOnce({
        id: 'region_kindia',
        name: 'Kindia',
      } as never);
      (prisma.crop.findMany as ReturnType<typeof vi.fn>).mockResolvedValueOnce([
        { id: 'crop_banane', name: 'banane', category: 'fruit' },
        { id: 'crop_mangue', name: 'mangue', category: 'fruit' },
        { id: 'crop_ananas', name: 'ananas', category: 'fruit' },
      ] as never);
      mockPrisma.userCrop.deleteMany.mockResolvedValueOnce({ count: 0 } as never);
      mockPrisma.userCrop.createMany.mockResolvedValueOnce({ count: 3 } as never);

      const result = await handleOnboarding(user, message);

      // Country goes to phoneAccount; region + onboardingState go to profile
      expect(mockPrisma.phoneAccount.update).toHaveBeenCalledWith({
        where: { id: 'acct_1' },
        data: { countryId: 'GN' },
      });
      expect(mockPrisma.profile.update).toHaveBeenCalledWith({
        where: { id: 'user_1' },
        data: {
          regionId: 'region_kindia',
          onboardingState: 'ACTIVE',
        },
      });

      expect(mockPrisma.userCrop.createMany).toHaveBeenCalledWith({
        data: [
          { profileId: 'user_1', cropId: 'crop_banane' },
          { profileId: 'user_1', cropId: 'crop_mangue' },
          { profileId: 'user_1', cropId: 'crop_ananas' },
        ],
        skipDuplicates: true,
      });

      expect(result).toContain('Mamadou');
      expect(result).toContain('Kindia');
      expect(result).toContain('banane');
    });

    it('applies Aissatou persona on button reply', async () => {
      const user = makeUser({ onboardingState: 'CROPS_SET' });
      const message = makeButtonReply('demo_aissatou', 'Aissatou (Kankan)');

      mockPrisma.region.findFirst.mockResolvedValueOnce({
        id: 'region_kankan',
        name: 'Kankan',
      } as never);
      (prisma.crop.findMany as ReturnType<typeof vi.fn>).mockResolvedValueOnce([
        { id: 'crop_riz', name: 'riz', category: 'cereal' },
        { id: 'crop_mais', name: 'maïs', category: 'cereal' },
        { id: 'crop_arachide', name: 'arachide', category: 'oilseed' },
      ] as never);
      mockPrisma.userCrop.deleteMany.mockResolvedValueOnce({ count: 0 } as never);
      mockPrisma.userCrop.createMany.mockResolvedValueOnce({ count: 3 } as never);

      const result = await handleOnboarding(user, message);

      // Country goes to phoneAccount; region + onboardingState go to profile
      expect(mockPrisma.phoneAccount.update).toHaveBeenCalledWith({
        where: { id: 'acct_1' },
        data: { countryId: 'GN' },
      });
      expect(mockPrisma.profile.update).toHaveBeenCalledWith({
        where: { id: 'user_1' },
        data: {
          regionId: 'region_kankan',
          onboardingState: 'ACTIVE',
        },
      });

      expect(result).toContain('Aissatou');
      expect(result).toContain('Kankan');
    });

    it('handles missing demo region gracefully', async () => {
      const user = makeUser({ onboardingState: 'NEW' });
      const message = makeButtonReply('demo_mamadou', 'Mamadou (Kindia)');

      mockPrisma.region.findFirst.mockResolvedValueOnce(null);

      const result = await handleOnboarding(user, message);

      expect(result).toContain('introuvable');
      expect(mockPrisma.userCrop.createMany).not.toHaveBeenCalled();
    });
  });

  describe('CROPS_SET state', () => {
    const allCrops = [
      { id: 'crop_arachide', name: 'arachide', category: 'oilseed' },
      { id: 'crop_mil', name: 'mil', category: 'cereal' },
      { id: 'crop_tomate', name: 'tomate', category: 'vegetable' },
      { id: 'crop_riz', name: 'riz', category: 'cereal' },
    ];

    it('saves valid crops and sends confirmation', async () => {
      const user = makeUser({
        onboardingState: 'CROPS_SET',
        regionId: 'region_kaolack',
        region: { id: 'region_kaolack', name: 'Kaolack' },
      });
      const message = makeTextMessage('arachide, mil, tomate');
      mockPrisma.crop.findMany.mockResolvedValueOnce(allCrops as never);
      mockPrisma.userCrop.createMany.mockResolvedValueOnce({ count: 3 } as never);

      await handleOnboarding(user, message);

      expect(mockPrisma.userCrop.createMany).toHaveBeenCalledWith({
        data: [
          { profileId: 'user_1', cropId: 'crop_arachide' },
          { profileId: 'user_1', cropId: 'crop_mil' },
          { profileId: 'user_1', cropId: 'crop_tomate' },
        ],
        skipDuplicates: true,
      });

      expect(mockPrisma.profile.update).toHaveBeenCalledWith({
        where: { id: 'user_1' },
        data: { onboardingState: 'ACTIVE' },
      });

      expect(mockSendMessage).toHaveBeenCalledOnce();
      const [, payload] = mockSendMessage.mock.calls[0];
      if (payload.type === 'text') {
        expect(payload.text.body).toContain('Profil enregistré');
        expect(payload.text.body).toContain('Kaolack');
        expect(payload.text.body).toContain('arachide');
      }
    });

    it('saves only recognized crops and warns about unrecognized ones', async () => {
      const consoleSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
      const user = makeUser({
        onboardingState: 'CROPS_SET',
        regionId: 'region_kaolack',
        region: { id: 'region_kaolack', name: 'Kaolack' },
      });
      const message = makeTextMessage('arachide, banane, patate');
      mockPrisma.crop.findMany.mockResolvedValueOnce(allCrops as never);
      mockPrisma.userCrop.createMany.mockResolvedValueOnce({ count: 1 } as never);

      await handleOnboarding(user, message);

      // Only arachide should be saved
      expect(mockPrisma.userCrop.createMany).toHaveBeenCalledWith({
        data: [{ profileId: 'user_1', cropId: 'crop_arachide' }],
        skipDuplicates: true,
      });
      expect(mockPrisma.profile.update).toHaveBeenCalledWith({
        where: { id: 'user_1' },
        data: { onboardingState: 'ACTIVE' },
      });
      // Warning included in confirmation
      const [, payload] = mockSendMessage.mock.calls[0];
      if (payload.type === 'text') {
        expect(payload.text.body).toContain('⚠️ Non reconnu');
        expect(payload.text.body).toContain('banane');
        expect(payload.text.body).toContain('patate');
      }
      consoleSpy.mockRestore();
    });

    it('maps numeric input to region crops by index', async () => {
      const user = makeUser({
        onboardingState: 'CROPS_SET',
        countryId: 'SN',
        regionId: 'region_kaolack',
        region: { id: 'region_kaolack', name: 'Kaolack' },
      });
      // Kaolack crops: ['arachide', 'mil', 'niébé', 'pastèque'] → 1=arachide, 2=mil
      const message = makeTextMessage('1, 2');
      mockPrisma.crop.findMany.mockResolvedValueOnce(allCrops as never);
      mockPrisma.userCrop.createMany.mockResolvedValueOnce({ count: 2 } as never);

      await handleOnboarding(user, message);

      expect(mockPrisma.userCrop.createMany).toHaveBeenCalledWith({
        data: [
          { profileId: 'user_1', cropId: 'crop_arachide' },
          { profileId: 'user_1', cropId: 'crop_mil' },
        ],
        skipDuplicates: true,
      });
      expect(mockPrisma.profile.update).toHaveBeenCalledWith({
        where: { id: 'user_1' },
        data: { onboardingState: 'ACTIVE' },
      });
    });

    it('sends retry when no valid crops found', async () => {
      const consoleSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
      const user = makeUser({ onboardingState: 'CROPS_SET' });
      const message = makeTextMessage('banane, kiwi');
      mockPrisma.crop.findMany.mockResolvedValueOnce(allCrops as never);

      await handleOnboarding(user, message);

      expect(mockPrisma.userCrop.createMany).not.toHaveBeenCalled();
      expect(mockSendMessage).toHaveBeenCalledOnce();
      const [, payload] = mockSendMessage.mock.calls[0];
      if (payload.type === 'text') {
        expect(payload.text.body).toContain('Je n\'ai reconnu aucune culture');
      }
      consoleSpy.mockRestore();
    });

    it('replaces the crops atomically, so an edit never leaves a half-saved list', async () => {
      const user = makeUser({
        onboardingState: 'CROPS_SET',
        regionId: 'region_kaolack',
        region: { id: 'region_kaolack', name: 'Kaolack' },
        userCrops: [{ crop: { id: 'crop_riz', name: 'riz' } }],
      });
      mockPrisma.crop.findMany.mockResolvedValueOnce(allCrops as never);

      await handleOnboarding(user, makeTextMessage('arachide, mil'));

      expect(mockPrisma.$transaction).toHaveBeenCalledOnce();
      expect(mockPrisma.userCrop.deleteMany).toHaveBeenCalledWith({ where: { profileId: 'user_1' } });
      expect(mockPrisma.userCrop.createMany).toHaveBeenCalledWith({
        data: [
          { profileId: 'user_1', cropId: 'crop_arachide' },
          { profileId: 'user_1', cropId: 'crop_mil' },
        ],
        skipDuplicates: true,
      });
    });

    it.each(['annuler', 'retour'])('"%s" during a crop edit keeps the current crops and returns to ACTIVE', async (cancel) => {
      const user = makeUser({
        onboardingState: 'CROPS_SET',
        regionId: 'region_kaolack',
        region: { id: 'region_kaolack', name: 'Kaolack' },
        userCrops: [{ crop: { id: 'crop_riz', name: 'riz' } }],
      });

      await handleOnboarding(user, makeTextMessage(cancel));

      expect(mockPrisma.userCrop.deleteMany).not.toHaveBeenCalled();
      expect(mockPrisma.userCrop.createMany).not.toHaveBeenCalled();
      expect(mockPrisma.profile.update).toHaveBeenCalledWith({
        where: { id: 'user_1' },
        data: { onboardingState: 'ACTIVE' },
      });
      const [, payload] = mockSendMessage.mock.calls[0];
      expect(payload).toEqual({ type: 'text', text: { body: expect.stringContaining('riz') } });
    });

    it('mid-edit, an answer with no crop in it leaves the edit with the crops kept', async () => {
      const user = makeUser({
        onboardingState: 'CROPS_SET',
        regionId: 'region_kaolack',
        region: { id: 'region_kaolack', name: 'Kaolack' },
        userCrops: [{ crop: { id: 'crop_riz', name: 'riz' } }],
      });
      mockPrisma.crop.findMany.mockResolvedValueOnce(allCrops as never);

      await handleOnboarding(user, makeTextMessage('comment lutter contre les criquets ?'));

      expect(mockPrisma.$transaction).not.toHaveBeenCalled();
      expect(mockPrisma.profile.update).toHaveBeenCalledWith({ where: { id: 'user_1' }, data: { onboardingState: 'ACTIVE' } });
      const [, payload] = mockSendMessage.mock.calls[0];
      expect(payload).toEqual({ type: 'text', text: { body: expect.stringContaining('Vos cultures restent : riz') } });
    });

    it('"annuler" during first-time setup (no crops yet) is not a way out', async () => {
      const user = makeUser({
        onboardingState: 'CROPS_SET',
        regionId: 'region_kaolack',
        region: { id: 'region_kaolack', name: 'Kaolack' },
      });
      mockPrisma.crop.findMany.mockResolvedValueOnce(allCrops as never);

      await handleOnboarding(user, makeTextMessage('annuler'));

      expect(mockPrisma.profile.update).not.toHaveBeenCalled();
    });
  });

  describe('sendCropPrompt', () => {
    it('during an edit, shows the current crops and how to keep them', async () => {
      await sendCropPrompt('221771234567', 'Kaolack', 'SN', ['riz', 'mil']);

      const [, payload] = mockSendMessage.mock.calls[0];
      if (payload.type !== 'text') throw new Error('expected text');
      expect(payload.text.body).not.toContain('Région enregistrée');
      expect(payload.text.body).toContain('riz, mil');
      expect(payload.text.body).toContain('annuler');
    });

    it('during setup, confirms the region', async () => {
      await sendCropPrompt('221771234567', 'Kaolack', 'SN');

      const [, payload] = mockSendMessage.mock.calls[0];
      if (payload.type !== 'text') throw new Error('expected text');
      expect(payload.text.body).toContain('Région enregistrée : Kaolack');
    });
  });

  describe('resendPendingStep', () => {
    it('LOCATION_SET: re-sends the region list without changing state', async () => {
      await resendPendingStep(makeUser({ onboardingState: 'LOCATION_SET' }));

      const [, payload] = mockSendMessage.mock.calls[0];
      expect(payload).toEqual(expect.objectContaining({ type: 'interactive' }));
      expect(mockPrisma.profile.update).not.toHaveBeenCalled();
    });

    it('CROPS_SET with a region: re-sends the crop prompt', async () => {
      await resendPendingStep(makeUser({
        onboardingState: 'CROPS_SET',
        regionId: 'region_kaolack',
        region: { id: 'region_kaolack', name: 'Kaolack' },
      }));

      const [, payload] = mockSendMessage.mock.calls[0];
      expect(payload).toEqual({ type: 'text', text: { body: expect.stringContaining('Quelles cultures') } });
    });

    it('ACTIVE: sends nothing', async () => {
      await resendPendingStep(makeUser({ onboardingState: 'ACTIVE' }));

      expect(mockSendMessage).not.toHaveBeenCalled();
    });
  });
});
