import cron from 'node-cron';
import { prisma } from '../lib/prisma.js';
import { keepAuthorizedPhones } from './authorization.js';
import { sendMessage } from './whatsapp.js';
import { checkPriceAlerts } from './price-alert.js';
import { sendSeasonalReminders } from './calendar-reminder.js';
import { checkSevereWeatherAlerts } from './weather-alert.js';
import { isWithinQuietHours } from '../lib/notification-prefs.js';
import { FOLLOW_UP_MAX_LATE_DAYS } from '../lib/constants.js';

const FOLLOWUP_CRON = '*/30 * * * *';
const DIAGNOSIS_SNIPPET_LENGTH = 120;
const DAY_MS = 24 * 60 * 60 * 1000;

function buildFollowUpMessage(diagnosisText?: string | null): string {
  if (diagnosisText) {
    const snippet = diagnosisText.length > DIAGNOSIS_SNIPPET_LENGTH
      ? diagnosisText.slice(0, DIAGNOSIS_SNIPPET_LENGTH) + '...'
      : diagnosisText;
    return `Il y a environ 7 jours, vous avez reçu ce diagnostic :\n\n"${snippet}"\n\nLe traitement a-t-il fonctionné ?`;
  }
  return 'Il y a environ 7 jours, vous avez reçu un diagnostic. Le traitement a-t-il fonctionné ?';
}

const PRICE_ALERT_CRON = '0 10 * * *';       // Daily at 10:00 UTC (11am WAT)
const SEASONAL_REMINDER_CRON = '0 9 * * 1';  // Mondays at 09:00 UTC (10am WAT)
const WEATHER_ALERT_CRON = '0 7 * * *';     // Daily at 07:00 UTC (8am WAT)

let isFollowUpRunning = false;

async function sendFollowUpMessages(now: Date = new Date()): Promise<void> {
  if (isFollowUpRunning) {
    console.warn('[scheduler] Follow-up already running, skipping');
    return;
  }
  isFollowUpRunning = true;

  try {
    const oldestDue = new Date(now.getTime() - FOLLOW_UP_MAX_LATE_DAYS * DAY_MS);
    let pending;
    try {
      const due = await prisma.diagnosisEvent.findMany({
        where: {
          followUpAt: { lte: now, gte: oldestDue },
          followUpSentAt: null,
          profile: { allNotificationsOptOut: false },
        },
        include: {
          profile: {
            select: {
              quietHoursStart: true,
              quietHoursEnd: true,
              account: { select: { phoneNumber: true } },
            },
          },
        },
      });
      pending = await keepAuthorizedPhones(due, (event) => event.profile.account.phoneNumber);
    } catch (err) {
      console.error('[scheduler] DB query failed:', err);
      return;
    }

    console.warn(`[scheduler] ${pending.length} follow-up(s) to send`);

    for (const event of pending) {
      // Hold proactive sends during the recipient's quiet hours — leave
      // followUpSentAt null so the next run (after 07h) picks it up.
      if (isWithinQuietHours(event.profile, now)) {
        continue;
      }
      const phoneNumber = event.profile.account.phoneNumber;
      try {
        // Optimistically mark as sent before sending to prevent double-sends
        const sentAt = new Date();
        await prisma.diagnosisEvent.update({
          where: { id: event.id },
          data: { followUpSentAt: sentAt },
        });

        await sendMessage(phoneNumber, {
          type: 'interactive',
          interactive: {
            type: 'button',
            body: { text: buildFollowUpMessage(event.diagnosisText) },
            action: {
              buttons: [
                { type: 'reply', reply: { id: `followup_oui:${event.id}`, title: '✅ Oui' } },
                { type: 'reply', reply: { id: `followup_non:${event.id}`, title: '❌ Non' } },
                { type: 'reply', reply: { id: `followup_pas_sur:${event.id}`, title: '🤷 Pas sûr' } },
              ],
            },
          },
        });
      } catch (err) {
        // Reset optimistic mark on failure
        await prisma.diagnosisEvent.update({
          where: { id: event.id },
          data: { followUpSentAt: null },
        }).catch(() => {});
        console.error(`[scheduler] Failed for event ${event.id}:`, err);
      }
    }
  } finally {
    isFollowUpRunning = false;
  }
}

const SELF_PING_INTERVAL_MS = 10 * 60 * 1000; // 10 minutes

function startSelfPing(): void {
  const port = process.env.PORT || 3000;
  const url = `http://localhost:${port}/health`;

  setInterval(() => {
    fetch(url).catch((err) =>
      console.warn('[scheduler] self-ping failed:', err),
    );
  }, SELF_PING_INTERVAL_MS);

  console.warn(`[scheduler] Self-ping started (every ${SELF_PING_INTERVAL_MS / 60000} min)`);
}

export function startScheduler(): void {
  cron.schedule(FOLLOWUP_CRON, () => {
    sendFollowUpMessages().catch((err) =>
      console.error('[scheduler] Unhandled error:', err),
    );
  });

  cron.schedule(PRICE_ALERT_CRON, () => {
    checkPriceAlerts().catch((err) =>
      console.error('[scheduler] price alert check failed:', err),
    );
  });

  cron.schedule(SEASONAL_REMINDER_CRON, () => {
    sendSeasonalReminders().catch((err) =>
      console.error('[scheduler] seasonal reminder failed:', err),
    );
  });

  cron.schedule(WEATHER_ALERT_CRON, () => {
    checkSevereWeatherAlerts().catch((err) =>
      console.error('[scheduler] weather alert check failed:', err),
    );
  });

  startSelfPing();

  console.warn(`[scheduler] Started (follow-ups: ${FOLLOWUP_CRON}, price alerts: ${PRICE_ALERT_CRON}, reminders: ${SEASONAL_REMINDER_CRON}, weather alerts: ${WEATHER_ALERT_CRON})`);
}

export { sendFollowUpMessages, buildFollowUpMessage };
