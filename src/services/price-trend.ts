import { prisma } from '../lib/prisma.js';
import { formatCurrencyPerKg, formatFrDate } from '../lib/format.js';
import { capitalizeFirst } from '../lib/text.js';
import { handleServiceError } from '../lib/error-handler.js';
import type { PriceTrendIntent } from '../lib/intent.js';
import type { CountryCode } from '../types/domain.js';

// Compare the most recent relevés rather than a fixed calendar window: market
// prices arrive infrequently, so a trend over recorded history is more robust
// than "last 4 weeks" (which would often be empty).
const MAX_TREND_POINTS = 6;
// Within ±this %, report the price as stable rather than up/down.
const STABLE_THRESHOLD_PERCENT = 3;
const STALE_PRICE_DAYS = 30;

type TrendDirection = 'up' | 'down' | 'stable';

export interface PriceTrendContext {
  region?: string;
  crops: string[];
  countryCode?: CountryCode;
}

export type PriceTrend =
  | { status: 'insufficient'; pointCount: number }
  | {
      status: 'ok';
      direction: TrendDirection;
      changePercent: number;
      oldestPrice: number;
      latestPrice: number;
      oldestAt: Date;
      latestAt: Date;
      pointCount: number;
    };

export async function getPriceTrend(
  cropName: string,
  regionName: string,
  countryCode?: CountryCode,
): Promise<PriceTrend> {
  const points = await prisma.marketPrice.findMany({
    where: {
      crop: { name: { equals: cropName, mode: 'insensitive' } },
      region: {
        name: { equals: regionName, mode: 'insensitive' },
        ...(countryCode ? { countryId: countryCode } : {}),
      },
    },
    orderBy: { recordedAt: 'desc' },
    take: MAX_TREND_POINTS,
    select: { pricePerKg: true, recordedAt: true },
  });

  if (points.length < 2) {
    return { status: 'insufficient', pointCount: points.length };
  }

  // points are newest-first → index 0 is latest, last index is oldest
  const latest = points[0];
  const oldest = points[points.length - 1];

  // A zero baseline (giveaway crop or a bad data row) makes the percent change
  // meaningless (division by zero → Infinity), so treat it as insufficient.
  if (oldest.pricePerKg === 0) {
    return { status: 'insufficient', pointCount: points.length };
  }

  const changePercent = ((latest.pricePerKg - oldest.pricePerKg) / oldest.pricePerKg) * 100;

  let direction: TrendDirection;
  if (Math.abs(changePercent) < STABLE_THRESHOLD_PERCENT) {
    direction = 'stable';
  } else {
    direction = changePercent > 0 ? 'up' : 'down';
  }

  return {
    status: 'ok',
    direction,
    changePercent,
    oldestPrice: oldest.pricePerKg,
    latestPrice: latest.pricePerKg,
    oldestAt: oldest.recordedAt,
    latestAt: latest.recordedAt,
    pointCount: points.length,
  };
}

const DIRECTION_LABEL: Record<TrendDirection, string> = {
  up: '📈 en hausse',
  down: '📉 en baisse',
  stable: '➡️ stable',
};

const RECOMMENDATION: Record<TrendDirection, string> = {
  up: '💡 Les prix sont en hausse — c\'est peut-être le bon moment pour vendre.',
  down: '💡 Les prix sont en baisse — patientez si vous pouvez stocker votre récolte.',
  stable: '💡 Les prix sont stables — pas de changement notable récemment.',
};

export function formatPriceTrend(
  trend: PriceTrend,
  cropName: string,
  regionName: string,
  countryCode: CountryCode = 'SN',
): string {
  const displayCrop = capitalizeFirst(cropName);

  if (trend.status === 'insufficient') {
    return `Données insuffisantes pour calculer la tendance du prix — ${displayCrop} (${regionName}). Je n'ai pas encore assez de relevés. Pour le dernier prix relevé, demandez « prix du ${cropName} ».`;
  }

  const sign = trend.changePercent > 0 ? '+' : '';
  const lines = [
    `Tendance des prix — ${displayCrop} (${regionName})`,
    '',
    `Dernier prix relevé : ${formatCurrencyPerKg(trend.latestPrice, countryCode)} (${formatFrDate(trend.latestAt)})`,
    `Précédent : ${formatCurrencyPerKg(trend.oldestPrice, countryCode)} (${formatFrDate(trend.oldestAt)})`,
    `Évolution : ${sign}${Math.round(trend.changePercent)}% ${DIRECTION_LABEL[trend.direction]}`,
    '',
    RECOMMENDATION[trend.direction],
  ];

  const ageDays = (Date.now() - trend.latestAt.getTime()) / (1000 * 60 * 60 * 24);
  if (ageDays > STALE_PRICE_DAYS) {
    lines.push('', `⚠️ Le dernier relevé date de plus de ${Math.floor(ageDays)} jours. Vérifiez les prix actuels au marché.`);
  }

  return lines.join('\n');
}

export async function handlePriceTrend(
  context: PriceTrendContext,
  intent: PriceTrendIntent,
): Promise<string> {
  try {
    const countryCode = context.countryCode ?? 'SN';

    const cropName = intent.crops[0] ?? context.crops[0];
    if (!cropName) {
      return 'Pour quelle culture souhaitez-vous la tendance des prix ? (ex : "tendance du prix du riz")';
    }

    const regionName = intent.regions[0] ?? context.region;
    if (!regionName) {
      return `Pour quelle région souhaitez-vous la tendance du prix du ${cropName} ? (ex : "tendance du prix du ${cropName} à Kaolack")`;
    }

    const trend = await getPriceTrend(cropName, regionName, countryCode);
    return formatPriceTrend(trend, cropName, regionName, countryCode);
  } catch (err: unknown) {
    return handleServiceError(err, 'Price trend', {
      generic: 'Une erreur est survenue lors de l\'analyse des tendances de prix. Veuillez réessayer.',
    });
  }
}
