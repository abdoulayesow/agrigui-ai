import { prisma } from '../lib/prisma.js';
import { getCurrentSeasonForCountry, getRegionCrops, toCountryCode } from '../lib/country-config.js';
import { keepAuthorizedPhones } from './authorization.js';
import { sendMessage } from './whatsapp.js';
import type { CountryCode } from '../types/domain.js';

interface ReminderProfile {
  id: string;
  account: { phoneNumber: string; countryId: string };
  region: { name: string } | null;
  userCrops: Array<{ crop: { name: string } }>;
  lastReminderSentAt: Date | null;
}

const REMINDER_COOLDOWN_DAYS = 7;

export function buildSeasonalReminder(
  countryCode: CountryCode,
  regionName: string,
  userCrops: string[],
): string {
  const season = getCurrentSeasonForCountry(countryCode);
  const regionCrops = getRegionCrops(countryCode, regionName);

  // Find crops the user grows that are relevant to this region
  const relevantCrops = userCrops.filter((c) =>
    regionCrops.some((rc) => rc.toLowerCase() === c.toLowerCase()),
  );

  const cropList = relevantCrops.length > 0
    ? relevantCrops.join(', ')
    : userCrops.join(', ');

  const lines = [
    `🌱 *Rappel saisonnier — ${season.label}*`,
    '',
    `📅 ${season.description}`,
    '',
    `Pour vos cultures (${cropList}) à ${regionName} :`,
  ];

  switch (season.period) {
  case 'land_preparation':
    lines.push('• Préparez vos parcelles et vérifiez vos semences');
    lines.push('• Contactez votre fournisseur d\'intrants');
    break;
  case 'planting':
    lines.push('• C\'est le moment de semer !');
    lines.push('• Respectez les densités de semis recommandées');
    break;
  case 'growing':
    lines.push('• Surveillez les ravageurs et maladies');
    lines.push('• Envoyez une photo si vous observez des symptômes');
    break;
  case 'harvest':
    lines.push('• Préparez le stockage et le séchage');
    lines.push('• Consultez les prix du marché avant de vendre');
    break;
  case 'dry_season_farming':
    lines.push('• Pensez au maraîchage de contre-saison');
    lines.push('• Vérifiez vos systèmes d\'irrigation');
    break;
  case 'hot_dry_season':
    lines.push('• Planifiez la prochaine saison');
    lines.push('• Entretenez vos outils et équipements');
    break;
  default:
    lines.push('• Consultez un conseiller agricole pour des recommandations adaptées');
    break;
  }

  lines.push('', 'Tapez "stop rappels" pour ne plus recevoir ces messages.');

  return lines.join('\n');
}

let isReminderRunning = false;

export async function sendSeasonalReminders(): Promise<void> {
  if (isReminderRunning) {
    console.warn('[calendar-reminder] Already running, skipping');
    return;
  }
  isReminderRunning = true;
  try {
    const cooldownCutoff = new Date();
    cooldownCutoff.setDate(cooldownCutoff.getDate() - REMINDER_COOLDOWN_DAYS);

    let profiles: ReminderProfile[];
    try {
      const eligible = await prisma.profile.findMany({
        where: {
          onboardingState: 'ACTIVE',
          remindersOptOut: false,
          allNotificationsOptOut: false,
          regionId: { not: null },
          OR: [
            { lastReminderSentAt: null },
            { lastReminderSentAt: { lt: cooldownCutoff } },
          ],
        },
        select: {
          id: true,
          account: { select: { phoneNumber: true, countryId: true } },
          region: { select: { name: true } },
          userCrops: { include: { crop: { select: { name: true } } } },
          lastReminderSentAt: true,
        },
      });
      profiles = await keepAuthorizedPhones(eligible, (profile) => profile.account.phoneNumber);
    } catch (err) {
      console.error('[calendar-reminder] DB query failed:', err);
      return;
    }

    console.warn(`[calendar-reminder] Sending reminders to ${profiles.length} profile(s)`);

    for (const profile of profiles) {
      if (!profile.region) continue;

      const countryCode = toCountryCode(profile.account.countryId);
      const userCrops = profile.userCrops.map((uc) => uc.crop.name);

      if (userCrops.length === 0) continue;

      const message = buildSeasonalReminder(countryCode, profile.region.name, userCrops);

      try {
        await sendMessage(profile.account.phoneNumber, {
          type: 'text',
          text: { body: message },
        });
        await prisma.profile.update({
          where: { id: profile.id },
          data: { lastReminderSentAt: new Date() },
        });
      } catch (err) {
        console.error(`[calendar-reminder] Failed for profile ${profile.id}:`, err);
      }
    }
  } finally {
    isReminderRunning = false;
  }
}

/** @internal Exposed for testing only */
export function _resetReminderRunning(): void {
  isReminderRunning = false;
}
