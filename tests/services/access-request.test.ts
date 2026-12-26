import { describe, it, expect, vi, beforeEach } from 'vitest';
import { resetConfigCache } from '../../src/lib/config.js';

vi.mock('../../src/lib/prisma.js', () => ({
  prisma: {
    accessRequest: {
      findFirst: vi.fn(),
      findUnique: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
    },
    allowedPhone: {
      findUnique: vi.fn(),
      findMany: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
    },
    region: {
      findFirst: vi.fn(),
    },
    crop: {
      findMany: vi.fn(),
    },
    userCrop: {
      createMany: vi.fn(),
    },
    phoneAccount: {
      findUnique: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
    },
    profile: {
      create: vi.fn(),
    },
    auditLog: {
      create: vi.fn().mockResolvedValue({}),
    },
  },
}));

vi.mock('../../src/services/whatsapp.js', () => ({
  sendMessage: vi.fn(),
}));

import { prisma } from '../../src/lib/prisma.js';
import { sendMessage } from '../../src/services/whatsapp.js';
import { getCountryRegions } from '../../src/lib/country-config.js';
import { mayUseDatabase } from '../../src/services/authorization.js';
import {
  handleUnauthorizedMessage,
  handleAdminAccessAction,
  isAccessRequestButton,
} from '../../src/services/access-request.js';

const mockPrisma = vi.mocked(prisma);
const mockSendMessage = vi.mocked(sendMessage);

const TEST_ENV = {
  DATABASE_URL: 'postgresql://localhost/test',
  WHATSAPP_TOKEN: 'test_wa_token',
  WHATSAPP_VERIFY_TOKEN: 'my_verify_token',
  WHATSAPP_PHONE_NUMBER_ID: '999888777',
  WHATSAPP_APP_SECRET: 'test_app_secret',
  CLAUDE_API_KEY: 'sk-ant-test',
  ADMIN_API_KEY: 'admin_key',
  ADMIN_PHONE: '221770000001',
};

function textMessage(from: string, body: string) {
  return {
    from,
    id: 'wamid.test',
    timestamp: '1700000000',
    type: 'text' as const,
    text: { body },
  };
}

function buttonMessage(from: string, buttonId: string, title: string) {
  return {
    from,
    id: 'wamid.test',
    timestamp: '1700000000',
    type: 'interactive' as const,
    interactive: {
      type: 'button',
      button_reply: { id: buttonId, title },
    },
  };
}

function listMessage(from: string, listId: string, title: string) {
  return {
    from,
    id: 'wamid.test',
    timestamp: '1700000000',
    type: 'interactive' as const,
    interactive: {
      type: 'list',
      list_reply: { id: listId, title },
    },
  };
}

describe('access-request service', () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    resetConfigCache();
    process.env = { ...originalEnv, ...TEST_ENV };
    vi.clearAllMocks();
    mockSendMessage.mockResolvedValue(undefined);
    // Default setup for phoneAccount + profile (used by attachAccountAndProfile)
    mockPrisma.phoneAccount.create.mockResolvedValue({ id: 'acct_1' } as never);
    mockPrisma.phoneAccount.update.mockResolvedValue({} as never);
    mockPrisma.profile.create.mockResolvedValue({ id: 'user_new' } as never);
  });

  describe('isAccessRequestButton', () => {
    it('returns true for ar_approve_* buttons', () => {
      expect(isAccessRequestButton('ar_approve_abc123')).toBe(true);
    });

    it('returns true for ar_deny_* buttons', () => {
      expect(isAccessRequestButton('ar_deny_abc123')).toBe(true);
    });

    it('returns false for other buttons', () => {
      expect(isAccessRequestButton('ar_request_access')).toBe(false);
      expect(isAccessRequestButton('feedback_oui')).toBe(false);
      expect(isAccessRequestButton('profile_view')).toBe(false);
    });
  });

  describe('handleUnauthorizedMessage', () => {
    it('captures an agent referral code from the first message (Story 1.5)', async () => {
      mockPrisma.accessRequest.findFirst.mockResolvedValueOnce(null as never);
      mockPrisma.accessRequest.create.mockResolvedValueOnce({ id: 'req_2', state: 'WELCOME' } as never);

      await handleUnauthorizedMessage(
        '221771234567',
        'Moussa',
        textMessage('221771234567', 'Bonjour, je viens de la part d\'un agent (REF-ABC123)'),
      );

      expect(mockPrisma.accessRequest.create).toHaveBeenCalledWith({
        data: expect.objectContaining({ referredByCode: 'ABC123' }),
      });
    });

    it('creates new request and sends welcome for first contact', async () => {
      mockPrisma.accessRequest.findFirst.mockResolvedValueOnce(null as never);
      mockPrisma.accessRequest.create.mockResolvedValueOnce({
        id: 'req_1',
        phoneNumber: '221771234567',
        displayName: 'Moussa',
        state: 'WELCOME',
      } as never);

      await handleUnauthorizedMessage(
        '221771234567',
        'Moussa',
        textMessage('221771234567', 'Bonjour'),
      );

      expect(mockPrisma.accessRequest.create).toHaveBeenCalledWith({
        data: {
          phoneNumber: '221771234567',
          displayName: 'Moussa',
          state: 'WELCOME',
          referredByCode: null,
        },
      });
      // Should send welcome with buttons
      expect(mockSendMessage).toHaveBeenCalledWith(
        '221771234567',
        expect.objectContaining({
          type: 'interactive',
          interactive: expect.objectContaining({
            type: 'button',
          }),
        }),
      );
    });

    it('returns "in progress" for already PENDING request', async () => {
      mockPrisma.accessRequest.findFirst.mockResolvedValueOnce({
        id: 'req_1',
        phoneNumber: '221771234567',
        state: 'PENDING',
      } as never);

      await handleUnauthorizedMessage(
        '221771234567',
        'Moussa',
        textMessage('221771234567', 'Bonjour'),
      );

      expect(mockSendMessage).toHaveBeenCalledWith(
        '221771234567',
        expect.objectContaining({
          type: 'text',
          text: expect.objectContaining({
            body: expect.stringContaining('en cours de traitement'),
          }),
        }),
      );
    });

    it('full flow: welcome → name → region → crops → role → PENDING', async () => {
      const phone = '221771234567';
      const requestId = 'req_flow';

      // Step 1: Welcome → user clicks "Demander l'acces"
      const request = {
        id: requestId,
        phoneNumber: phone,
        displayName: 'Moussa',
        name: null,
        countryId: null,
        regionName: null,
        crops: null,
        role: null,
        state: 'WELCOME',
        adminNote: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      mockPrisma.accessRequest.findFirst.mockResolvedValueOnce(request as never);
      mockPrisma.accessRequest.update.mockResolvedValueOnce({ ...request, state: 'NAME_ASKED' } as never);

      await handleUnauthorizedMessage(
        phone,
        'Moussa',
        buttonMessage(phone, 'ar_request_access', 'Demander l\'acces'),
      );

      expect(mockPrisma.accessRequest.update).toHaveBeenCalledWith({
        where: { id: requestId },
        data: { state: 'NAME_ASKED' },
      });
      expect(mockSendMessage).toHaveBeenCalledWith(
        phone,
        expect.objectContaining({
          text: expect.objectContaining({ body: 'Quel est votre nom complet ?' }),
        }),
      );

      // Step 2: Name → sends region prompt
      vi.clearAllMocks();
      mockSendMessage.mockResolvedValue(undefined);
      const nameRequest = { ...request, state: 'NAME_ASKED' };
      mockPrisma.accessRequest.findFirst.mockResolvedValueOnce(nameRequest as never);
      mockPrisma.accessRequest.update
        .mockResolvedValueOnce({ ...nameRequest, name: 'Moussa Diallo' } as never)
        .mockResolvedValueOnce({ ...nameRequest, countryId: 'SN' } as never);

      await handleUnauthorizedMessage(
        phone,
        'Moussa',
        textMessage(phone, 'Moussa Diallo'),
      );

      expect(mockPrisma.accessRequest.update).toHaveBeenCalledWith({
        where: { id: requestId },
        data: { name: 'Moussa Diallo', state: 'REGION_ASKED' },
      });

      // Step 3: Region → sends crops prompt
      vi.clearAllMocks();
      mockSendMessage.mockResolvedValue(undefined);
      const regionRequest = { ...request, state: 'REGION_ASKED', countryId: 'SN', name: 'Moussa Diallo' };
      mockPrisma.accessRequest.findFirst.mockResolvedValueOnce(regionRequest as never);
      mockPrisma.accessRequest.update.mockResolvedValueOnce({ ...regionRequest, regionName: 'Kaolack' } as never);

      await handleUnauthorizedMessage(
        phone,
        'Moussa',
        listMessage(phone, 'ar_region_Kaolack', 'Kaolack'),
      );

      expect(mockPrisma.accessRequest.update).toHaveBeenCalledWith({
        where: { id: requestId },
        data: { regionName: 'Kaolack', state: 'CROPS_ASKED' },
      });

      // Step 4: Crops → sends role buttons
      vi.clearAllMocks();
      mockSendMessage.mockResolvedValue(undefined);
      const cropsRequest = { ...regionRequest, state: 'CROPS_ASKED', regionName: 'Kaolack' };
      mockPrisma.accessRequest.findFirst.mockResolvedValueOnce(cropsRequest as never);
      mockPrisma.accessRequest.update.mockResolvedValueOnce({ ...cropsRequest, crops: 'riz, arachide, mil' } as never);

      await handleUnauthorizedMessage(
        phone,
        'Moussa',
        textMessage(phone, 'riz, arachide, mil'),
      );

      expect(mockPrisma.accessRequest.update).toHaveBeenCalledWith({
        where: { id: requestId },
        data: { crops: 'riz, arachide, mil', state: 'ROLE_ASKED' },
      });

      // Step 5: Role → PENDING + admin notification
      vi.clearAllMocks();
      mockSendMessage.mockResolvedValue(undefined);
      const roleRequest = { ...cropsRequest, state: 'ROLE_ASKED', crops: 'riz, arachide, mil' };
      mockPrisma.accessRequest.findFirst.mockResolvedValueOnce(roleRequest as never);
      mockPrisma.accessRequest.update.mockResolvedValueOnce({ ...roleRequest, role: 'Agriculteur', state: 'PENDING' } as never);

      await handleUnauthorizedMessage(
        phone,
        'Moussa',
        buttonMessage(phone, 'ar_role_farmer', 'Agriculteur'),
      );

      expect(mockPrisma.accessRequest.update).toHaveBeenCalledWith({
        where: { id: requestId },
        data: { role: 'Agriculteur', state: 'PENDING' },
      });

      // Should send confirmation to user
      expect(mockSendMessage).toHaveBeenCalledWith(
        phone,
        expect.objectContaining({
          text: expect.objectContaining({
            body: expect.stringContaining('Recapitulatif'),
          }),
        }),
      );

      // Should notify admin
      expect(mockSendMessage).toHaveBeenCalledWith(
        '221770000001',
        expect.objectContaining({
          text: expect.objectContaining({
            body: expect.stringContaining('Nouvelle demande'),
          }),
        }),
      );
    });

    it('sends learn more info and re-offers access button', async () => {
      const request = {
        id: 'req_lm',
        phoneNumber: '221771234567',
        state: 'WELCOME',
        displayName: null,
        name: null,
        countryId: null,
        regionName: null,
        crops: null,
        role: null,
        adminNote: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      mockPrisma.accessRequest.findFirst.mockResolvedValueOnce(request as never);

      await handleUnauthorizedMessage(
        '221771234567',
        undefined,
        buttonMessage('221771234567', 'ar_learn_more', 'En savoir plus'),
      );

      // Should send info text + re-offer button
      expect(mockSendMessage).toHaveBeenCalledTimes(2);
      expect(mockSendMessage).toHaveBeenCalledWith(
        '221771234567',
        expect.objectContaining({
          text: expect.objectContaining({
            body: expect.stringContaining('Conseils agricoles'),
          }),
        }),
      );
    });

    it.each(['SN', 'GN', 'CI'] as const)('never sends a %s list that WhatsApp refuses (more than 10 rows)', async (countryId) => {
      const request = { id: 'req_z', phoneNumber: '221771234567', state: 'REGION_ASKED', countryId };
      const rowsSent = () => {
        const payload = mockSendMessage.mock.calls.at(-1)?.[1] as unknown as {
          interactive: { action: { sections: { rows: { id: string }[] }[] } };
        };
        return payload.interactive.action.sections.flatMap((section) => section.rows);
      };
      mockPrisma.accessRequest.findFirst.mockResolvedValue(request as never);

      await handleUnauthorizedMessage(request.phoneNumber, undefined, textMessage(request.phoneNumber, 'inconnu'));
      const zones = rowsSent();
      expect(zones.length).toBeLessThanOrEqual(10);

      const regions: string[] = [];
      for (const zone of zones) {
        await handleUnauthorizedMessage(request.phoneNumber, undefined, listMessage(request.phoneNumber, zone.id, zone.id));
        expect(rowsSent().length).toBeLessThanOrEqual(10);
        regions.push(...rowsSent().map((row) => row.id));
      }
      expect(regions.sort()).toEqual([...getCountryRegions(countryId)].sort());

      // Every region offered can be chosen.
      for (const region of regions) {
        await handleUnauthorizedMessage(request.phoneNumber, undefined, listMessage(request.phoneNumber, region, region));
        expect(mockPrisma.accessRequest.update).toHaveBeenLastCalledWith({
          where: { id: 'req_z' },
          data: { regionName: region, state: 'CROPS_ASKED' },
        });
      }
      mockPrisma.accessRequest.findFirst.mockReset();
    });

    it('lets a person correct their region from the list, instead of saving it as a crop', async () => {
      const request = { id: 'req_c', phoneNumber: '224620000001', state: 'CROPS_ASKED', countryId: 'GN', regionName: 'Boké' };
      mockPrisma.accessRequest.findFirst.mockResolvedValueOnce(request as never);

      await handleUnauthorizedMessage(request.phoneNumber, undefined, listMessage(request.phoneNumber, 'Kindia', 'Kindia'));

      expect(mockPrisma.accessRequest.update).toHaveBeenLastCalledWith({
        where: { id: 'req_c' },
        data: { regionName: 'Kindia', state: 'CROPS_ASKED' },
      });
    });

    it('expects a region again after a zone is tapped at the crops step', async () => {
      const request = { id: 'req_z2', phoneNumber: '224620000001', state: 'CROPS_ASKED', countryId: 'GN', regionName: 'Boké' };
      mockPrisma.accessRequest.findFirst.mockResolvedValueOnce({ ...request, state: 'REGION_ASKED' } as never);
      await handleUnauthorizedMessage(request.phoneNumber, undefined, textMessage(request.phoneNumber, 'inconnu'));
      const payload = mockSendMessage.mock.calls.at(-1)?.[1] as unknown as {
        interactive: { action: { sections: { rows: { id: string }[] }[] } };
      };
      const zoneId = payload.interactive.action.sections[0].rows[0].id;

      mockPrisma.accessRequest.findFirst.mockResolvedValueOnce(request as never);
      await handleUnauthorizedMessage(request.phoneNumber, undefined, listMessage(request.phoneNumber, zoneId, zoneId));

      expect(mockPrisma.accessRequest.update).toHaveBeenLastCalledWith({ where: { id: 'req_z2' }, data: { state: 'REGION_ASKED' } });
    });

    it('ignores a region id that is not in the country list (forged list reply)', async () => {
      const regionRequest = { id: 'req_r', phoneNumber: '221771234567', state: 'REGION_ASKED', countryId: 'SN' };
      mockPrisma.accessRequest.findFirst.mockResolvedValueOnce(regionRequest as never);

      await handleUnauthorizedMessage(
        '221771234567',
        'Moussa',
        listMessage('221771234567', 'ar_region_<script>', '<script>'),
      );

      expect(mockPrisma.accessRequest.update).not.toHaveBeenCalled();
      expect(mockSendMessage).toHaveBeenCalledWith('221771234567', {
        type: 'text',
        text: { body: expect.stringContaining('Region non reconnue') },
      });
    });
  });

  describe('handleAdminAccessAction', () => {
    it('approves request, creates AllowedPhone, notifies user', async () => {
      const request = {
        id: 'req_1',
        phoneNumber: '221771234567',
        name: 'Moussa Diallo',
        state: 'PENDING',
        countryId: 'SN',
        regionName: 'Kaolack',
        crops: 'riz',
        role: 'Agriculteur',
        displayName: null,
        adminNote: null,
        linkedProfileId: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      mockPrisma.accessRequest.findUnique.mockResolvedValueOnce(request as never);
      mockPrisma.accessRequest.update.mockResolvedValue({ ...request, state: 'APPROVED' } as never);
      mockPrisma.allowedPhone.findUnique.mockResolvedValueOnce(null as never);
      mockPrisma.allowedPhone.create.mockResolvedValueOnce({} as never);
      // seedProfileFromAccessRequest path
      mockPrisma.region.findFirst.mockResolvedValueOnce({ id: 'region_kaolack', name: 'Kaolack' } as never);
      mockPrisma.crop.findMany.mockResolvedValueOnce([{ id: 'crop_riz', name: 'riz' }] as never);
      mockPrisma.phoneAccount.findUnique.mockResolvedValueOnce(null as never);
      mockPrisma.phoneAccount.create.mockResolvedValueOnce({ id: 'acct_1' } as never);
      mockPrisma.profile.create.mockResolvedValueOnce({ id: 'prof_new' } as never);
      mockPrisma.phoneAccount.update.mockResolvedValueOnce({} as never);
      mockPrisma.userCrop.createMany.mockResolvedValueOnce({} as never);

      // The number counts as a stranger until the approval.
      mockPrisma.allowedPhone.findMany.mockResolvedValue([]);
      await mayUseDatabase('221771234567');

      await handleAdminAccessAction('ar_approve_req_1', '221770000001');

      await mayUseDatabase('221771234567');
      expect(mockPrisma.allowedPhone.findMany).toHaveBeenCalledTimes(2);
      expect(mockPrisma.auditLog.create).toHaveBeenCalledWith({
        data: { action: 'request_approved', targetPhone: expect.stringMatching(/^[a-f0-9]{64}$/), metadata: { requestId: 'req_1' } },
      });

      expect(mockPrisma.accessRequest.update).toHaveBeenCalledWith({
        where: { id: 'req_1' },
        data: { state: 'APPROVED' },
      });
      expect(mockPrisma.allowedPhone.create).toHaveBeenCalledWith({
        data: {
          phoneNumber: '221771234567',
          note: expect.stringContaining('Moussa Diallo'),
        },
      });
      // Notify user
      expect(mockSendMessage).toHaveBeenCalledWith(
        '221771234567',
        expect.objectContaining({
          text: expect.objectContaining({
            body: expect.stringContaining('approuvee'),
          }),
        }),
      );
      // Confirm to admin
      expect(mockSendMessage).toHaveBeenCalledWith(
        '221770000001',
        expect.objectContaining({
          text: expect.objectContaining({
            body: expect.stringContaining('approuve'),
          }),
        }),
      );
    });

    it('seeds the user from the request on approval (no double onboarding)', async () => {
      const request = {
        id: 'req_seed',
        phoneNumber: '221771234567',
        name: 'Moussa Diallo',
        state: 'PENDING',
        countryId: 'SN',
        regionName: 'Kaolack',
        crops: 'riz, arachide',
        role: 'Fournisseur',
        displayName: null,
        adminNote: null,
        linkedProfileId: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      mockPrisma.accessRequest.findUnique.mockResolvedValueOnce(request as never);
      mockPrisma.accessRequest.update.mockResolvedValue({ ...request } as never);
      mockPrisma.allowedPhone.findUnique.mockResolvedValueOnce(null as never);
      mockPrisma.allowedPhone.create.mockResolvedValueOnce({} as never);
      mockPrisma.region.findFirst.mockResolvedValueOnce({ id: 'region_kaolack', name: 'Kaolack' } as never);
      mockPrisma.crop.findMany.mockResolvedValueOnce([
        { id: 'crop_riz', name: 'riz' },
        { id: 'crop_arachide', name: 'arachide' },
      ] as never);
      mockPrisma.phoneAccount.findUnique.mockResolvedValueOnce(null as never);
      mockPrisma.phoneAccount.create.mockResolvedValueOnce({ id: 'acct_1' } as never);
      mockPrisma.profile.create.mockResolvedValueOnce({ id: 'prof_new' } as never);
      mockPrisma.phoneAccount.update.mockResolvedValueOnce({} as never);
      mockPrisma.userCrop.createMany.mockResolvedValueOnce({} as never);

      await handleAdminAccessAction('ar_approve_req_seed', '221770000001');

      // Region + crops both resolved → profile lands ACTIVE, role mapped from label
      expect(mockPrisma.phoneAccount.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ phoneNumber: '221771234567', countryId: 'SN' }),
        }),
      );
      expect(mockPrisma.profile.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            accountId: 'acct_1',
            displayName: 'Moussa Diallo',
            role: 'supplier',
            regionId: 'region_kaolack',
            onboardingState: 'ACTIVE',
          }),
        }),
      );
      // Crops connected via the new profile id
      expect(mockPrisma.userCrop.createMany).toHaveBeenCalledWith({
        data: expect.arrayContaining([
          { profileId: 'prof_new', cropId: 'crop_riz' },
          { profileId: 'prof_new', cropId: 'crop_arachide' },
        ]),
        skipDuplicates: true,
      });
      // Request linked to the seeded profile (idempotency marker)
      expect(mockPrisma.accessRequest.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'req_seed' },
          data: expect.objectContaining({
            linkedProfileId: 'prof_new',
          }),
        }),
      );
    });

    it('lands the user at LOCATION_SET when the region could not be resolved', async () => {
      const request = {
        id: 'req_partial',
        phoneNumber: '221771234567',
        name: 'Aminata',
        state: 'PENDING',
        countryId: 'SN',
        regionName: null,
        crops: 'riz',
        role: 'Agriculteur',
        displayName: null,
        adminNote: null,
        linkedProfileId: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      mockPrisma.accessRequest.findUnique.mockResolvedValueOnce(request as never);
      mockPrisma.accessRequest.update.mockResolvedValue({ ...request } as never);
      mockPrisma.allowedPhone.findUnique.mockResolvedValueOnce(null as never);
      mockPrisma.allowedPhone.create.mockResolvedValueOnce({} as never);
      mockPrisma.crop.findMany.mockResolvedValueOnce([{ id: 'crop_riz', name: 'riz' }] as never);
      mockPrisma.phoneAccount.findUnique.mockResolvedValueOnce(null as never);
      mockPrisma.phoneAccount.create.mockResolvedValueOnce({ id: 'acct_1' } as never);
      mockPrisma.profile.create.mockResolvedValueOnce({ id: 'prof_p' } as never);
      mockPrisma.phoneAccount.update.mockResolvedValueOnce({} as never);
      mockPrisma.userCrop.createMany.mockResolvedValueOnce({} as never);

      await handleAdminAccessAction('ar_approve_req_partial', '221770000001');

      expect(mockPrisma.region.findFirst).not.toHaveBeenCalled(); // no regionName → no lookup
      expect(mockPrisma.profile.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ regionId: null, onboardingState: 'LOCATION_SET' }),
        }),
      );
    });

    it('does not overwrite an existing account — only links the request (no data loss)', async () => {
      const request = {
        id: 'req_existing',
        phoneNumber: '221771234567',
        name: 'Réinscrit',
        state: 'PENDING',
        countryId: 'SN',
        regionName: null, // would null out regionId if it overwrote
        crops: 'riz',
        role: 'Agriculteur',
        displayName: null,
        adminNote: null,
        linkedProfileId: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      mockPrisma.accessRequest.findUnique.mockResolvedValueOnce(request as never);
      mockPrisma.accessRequest.update.mockResolvedValue({ ...request } as never);
      mockPrisma.allowedPhone.findUnique.mockResolvedValueOnce(null as never);
      mockPrisma.allowedPhone.create.mockResolvedValueOnce({} as never);
      mockPrisma.crop.findMany.mockResolvedValueOnce([{ id: 'crop_riz', name: 'riz' }] as never);
      mockPrisma.phoneAccount.findUnique.mockResolvedValueOnce({ activeProfileId: 'prof_established' } as never);

      await handleAdminAccessAction('ar_approve_req_existing', '221770000001');

      expect(mockPrisma.phoneAccount.create).not.toHaveBeenCalled();
      expect(mockPrisma.profile.create).not.toHaveBeenCalled();
      expect(mockPrisma.userCrop.createMany).not.toHaveBeenCalled();
      expect(mockPrisma.accessRequest.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'req_existing' },
          data: expect.objectContaining({
            linkedProfileId: 'prof_established',
          }),
        }),
      );
    });

    it('is idempotent — skips seeding when the request is already linked to a profile', async () => {
      const request = {
        id: 'req_linked',
        phoneNumber: '221771234567',
        name: 'Déjà',
        state: 'PENDING',
        countryId: 'SN',
        regionName: 'Kaolack',
        crops: 'riz',
        role: 'Agriculteur',
        displayName: null,
        adminNote: null,
        linkedProfileId: 'profile_existing',
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      mockPrisma.accessRequest.findUnique.mockResolvedValueOnce(request as never);
      mockPrisma.accessRequest.update.mockResolvedValue({ ...request } as never);
      mockPrisma.allowedPhone.findUnique.mockResolvedValueOnce(null as never);
      mockPrisma.allowedPhone.create.mockResolvedValueOnce({} as never);

      await handleAdminAccessAction('ar_approve_req_linked', '221770000001');

      expect(mockPrisma.phoneAccount.create).not.toHaveBeenCalled();
      expect(mockPrisma.crop.findMany).not.toHaveBeenCalled();
    });

    it('denies request and notifies user', async () => {
      const request = {
        id: 'req_2',
        phoneNumber: '221771234567',
        name: 'Fatou',
        state: 'PENDING',
        countryId: 'SN',
        regionName: 'Dakar',
        crops: 'tomate',
        role: 'Agriculteur',
        displayName: null,
        adminNote: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      mockPrisma.accessRequest.findUnique.mockResolvedValueOnce(request as never);
      mockPrisma.accessRequest.update.mockResolvedValueOnce({ ...request, state: 'DENIED' } as never);

      await handleAdminAccessAction('ar_deny_req_2', '221770000001');

      expect(mockPrisma.accessRequest.update).toHaveBeenCalledWith({
        where: { id: 'req_2' },
        data: { state: 'DENIED' },
      });
      expect(mockSendMessage).toHaveBeenCalledWith(
        '221771234567',
        expect.objectContaining({
          text: expect.objectContaining({
            body: expect.stringContaining('pas ete approuvee'),
          }),
        }),
      );
    });

    it.each([
      ['ar_deny_req_9', 'request_denied'],
      ['ar_approve_req_9', 'request_approved'],
    ])('records %s in the journal even when the messages cannot be sent', async (buttonId, action) => {
      const request = { id: 'req_9', phoneNumber: '221771234567', name: 'Fatou', state: 'PENDING', countryId: 'SN', linkedProfileId: 'prof_9' };
      mockPrisma.accessRequest.findUnique.mockResolvedValueOnce(request as never);
      mockSendMessage.mockRejectedValue(new Error('refused'));

      await handleAdminAccessAction(buttonId, '221770000001').catch(() => {});

      expect(mockPrisma.auditLog.create).toHaveBeenCalledWith({
        data: { action, targetPhone: expect.stringMatching(/^[a-f0-9]{64}$/), metadata: { requestId: 'req_9' } },
      });
      mockSendMessage.mockResolvedValue(undefined);
    });

    it('tells admin when request already processed', async () => {
      mockPrisma.accessRequest.findUnique.mockResolvedValueOnce({
        id: 'req_3',
        state: 'APPROVED',
        name: 'Test',
        phoneNumber: '221771234567',
      } as never);

      await handleAdminAccessAction('ar_approve_req_3', '221770000001');

      expect(mockSendMessage).toHaveBeenCalledWith(
        '221770000001',
        expect.objectContaining({
          text: expect.objectContaining({
            body: expect.stringContaining('deja ete approuvee'),
          }),
        }),
      );
    });

    it('tells admin when request not found', async () => {
      mockPrisma.accessRequest.findUnique.mockResolvedValueOnce(null as never);

      await handleAdminAccessAction('ar_approve_nonexistent', '221770000001');

      expect(mockSendMessage).toHaveBeenCalledWith(
        '221770000001',
        expect.objectContaining({
          text: expect.objectContaining({
            body: 'Demande introuvable.',
          }),
        }),
      );
    });

    it('rejects a non-admin sender without touching the request', async () => {
      await handleAdminAccessAction('ar_approve_req_1', '221779999999');

      expect(mockPrisma.accessRequest.findUnique).not.toHaveBeenCalled();
      expect(mockPrisma.accessRequest.update).not.toHaveBeenCalled();
      expect(mockPrisma.allowedPhone.create).not.toHaveBeenCalled();
      expect(mockSendMessage).not.toHaveBeenCalled();
    });

    it('accepts the admin even when ADMIN_PHONE carries formatting', async () => {
      resetConfigCache();
      process.env = { ...originalEnv, ...TEST_ENV, ADMIN_PHONE: '+221 77 000 00 01' };
      mockPrisma.accessRequest.findUnique.mockResolvedValueOnce(null as never);

      await handleAdminAccessAction('ar_approve_nonexistent', '221770000001');

      expect(mockPrisma.accessRequest.findUnique).toHaveBeenCalled();
    });
  });
});
