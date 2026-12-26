import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { WebhookMessage } from '../../src/types/whatsapp.js';

// Routing with the REAL intent detectors (conversation.test.ts mocks them all),
// so a keyword that captures a farming question fails here. Only I/O is mocked.

vi.mock('../../src/lib/prisma.js', () => ({
  prisma: {
    $transaction: vi.fn().mockResolvedValue([]),
    phoneAccount: { findUnique: vi.fn(), findUniqueOrThrow: vi.fn(), update: vi.fn() },
    profile: { findUnique: vi.fn(), findFirst: vi.fn(), count: vi.fn(), update: vi.fn(), updateMany: vi.fn(), create: vi.fn() },
    conversation: { findFirst: vi.fn(), create: vi.fn(), update: vi.fn() },
    message: { create: vi.fn().mockResolvedValue({}), deleteMany: vi.fn() },
    userCrop: { deleteMany: vi.fn() },
  },
}));
vi.mock('../../src/services/whatsapp.js', () => ({ sendMessage: vi.fn() }));
vi.mock('../../src/services/onboarding.js', () => ({
  handleOnboarding: vi.fn(),
  sendLocationPrompt: vi.fn(),
  sendCropPrompt: vi.fn(),
  sendDemoPersonaButtons: vi.fn(),
  applyDemoPersona: vi.fn(),
  resendPendingStep: vi.fn(),
}));
vi.mock('../../src/lib/config.js', () => ({ getConfig: () => ({ ADMIN_PHONE: '221770000001' }) }));
vi.mock('../../src/services/access-request.js', () => ({
  isAccessRequestButton: (id: string) => id.startsWith('ar_approve_') || id.startsWith('ar_deny_'),
  handleAdminAccessAction: vi.fn(),
}));
vi.mock('../../src/services/advisory.js', () => ({
  handleAdvisory: vi.fn().mockResolvedValue('Conseil agronomique'),
  summarizeConversation: vi.fn(),
}));
vi.mock('../../src/services/photo-analysis.js', () => ({
  handlePhotoAnalysis: vi.fn(),
  handleMultiPhotoAnalysis: vi.fn(),
  getRecentPhotoIds: vi.fn().mockReturnValue([]),
}));
vi.mock('../../src/services/market-price.js', () => ({
  handleMarketPrice: vi.fn().mockResolvedValue({ text: 'Prix du marché' }),
}));
vi.mock('../../src/services/price-trend.js', () => ({ handlePriceTrend: vi.fn() }));
vi.mock('../../src/services/supplier.js', () => ({ handleSupplierLookup: vi.fn().mockResolvedValue('Fournisseurs') }));
vi.mock('../../src/services/credit.js', () => ({ handleCreditInfo: vi.fn().mockReturnValue('Info crédit') }));
vi.mock('../../src/services/feedback.js', () => ({
  createDiagnosisEvent: vi.fn().mockResolvedValue(null),
  handleFeedbackReply: vi.fn().mockResolvedValue({ message: 'Merci', escalateToAgent: false }),
}));
vi.mock('../../src/services/voice-transcription.js', () => ({ handleVoiceNote: vi.fn() }));
vi.mock('../../src/services/price-alert.js', () => ({
  createPriceAlert: vi.fn(),
  cancelAllAlerts: vi.fn(),
  listUserAlerts: vi.fn(),
}));
vi.mock('../../src/services/user-data.js', () => ({ resetUserData: vi.fn(), eraseProfile: vi.fn() }));
vi.mock('../../src/services/weather.js', () => ({ handleWeather: vi.fn() }));

import { prisma } from '../../src/lib/prisma.js';
import { sendMessage } from '../../src/services/whatsapp.js';
import { handleAdvisory } from '../../src/services/advisory.js';
import { handleMarketPrice } from '../../src/services/market-price.js';
import { handleSupplierLookup } from '../../src/services/supplier.js';
import { handleCreditInfo } from '../../src/services/credit.js';
import { handleVoiceNote } from '../../src/services/voice-transcription.js';
import { handleOnboarding, sendCropPrompt, resendPendingStep } from '../../src/services/onboarding.js';
import { handleAdminAccessAction } from '../../src/services/access-request.js';
import { handleFeedbackReply } from '../../src/services/feedback.js';
import { eraseProfile, resetUserData } from '../../src/services/user-data.js';
import { routeMessage } from '../../src/services/conversation.js';

const mockPrisma = vi.mocked(prisma);
const mockSendMessage = vi.mocked(sendMessage);
const mockHandleAdvisory = vi.mocked(handleAdvisory);
const mockHandleMarketPrice = vi.mocked(handleMarketPrice);
const mockHandleSupplierLookup = vi.mocked(handleSupplierLookup);
const mockHandleCreditInfo = vi.mocked(handleCreditInfo);
const mockHandleVoiceNote = vi.mocked(handleVoiceNote);
const mockHandleOnboarding = vi.mocked(handleOnboarding);
const mockSendCropPrompt = vi.mocked(sendCropPrompt);
const mockResendPendingStep = vi.mocked(resendPendingStep);

const PHONE = '221771234567';
const RESET_REPLY = 'Conversation réinitialisée. Posez votre nouvelle question !';

function mockActiveProfile(overrides: { onboardingState?: string; phoneNumber?: string; crops?: string[] } = {}): void {
  mockPrisma.phoneAccount.findUnique.mockResolvedValueOnce({
    id: 'acct_1',
    phoneNumber: overrides.phoneNumber ?? PHONE,
    countryId: 'SN',
    activeProfileId: 'prof_1',
    activeProfile: {
      id: 'prof_1',
      accountId: 'acct_1',
      displayName: 'Moussa',
      subLocation: null,
      role: 'farmer',
      language: 'fr',
      onboardingState: overrides.onboardingState ?? 'ACTIVE',
      regionId: 'region_1',
      region: { id: 'region_1', name: 'Kaolack' },
      userCrops: (overrides.crops ?? ['mil']).map((name, i) => ({ id: `uc_${i}`, cropId: `crop_${i}`, crop: { id: `crop_${i}`, name } })),
    },
  } as never);
}

function button(id: string, title = id): WebhookMessage {
  return {
    from: PHONE, id: 'wamid.b', timestamp: '1700000000', type: 'interactive',
    interactive: { type: 'button_reply', button_reply: { id, title } },
  } as WebhookMessage;
}

function sentText(): string[] {
  return mockSendMessage.mock.calls.map(([, p]) => (p.type === 'text' ? p.text.body : JSON.stringify(p)));
}

function mockConversation(overrides: { contextSummary?: string | null; messages?: unknown[] } = {}): void {
  mockPrisma.conversation.findFirst.mockResolvedValueOnce({
    id: 'conv_1',
    profileId: 'prof_1',
    state: 'idle',
    contextSummary: overrides.contextSummary ?? null,
    messages: overrides.messages ?? [{ id: 'msg_0', role: 'user', content: 'avant', createdAt: new Date() }],
  } as never);
}

function text(body: string): WebhookMessage {
  return { from: PHONE, id: 'wamid.t', timestamp: '1700000000', type: 'text', text: { body } };
}

async function send(message: WebhookMessage): Promise<void> {
  mockActiveProfile();
  mockConversation();
  await routeMessage(PHONE, 'Moussa', message);
}

describe('routing with the real intent detectors', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it.each([
    'Combien de temps faut-il pour que le mil germe ?', // D1 (was: millet price)
    'Quelle dose d\'engrais pour le maïs ?', // D2 (was: supplier list)
    'Mon maïs est-il prêt à récolter ?', // D3 (was: credit info)
    'J\'ai une autre question : comment planter le manioc ?', // was: reset
    'Il y a un nouveau membre dans mon groupement', // was: new profile
    'Je ne reçois plus de messages, pourquoi ?', // was: mute everything
  ])('answers a farming question with the advisor: %s', async (question) => {
    await send(text(question));

    expect(mockHandleAdvisory).toHaveBeenCalledWith(expect.anything(), expect.anything(), question);
    expect(mockHandleMarketPrice).not.toHaveBeenCalled();
    expect(mockHandleSupplierLookup).not.toHaveBeenCalled();
    expect(mockHandleCreditInfo).not.toHaveBeenCalled();
    expect(mockPrisma.profile.create).not.toHaveBeenCalled();
    expect(mockPrisma.profile.update).not.toHaveBeenCalled();
    expect(mockPrisma.profile.updateMany).not.toHaveBeenCalled();
    expect(mockSendMessage).not.toHaveBeenCalledWith(PHONE, expect.objectContaining({ text: { body: RESET_REPLY } }));
  });

  it('D4: "prix des tomates" gets the tomato price', async () => {
    await send(text('prix des tomates'));

    expect(mockHandleMarketPrice).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ crops: ['tomate'] }),
    );
    expect(mockHandleAdvisory).not.toHaveBeenCalled();
  });

  it('D5: after "nouveau sujet", the next question is answered (no lone greeting)', async () => {
    await send(text('nouveau sujet'));
    expect(mockSendMessage).toHaveBeenCalledWith(PHONE, { type: 'text', text: { body: RESET_REPLY } });

    vi.clearAllMocks();
    mockActiveProfile();
    mockConversation({ contextSummary: null, messages: [] }); // what the reset leaves
    await routeMessage(PHONE, 'Moussa', text('Mes oignons pourrissent, que faire ?'));

    expect(mockSendMessage).toHaveBeenCalledTimes(1);
    expect(mockSendMessage).toHaveBeenCalledWith(PHONE, { type: 'text', text: { body: 'Conseil agronomique' } });
  });

  it('routes a spoken price question to the price lookup', async () => {
    mockHandleVoiceNote.mockResolvedValueOnce('Combien coûtent les oignons ?');

    await send({ from: PHONE, id: 'wamid.a', timestamp: '1700000000', type: 'audio', audio: { id: 'media_1', mime_type: 'audio/ogg' } });

    expect(mockHandleMarketPrice).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ crops: ['oignon'] }),
    );
    expect(mockHandleAdvisory).not.toHaveBeenCalled();
  });
});

describe('shared phone: editing, adding and switching profiles', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it.each(['changer mes cultures', 'Changer les cultures'])('"%s" keeps the current crops until new ones are given', async (cmd) => {
    await send(cmd === 'Changer les cultures' ? button('profile_change_crops', cmd) : text(cmd));

    expect(mockPrisma.userCrop.deleteMany).not.toHaveBeenCalled();
    expect(mockPrisma.profile.update).toHaveBeenCalledWith({ where: { id: 'prof_1' }, data: { onboardingState: 'CROPS_SET' } });
    expect(mockSendCropPrompt).toHaveBeenCalledWith(PHONE, 'Kaolack', 'SN', ['mil']);
  });

  it('refuses to add a profile while the current one is not set up', async () => {
    mockActiveProfile({ onboardingState: 'LOCATION_SET', crops: [] });
    mockConversation();
    await routeMessage(PHONE, 'Moussa', text('ajouter un profil'));

    expect(mockPrisma.profile.create).not.toHaveBeenCalled();
    expect(sentText().join()).toContain('Terminez d\'abord');
    expect(mockHandleOnboarding).not.toHaveBeenCalled();
  });

  it('allows adding a profile while the current one is only editing its crops', async () => {
    mockActiveProfile({ onboardingState: 'CROPS_SET' }); // has crops: an edit, not first-time setup
    mockConversation();
    mockPrisma.profile.count.mockResolvedValueOnce(1);
    mockPrisma.phoneAccount.findUniqueOrThrow.mockResolvedValueOnce({ id: 'acct_1', phoneNumber: PHONE, countryId: 'SN' } as never);
    mockPrisma.profile.create.mockResolvedValueOnce({ id: 'prof_2', displayName: 'Awa', onboardingState: 'LOCATION_SET', region: null, userCrops: [] } as never);

    await routeMessage(PHONE, 'Moussa', text('ajouter un profil pour Awa'));

    expect(mockPrisma.profile.create).toHaveBeenCalled();
  });

  it('refuses a 6th profile on the phone', async () => {
    mockPrisma.profile.count.mockResolvedValueOnce(5);
    await send(text('ajouter un profil'));

    expect(mockPrisma.profile.create).not.toHaveBeenCalled();
    expect(sentText().join()).toContain('5 profils');
  });

  it('"ajouter un profil pour Fatou" names the new profile', async () => {
    mockPrisma.profile.count.mockResolvedValueOnce(1);
    mockPrisma.phoneAccount.findUniqueOrThrow.mockResolvedValueOnce({ id: 'acct_1', phoneNumber: PHONE, countryId: 'SN' } as never);
    mockPrisma.profile.create.mockResolvedValueOnce({ id: 'prof_2', displayName: 'Fatou', onboardingState: 'LOCATION_SET', region: null, userCrops: [] } as never);

    await send(text('Ajouter un profil pour Fatou'));

    expect(mockPrisma.profile.create).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({ displayName: 'Fatou' }),
    }));
  });

  it('a profile added after a phone-wide STOP starts muted', async () => {
    mockPrisma.profile.count.mockResolvedValueOnce(1).mockResolvedValueOnce(1); // cap check, then muted profiles
    mockPrisma.phoneAccount.findUniqueOrThrow.mockResolvedValueOnce({ id: 'acct_1', phoneNumber: PHONE, countryId: 'SN' } as never);
    mockPrisma.profile.create.mockResolvedValueOnce({ id: 'prof_2', displayName: null, onboardingState: 'LOCATION_SET', region: null, userCrops: [] } as never);

    await send(text('ajouter un profil'));

    expect(mockPrisma.profile.create).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({ allNotificationsOptOut: true }),
    }));
  });

  it('switching to an unfinished profile resends the step it stopped at', async () => {
    mockPrisma.profile.findFirst.mockResolvedValueOnce({
      id: 'prof_2', accountId: 'acct_1', displayName: 'Fatou', onboardingState: 'LOCATION_SET', region: null, userCrops: [],
    } as never);

    await send({
      from: PHONE, id: 'wamid.l', timestamp: '1700000000', type: 'interactive',
      interactive: { type: 'list_reply', list_reply: { id: 'profile_switch_prof_2', title: 'Fatou' } },
    } as WebhookMessage);

    expect(mockPrisma.phoneAccount.update).toHaveBeenCalledWith({ where: { id: 'acct_1' }, data: { activeProfileId: 'prof_2' } });
    expect(mockResendPendingStep).toHaveBeenCalledWith(expect.objectContaining({ id: 'prof_2', phoneNumber: PHONE }));
  });

  it('the switch list stays within 10 rows and always includes the active profile', async () => {
    const profiles = Array.from({ length: 12 }, (_, i) => ({ id: `prof_${i + 1}`, displayName: `P${i + 1}` }));
    mockActiveProfile();
    mockConversation();
    mockPrisma.phoneAccount.findUnique.mockResolvedValueOnce({ activeProfileId: 'prof_12', profiles } as never);

    await routeMessage(PHONE, 'Moussa', text('changer de profil'));

    const [, payload] = mockSendMessage.mock.calls[0];
    if (payload.type !== 'interactive' || payload.interactive.type !== 'list') throw new Error('expected a list');
    const rows = payload.interactive.action.sections[0].rows;
    expect(rows).toHaveLength(10);
    expect(rows.map((r) => r.id)).toContain('profile_switch_prof_12');
  });
});

describe('commands that work during setup', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  async function sendDuringSetup(message: WebhookMessage, phoneNumber = PHONE): Promise<void> {
    mockActiveProfile({ onboardingState: 'LOCATION_SET', phoneNumber, crops: [] });
    mockConversation();
    await routeMessage(phoneNumber, 'Moussa', message);
  }

  it('"aide" shows the help, then the step the profile is on', async () => {
    await sendDuringSetup(text('aide'));

    expect(sentText()[0]).toContain('Voici ce que je peux faire');
    expect(mockResendPendingStep).toHaveBeenCalled();
    expect(mockHandleOnboarding).not.toHaveBeenCalled();
  });

  it('"supprimer mon compte" asks for confirmation', async () => {
    await sendDuringSetup(text('supprimer mon compte'));

    expect(sentText().join()).toContain('deletion_confirm');
    expect(mockHandleOnboarding).not.toHaveBeenCalled();
  });

  it('"stop" mutes notifications', async () => {
    await sendDuringSetup(text('stop'));

    expect(mockPrisma.profile.updateMany).toHaveBeenCalledWith({ where: { accountId: 'acct_1' }, data: { allNotificationsOptOut: true } });
    expect(sentText().join()).toContain('notifications sont désactivées');
    expect(mockHandleOnboarding).not.toHaveBeenCalled();
  });

  it('a feedback button is recorded', async () => {
    await sendDuringSetup(button('followup_oui', '✅ Oui'));

    expect(handleFeedbackReply).toHaveBeenCalled();
    expect(mockHandleOnboarding).not.toHaveBeenCalled();
  });

  it('the admin can approve an access request mid-setup', async () => {
    await sendDuringSetup(button('ar_approve_req1', 'Approuver'), '221770000001');

    expect(handleAdminAccessAction).toHaveBeenCalledWith('ar_approve_req1', '221770000001');
    expect(mockHandleOnboarding).not.toHaveBeenCalled();
  });

  it('a non-admin access-request button is still ignored', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    await sendDuringSetup(button('ar_approve_req1', 'Approuver'));

    expect(handleAdminAccessAction).not.toHaveBeenCalled();
    expect(mockHandleOnboarding).not.toHaveBeenCalled();
  });
});

describe('deleting data on a shared phone', () => {
  const mockEraseProfile = vi.mocked(eraseProfile);

  function buttonIds(): string[] {
    const payload = mockSendMessage.mock.calls[0][1];
    return payload.type === 'interactive' && payload.interactive.type === 'button'
      ? payload.interactive.action.buttons.map((b) => b.reply.id)
      : [];
  }

  // The profile resolved as active once the erasure has run.
  function mockActiveAfterErasure(displayName: string): void {
    mockPrisma.phoneAccount.findUnique.mockResolvedValueOnce({
      id: 'acct_1',
      phoneNumber: PHONE,
      countryId: 'SN',
      activeProfile: { id: 'prof_3', accountId: 'acct_1', displayName, region: null, userCrops: [] },
    } as never);
  }

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('keeps the two-button confirmation on a phone with one profile', async () => {
    mockPrisma.profile.count.mockResolvedValueOnce(1);

    await send(text('supprimer mon compte'));

    expect(buttonIds()).toEqual(['deletion_confirm', 'deletion_cancel']);
  });

  it('offers this profile only, the whole phone, or cancel when several people share it', async () => {
    mockPrisma.profile.count.mockResolvedValueOnce(3);

    await send(text('supprimer mon compte'));

    expect(buttonIds()).toEqual(['deletion_profile:prof_1', 'deletion_confirm', 'deletion_cancel']);
    expect(sentText().join()).toContain('Ce téléphone a 3 profils');
    expect(mockPrisma.profile.count).toHaveBeenCalledWith({ where: { accountId: 'acct_1' } });
  });

  it('erases only the profile named by the button, and stores nothing in its erased conversation', async () => {
    mockEraseProfile.mockResolvedValueOnce('profile');
    mockActiveProfile();
    mockConversation();
    mockActiveAfterErasure('Aminata');

    await routeMessage(PHONE, 'Moussa', button('deletion_profile:prof_2', 'Ce profil seulement'));

    expect(mockEraseProfile).toHaveBeenCalledWith(PHONE, 'prof_2');
    expect(resetUserData).not.toHaveBeenCalled();
    expect(sentText().join()).toContain('Les autres profils de ce téléphone restent actifs');
    expect(mockPrisma.message.create).not.toHaveBeenCalled();
  });

  it('names the profile that is now active after erasing one', async () => {
    mockEraseProfile.mockResolvedValueOnce('profile');
    mockActiveProfile();
    mockConversation();
    mockActiveAfterErasure('Aminata');

    await routeMessage(PHONE, 'Moussa', button('deletion_profile:prof_1', 'Ce profil seulement'));

    expect(sentText().join()).toContain('Profil actif maintenant : *Aminata*');
  });

  it('says goodbye when the erased profile was the last one on the phone', async () => {
    mockEraseProfile.mockResolvedValueOnce('phone');

    await send(button('deletion_profile:prof_1', 'Ce profil seulement'));

    expect(sentText().join()).toContain('refaire une demande d\'accès');
  });

  it('treats a double tap racing the last profile\'s erasure as already done', async () => {
    mockEraseProfile.mockRejectedValueOnce(Object.assign(new Error('gone'), { code: 'P2025' }));

    await send(button('deletion_profile:prof_1', 'Ce profil seulement'));

    expect(sentText()).toEqual(['✅ Ces données ont déjà été supprimées.']);
  });

  it('answers a second tap without erasing anything', async () => {
    mockEraseProfile.mockResolvedValueOnce('none');

    await send(button('deletion_profile:prof_1', 'Ce profil seulement'));

    expect(sentText()).toEqual(['✅ Ces données ont déjà été supprimées.']);
  });
});
