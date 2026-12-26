import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('../../src/lib/prisma.js', () => ({
  prisma: {
    diagnosisEvent: {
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

// Mock node-cron to prevent actual scheduling during tests
vi.mock('node-cron', () => ({
  default: {
    schedule: vi.fn(),
  },
}));

vi.mock('../../src/services/price-alert.js', () => ({
  checkPriceAlerts: vi.fn(),
}));

vi.mock('../../src/services/calendar-reminder.js', () => ({
  sendSeasonalReminders: vi.fn(),
}));

vi.mock('../../src/services/weather-alert.js', () => ({
  checkSevereWeatherAlerts: vi.fn(),
}));

import { prisma } from '../../src/lib/prisma.js';
import { sendMessage } from '../../src/services/whatsapp.js';
import { sendFollowUpMessages, startScheduler } from '../../src/services/scheduler.js';
import cron from 'node-cron';

const mockPrisma = vi.mocked(prisma);
const mockSendMessage = vi.mocked(sendMessage);
const mockCron = vi.mocked(cron);

import { buildFollowUpMessage } from '../../src/services/scheduler.js';

const pendingEvent = {
  id: 'diag_1',
  diagnosisText: 'Cercosporiose détectée sur les feuilles. Traitement recommandé : fongicide à base de mancozèbe.',
  followUpAt: new Date('2026-02-24T08:00:00Z'),
  followUpSentAt: null,
  profile: { quietHoursStart: null, quietHoursEnd: null, account: { phoneNumber: '+221771000001' } },
};

// Noon UTC — outside the default 20h–7h quiet window, so sends are deterministic.
const DAYTIME = new Date('2026-02-24T12:00:00Z');

describe('scheduler service', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('startScheduler', () => {
    it('registers follow-up cron job', () => {
      startScheduler();
      expect(mockCron.schedule).toHaveBeenCalledWith(
        expect.stringMatching(/\*\/30/),
        expect.any(Function),
      );
    });

    it('registers price alert cron job (daily at 10:00 UTC)', () => {
      startScheduler();
      expect(mockCron.schedule).toHaveBeenCalledWith(
        '0 10 * * *',
        expect.any(Function),
      );
    });

    it('registers seasonal reminder cron job (Mondays at 09:00 UTC)', () => {
      startScheduler();
      expect(mockCron.schedule).toHaveBeenCalledWith(
        '0 9 * * 1',
        expect.any(Function),
      );
    });

    it('registers weather alert cron job (daily at 07:00 UTC)', () => {
      startScheduler();
      expect(mockCron.schedule).toHaveBeenCalledWith(
        '0 7 * * *',
        expect.any(Function),
      );
    });

    it('registers 4 cron jobs total', () => {
      startScheduler();
      expect(mockCron.schedule).toHaveBeenCalledTimes(4);
    });
  });

  describe('sendFollowUpMessages', () => {
    it('sends follow-up to pending events and marks them sent', async () => {
      mockPrisma.diagnosisEvent.findMany.mockResolvedValueOnce([pendingEvent] as never);
      mockSendMessage.mockResolvedValueOnce(undefined as never);
      mockPrisma.diagnosisEvent.update.mockResolvedValueOnce({} as never);

      await sendFollowUpMessages(DAYTIME);

      expect(mockPrisma.diagnosisEvent.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            followUpAt: { lte: DAYTIME, gte: new Date('2026-02-17T12:00:00Z') },
            followUpSentAt: null,
          }),
        }),
      );
      expect(mockSendMessage).toHaveBeenCalledWith(
        '+221771000001',
        expect.objectContaining({ type: 'interactive' }),
      );
      expect(mockPrisma.diagnosisEvent.update).toHaveBeenCalledWith({
        where: { id: 'diag_1' },
        data: { followUpSentAt: expect.any(Date) },
      });
    });

    it('sends interactive buttons with the three followup reply options', async () => {
      mockPrisma.diagnosisEvent.findMany.mockResolvedValueOnce([pendingEvent] as never);
      mockSendMessage.mockResolvedValueOnce(undefined as never);
      mockPrisma.diagnosisEvent.update.mockResolvedValueOnce({} as never);

      await sendFollowUpMessages(DAYTIME);

      const sentPayload = mockSendMessage.mock.calls[0][1] as {
        type: string;
        interactive: { action: { buttons: { reply: { id: string } }[] } };
      };
      const buttonIds = sentPayload.interactive.action.buttons.map((b) => b.reply.id);
      expect(buttonIds).toContain('followup_oui:diag_1');
      expect(buttonIds).toContain('followup_non:diag_1');
      expect(buttonIds).toContain('followup_pas_sur:diag_1');
    });

    it('sends nothing when no pending events', async () => {
      mockPrisma.diagnosisEvent.findMany.mockResolvedValueOnce([] as never);

      await sendFollowUpMessages(DAYTIME);

      expect(mockSendMessage).not.toHaveBeenCalled();
      expect(mockPrisma.diagnosisEvent.update).not.toHaveBeenCalled();
    });

    it('does not query events whose followUpAt is in the future', async () => {
      mockPrisma.diagnosisEvent.findMany.mockResolvedValueOnce([] as never);

      await sendFollowUpMessages(DAYTIME);

      const queryArg = mockPrisma.diagnosisEvent.findMany.mock.calls[0][0] as {
        where: { followUpAt: { lte: Date } };
      };
      // cutoff is the injected clock (events with followUpAt after it are excluded)
      expect(queryArg.where.followUpAt.lte.getTime()).toBe(DAYTIME.getTime());
    });

    it('sends nothing to a phone whose access was withdrawn', async () => {
      const activeEvent = { ...pendingEvent, id: 'diag_2', profile: { account: { phoneNumber: '221771000002' } } };
      mockPrisma.diagnosisEvent.findMany.mockResolvedValueOnce([pendingEvent, activeEvent] as never);
      mockPrisma.allowedPhone.findMany.mockResolvedValueOnce([{ phoneNumber: '221771000002' }] as never);

      await sendFollowUpMessages(DAYTIME);

      expect(mockSendMessage.mock.calls.map((call) => call[0])).toEqual(['221771000002']);
      expect(mockPrisma.diagnosisEvent.update).toHaveBeenCalledTimes(1);
    });

    it('excludes recipients who globally opted out (allNotificationsOptOut)', async () => {
      mockPrisma.diagnosisEvent.findMany.mockResolvedValueOnce([] as never);

      await sendFollowUpMessages(DAYTIME);

      expect(mockPrisma.diagnosisEvent.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            profile: { allNotificationsOptOut: false },
          }),
        }),
      );
    });

    it('holds the send (no update) when the recipient is in quiet hours', async () => {
      mockPrisma.diagnosisEvent.findMany.mockResolvedValueOnce([pendingEvent] as never);

      // 23:00 UTC is inside the default 20h–7h quiet window.
      await sendFollowUpMessages(new Date('2026-02-24T23:00:00Z'));

      expect(mockSendMessage).not.toHaveBeenCalled();
      // followUpSentAt stays null so the next daytime run picks it up.
      expect(mockPrisma.diagnosisEvent.update).not.toHaveBeenCalled();
    });

    it('continues sending remaining events if one fails', async () => {
      const secondEvent = { ...pendingEvent, id: 'diag_2', profile: { account: { phoneNumber: '+221771000002' } } };
      mockPrisma.diagnosisEvent.findMany.mockResolvedValueOnce([pendingEvent, secondEvent] as never);
      // Optimistic update for event 1 succeeds
      mockPrisma.diagnosisEvent.update.mockResolvedValueOnce({} as never);
      // Send for event 1 fails
      mockSendMessage.mockRejectedValueOnce(new Error('WhatsApp API error'));
      // Reset optimistic mark for event 1
      mockPrisma.diagnosisEvent.update.mockResolvedValueOnce({} as never);
      // Optimistic update for event 2 succeeds
      mockPrisma.diagnosisEvent.update.mockResolvedValueOnce({} as never);
      // Send for event 2 succeeds
      mockSendMessage.mockResolvedValueOnce(undefined as never);

      await sendFollowUpMessages(DAYTIME);

      // Both events should be attempted
      expect(mockSendMessage).toHaveBeenCalledTimes(2);
      // 3 update calls: optimistic mark diag_1, reset diag_1, optimistic mark diag_2
      expect(mockPrisma.diagnosisEvent.update).toHaveBeenCalledTimes(3);
    });

    it('returns early if DB query throws', async () => {
      mockPrisma.diagnosisEvent.findMany.mockRejectedValueOnce(new Error('DB down'));

      await expect(sendFollowUpMessages()).resolves.toBeUndefined();
      expect(mockSendMessage).not.toHaveBeenCalled();
    });

    it('includes truncated diagnosis text in follow-up message body', async () => {
      mockPrisma.diagnosisEvent.findMany.mockResolvedValueOnce([pendingEvent] as never);
      mockSendMessage.mockResolvedValueOnce(undefined as never);
      mockPrisma.diagnosisEvent.update.mockResolvedValueOnce({} as never);

      await sendFollowUpMessages(DAYTIME);

      const sentPayload = mockSendMessage.mock.calls[0][1] as {
        type: string;
        interactive: { type: string; body: { text: string } };
      };
      expect(sentPayload.interactive.body.text).toContain('ce diagnostic');
      expect(sentPayload.interactive.body.text).toContain('Cercosporiose');
    });

    it('uses generic message when diagnosisText is null', async () => {
      const eventWithoutText = { ...pendingEvent, diagnosisText: null };
      mockPrisma.diagnosisEvent.findMany.mockResolvedValueOnce([eventWithoutText] as never);
      mockSendMessage.mockResolvedValueOnce(undefined as never);
      mockPrisma.diagnosisEvent.update.mockResolvedValueOnce({} as never);

      await sendFollowUpMessages(DAYTIME);

      const sentPayload = mockSendMessage.mock.calls[0][1] as {
        type: string;
        interactive: { type: string; body: { text: string } };
      };
      expect(sentPayload.interactive.body.text).toContain('vous avez reçu un diagnostic');
      expect(sentPayload.interactive.body.text).not.toContain('ce diagnostic');
    });
  });

  describe('buildFollowUpMessage', () => {
    it('includes diagnosis snippet when text is provided', () => {
      const msg = buildFollowUpMessage('Cercosporiose détectée');
      expect(msg).toContain('ce diagnostic');
      expect(msg).toContain('Cercosporiose détectée');
      expect(msg).toContain('Le traitement a-t-il fonctionné ?');
    });

    it('truncates long diagnosis text to 120 chars', () => {
      const longText = 'A'.repeat(200);
      const msg = buildFollowUpMessage(longText);
      expect(msg).toContain('A'.repeat(120) + '...');
    });

    it('returns generic message when text is null', () => {
      const msg = buildFollowUpMessage(null);
      expect(msg).toContain('vous avez reçu un diagnostic');
    });
  });
});
