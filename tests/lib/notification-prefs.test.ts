import { describe, it, expect } from 'vitest';
import {
  isWithinQuietHours,
  isChannelMuted,
  formatPreferencesSummary,
  type NotificationPrefs,
} from '../../src/lib/notification-prefs.js';

function prefs(overrides: Partial<NotificationPrefs> = {}): NotificationPrefs {
  return {
    allNotificationsOptOut: false,
    remindersOptOut: false,
    weatherAlertsOptOut: false,
    priceAlertsOptOut: false,
    quietHoursStart: null,
    quietHoursEnd: null,
    ...overrides,
  };
}

// Build a Date with a specific UTC hour (server clock == local for UTC+0 countries).
function atHour(hour: number): Date {
  return new Date(Date.UTC(2026, 5, 19, hour, 0, 0));
}

describe('isWithinQuietHours', () => {
  it('treats null window as the default 20h–7h overnight wrap', () => {
    expect(isWithinQuietHours(prefs(), atHour(22))).toBe(true); // late evening
    expect(isWithinQuietHours(prefs(), atHour(3))).toBe(true);  // small hours
    expect(isWithinQuietHours(prefs(), atHour(20))).toBe(true); // boundary start (inclusive)
    expect(isWithinQuietHours(prefs(), atHour(12))).toBe(false); // midday
    expect(isWithinQuietHours(prefs(), atHour(7))).toBe(false);  // boundary end (exclusive)
    expect(isWithinQuietHours(prefs(), atHour(19))).toBe(false);
  });

  it('handles a non-wrapping custom window (1h–6h)', () => {
    const p = prefs({ quietHoursStart: 1, quietHoursEnd: 6 });
    expect(isWithinQuietHours(p, atHour(3))).toBe(true);
    expect(isWithinQuietHours(p, atHour(6))).toBe(false);
    expect(isWithinQuietHours(p, atHour(0))).toBe(false);
    expect(isWithinQuietHours(p, atHour(22))).toBe(false);
  });

  it('treats equal start/end as no quiet window (never silent)', () => {
    const p = prefs({ quietHoursStart: 8, quietHoursEnd: 8 });
    for (const h of [0, 6, 8, 12, 20, 23]) {
      expect(isWithinQuietHours(p, atHour(h))).toBe(false);
    }
  });
});

describe('isChannelMuted', () => {
  it('mutes only the opted-out channel', () => {
    const p = prefs({ weatherAlertsOptOut: true });
    expect(isChannelMuted(p, 'weather')).toBe(true);
    expect(isChannelMuted(p, 'reminders')).toBe(false);
    expect(isChannelMuted(p, 'priceAlerts')).toBe(false);
  });

  it('global opt-out mutes every channel', () => {
    const p = prefs({ allNotificationsOptOut: true });
    expect(isChannelMuted(p, 'reminders')).toBe(true);
    expect(isChannelMuted(p, 'weather')).toBe(true);
    expect(isChannelMuted(p, 'priceAlerts')).toBe(true);
  });
});

describe('formatPreferencesSummary', () => {
  it('shows each channel state and the quiet window', () => {
    const text = formatPreferencesSummary(prefs({ remindersOptOut: true }));
    expect(text).toContain('Rappels saisonniers : 🔕 désactivé');
    expect(text).toContain('Alertes météo : 🔔 activé');
    expect(text).toContain('de 20h à 7h');
  });

  it('flags the global STOP state', () => {
    const text = formatPreferencesSummary(prefs({ allNotificationsOptOut: true }));
    expect(text).toContain('STOP global');
    expect(text).toContain('Rappels saisonniers : 🔕 désactivé');
  });
});
