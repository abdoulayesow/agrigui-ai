import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('../../src/lib/prisma.js', () => ({
  prisma: {
    diagnosisEvent: {
      create: vi.fn(),
      findFirst: vi.fn(),
      updateMany: vi.fn().mockResolvedValue({ count: 1 }),
    },
  },
}));

import { prisma } from '../../src/lib/prisma.js';
import { createDiagnosisEvent, handleFeedbackReply } from '../../src/services/feedback.js';

const mockPrisma = vi.mocked(prisma);

describe('feedback service', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('createDiagnosisEvent', () => {
    it('creates a diagnosis event with 7-day follow-up', async () => {
      mockPrisma.diagnosisEvent.findFirst.mockResolvedValueOnce(null as never);
      mockPrisma.diagnosisEvent.create.mockResolvedValueOnce({
        id: 'diag_1',
        conversationId: 'conv_1',
        diagnosisText: 'Cercosporiose détectée',
        followUpAt: new Date(),
        followUpSentAt: null,
        feedbackResult: null,
        feedbackText: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      } as never);

      const result = await createDiagnosisEvent('user_1', 'conv_1', 'Cercosporiose détectée');

      expect(result).toBe('diag_1');
      expect(mockPrisma.diagnosisEvent.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          profileId: 'user_1',
          conversationId: 'conv_1',
          diagnosisText: 'Cercosporiose détectée',
          followUpAt: expect.any(Date),
        }),
      });

      // Verify follow-up is ~7 days in the future
      const createCall = mockPrisma.diagnosisEvent.create.mock.calls[0][0];
      const followUpAt = createCall.data.followUpAt as Date;
      const daysDiff = (followUpAt.getTime() - Date.now()) / (1000 * 60 * 60 * 24);
      expect(daysDiff).toBeGreaterThan(6);
      expect(daysDiff).toBeLessThan(8);
    });

    it('persists the region snapshot when a regionId is passed', async () => {
      mockPrisma.diagnosisEvent.findFirst.mockResolvedValueOnce(null as never);
      mockPrisma.diagnosisEvent.create.mockResolvedValueOnce({ id: 'diag_2' } as never);

      await createDiagnosisEvent('user_1', 'conv_1', 'Mildiou', 'photo', 'region_kaolack');

      expect(mockPrisma.diagnosisEvent.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          sourceType: 'photo',
          regionId: 'region_kaolack',
        }),
      });
    });

    it('stores regionId as null when none is passed', async () => {
      mockPrisma.diagnosisEvent.findFirst.mockResolvedValueOnce(null as never);
      mockPrisma.diagnosisEvent.create.mockResolvedValueOnce({ id: 'diag_3' } as never);

      await createDiagnosisEvent('user_1', 'conv_1', 'Mildiou');

      const createArg = mockPrisma.diagnosisEvent.create.mock.calls[0][0];
      expect(createArg.data.regionId).toBeNull();
    });

    it('skips creation when recent event exists (dedup)', async () => {
      mockPrisma.diagnosisEvent.findFirst.mockResolvedValueOnce({
        id: 'diag_existing',
        conversationId: 'conv_1',
        createdAt: new Date(),
      } as never);

      const result = await createDiagnosisEvent('user_1', 'conv_1', 'Cercosporiose détectée');

      expect(result).toBeNull();
      expect(mockPrisma.diagnosisEvent.create).not.toHaveBeenCalled();
    });
  });

  describe('handleFeedbackReply', () => {
    it('returns FeedbackResponse with escalateToAgent false for "oui"', async () => {
      mockPrisma.diagnosisEvent.findFirst.mockResolvedValueOnce({
        id: 'diag_1',
        feedbackResult: null,
        sourceType: 'text',
      } as never);

      const result = await handleFeedbackReply('user_1', 'oui', { conversationId: 'conv_1' });

      expect(result.escalateToAgent).toBe(false);
      expect(result.message).toContain('ce conseil vous ait aidé');
      expect(mockPrisma.diagnosisEvent.updateMany).toHaveBeenCalledWith({
        where: { id: 'diag_1', feedbackResult: null },
        data: { feedbackResult: 'oui' },
      });
    });

    it('returns FeedbackResponse with escalateToAgent true for "non"', async () => {
      mockPrisma.diagnosisEvent.findFirst.mockResolvedValueOnce({
        id: 'diag_1',
        feedbackResult: null,
      } as never);

      const result = await handleFeedbackReply('user_1', 'non', { conversationId: 'conv_1' });

      expect(result.escalateToAgent).toBe(true);
      expect(result.message).toContain('agent agricole');
    });

    it('returns FeedbackResponse with escalateToAgent false for "pas_sur"', async () => {
      mockPrisma.diagnosisEvent.findFirst.mockResolvedValueOnce({
        id: 'diag_1',
        feedbackResult: null,
        sourceType: 'text',
      } as never);

      const result = await handleFeedbackReply('user_1', 'pas_sur', { conversationId: 'conv_1' });

      expect(result.escalateToAgent).toBe(false);
      expect(result.message).toContain('reposer la question');
    });

    it('returns fallback message when no diagnosis event found', async () => {
      mockPrisma.diagnosisEvent.findFirst.mockResolvedValueOnce(null as never);

      const result = await handleFeedbackReply('user_1', 'oui', { conversationId: 'conv_1' });

      expect(result.message).toContain('pas trouvé de diagnostic');
      expect(result.escalateToAgent).toBe(false);
      expect(mockPrisma.diagnosisEvent.updateMany).not.toHaveBeenCalled();
    });
  });

  describe('handleFeedbackReply without conversationId (follow-up)', () => {
    const mockEvent = { id: 'diag_1', followUpSentAt: new Date(), feedbackResult: null };

    it('records "oui" and returns FeedbackResponse with escalateToAgent false', async () => {
      mockPrisma.diagnosisEvent.findFirst.mockResolvedValueOnce(mockEvent as never);

      const result = await handleFeedbackReply('user_1', 'oui');

      expect(mockPrisma.diagnosisEvent.updateMany).toHaveBeenCalledWith({
        where: { id: 'diag_1', feedbackResult: null },
        data: { feedbackResult: 'oui' },
      });
      expect(result.message).toContain('conseils aient été utiles');
      expect(result.escalateToAgent).toBe(false);
    });

    it('records "non" and returns FeedbackResponse with escalateToAgent true', async () => {
      mockPrisma.diagnosisEvent.findFirst.mockResolvedValueOnce(mockEvent as never);

      const result = await handleFeedbackReply('user_1', 'non');

      expect(result.message).toContain('agent agricole');
      expect(result.escalateToAgent).toBe(true);
    });

    it('records "pas_sur" and returns FeedbackResponse with escalateToAgent false', async () => {
      mockPrisma.diagnosisEvent.findFirst.mockResolvedValueOnce(mockEvent as never);

      const result = await handleFeedbackReply('user_1', 'pas_sur');

      expect(result.message).toContain('surveiller vos cultures');
      expect(result.escalateToAgent).toBe(false);
    });

    it('returns generic fallback when no pending follow-up found', async () => {
      mockPrisma.diagnosisEvent.findFirst.mockResolvedValueOnce(null as never);

      const result = await handleFeedbackReply('user_1', 'oui');

      expect(result.message).toBe('Merci pour votre retour !');
      expect(result.escalateToAgent).toBe(false);
      expect(mockPrisma.diagnosisEvent.updateMany).not.toHaveBeenCalled();
    });

    it('queries only events with followUpSentAt set and no feedbackResult', async () => {
      mockPrisma.diagnosisEvent.findFirst.mockResolvedValueOnce(null as never);

      await handleFeedbackReply('user_1', 'oui');

      expect(mockPrisma.diagnosisEvent.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            profileId: 'user_1',
            followUpSentAt: { not: null },
            feedbackResult: null,
          }),
        }),
      );
    });
  });

  describe('handleFeedbackReply with the diagnosis id from the button', () => {
    const REF = { eventId: 'diag_9', accountId: 'acct_1' };

    it('looks the diagnosis up by id, owned by any profile on the replying phone', async () => {
      mockPrisma.diagnosisEvent.findFirst.mockResolvedValueOnce({ id: 'diag_9', feedbackResult: null, sourceType: 'photo' } as never);

      const result = await handleFeedbackReply('prof_active', 'non', { eventRef: REF });

      expect(mockPrisma.diagnosisEvent.findFirst).toHaveBeenCalledWith({
        where: { id: 'diag_9', profile: { accountId: 'acct_1' } },
      });
      expect(mockPrisma.diagnosisEvent.updateMany).toHaveBeenCalledWith({ where: { id: 'diag_9', feedbackResult: null }, data: { feedbackResult: 'non' } });
      expect(result.escalateToAgent).toBe(true);
    });

    it('keeps the first answer on a second tap, even a concurrent one', async () => {
      mockPrisma.diagnosisEvent.findFirst.mockResolvedValueOnce({ id: 'diag_9', feedbackResult: null, sourceType: 'photo' } as never);
      // The other tap's write landed between this tap's read and write.
      mockPrisma.diagnosisEvent.updateMany.mockResolvedValueOnce({ count: 0 } as never);

      const result = await handleFeedbackReply('prof_active', 'non', { eventRef: REF });

      expect(result).toEqual({ message: 'Merci, votre réponse a déjà été enregistrée.', escalateToAgent: false });
    });

    it('records nothing for a diagnosis that is not on this phone', async () => {
      mockPrisma.diagnosisEvent.findFirst.mockResolvedValueOnce(null);

      const result = await handleFeedbackReply('prof_active', 'oui', { eventRef: REF });

      expect(mockPrisma.diagnosisEvent.updateMany).not.toHaveBeenCalled();
      expect(result.message).toBe('Merci pour votre retour !');
    });
  });
});
