import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { WebhookMessage } from '../../src/types/whatsapp.js';

// Mock prisma
vi.mock('../../src/lib/prisma.js', () => ({
  prisma: {
    $transaction: vi.fn(),
    phoneAccount: {
      findUnique: vi.fn(),
      update: vi.fn(),
      findUniqueOrThrow: vi.fn(),
    },
    profile: {
      findFirst: vi.fn(),
      findUnique: vi.fn(),
      findUniqueOrThrow: vi.fn(),
      update: vi.fn(),
      create: vi.fn(),
      count: vi.fn(),
      updateMany: vi.fn(),
    },
    conversation: {
      findFirst: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
    },
    message: {
      create: vi.fn(),
      deleteMany: vi.fn(),
    },
    userCrop: {
      deleteMany: vi.fn(),
    },
  },
}));

// Mock whatsapp service
vi.mock('../../src/services/whatsapp.js', () => ({
  sendMessage: vi.fn(),
}));

// Mock onboarding service
vi.mock('../../src/services/onboarding.js', () => ({
  handleOnboarding: vi.fn(),
  sendLocationPrompt: vi.fn().mockResolvedValue('Choisissez votre zone...'),
  sendCropPrompt: vi.fn().mockResolvedValue('Quelles cultures cultivez-vous ?'),
  resendPendingStep: vi.fn(),
  sendDemoPersonaButtons: vi.fn().mockResolvedValue('Mode démo — Choisissez un profil pour tester :'),
  applyDemoPersona: vi.fn().mockResolvedValue('Profil démo activé ✓'),
}));

// Mock advisory service
vi.mock('../../src/services/advisory.js', () => ({
  handleAdvisory: vi.fn(),
  summarizeConversation: vi.fn().mockResolvedValue('Résumé de la conversation précédente.'),
}));

// Mock photo analysis service
vi.mock('../../src/services/photo-analysis.js', () => ({
  handlePhotoAnalysis: vi.fn(),
  handleMultiPhotoAnalysis: vi.fn(),
  getRecentPhotoIds: vi.fn().mockReturnValue([]),
}));

// Mock market price service
vi.mock('../../src/services/market-price.js', () => ({
  handleMarketPrice: vi.fn(),
}));

// Mock supplier service
vi.mock('../../src/services/supplier.js', () => ({
  handleSupplierLookup: vi.fn(),
}));

// Mock feedback service
vi.mock('../../src/services/feedback.js', () => ({
  createDiagnosisEvent: vi.fn().mockResolvedValue('diag_1'),
  handleFeedbackReply: vi.fn().mockResolvedValue({ message: 'Merci pour votre retour !', escalateToAgent: false }),
}));

// Mock voice transcription service
vi.mock('../../src/services/voice-transcription.js', () => ({
  handleVoiceNote: vi.fn(),
}));

// Mock credit service
vi.mock('../../src/services/credit.js', () => ({
  handleCreditInfo: vi.fn().mockReturnValue('Info crédit Sénégal...'),
}));

// Mock price-alert service
vi.mock('../../src/services/price-alert.js', () => ({
  createPriceAlert: vi.fn().mockResolvedValue('✅ Alerte créée !'),
  cancelAllAlerts: vi.fn().mockResolvedValue('✅ 2 alerte(s) annulée(s).'),
  listUserAlerts: vi.fn().mockResolvedValue('📊 Vos alertes de prix'),
}));

// Mock user-data service
vi.mock('../../src/services/user-data.js', () => ({
  resetUserData: vi.fn().mockResolvedValue({ messages: 0, conversations: 0 }),
}));

// Mock weather service
vi.mock('../../src/services/weather.js', () => ({
  handleWeather: vi.fn().mockResolvedValue('🌤️ *Météo — Dakar*\n\n🌡️ Température : 32°C'),
}));

// Mock marketplace service
vi.mock('../../src/services/marketplace.js', () => ({
  buildMarketplaceUrl: vi.fn().mockReturnValue('https://agrigui.improve-so.app/marketplace?crop=tomate&region=Thi%C3%A8s'),
}));

// Mock intent detection — default: no intent detected
vi.mock('../../src/services/agent-referral.js', () => ({
  getOrCreateReferralCode: vi.fn().mockResolvedValue('ABC123'),
  countReferrals: vi.fn().mockResolvedValue(2),
  buildAgentReferralLink: vi.fn().mockReturnValue('https://wa.me/224623098676?text=REF-ABC123'),
}));

vi.mock('../../src/lib/intent.js', () => ({
  detectMarketPriceIntent: vi.fn().mockReturnValue(null),
  detectPriceTrendIntent: vi.fn().mockReturnValue(null),
  detectSupplierIntent: vi.fn().mockReturnValue(null),
  detectCreditIntent: vi.fn().mockReturnValue(false),
  detectInsuranceIntent: vi.fn().mockReturnValue(false),
  detectAgentReferralIntent: vi.fn().mockReturnValue(false),
  detectAgentDashboardIntent: vi.fn().mockReturnValue(false),
  detectResetIntent: vi.fn().mockReturnValue(false),
  detectProfileIntent: vi.fn().mockReturnValue(null),
  detectHelpIntent: vi.fn().mockReturnValue(false),
  detectDemoIntent: vi.fn().mockReturnValue(false),
  detectPriceAlertIntent: vi.fn().mockReturnValue(null),
  detectReminderOptOutIntent: vi.fn().mockReturnValue(null),
  detectDeletionIntent: vi.fn().mockReturnValue(false),
  detectWeatherIntent: vi.fn().mockReturnValue(false),
  detectWeatherAlertOptOutIntent: vi.fn().mockReturnValue(null),
  detectPriceAlertOptOutIntent: vi.fn().mockReturnValue(null),
  detectStopAllIntent: vi.fn().mockReturnValue(null),
  detectPreferencesIntent: vi.fn().mockReturnValue(false),
  detectSwitchProfileIntent: vi.fn().mockReturnValue(false),
  detectAddProfileIntent: vi.fn().mockReturnValue(false),
  extractAddProfileName: vi.fn().mockReturnValue(undefined),
}));

import { prisma } from '../../src/lib/prisma.js';
import { sendMessage } from '../../src/services/whatsapp.js';
import { handleOnboarding, sendLocationPrompt, sendCropPrompt, sendDemoPersonaButtons, applyDemoPersona } from '../../src/services/onboarding.js';
import { handleAdvisory } from '../../src/services/advisory.js';
import { handlePhotoAnalysis, handleMultiPhotoAnalysis, getRecentPhotoIds } from '../../src/services/photo-analysis.js';
import { handleMarketPrice } from '../../src/services/market-price.js';
import { handleSupplierLookup } from '../../src/services/supplier.js';
import { handleCreditInfo } from '../../src/services/credit.js';
import { createDiagnosisEvent, handleFeedbackReply } from '../../src/services/feedback.js';
import { handleVoiceNote } from '../../src/services/voice-transcription.js';
import { detectMarketPriceIntent, detectSupplierIntent, detectCreditIntent, detectAgentReferralIntent, detectResetIntent, detectProfileIntent, detectHelpIntent, detectDemoIntent, detectSwitchProfileIntent, detectAddProfileIntent, detectStopAllIntent, detectPreferencesIntent, detectPriceAlertOptOutIntent } from '../../src/lib/intent.js';
import {
  getOrCreateConversation,
  addMessage,
  resetConversation,
  routeMessage,
} from '../../src/services/conversation.js';

const mockPrisma = vi.mocked(prisma);
const mockSendMessage = vi.mocked(sendMessage);
const mockHandleOnboarding = vi.mocked(handleOnboarding);
const mockHandleAdvisory = vi.mocked(handleAdvisory);
const mockHandlePhotoAnalysis = vi.mocked(handlePhotoAnalysis);
const mockHandleMultiPhotoAnalysis = vi.mocked(handleMultiPhotoAnalysis);
const mockGetRecentPhotoIds = vi.mocked(getRecentPhotoIds);
const mockHandleMarketPrice = vi.mocked(handleMarketPrice);
const mockHandleSupplierLookup = vi.mocked(handleSupplierLookup);
const mockDetectMarketPriceIntent = vi.mocked(detectMarketPriceIntent);
const mockDetectSupplierIntent = vi.mocked(detectSupplierIntent);
const mockDetectCreditIntent = vi.mocked(detectCreditIntent);
const mockDetectAgentReferralIntent = vi.mocked(detectAgentReferralIntent);
const mockDetectResetIntent = vi.mocked(detectResetIntent);
const mockHandleCreditInfo = vi.mocked(handleCreditInfo);
const mockDetectProfileIntent = vi.mocked(detectProfileIntent);
const mockDetectStopAllIntent = vi.mocked(detectStopAllIntent);
const mockDetectPreferencesIntent = vi.mocked(detectPreferencesIntent);
const mockDetectPriceAlertOptOutIntent = vi.mocked(detectPriceAlertOptOutIntent);
const mockDetectHelpIntent = vi.mocked(detectHelpIntent);
const mockSendLocationPrompt = vi.mocked(sendLocationPrompt);
const mockSendCropPrompt = vi.mocked(sendCropPrompt);
const mockHandleVoiceNote = vi.mocked(handleVoiceNote);
const mockDetectDemoIntent = vi.mocked(detectDemoIntent);
const mockSendDemoPersonaButtons = vi.mocked(sendDemoPersonaButtons);
const mockApplyDemoPersona = vi.mocked(applyDemoPersona);
const mockCreateDiagnosisEvent = vi.mocked(createDiagnosisEvent);
const mockHandleFeedbackReply = vi.mocked(handleFeedbackReply);
const mockDetectSwitchProfileIntent = vi.mocked(detectSwitchProfileIntent);
const mockDetectAddProfileIntent = vi.mocked(detectAddProfileIntent);

// ---------------------------------------------------------------------------
// Helper: build a mockPrisma.phoneAccount.findUnique return value whose
// activeProfile carries the given user fields. Calling this sets the mock for
// the NEXT call to phoneAccount.findUnique.
// ---------------------------------------------------------------------------
function mockActiveProfile(overrides: {
  id?: string;
  accountId?: string;
  phoneNumber?: string;
  countryId?: string;
  displayName?: string | null;
  onboardingState?: string;
  regionId?: string | null;
  region?: { id: string; name: string; createdAt: Date; updatedAt: Date } | null;
  userCrops?: Array<{ id: string; cropId: string; crop: { id: string; name: string; category?: string } }>;
  subLocation?: string | null;
  role?: string;
  language?: string;
  remindersOptOut?: boolean;
  weatherAlertsOptOut?: boolean;
}) {
  const profileId = overrides.id ?? 'prof_1';
  const accountId = overrides.accountId ?? 'acct_1';
  const phoneNumber = overrides.phoneNumber ?? '221771234567';
  const countryId = overrides.countryId ?? 'SN';
  const displayName = overrides.displayName !== undefined ? overrides.displayName : 'Moussa';
  const onboardingState = overrides.onboardingState ?? 'ACTIVE';
  const regionId = overrides.regionId !== undefined ? overrides.regionId : 'region_1';
  const region = overrides.region !== undefined ? overrides.region : { id: 'region_1', name: 'Kaolack', createdAt: new Date(), updatedAt: new Date() };
  const userCrops = overrides.userCrops ?? [];

  const activeProfile = {
    id: profileId,
    accountId,
    displayName,
    subLocation: overrides.subLocation ?? null,
    role: overrides.role ?? 'farmer',
    language: overrides.language ?? 'fr',
    onboardingState,
    regionId,
    region,
    remindersOptOut: overrides.remindersOptOut ?? false,
    lastReminderSentAt: null,
    weatherAlertsOptOut: overrides.weatherAlertsOptOut ?? false,
    lastWeatherAlertAt: null,
    userCrops,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  mockPrisma.phoneAccount.findUnique.mockResolvedValueOnce({
    id: accountId,
    phoneNumber,
    countryId,
    activeProfileId: profileId,
    activeProfile,
    createdAt: new Date(),
    updatedAt: new Date(),
  } as never);
}

function makeTextMessage(text: string, from = '221771234567'): WebhookMessage {
  return {
    from,
    id: 'wamid.test123',
    timestamp: '1700000000',
    type: 'text',
    text: { body: text },
  };
}

function makeButtonReply(id: string, title: string, from = '221771234567'): WebhookMessage {
  return {
    from,
    id: 'wamid.test789',
    timestamp: '1700000000',
    type: 'interactive',
    interactive: {
      type: 'button',
      button_reply: { id, title },
    },
  };
}

function makeListReply(id: string, title: string, from = '221771234567'): WebhookMessage {
  return {
    from,
    id: 'wamid.testlist',
    timestamp: '1700000000',
    type: 'interactive',
    interactive: {
      type: 'list',
      list_reply: { id, title },
    },
  };
}

function makeImageMessage(caption?: string, from = '221771234567'): WebhookMessage {
  return {
    from,
    id: 'wamid.test456',
    timestamp: '1700000000',
    type: 'image',
    image: {
      id: 'media_123',
      mime_type: 'image/jpeg',
      sha256: 'abc123',
      ...(caption ? { caption } : {}),
    },
  };
}

function makeAudioMessage(from = '221771234567'): WebhookMessage {
  return {
    from,
    id: 'wamid.testaudio',
    timestamp: '1700000000',
    type: 'audio',
    audio: {
      id: 'media_audio_123',
      mime_type: 'audio/ogg; codecs=opus',
    },
  };
}

describe('conversation service', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('getOrCreateConversation', () => {
    it('creates new conversation when none exists', async () => {
      mockPrisma.conversation.findFirst.mockResolvedValueOnce(null as never);
      const mockConversation = {
        id: 'conv_1',
        profileId: 'prof_1',
        state: 'idle',
        contextSummary: null,
        messages: [],
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      mockPrisma.conversation.create.mockResolvedValueOnce(mockConversation as never);

      const result = await getOrCreateConversation('prof_1');

      expect(mockPrisma.conversation.findFirst).toHaveBeenCalledWith({
        where: { profileId: 'prof_1' },
        orderBy: { updatedAt: 'desc' },
        include: {
          messages: {
            orderBy: { createdAt: 'desc' },
            take: 5,
          },
        },
      });
      expect(mockPrisma.conversation.create).toHaveBeenCalledOnce();
      expect(result.id).toBe('conv_1');
    });

    it('returns existing conversation', async () => {
      const mockConversation = {
        id: 'conv_existing',
        profileId: 'prof_1',
        state: 'idle',
        contextSummary: null,
        messages: [{ id: 'msg_1', role: 'user', content: 'Bonjour' }],
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      mockPrisma.conversation.findFirst.mockResolvedValueOnce(mockConversation as never);

      const result = await getOrCreateConversation('prof_1');

      expect(mockPrisma.conversation.create).not.toHaveBeenCalled();
      expect(result.id).toBe('conv_existing');
    });

    it('resets conversation when last message is older than 24h', async () => {
      const staleDate = new Date(Date.now() - 25 * 60 * 60 * 1000); // 25 hours ago
      const mockConversation = {
        id: 'conv_stale',
        profileId: 'prof_1',
        state: 'advisory',
        contextSummary: 'old summary',
        messages: [{ id: 'msg_1', role: 'user', content: 'Bonjour', createdAt: staleDate }],
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      mockPrisma.conversation.findFirst.mockResolvedValueOnce(mockConversation as never);
      mockPrisma.$transaction.mockResolvedValueOnce(undefined as never);

      const result = await getOrCreateConversation('prof_1');

      expect(mockPrisma.$transaction).toHaveBeenCalledWith([
        mockPrisma.message.deleteMany({ where: { conversationId: 'conv_stale' } }),
        mockPrisma.conversation.update({
          where: { id: 'conv_stale' },
          data: { state: 'idle', contextSummary: 'Résumé de la conversation précédente.' },
        }),
      ]);
      expect(result.messages).toEqual([]);
      expect(result.state).toBe('idle');
      expect(result.contextSummary).toBe('Résumé de la conversation précédente.');
    });

    it('returns conversation as-is when last message is within 24h', async () => {
      const recentDate = new Date(Date.now() - 2 * 60 * 60 * 1000); // 2 hours ago
      const mockConversation = {
        id: 'conv_recent',
        profileId: 'prof_1',
        state: 'advisory',
        contextSummary: 'current summary',
        messages: [{ id: 'msg_1', role: 'user', content: 'Question', createdAt: recentDate }],
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      mockPrisma.conversation.findFirst.mockResolvedValueOnce(mockConversation as never);

      const result = await getOrCreateConversation('prof_1');

      expect(mockPrisma.$transaction).not.toHaveBeenCalled();
      expect(result.id).toBe('conv_recent');
      expect(result.state).toBe('advisory');
      expect(result.contextSummary).toBe('current summary');
    });
  });

  describe('addMessage', () => {
    it('stores message in database', async () => {
      const mockMsg = {
        id: 'msg_1',
        conversationId: 'conv_1',
        role: 'user',
        content: 'Bonjour',
        createdAt: new Date(),
      };
      mockPrisma.message.create.mockResolvedValueOnce(mockMsg as never);

      const result = await addMessage('conv_1', 'user', 'Bonjour');

      expect(mockPrisma.message.create).toHaveBeenCalledWith({
        data: {
          conversationId: 'conv_1',
          role: 'user',
          content: 'Bonjour',
        },
      });
      expect(result.id).toBe('msg_1');
    });
  });

  describe('routeMessage', () => {
    const mockConversation = {
      id: 'conv_1',
      profileId: 'prof_1',
      state: 'idle',
      contextSummary: null,
      messages: [{ id: 'msg_0', role: 'user', content: 'previous', createdAt: new Date() }],
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    beforeEach(() => {
      mockPrisma.conversation.findFirst.mockResolvedValue(mockConversation as never);
      mockPrisma.message.create.mockResolvedValue({
        id: 'msg_1',
        conversationId: 'conv_1',
        role: 'user',
        content: 'test',
        createdAt: new Date(),
      } as never);
    });

    it('routes NEW user to onboarding', async () => {
      mockActiveProfile({ onboardingState: 'NEW', regionId: null, region: null });
      mockHandleOnboarding.mockResolvedValueOnce('Welcome text');

      const message = makeTextMessage('Bonjour');
      await routeMessage('221771234567', 'Moussa', message);

      expect(mockHandleOnboarding).toHaveBeenCalledWith(
        expect.objectContaining({ id: 'prof_1', onboardingState: 'NEW' }),
        message,
      );
      expect(mockSendMessage).not.toHaveBeenCalled();
    });

    it('routes ACTIVE user to advisory service', async () => {
      mockActiveProfile({});
      mockHandleAdvisory.mockResolvedValueOnce('Conseil pour les pucerons...');

      const message = makeTextMessage('Comment traiter les pucerons ?');
      await routeMessage('221771234567', 'Moussa', message);

      expect(mockHandleOnboarding).not.toHaveBeenCalled();
      expect(mockHandleAdvisory).toHaveBeenCalledWith(
        {
          region: 'Kaolack',
          crops: [],
          role: 'farmer',
          displayName: 'Moussa',
          contextSummary: null,
          countryCode: 'SN',
          subLocation: null,
        },
        mockConversation.messages,
        'Comment traiter les pucerons ?',
      );
      expect(mockSendMessage).toHaveBeenCalledWith('221771234567', {
        type: 'text',
        text: { body: 'Conseil pour les pucerons...' },
      });
    });

    it('updates conversation state to advisory', async () => {
      mockActiveProfile({});
      mockHandleAdvisory.mockResolvedValueOnce('Réponse');

      const message = makeTextMessage('Question');
      await routeMessage('221771234567', 'Moussa', message);

      expect(mockPrisma.conversation.update).toHaveBeenCalledWith({
        where: { id: 'conv_1' },
        data: { state: 'advisory' },
      });
    });

    it('stores user and assistant messages', async () => {
      mockActiveProfile({});
      mockHandleAdvisory.mockResolvedValueOnce('Conseil agricole');

      const message = makeTextMessage('Bonjour');
      await routeMessage('221771234567', 'Moussa', message);

      // Should store user message + assistant message = 2 calls
      expect(mockPrisma.message.create).toHaveBeenCalledTimes(2);
      expect(mockPrisma.message.create).toHaveBeenCalledWith({
        data: {
          conversationId: 'conv_1',
          role: 'user',
          content: 'Bonjour',
        },
      });
      expect(mockPrisma.message.create).toHaveBeenCalledWith({
        data: {
          conversationId: 'conv_1',
          role: 'assistant',
          content: 'Conseil agricole',
        },
      });
    });

    it('routes image message from ACTIVE user to photo analysis', async () => {
      mockActiveProfile({});
      mockHandlePhotoAnalysis.mockResolvedValueOnce('Cercosporiose détectée.');

      const message = makeImageMessage('Feuilles jaunes');
      await routeMessage('221771234567', 'Moussa', message);

      expect(mockHandlePhotoAnalysis).toHaveBeenCalledWith(
        {
          region: 'Kaolack',
          crops: [],
          role: 'farmer',
          displayName: 'Moussa',
          countryCode: 'SN',
        },
        message,
      );
      expect(mockHandleAdvisory).not.toHaveBeenCalled();
      expect(mockSendMessage).toHaveBeenCalledWith('221771234567', {
        type: 'text',
        text: { body: 'Cercosporiose détectée.' },
      });
    });

    it('sets conversation state to photo_analysis for image messages', async () => {
      mockActiveProfile({});
      mockHandlePhotoAnalysis.mockResolvedValueOnce('Analyse...');

      const message = makeImageMessage();
      await routeMessage('221771234567', 'Moussa', message);

      expect(mockPrisma.conversation.update).toHaveBeenCalledWith({
        where: { id: 'conv_1' },
        data: { state: 'photo_analysis' },
      });
    });

    it('stores user photo message and assistant analysis response', async () => {
      mockActiveProfile({});
      mockHandlePhotoAnalysis.mockResolvedValueOnce('Maladie identifiée.');

      const message = makeImageMessage();
      await routeMessage('221771234567', 'Moussa', message);

      expect(mockPrisma.message.create).toHaveBeenCalledTimes(2);
      expect(mockPrisma.message.create).toHaveBeenCalledWith({
        data: {
          conversationId: 'conv_1',
          role: 'user',
          content: '[photo:media_123]',
        },
      });
      expect(mockPrisma.message.create).toHaveBeenCalledWith({
        data: {
          conversationId: 'conv_1',
          role: 'assistant',
          content: 'Maladie identifiée.',
        },
      });
    });

    it('routes to multi-photo analysis when recent photos exist', async () => {
      mockActiveProfile({});
      mockGetRecentPhotoIds.mockReturnValueOnce(['media_prev_1']);
      mockHandleMultiPhotoAnalysis.mockResolvedValueOnce('Comparaison : la situation s\'améliore.');

      const message = makeImageMessage();
      await routeMessage('221771234567', 'Moussa', message);

      expect(mockHandleMultiPhotoAnalysis).toHaveBeenCalledWith(
        {
          region: 'Kaolack',
          crops: [],
          role: 'farmer',
          displayName: 'Moussa',
          countryCode: 'SN',
        },
        message,
        ['media_prev_1'],
        undefined,
      );
      expect(mockHandlePhotoAnalysis).not.toHaveBeenCalled();
      expect(mockSendMessage).toHaveBeenCalledWith('221771234567', {
        type: 'text',
        text: { body: 'Comparaison : la situation s\'améliore.' },
      });
    });

    it('routes to single photo analysis when no recent photos', async () => {
      mockActiveProfile({});
      mockGetRecentPhotoIds.mockReturnValueOnce([]);
      mockHandlePhotoAnalysis.mockResolvedValueOnce('Analyse de la photo...');

      const message = makeImageMessage();
      await routeMessage('221771234567', 'Moussa', message);

      expect(mockHandlePhotoAnalysis).toHaveBeenCalled();
      expect(mockHandleMultiPhotoAnalysis).not.toHaveBeenCalled();
    });

    it('stores photo with media ID in message content', async () => {
      mockActiveProfile({});
      mockHandlePhotoAnalysis.mockResolvedValueOnce('Analyse...');

      const message = makeImageMessage('Ma culture malade');
      await routeMessage('221771234567', 'Moussa', message);

      expect(mockPrisma.message.create).toHaveBeenCalledWith({
        data: {
          conversationId: 'conv_1',
          role: 'user',
          content: '[photo:media_123] Ma culture malade',
        },
      });
    });

    it('routes audio message through voice transcription to advisory', async () => {
      mockActiveProfile({});
      mockHandleVoiceNote.mockResolvedValueOnce('Mes tomates ont des taches noires');
      mockHandleAdvisory.mockResolvedValueOnce('Il peut s\'agir de mildiou...');

      const message = makeAudioMessage();
      await routeMessage('221771234567', 'Moussa', message);

      expect(mockHandleVoiceNote).toHaveBeenCalledWith('media_audio_123');
      expect(mockHandleAdvisory).toHaveBeenCalledWith(
        expect.objectContaining({ region: 'Kaolack' }),
        expect.any(Array),
        'Mes tomates ont des taches noires',
      );
      expect(mockSendMessage).toHaveBeenCalledWith('221771234567', {
        type: 'text',
        text: { body: 'Il peut s\'agir de mildiou...' },
      });
    });

    it('sends French error when voice transcription fails', async () => {
      const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
      mockActiveProfile({});
      mockHandleVoiceNote.mockRejectedValueOnce(new Error('Whisper API failed'));

      const message = makeAudioMessage();
      await routeMessage('221771234567', 'Moussa', message);

      expect(mockSendMessage).toHaveBeenCalledWith('221771234567', {
        type: 'text',
        text: { body: 'Je n\'ai pas pu traiter votre message vocal. Veuillez réessayer ou taper votre question.' },
      });
      consoleSpy.mockRestore();
    });

    it('handles errors gracefully', async () => {
      const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
      mockPrisma.phoneAccount.findUnique.mockRejectedValueOnce(new Error('DB connection failed'));

      const message = makeTextMessage('Bonjour');
      await routeMessage('221771234567', 'Moussa', message);

      expect(consoleSpy).toHaveBeenCalledOnce();
      // Phone should be redacted in logs
      expect(consoleSpy.mock.calls[0][0]).not.toContain('221771234567');
      consoleSpy.mockRestore();
    });

    it('sends French error message to user on routing failure', async () => {
      vi.spyOn(console, 'error').mockImplementation(() => {});
      mockPrisma.phoneAccount.findUnique.mockRejectedValueOnce(new Error('DB connection failed'));

      const message = makeTextMessage('Bonjour');
      await routeMessage('221771234567', 'Moussa', message);

      expect(mockSendMessage).toHaveBeenCalledWith('221771234567', {
        type: 'text',
        text: { body: 'Désolé, une erreur est survenue. Veuillez réessayer.\n\nTapez « aide » pour voir mes commandes.' },
      });
    });

    it('routes price query to handleMarketPrice', async () => {
      mockActiveProfile({});
      mockDetectMarketPriceIntent.mockReturnValueOnce({
        type: 'single_price',
        crops: ['tomate'],
        regions: ['Thiès'],
      });
      mockHandleMarketPrice.mockResolvedValueOnce({ text: 'Tomate — Thiès\nPrix : 350 CFA/kg' });

      const message = makeTextMessage('prix de la tomate à Thiès');
      await routeMessage('221771234567', 'Moussa', message);

      expect(mockHandleMarketPrice).toHaveBeenCalledWith(
        {
          region: 'Kaolack',
          crops: [],
          countryCode: 'SN',
        },
        {
          type: 'single_price',
          crops: ['tomate'],
          regions: ['Thiès'],
        },
      );
      expect(mockHandleAdvisory).not.toHaveBeenCalled();
      expect(mockSendMessage).toHaveBeenCalledWith('221771234567', {
        type: 'text',
        text: { body: 'Tomate — Thiès\nPrix : 350 CFA/kg' },
      });
    });

    it('sets conversation state to market_price for price queries', async () => {
      mockActiveProfile({});
      mockDetectMarketPriceIntent.mockReturnValueOnce({
        type: 'single_price',
        crops: ['riz'],
        regions: [],
      });
      mockHandleMarketPrice.mockResolvedValueOnce({ text: 'Prix du riz...' });

      const message = makeTextMessage('prix du riz');
      await routeMessage('221771234567', 'Moussa', message);

      expect(mockPrisma.conversation.update).toHaveBeenCalledWith({
        where: { id: 'conv_1' },
        data: { state: 'market_price' },
      });
    });

    it('falls through to advisory when no price intent detected', async () => {
      mockActiveProfile({});
      mockDetectMarketPriceIntent.mockReturnValueOnce(null);
      mockHandleAdvisory.mockResolvedValueOnce('Conseil agricole');

      const message = makeTextMessage('Comment traiter les pucerons ?');
      await routeMessage('221771234567', 'Moussa', message);

      expect(mockHandleMarketPrice).not.toHaveBeenCalled();
      expect(mockHandleAdvisory).toHaveBeenCalled();
    });

    it('routes supplier query to handleSupplierLookup', async () => {
      mockActiveProfile({});
      mockDetectSupplierIntent.mockReturnValueOnce({
        products: ['engrais'],
        regions: ['Thiès'],
      });
      mockHandleSupplierLookup.mockResolvedValueOnce('Fournisseurs d\'intrants — Thiès\n...');

      const message = makeTextMessage('fournisseur d\'engrais à Thiès');
      await routeMessage('221771234567', 'Moussa', message);

      expect(mockHandleSupplierLookup).toHaveBeenCalledWith(
        {
          profileId: 'prof_1',
          region: 'Kaolack',
          crops: [],
          countryCode: 'SN',
        },
        {
          products: ['engrais'],
          regions: ['Thiès'],
        },
      );
      expect(mockHandleAdvisory).not.toHaveBeenCalled();
      expect(mockSendMessage).toHaveBeenCalledWith('221771234567', {
        type: 'text',
        text: { body: 'Fournisseurs d\'intrants — Thiès\n...' },
      });
    });

    it('sets conversation state to supplier_lookup', async () => {
      mockActiveProfile({});
      mockDetectSupplierIntent.mockReturnValueOnce({
        products: [],
        regions: [],
      });
      mockHandleSupplierLookup.mockResolvedValueOnce('Fournisseurs...');

      const message = makeTextMessage('intrants');
      await routeMessage('221771234567', 'Moussa', message);

      expect(mockPrisma.conversation.update).toHaveBeenCalledWith({
        where: { id: 'conv_1' },
        data: { state: 'supplier_lookup' },
      });
    });

    it('falls through to advisory when no supplier intent', async () => {
      mockActiveProfile({});
      mockDetectMarketPriceIntent.mockReturnValueOnce(null);
      mockDetectSupplierIntent.mockReturnValueOnce(null);
      mockHandleAdvisory.mockResolvedValueOnce('Conseil');

      const message = makeTextMessage('Comment planter du riz ?');
      await routeMessage('221771234567', 'Moussa', message);

      expect(mockHandleSupplierLookup).not.toHaveBeenCalled();
      expect(mockHandleAdvisory).toHaveBeenCalled();
    });

    it('passes correct context with user crops to supplier handler', async () => {
      mockActiveProfile({
        userCrops: [
          { id: 'uc_1', cropId: 'crop_1', crop: { id: 'crop_1', name: 'arachide', category: 'oilseed' } },
        ],
      });
      mockDetectSupplierIntent.mockReturnValueOnce({
        products: ['semence'],
        regions: [],
      });
      mockHandleSupplierLookup.mockResolvedValueOnce('Fournisseurs...');

      const message = makeTextMessage('acheter semences');
      await routeMessage('221771234567', 'Moussa', message);

      expect(mockHandleSupplierLookup).toHaveBeenCalledWith(
        {
          profileId: 'prof_1',
          region: 'Kaolack',
          crops: ['arachide'],
          countryCode: 'SN',
        },
        expect.any(Object),
      );
    });

    it('routes credit query to handleCreditInfo', async () => {
      mockActiveProfile({});
      mockDetectCreditIntent.mockReturnValueOnce(true);
      mockHandleCreditInfo.mockReturnValueOnce('Info crédit Sénégal...');

      const message = makeTextMessage('comment obtenir un crédit agricole ?');
      await routeMessage('221771234567', 'Moussa', message);

      expect(mockHandleCreditInfo).toHaveBeenCalledWith('SN');
      expect(mockHandleAdvisory).not.toHaveBeenCalled();
      expect(mockSendMessage).toHaveBeenCalledWith('221771234567', {
        type: 'text',
        text: { body: 'Info crédit Sénégal...' },
      });
    });

    it('falls through to advisory when no credit intent', async () => {
      mockActiveProfile({});
      mockDetectCreditIntent.mockReturnValueOnce(false);
      mockHandleAdvisory.mockResolvedValueOnce('Conseil');

      const message = makeTextMessage('Comment planter du riz ?');
      await routeMessage('221771234567', 'Moussa', message);

      expect(mockHandleCreditInfo).not.toHaveBeenCalled();
      expect(mockHandleAdvisory).toHaveBeenCalled();
    });

    it('resets conversation on reset intent', async () => {
      mockActiveProfile({});
      mockDetectResetIntent.mockReturnValueOnce(true);
      mockPrisma.$transaction.mockResolvedValueOnce(undefined as never);

      const message = makeTextMessage('nouveau sujet');
      await routeMessage('221771234567', 'Moussa', message);

      expect(mockPrisma.$transaction).toHaveBeenCalledOnce();
      expect(mockSendMessage).toHaveBeenCalledWith('221771234567', {
        type: 'text',
        text: { body: 'Conversation réinitialisée. Posez votre nouvelle question !' },
      });
      expect(mockHandleAdvisory).not.toHaveBeenCalled();
      expect(mockHandleMarketPrice).not.toHaveBeenCalled();
      expect(mockHandleSupplierLookup).not.toHaveBeenCalled();
    });

    it('does not reset when no reset intent', async () => {
      mockActiveProfile({});
      mockDetectResetIntent.mockReturnValueOnce(false);
      mockHandleAdvisory.mockResolvedValueOnce('Conseil');

      const message = makeTextMessage('Comment planter ?');
      await routeMessage('221771234567', 'Moussa', message);

      expect(mockPrisma.$transaction).not.toHaveBeenCalled();
      expect(mockHandleAdvisory).toHaveBeenCalled();
    });

    it('offers feedback buttons (without agent suggestion) after disease diagnosis photo', async () => {
      mockActiveProfile({});
      // Provide existing messages to avoid returning user greeting
      mockPrisma.conversation.findFirst.mockResolvedValueOnce({
        ...mockConversation,
        messages: [{ id: 'msg_1', role: 'user', content: 'test', createdAt: new Date() }],
      } as never);
      // Photo analysis returns diagnosis with disease keywords
      mockHandlePhotoAnalysis.mockResolvedValueOnce(
        'Cercosporiose détectée sur les feuilles. Traitement : fongicide à base de mancozèbe.',
      );

      const message = makeImageMessage('Feuilles jaunes');
      await routeMessage('221771234567', 'Moussa', message);

      // First call: text response, second call: feedback buttons (no agent button)
      expect(mockSendMessage).toHaveBeenCalledTimes(2);

      // Second call: feedback buttons
      const [, secondPayload] = mockSendMessage.mock.calls[1];
      expect(secondPayload.type).toBe('interactive');
      if (secondPayload.type === 'interactive' && 'action' in secondPayload.interactive && 'buttons' in secondPayload.interactive.action) {
        const buttonIds = secondPayload.interactive.action.buttons.map((b: { reply: { id: string } }) => b.reply.id);
        expect(buttonIds).toContain('feedback_oui:diag_1');
        expect(buttonIds).toContain('feedback_non:diag_1');
        expect(buttonIds).toContain('feedback_unsure:diag_1');
      }
    });

    it('skips post-diagnosis buttons when createDiagnosisEvent returns null (dedup)', async () => {
      mockActiveProfile({});
      mockPrisma.conversation.findFirst.mockResolvedValueOnce({
        ...mockConversation,
        messages: [{ id: 'msg_1', role: 'user', content: 'test', createdAt: new Date() }],
      } as never);
      mockHandlePhotoAnalysis.mockResolvedValueOnce(
        'Cercosporiose détectée sur les feuilles. Traitement : fongicide à base de mancozèbe.',
      );
      mockCreateDiagnosisEvent.mockResolvedValueOnce(null);

      const message = makeImageMessage('Feuilles jaunes');
      await routeMessage('221771234567', 'Moussa', message);

      // Only text response — no connect_agent or feedback buttons
      expect(mockSendMessage).toHaveBeenCalledTimes(1);
      expect(mockCreateDiagnosisEvent).toHaveBeenCalled();
    });

    it('does not offer extension agent button for non-diagnosis photo', async () => {
      mockActiveProfile({});
      // Provide existing messages to avoid returning user greeting
      mockPrisma.conversation.findFirst.mockResolvedValueOnce({
        ...mockConversation,
        messages: [{ id: 'msg_1', role: 'user', content: 'test', createdAt: new Date() }],
      } as never);
      mockHandlePhotoAnalysis.mockResolvedValueOnce('Vos plants ont l\'air en bonne santé !');

      const message = makeImageMessage();
      await routeMessage('221771234567', 'Moussa', message);

      // Only text response, no button
      expect(mockSendMessage).toHaveBeenCalledTimes(1);
    });

    it('handles connect_agent button reply with extension service info', async () => {
      mockActiveProfile({});

      const message = makeButtonReply('connect_agent', 'Contacter ANCAR');
      await routeMessage('221771234567', 'Moussa', message);

      expect(mockSendMessage).toHaveBeenCalledWith(
        '221771234567',
        expect.objectContaining({
          type: 'text',
          text: { body: expect.stringContaining('ANCAR') },
        }),
      );
      expect(mockHandleAdvisory).not.toHaveBeenCalled();
    });

    it('greets, then answers the question, on the first message after the 24h expiry', async () => {
      mockActiveProfile({ displayName: 'Moussa' });
      mockPrisma.conversation.findFirst.mockResolvedValueOnce({
        ...mockConversation,
        contextSummary: 'Résumé : tomates, taches brunes.',
        messages: [], // expired: history cleared, summary kept
      } as never);
      mockHandleAdvisory.mockResolvedValueOnce('Conseil sur les oignons');

      await routeMessage('221771234567', 'Moussa', makeTextMessage('Mes oignons pourrissent, que faire ?'));

      expect(mockSendMessage).toHaveBeenCalledTimes(2);
      expect(mockSendMessage).toHaveBeenNthCalledWith(1, '221771234567', {
        type: 'text',
        text: { body: 'Rebonjour Moussa !' },
      });
      expect(mockSendMessage).toHaveBeenNthCalledWith(2, '221771234567', {
        type: 'text',
        text: { body: 'Conseil sur les oignons' },
      });
      expect(mockHandleAdvisory).toHaveBeenCalledWith(
        expect.objectContaining({ contextSummary: 'Résumé : tomates, taches brunes.' }),
        [],
        'Mes oignons pourrissent, que faire ?',
      );
    });

    it('answers without a greeting after an explicit reset (no summary)', async () => {
      mockActiveProfile({ displayName: 'Moussa' });
      mockPrisma.conversation.findFirst.mockResolvedValueOnce({
        ...mockConversation,
        contextSummary: null, // "nouveau sujet" cleared it
        messages: [],
      } as never);
      mockHandleAdvisory.mockResolvedValueOnce('Conseil sur les oignons');

      await routeMessage('221771234567', 'Moussa', makeTextMessage('Mes oignons pourrissent, que faire ?'));

      expect(mockSendMessage).toHaveBeenCalledTimes(1);
      expect(mockSendMessage).toHaveBeenCalledWith('221771234567', {
        type: 'text',
        text: { body: 'Conseil sur les oignons' },
      });
    });

    it('routes a voice transcript through the text intents and stores the transcript', async () => {
      mockActiveProfile({});
      mockHandleVoiceNote.mockResolvedValueOnce('prix du riz');
      mockDetectMarketPriceIntent.mockReturnValueOnce({ type: 'single_price', crops: ['riz'], regions: [] });
      mockHandleMarketPrice.mockResolvedValueOnce({ text: 'Riz : 450 FCFA/kg' });

      await routeMessage('221771234567', 'Moussa', makeAudioMessage());

      expect(mockDetectMarketPriceIntent).toHaveBeenCalledWith('prix du riz', 'SN');
      expect(mockHandleAdvisory).not.toHaveBeenCalled();
      expect(mockPrisma.message.create).toHaveBeenCalledWith({
        data: { conversationId: 'conv_1', role: 'user', content: 'prix du riz' },
      });
      expect(mockPrisma.message.create).not.toHaveBeenCalledWith({
        data: expect.objectContaining({ content: '[audio]' }),
      });
      expect(mockSendMessage).toHaveBeenCalledWith('221771234567', {
        type: 'text',
        text: { body: 'Riz : 450 FCFA/kg' },
      });
    });

    it('checks spoken profile commands against the transcript, not "[audio]"', async () => {
      mockActiveProfile({});
      mockHandleVoiceNote.mockResolvedValueOnce('changer de profil');

      await routeMessage('221771234567', 'Moussa', makeAudioMessage());

      expect(mockDetectAddProfileIntent).toHaveBeenCalledWith('changer de profil');
      expect(mockDetectSwitchProfileIntent).toHaveBeenCalledWith('changer de profil');
    });

    it('leaves a voice note during onboarding to the onboarding flow (no transcription)', async () => {
      mockActiveProfile({ onboardingState: 'LOCATION_SET' });
      mockHandleOnboarding.mockResolvedValueOnce('Choisissez votre région');

      await routeMessage('221771234567', 'Moussa', makeAudioMessage());

      expect(mockHandleVoiceNote).not.toHaveBeenCalled();
      expect(mockHandleOnboarding).toHaveBeenCalled();
    });

    it('applies a spoken command (reset) like a typed one', async () => {
      mockActiveProfile({});
      mockHandleVoiceNote.mockResolvedValueOnce('nouveau sujet');
      mockDetectResetIntent.mockReturnValueOnce(true);
      mockPrisma.$transaction.mockResolvedValueOnce([] as never);

      await routeMessage('221771234567', 'Moussa', makeAudioMessage());

      expect(mockDetectResetIntent).toHaveBeenCalledWith('nouveau sujet');
      expect(mockSendMessage).toHaveBeenCalledWith('221771234567', {
        type: 'text',
        text: { body: 'Conversation réinitialisée. Posez votre nouvelle question !' },
      });
      expect(mockHandleAdvisory).not.toHaveBeenCalled();
    });

    it('does not send returning greeting when conversation has messages', async () => {
      mockActiveProfile({});
      mockPrisma.conversation.findFirst.mockResolvedValueOnce({
        ...mockConversation,
        messages: [{ id: 'msg_1', role: 'user', content: 'test', createdAt: new Date() }],
      } as never);
      mockHandleAdvisory.mockResolvedValueOnce('Conseil');

      const message = makeTextMessage('Question');
      await routeMessage('221771234567', 'Moussa', message);

      // Should only have 1 sendMessage call (the advisory response), no greeting
      expect(mockSendMessage).toHaveBeenCalledTimes(1);
      expect(mockSendMessage).toHaveBeenCalledWith('221771234567', {
        type: 'text',
        text: { body: 'Conseil' },
      });
    });

    it('shows profile on view_profile intent', async () => {
      mockActiveProfile({
        userCrops: [
          { id: 'uc_1', cropId: 'crop_1', crop: { id: 'crop_1', name: 'arachide' } },
        ],
      });
      mockDetectProfileIntent.mockReturnValueOnce('view_profile');

      const message = makeTextMessage('mon profil');
      await routeMessage('221771234567', 'Moussa', message);

      expect(mockSendMessage).toHaveBeenCalledWith('221771234567', {
        type: 'text',
        text: { body: expect.stringContaining('Kaolack') },
      });
      expect(mockSendMessage).toHaveBeenCalledWith('221771234567', {
        type: 'text',
        text: { body: expect.stringContaining('arachide') },
      });
      expect(mockHandleAdvisory).not.toHaveBeenCalled();
    });

    it('initiates region change on change_region intent', async () => {
      mockActiveProfile({});
      mockDetectProfileIntent.mockReturnValueOnce('change_region');

      const message = makeTextMessage('changer ma région');
      await routeMessage('221771234567', 'Moussa', message);

      expect(mockSendLocationPrompt).toHaveBeenCalledWith(
        expect.objectContaining({ id: 'prof_1', onboardingState: 'ACTIVE' }),
      );
      expect(mockHandleAdvisory).not.toHaveBeenCalled();
    });

    it('initiates crop change on change_crops intent', async () => {
      mockActiveProfile({});
      mockDetectProfileIntent.mockReturnValueOnce('change_crops');
      mockPrisma.profile.update.mockResolvedValueOnce({} as never);

      const message = makeTextMessage('changer mes cultures');
      await routeMessage('221771234567', 'Moussa', message);

      expect(mockPrisma.userCrop.deleteMany).not.toHaveBeenCalled(); // kept until the new list arrives
      expect(mockPrisma.profile.update).toHaveBeenCalledWith({
        where: { id: 'prof_1' },
        data: { onboardingState: 'CROPS_SET' },
      });
      expect(mockSendCropPrompt).toHaveBeenCalledWith('221771234567', 'Kaolack', 'SN', []);
      expect(mockHandleAdvisory).not.toHaveBeenCalled();
    });

    it('shows profile menu on change_profile intent', async () => {
      mockActiveProfile({});
      mockDetectProfileIntent.mockReturnValueOnce('change_profile');

      const message = makeTextMessage('changer mon profil');
      await routeMessage('221771234567', 'Moussa', message);

      expect(mockSendMessage).toHaveBeenCalledWith('221771234567', expect.objectContaining({
        type: 'interactive',
        interactive: expect.objectContaining({
          type: 'button',
          action: expect.objectContaining({
            buttons: expect.arrayContaining([
              expect.objectContaining({ reply: { id: 'profile_change_region', title: 'Changer la région' } }),
              expect.objectContaining({ reply: { id: 'profile_change_crops', title: 'Changer les cultures' } }),
            ]),
          }),
        }),
      }));
      expect(mockHandleAdvisory).not.toHaveBeenCalled();
    });

    it('handles profile_change_region button reply', async () => {
      mockActiveProfile({});
      mockDetectProfileIntent.mockReturnValueOnce(null);

      const message = makeButtonReply('profile_change_region', 'Changer la région');
      await routeMessage('221771234567', 'Moussa', message);

      expect(mockSendLocationPrompt).toHaveBeenCalledWith(
        expect.objectContaining({ id: 'prof_1', onboardingState: 'ACTIVE' }),
      );
      expect(mockHandleAdvisory).not.toHaveBeenCalled();
    });

    it('handles profile_change_crops button reply', async () => {
      mockActiveProfile({});
      mockDetectProfileIntent.mockReturnValueOnce(null);
      mockPrisma.profile.update.mockResolvedValueOnce({} as never);

      const message = makeButtonReply('profile_change_crops', 'Changer les cultures');
      await routeMessage('221771234567', 'Moussa', message);

      expect(mockPrisma.userCrop.deleteMany).not.toHaveBeenCalled(); // kept until the new list arrives
      expect(mockSendCropPrompt).toHaveBeenCalledWith('221771234567', 'Kaolack', 'SN', []);
      expect(mockHandleAdvisory).not.toHaveBeenCalled();
    });

    it('gives an agent their referral link and count', async () => {
      mockActiveProfile({ role: 'agent' });
      mockDetectAgentReferralIntent.mockReturnValueOnce(true);

      await routeMessage('221771234567', 'Aminata', makeTextMessage('ma référence'));

      expect(mockSendMessage).toHaveBeenCalledWith(
        '221771234567',
        expect.objectContaining({
          text: expect.objectContaining({ body: expect.stringContaining('parrainage') }),
        }),
      );
      expect(mockHandleAdvisory).not.toHaveBeenCalled();
    });

    it('refuses the referral command for non-agents', async () => {
      mockActiveProfile({ role: 'farmer' });
      mockDetectAgentReferralIntent.mockReturnValueOnce(true);

      await routeMessage('221771234567', 'Moussa', makeTextMessage('ma référence'));

      expect(mockSendMessage).toHaveBeenCalledWith(
        '221771234567',
        expect.objectContaining({
          text: expect.objectContaining({ body: expect.stringContaining('réservée aux agents') }),
        }),
      );
    });

    it('prioritizes price-alert opt-out over a market-price lookup (both match "prix")', async () => {
      mockActiveProfile({});
      mockDetectPriceAlertOptOutIntent.mockReturnValueOnce('opt_out');
      // Market-price ALSO matches "prix"; if the branch order regressed, it would win.
      // Persistent (not Once) since the opt-out branch returns before market-price is
      // even evaluated — a leftover Once value would leak into the next test.
      mockDetectMarketPriceIntent.mockReturnValue({ type: 'single_price', crops: [], regions: [] });
      mockPrisma.profile.update.mockResolvedValueOnce({} as never);

      await routeMessage('221771234567', 'Moussa', makeTextMessage('stop alertes prix'));

      expect(mockPrisma.profile.update).toHaveBeenCalledWith({
        where: { id: 'prof_1' },
        data: { priceAlertsOptOut: true },
      });
      expect(mockHandleMarketPrice).not.toHaveBeenCalled();
      mockDetectMarketPriceIntent.mockReturnValue(null); // restore default for later tests
    });

    it('a global STOP mutes every profile on the phone and keeps the user turn in history', async () => {
      mockActiveProfile({});
      mockDetectStopAllIntent.mockReturnValueOnce('opt_out');

      const message = makeTextMessage('stop');
      await routeMessage('221771234567', 'Moussa', message);

      expect(mockPrisma.profile.updateMany).toHaveBeenCalledWith({
        where: { accountId: 'acct_1' },
        data: { allNotificationsOptOut: true },
      });
      expect(mockPrisma.profile.update).not.toHaveBeenCalled();
      expect(mockPrisma.message.create).toHaveBeenCalledWith(expect.objectContaining({
        data: expect.objectContaining({ role: 'user', content: 'stop' }),
      }));
      expect(mockHandleAdvisory).not.toHaveBeenCalled();
    });

    it('replies with a preferences summary on the preferences intent', async () => {
      mockActiveProfile({});
      mockDetectPreferencesIntent.mockReturnValueOnce(true);
      mockPrisma.profile.findUnique.mockResolvedValueOnce({
        remindersOptOut: false,
        weatherAlertsOptOut: true,
        priceAlertsOptOut: false,
        allNotificationsOptOut: false,
        quietHoursStart: null,
        quietHoursEnd: null,
      } as never);

      const message = makeTextMessage('mes préférences');
      await routeMessage('221771234567', 'Moussa', message);

      expect(mockSendMessage).toHaveBeenCalledWith(
        '221771234567',
        expect.objectContaining({
          text: expect.objectContaining({ body: expect.stringContaining('préférences de notifications') }),
        }),
      );
      expect(mockHandleAdvisory).not.toHaveBeenCalled();
    });

    it('returns help message on help intent', async () => {
      mockActiveProfile({});
      mockDetectHelpIntent.mockReturnValueOnce(true);

      const message = makeTextMessage('aide');
      await routeMessage('221771234567', 'Moussa', message);

      expect(mockSendMessage).toHaveBeenCalledWith('221771234567', {
        type: 'text',
        text: { body: expect.stringContaining('Voici ce que je peux faire') },
      });
      expect(mockHandleAdvisory).not.toHaveBeenCalled();
    });

    it('does not trigger help for non-help message', async () => {
      mockActiveProfile({});
      mockDetectHelpIntent.mockReturnValueOnce(false);
      mockHandleAdvisory.mockResolvedValueOnce('Conseil');

      const message = makeTextMessage('Comment planter du riz ?');
      await routeMessage('221771234567', 'Moussa', message);

      expect(mockHandleAdvisory).toHaveBeenCalled();
    });

    it('sends demo persona buttons when active user types demo keyword', async () => {
      mockActiveProfile({});
      mockDetectDemoIntent.mockReturnValueOnce(true);

      const message = makeTextMessage('demo');
      await routeMessage('221771234567', 'Moussa', message);

      expect(mockSendDemoPersonaButtons).toHaveBeenCalledWith('221771234567');
      expect(mockHandleAdvisory).not.toHaveBeenCalled();
    });

    it('applies demo persona when active user clicks demo button', async () => {
      mockActiveProfile({});

      const message = makeButtonReply('demo_mamadou', 'Mamadou (Kindia)');
      await routeMessage('221771234567', 'Moussa', message);

      expect(mockApplyDemoPersona).toHaveBeenCalledWith(
        expect.objectContaining({ id: 'prof_1' }),
        expect.objectContaining({ id: 'demo_mamadou' }),
      );
      expect(mockHandleAdvisory).not.toHaveBeenCalled();
    });

    it.each(['document', 'video', 'sticker', 'contacts', 'button', 'unsupported'] as const)(
      'returns the unsupported-type reply for %s (no advisory call)',
      async (type) => {
        mockActiveProfile({});

        await routeMessage('221771234567', 'Moussa', { from: '221771234567', id: `wamid.${type}`, timestamp: '1700000000', type });

        expect(mockSendMessage).toHaveBeenCalledWith('221771234567', {
          type: 'text',
          text: { body: expect.stringContaining('Je ne peux pas traiter ce type de fichier') },
        });
        expect(mockHandleAdvisory).not.toHaveBeenCalled();
      },
    );
  });

  describe('resetConversation', () => {
    it('deletes messages and resets state in a transaction', async () => {
      mockPrisma.$transaction.mockResolvedValueOnce(undefined as never);

      await resetConversation('conv_1');

      expect(mockPrisma.$transaction).toHaveBeenCalledWith([
        mockPrisma.message.deleteMany({ where: { conversationId: 'conv_1' } }),
        mockPrisma.conversation.update({
          where: { id: 'conv_1' },
          data: { state: 'idle', contextSummary: null },
        }),
      ]);
    });
  });

  describe('followup_* button routing', () => {

    const followupConversation = {
      id: 'conv_1',
      profileId: 'prof_1',
      state: 'idle',
      contextSummary: null,
      messages: [{ id: 'msg_0', role: 'user', content: 'previous', createdAt: new Date() }],
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    beforeEach(() => {
      mockPrisma.conversation.findFirst.mockResolvedValue(followupConversation as never);
      mockPrisma.message.create.mockResolvedValue({
        id: 'msg_1', conversationId: 'conv_1', role: 'user', content: 'test', createdAt: new Date(),
      } as never);
    });

    it('routes followup_oui to handleFollowUpFeedbackReply with "oui"', async () => {
      mockActiveProfile({});
      mockHandleFeedbackReply.mockResolvedValueOnce({
        message: 'Excellent !',
        escalateToAgent: false,
      });

      const message = makeButtonReply('followup_oui', '✅ Oui');
      await routeMessage('221771234567', 'Moussa', message);

      // Legacy id (no diagnosis id): follow-up lookup on the active profile.
      expect(mockHandleFeedbackReply).toHaveBeenCalledWith(
        expect.any(String),
        'oui',
        { conversationId: undefined, eventRef: undefined },
      );
      expect(mockSendMessage).toHaveBeenCalledWith(
        '221771234567',
        expect.objectContaining({ type: 'text' }),
      );
    });

    it('routes followup_non to handleFollowUpFeedbackReply with "non"', async () => {
      mockActiveProfile({});

      const message = makeButtonReply('followup_non', '❌ Non');
      await routeMessage('221771234567', 'Moussa', message);

      // Legacy id (no diagnosis id): follow-up lookup on the active profile.
      expect(mockHandleFeedbackReply).toHaveBeenCalledWith(
        expect.any(String),
        'non',
        { conversationId: undefined, eventRef: undefined },
      );
    });

    it('routes followup_pas_sur to handleFollowUpFeedbackReply with "pas_sur"', async () => {
      mockActiveProfile({});

      const message = makeButtonReply('followup_pas_sur', '🤷 Pas sûr');
      await routeMessage('221771234567', 'Moussa', message);

      // Legacy id (no diagnosis id): follow-up lookup on the active profile.
      expect(mockHandleFeedbackReply).toHaveBeenCalledWith(
        expect.any(String),
        'pas_sur',
        { conversationId: undefined, eventRef: undefined },
      );
    });

    it('answers the diagnosis named by the button, checked against the phone\'s account', async () => {
      mockActiveProfile({});

      await routeMessage('221771234567', 'Moussa', makeButtonReply('followup_non:diag_9', '❌ Non'));

      expect(mockHandleFeedbackReply).toHaveBeenCalledWith(
        'prof_1',
        'non',
        { conversationId: undefined, eventRef: { eventId: 'diag_9', accountId: 'acct_1' } },
      );
    });

    it('passes the conversation and diagnosis id for an immediate feedback button', async () => {
      mockActiveProfile({});

      await routeMessage('221771234567', 'Moussa', makeButtonReply('feedback_unsure:diag_9', 'Pas sûr 🤷'));

      expect(mockHandleFeedbackReply).toHaveBeenCalledWith(
        'prof_1',
        'pas_sur',
        { conversationId: 'conv_1', eventRef: { eventId: 'diag_9', accountId: 'acct_1' } },
      );
    });

    it('stores user and assistant messages for followup reply', async () => {
      mockActiveProfile({});

      const message = makeButtonReply('followup_oui', '✅ Oui');
      await routeMessage('221771234567', 'Moussa', message);

      expect(mockPrisma.message.create).toHaveBeenCalledTimes(2);
    });

    it('sends connect_agent button on negative follow-up feedback', async () => {
      mockActiveProfile({});
      mockHandleFeedbackReply.mockResolvedValueOnce({
        message: 'Désolé que le traitement n\'ait pas fonctionné.',
        escalateToAgent: true,
      });

      const message = makeButtonReply('followup_non', '❌ Non');
      await routeMessage('221771234567', 'Moussa', message);

      // Text response + connect_agent button = 2 calls
      expect(mockSendMessage).toHaveBeenCalledTimes(2);
      const [, secondPayload] = mockSendMessage.mock.calls[1];
      expect(secondPayload.type).toBe('interactive');
      if (secondPayload.type === 'interactive' && 'action' in secondPayload.interactive && 'buttons' in secondPayload.interactive.action) {
        expect(secondPayload.interactive.action.buttons[0].reply.id).toBe('connect_agent');
      }
    });
  });

  describe('text advisory diagnosis tracking', () => {
    const diagnosisConversation = {
      id: 'conv_1',
      profileId: 'prof_1',
      state: 'idle',
      contextSummary: null,
      messages: [{ id: 'msg_0', role: 'user', content: 'previous', createdAt: new Date() }],
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    beforeEach(() => {
      mockPrisma.conversation.findFirst.mockResolvedValue(diagnosisConversation as never);
      mockPrisma.message.create.mockResolvedValue({
        id: 'msg_1', conversationId: 'conv_1', role: 'user', content: 'test', createdAt: new Date(),
      } as never);
    });

    it('creates DiagnosisEvent when text advisory contains diagnosis', async () => {
      mockActiveProfile({});
      mockHandleAdvisory.mockResolvedValueOnce(
        'Vos tomates présentent des symptômes de mildiou. Traitement : appliquez un fongicide à base de cuivre.',
      );

      const message = makeTextMessage('Mes tomates ont des taches');
      await routeMessage('221771234567', 'Moussa', message);

      expect(mockCreateDiagnosisEvent).toHaveBeenCalledWith(
        'prof_1',
        'conv_1',
        expect.stringContaining('mildiou'),
        'text',
        'region_1',
      );
    });

    it('does NOT create DiagnosisEvent for non-diagnosis text response', async () => {
      mockActiveProfile({});
      mockHandleAdvisory.mockResolvedValueOnce(
        'Pour planter du riz, préparez votre parcelle en labourant le sol.',
      );

      const message = makeTextMessage('Comment planter du riz ?');
      await routeMessage('221771234567', 'Moussa', message);

      expect(mockCreateDiagnosisEvent).not.toHaveBeenCalled();
    });

    it('sends feedback buttons (without agent suggestion) after text advisory diagnosis', async () => {
      mockActiveProfile({});
      mockHandleAdvisory.mockResolvedValueOnce(
        'Cercosporiose détectée. Traitement : fongicide mancozèbe.',
      );

      const message = makeTextMessage('Ma culture a des taches');
      await routeMessage('221771234567', 'Moussa', message);

      // Text response + feedback buttons = 2 calls (no agent button)
      expect(mockSendMessage).toHaveBeenCalledTimes(2);

      // Second call: feedback buttons
      const [, secondPayload] = mockSendMessage.mock.calls[1];
      expect(secondPayload.type).toBe('interactive');
      if (secondPayload.type === 'interactive' && 'action' in secondPayload.interactive && 'buttons' in secondPayload.interactive.action) {
        const buttonIds = secondPayload.interactive.action.buttons.map((b: { reply: { id: string } }) => b.reply.id);
        expect(buttonIds).toContain('feedback_oui:diag_1');
        expect(buttonIds).toContain('feedback_non:diag_1');
        expect(buttonIds).toContain('feedback_unsure:diag_1');
      }
    });
  });

  describe('negative inline feedback escalation', () => {
    const feedbackConversation = {
      id: 'conv_1',
      profileId: 'prof_1',
      state: 'idle',
      contextSummary: null,
      messages: [{ id: 'msg_0', role: 'user', content: 'previous', createdAt: new Date() }],
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    beforeEach(() => {
      mockPrisma.conversation.findFirst.mockResolvedValue(feedbackConversation as never);
      mockPrisma.message.create.mockResolvedValue({
        id: 'msg_1', conversationId: 'conv_1', role: 'user', content: 'test', createdAt: new Date(),
      } as never);
    });

    it('sends connect_agent button on negative inline feedback', async () => {
      mockActiveProfile({});
      mockHandleFeedbackReply.mockResolvedValueOnce({
        message: 'Nous sommes désolés. Contactez un agent agricole.',
        escalateToAgent: true,
      });

      const message = makeButtonReply('feedback_non', 'Non ❌');
      await routeMessage('221771234567', 'Moussa', message);

      // Text response + connect_agent button = 2 calls
      expect(mockSendMessage).toHaveBeenCalledTimes(2);
      const [, secondPayload] = mockSendMessage.mock.calls[1];
      expect(secondPayload.type).toBe('interactive');
      if (secondPayload.type === 'interactive' && 'action' in secondPayload.interactive && 'buttons' in secondPayload.interactive.action) {
        expect(secondPayload.interactive.action.buttons[0].reply.id).toBe('connect_agent');
      }
    });

    it('does not send connect_agent button on positive inline feedback', async () => {
      mockActiveProfile({});
      mockHandleFeedbackReply.mockResolvedValueOnce({
        message: 'Excellent ! Bonne continuation !',
        escalateToAgent: false,
      });

      const message = makeButtonReply('feedback_oui', 'Oui ✅');
      await routeMessage('221771234567', 'Moussa', message);

      // Only 1 call: text response (no connect_agent)
      expect(mockSendMessage).toHaveBeenCalledTimes(1);
    });
  });

  // ---------------------------------------------------------------------------
  // Story 2.5 — shared-phone profile management
  // ---------------------------------------------------------------------------
  describe('Story 2.5 — multi-profile / shared phone', () => {
    const sharedPhoneConversation = {
      id: 'conv_1',
      profileId: 'prof_1',
      state: 'idle',
      contextSummary: null,
      messages: [{ id: 'msg_0', role: 'user', content: 'previous', createdAt: new Date() }],
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    beforeEach(() => {
      mockPrisma.conversation.findFirst.mockResolvedValue(sharedPhoneConversation as never);
      mockPrisma.message.create.mockResolvedValue({
        id: 'msg_1', conversationId: 'conv_1', role: 'user', content: 'test', createdAt: new Date(),
      } as never);
    });

    it('frictionless single-profile invariant: hint sent, phoneAccount.update NOT called', async () => {
      // resolveActiveProfile sees the account
      mockActiveProfile({});
      mockDetectSwitchProfileIntent.mockReturnValueOnce(true);
      // listAccountProfiles: phoneAccount.findUnique returns 1 profile
      mockPrisma.phoneAccount.findUnique.mockResolvedValueOnce({
        activeProfileId: 'prof_1',
        profiles: [{ id: 'prof_1', displayName: 'Moussa', createdAt: new Date() }],
      } as never);

      const message = makeTextMessage('changer de profil');
      await routeMessage('221771234567', 'Moussa', message);

      // Should send the single-profile hint
      expect(mockSendMessage).toHaveBeenCalledWith('221771234567', {
        type: 'text',
        text: { body: expect.stringContaining('un seul profil') },
      });
      // Must NOT flip the active profile
      expect(mockPrisma.phoneAccount.update).not.toHaveBeenCalled();
    });

    it('switch list: multi-profile sends interactive list', async () => {
      mockActiveProfile({});
      mockDetectSwitchProfileIntent.mockReturnValueOnce(true);
      // listAccountProfiles: 2 profiles
      mockPrisma.phoneAccount.findUnique.mockResolvedValueOnce({
        activeProfileId: 'prof_1',
        profiles: [
          { id: 'prof_1', displayName: 'Moussa', createdAt: new Date() },
          { id: 'prof_2', displayName: 'Fatou', createdAt: new Date() },
        ],
      } as never);

      const message = makeTextMessage('changer de profil');
      await routeMessage('221771234567', 'Moussa', message);

      // Should send an interactive list
      expect(mockSendMessage).toHaveBeenCalledWith(
        '221771234567',
        expect.objectContaining({
          type: 'interactive',
          interactive: expect.objectContaining({ type: 'list' }),
        }),
      );
    });

    it('switch selection: valid owned profile flips activeProfileId', async () => {
      mockActiveProfile({});
      // profile.findFirst (setActiveProfile ownership check) → owned
      mockPrisma.profile.findFirst.mockResolvedValueOnce({ id: 'prof_2' } as never);
      // phoneAccount.update → flip
      mockPrisma.phoneAccount.update.mockResolvedValueOnce({} as never);

      const message = makeListReply('profile_switch_prof_2', 'Fatou');
      await routeMessage('221771234567', 'Moussa', message);

      expect(mockPrisma.phoneAccount.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'acct_1' },
          data: { activeProfileId: 'prof_2' },
        }),
      );
      expect(mockSendMessage).toHaveBeenCalledWith(
        '221771234567',
        expect.objectContaining({ type: 'text', text: { body: expect.stringContaining('Profil changé') } }),
      );
    });

    it('switch selection: foreign profile id sends "introuvable" and does NOT update', async () => {
      const consoleSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
      mockActiveProfile({});
      // profile.findFirst → null (not owned)
      mockPrisma.profile.findFirst.mockResolvedValueOnce(null as never);

      const message = makeListReply('profile_switch_foreign_id', 'Inconnu');
      await routeMessage('221771234567', 'Moussa', message);

      expect(mockPrisma.phoneAccount.update).not.toHaveBeenCalled();
      expect(mockSendMessage).toHaveBeenCalledWith(
        '221771234567',
        expect.objectContaining({ type: 'text', text: { body: expect.stringContaining('introuvable') } }),
      );
      consoleSpy.mockRestore();
    });

    it('add profile: creates new profile and sends location prompt', async () => {
      mockActiveProfile({});
      mockDetectAddProfileIntent.mockReturnValueOnce(true);
      mockPrisma.profile.count.mockResolvedValueOnce(1);
      // createAddedProfile: phoneAccount.findUniqueOrThrow
      mockPrisma.phoneAccount.findUniqueOrThrow.mockResolvedValueOnce({
        id: 'acct_1',
        phoneNumber: '221771234567',
        countryId: 'SN',
      } as never);
      // profile.create → new profile
      mockPrisma.profile.create.mockResolvedValueOnce({
        id: 'prof_new',
        accountId: 'acct_1',
        displayName: null,
        subLocation: null,
        role: 'farmer',
        language: 'fr',
        onboardingState: 'LOCATION_SET',
        regionId: null,
        region: null,
        remindersOptOut: false,
        lastReminderSentAt: null,
        weatherAlertsOptOut: false,
        lastWeatherAlertAt: null,
        userCrops: [],
        createdAt: new Date(),
        updatedAt: new Date(),
      } as never);
      // phoneAccount.update → set active
      mockPrisma.phoneAccount.update.mockResolvedValueOnce({} as never);

      const message = makeTextMessage('ajouter un profil');
      await routeMessage('221771234567', 'Moussa', message);

      expect(mockPrisma.profile.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ accountId: 'acct_1', onboardingState: 'LOCATION_SET' }),
        }),
      );
      expect(mockPrisma.phoneAccount.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'acct_1' },
          data: { activeProfileId: 'prof_new' },
        }),
      );
      // intro text + sendLocationPrompt
      expect(mockSendMessage).toHaveBeenCalledWith(
        '221771234567',
        expect.objectContaining({ type: 'text', text: { body: expect.stringContaining('Nouveau profil') } }),
      );
      expect(mockSendLocationPrompt).toHaveBeenCalled();
    });
  });
});
