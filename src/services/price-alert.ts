import { prisma } from '../lib/prisma.js';
import { formatCurrencyPerKg } from '../lib/format.js';
import { keepAuthorizedPhones } from './authorization.js';
import { sendMessage } from './whatsapp.js';
import { toCountryCode } from '../lib/country-config.js';

const MAX_ACTIVE_ALERTS = 3;

export async function createPriceAlert(
  profileId: string,
  cropName: string,
  regionName: string,
  targetPrice: number,
  direction: 'above' | 'below',
): Promise<string> {
  const activeCount = await prisma.priceAlert.count({
    where: { profileId, isActive: true },
  });

  if (activeCount >= MAX_ACTIVE_ALERTS) {
    return `Vous avez déjà ${MAX_ACTIVE_ALERTS} alertes actives. Annulez-en une avant d'en créer une nouvelle. Tapez "mes alertes" pour les voir.`;
  }

  const crop = await prisma.crop.findFirst({
    where: { name: { equals: cropName, mode: 'insensitive' } },
  });
  if (!crop) {
    return `Culture "${cropName}" non reconnue. Vérifiez le nom et réessayez.`;
  }

  const region = await prisma.region.findFirst({
    where: { name: { equals: regionName, mode: 'insensitive' } },
  });
  if (!region) {
    return `Région "${regionName}" non reconnue. Vérifiez le nom et réessayez.`;
  }

  const countryCode = toCountryCode(region.countryId);
  const dirLabel = direction === 'above' ? 'dépasse' : 'descend sous';

  await prisma.priceAlert.create({
    data: {
      profileId,
      cropId: crop.id,
      regionId: region.id,
      targetPrice,
      direction,
    },
  });

  return `✅ Alerte créée ! Je vous préviendrai quand le prix de ${crop.name} à ${region.name} ${dirLabel} ${formatCurrencyPerKg(targetPrice, countryCode)}.`;
}

export async function cancelAllAlerts(profileId: string): Promise<string> {
  const result = await prisma.priceAlert.updateMany({
    where: { profileId, isActive: true },
    data: { isActive: false },
  });

  if (result.count === 0) {
    return 'Vous n\'avez aucune alerte active.';
  }

  return `✅ ${result.count} alerte(s) annulée(s).`;
}

export async function listUserAlerts(profileId: string): Promise<string> {
  const alerts = await prisma.priceAlert.findMany({
    where: { profileId, isActive: true },
    include: {
      crop: { select: { name: true } },
      region: { select: { name: true, countryId: true } },
    },
    orderBy: { createdAt: 'desc' },
  });

  if (alerts.length === 0) {
    return 'Vous n\'avez aucune alerte de prix active. Pour en créer une, tapez par exemple : "Préviens-moi quand le riz dépasse 300"';
  }

  const lines = ['📊 *Vos alertes de prix*', ''];

  for (let i = 0; i < alerts.length; i++) {
    const alert = alerts[i];
    const countryCode = toCountryCode(alert.region.countryId);
    const dirLabel = alert.direction === 'above' ? '↑ dépasse' : '↓ descend sous';
    lines.push(`${i + 1}. ${alert.crop.name} — ${alert.region.name}`);
    lines.push(`   ${dirLabel} ${formatCurrencyPerKg(alert.targetPrice, countryCode)}`);
  }

  lines.push('', 'Pour annuler : "annuler alerte" ou "arrêter les alertes"');

  return lines.join('\n');
}

let isPriceAlertRunning = false;

export async function checkPriceAlerts(): Promise<void> {
  if (isPriceAlertRunning) {
    console.warn('[price-alert] Already running, skipping');
    return;
  }
  isPriceAlertRunning = true;
  try {
    const active = await prisma.priceAlert.findMany({
      where: {
        isActive: true,
        profile: { allNotificationsOptOut: false, priceAlertsOptOut: false },
      },
      include: {
        profile: { select: { account: { select: { phoneNumber: true } } } },
        crop: { select: { name: true } },
        region: { select: { name: true, countryId: true } },
      },
    });
    const alerts = await keepAuthorizedPhones(active, (alert) => alert.profile.account.phoneNumber);

    console.warn(`[price-alert] Checking ${alerts.length} active alert(s)`);

    // Batch-fetch latest prices for all unique crop+region pairs in parallel
    const pairKeys = [...new Set(alerts.map((a) => `${a.cropId}:${a.regionId}`))];
    const priceMap = new Map<string, number>();

    await Promise.all(pairKeys.map(async (key) => {
      const [cropId, regionId] = key.split(':');
      const price = await prisma.marketPrice.findFirst({
        where: { cropId, regionId },
        orderBy: { recordedAt: 'desc' },
        select: { pricePerKg: true },
      });
      if (price) {
        priceMap.set(key, price.pricePerKg);
      }
    }));

    for (const alert of alerts) {
      try {
        const latestPricePerKg = priceMap.get(`${alert.cropId}:${alert.regionId}`);

        if (latestPricePerKg === undefined) continue;

        const triggered =
          (alert.direction === 'above' && latestPricePerKg >= alert.targetPrice) ||
          (alert.direction === 'below' && latestPricePerKg <= alert.targetPrice);

        if (!triggered) continue;

        const phoneNumber = alert.profile.account.phoneNumber;

        // Optimistic deactivation: mark inactive BEFORE sending to prevent duplicate sends
        await prisma.priceAlert.update({
          where: { id: alert.id },
          data: { isActive: false, alertSentAt: new Date() },
        });

        const countryCode = toCountryCode(alert.region.countryId);
        const dirLabel = alert.direction === 'above' ? 'a atteint' : 'est descendu à';
        const message = `🔔 *Alerte prix*\n\n${alert.crop.name} à ${alert.region.name} ${dirLabel} ${formatCurrencyPerKg(latestPricePerKg, countryCode)} (votre seuil : ${formatCurrencyPerKg(alert.targetPrice, countryCode)}).`;

        try {
          await sendMessage(phoneNumber, {
            type: 'text',
            text: { body: message },
          });
        } catch (sendErr) {
          // Re-activate alert if send failed so it retries next cycle
          try {
            await prisma.priceAlert.update({
              where: { id: alert.id },
              data: { isActive: true, alertSentAt: null },
            });
          } catch (reactivateErr) {
            console.error(`[price-alert] Re-activation failed for alert ${alert.id}:`, reactivateErr);
          }
          console.error(`[price-alert] Send failed for alert ${alert.id}:`, sendErr);
        }
      } catch (err) {
        console.error(`[price-alert] Failed for alert ${alert.id}:`, err);
      }
    }
  } finally {
    isPriceAlertRunning = false;
  }
}

/** @internal Exposed for testing only */
export function _resetPriceAlertRunning(): void {
  isPriceAlertRunning = false;
}
