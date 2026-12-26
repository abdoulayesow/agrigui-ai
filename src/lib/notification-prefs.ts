/**
 * Shared notification-preference gates for proactive (business-initiated) sends.
 *
 * All three supported countries are UTC+0 (Africa/Dakar, no DST), so the server
 * clock hour equals the user's local hour — no per-user timezone is stored.
 */

// Default quiet window: no proactive messages from 20h through 07h (local = UTC).
export const DEFAULT_QUIET_START = 20;
export const DEFAULT_QUIET_END = 7;

export type NotificationChannel = 'reminders' | 'weather' | 'priceAlerts';

// The minimal shape each gate needs — every proactive job already selects these
// booleans (or can, via the Profile relation).
export interface NotificationPrefs {
  allNotificationsOptOut: boolean;
  remindersOptOut: boolean;
  weatherAlertsOptOut: boolean;
  priceAlertsOptOut: boolean;
  quietHoursStart: number | null;
  quietHoursEnd: number | null;
}

const CHANNEL_OPT_OUT: Record<NotificationChannel, keyof NotificationPrefs> = {
  reminders: 'remindersOptOut',
  weather: 'weatherAlertsOptOut',
  priceAlerts: 'priceAlertsOptOut',
};

/** True if a given channel must not be sent — global STOP or the channel's own opt-out. */
export function isChannelMuted(prefs: NotificationPrefs, channel: NotificationChannel): boolean {
  return prefs.allNotificationsOptOut || prefs[CHANNEL_OPT_OUT[channel]] === true;
}

/**
 * True if `now` falls inside the profile's quiet window (proactive sends should be
 * held). Handles the overnight wrap (e.g. 20h–07h spans midnight).
 */
export function isWithinQuietHours(prefs: Pick<NotificationPrefs, 'quietHoursStart' | 'quietHoursEnd'>, now: Date = new Date()): boolean {
  const start = prefs.quietHoursStart ?? DEFAULT_QUIET_START;
  const end = prefs.quietHoursEnd ?? DEFAULT_QUIET_END;
  const hour = now.getUTCHours();

  // Equal bounds mean "no quiet window" (an empty range), not 24h of silence.
  if (start === end) {
    return false;
  }
  // No-wrap window (e.g. 1h–6h): inside when start <= hour < end.
  if (start < end) {
    return hour >= start && hour < end;
  }
  // Overnight wrap (e.g. 20h–7h): inside when hour >= start OR hour < end.
  return hour >= start || hour < end;
}

/** French summary of a profile's notification settings, with how to change each. */
export function formatPreferencesSummary(prefs: NotificationPrefs): string {
  const state = (channel: NotificationChannel): string => (isChannelMuted(prefs, channel) ? '🔕 désactivé' : '🔔 activé');
  const start = prefs.quietHoursStart ?? DEFAULT_QUIET_START;
  const end = prefs.quietHoursEnd ?? DEFAULT_QUIET_END;

  const lines = ['⚙️ Vos préférences de notifications :', ''];

  if (prefs.allNotificationsOptOut) {
    lines.push('⚠️ Tout est désactivé (STOP global). Tapez "tout activer" pour réactiver.', '');
  }

  lines.push(
    `• Rappels saisonniers : ${state('reminders')}`,
    `• Alertes météo : ${state('weather')}`,
    `• Alertes de prix : ${state('priceAlerts')}`,
    '',
    `🌙 Heures calmes : pas de messages de ${start}h à ${end}h.`,
    '',
    'Pour modifier, écrivez :',
    '- "stop rappels" / "activer rappels"',
    '- "stop météo" / "activer alertes météo"',
    '- "stop alertes prix" / "activer alertes prix"',
    '- "stop" pour tout couper, "tout activer" pour tout réactiver.',
  );

  return lines.join('\n');
}
