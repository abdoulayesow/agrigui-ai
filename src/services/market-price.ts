import { prisma } from '../lib/prisma.js';
import { formatCurrencyPerKg, formatFrDate } from '../lib/format.js';
import { capitalizeFirst } from '../lib/text.js';
import { handleServiceError } from '../lib/error-handler.js';
import { getRegionCrops } from '../lib/country-config.js';
import { shouldOfferMarketplace } from './marketplace.js';
import type { MarketPriceIntent } from '../lib/intent.js';
import type { CountryCode } from '../types/domain.js';

export interface MarketPriceContext {
  region?: string;
  crops: string[];
  countryCode?: CountryCode;
}

export interface MarketplaceOffer {
  cropName: string;
  region: string;
  countryCode: CountryCode;
}

export interface MarketPriceResult {
  text: string;
  marketplaceOffer?: MarketplaceOffer;
}

interface PriceRecord {
  pricePerKg: number;
  recordedAt: Date;
  source: string | null;
  crop: { name: string };
  region: { name: string };
}

export async function lookupPrice(
  cropName: string,
  regionName: string,
  countryCode?: CountryCode,
): Promise<PriceRecord | null> {
  return prisma.marketPrice.findFirst({
    where: {
      crop: { name: { equals: cropName, mode: 'insensitive' } },
      region: {
        name: { equals: regionName, mode: 'insensitive' },
        ...(countryCode ? { countryId: countryCode } : {}),
      },
    },
    orderBy: { recordedAt: 'desc' },
    include: {
      crop: { select: { name: true } },
      region: { select: { name: true } },
    },
  });
}

export async function lookupPricesMultiRegion(
  cropName: string,
  regionNames: string[],
  countryCode?: CountryCode,
): Promise<PriceRecord[]> {
  const prices = await prisma.marketPrice.findMany({
    where: {
      crop: { name: { equals: cropName, mode: 'insensitive' } },
      region: {
        name: { in: regionNames, mode: 'insensitive' },
        ...(countryCode ? { countryId: countryCode } : {}),
      },
    },
    orderBy: { recordedAt: 'desc' },
    include: {
      crop: { select: { name: true } },
      region: { select: { name: true } },
    },
  });

  return deduplicateByRegion(prices);
}

export async function lookupPricesAllRegions(
  cropName: string,
  countryCode?: CountryCode,
): Promise<PriceRecord[]> {
  const prices = await prisma.marketPrice.findMany({
    where: {
      crop: { name: { equals: cropName, mode: 'insensitive' } },
      ...(countryCode ? { region: { countryId: countryCode } } : {}),
    },
    orderBy: { recordedAt: 'desc' },
    include: {
      crop: { select: { name: true } },
      region: { select: { name: true } },
    },
  });

  return deduplicateByRegion(prices);
}

function deduplicateByRegion(prices: PriceRecord[]): PriceRecord[] {
  const seen = new Set<string>();
  const deduped: PriceRecord[] = [];
  for (const price of prices) {
    const key = price.region.name.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      deduped.push(price);
    }
  }
  return deduped;
}

const STALE_PRICE_DAYS = 30;

function getStalenessWarning(recordedAt: Date): string | null {
  const ageDays = (Date.now() - recordedAt.getTime()) / (1000 * 60 * 60 * 24);
  if (ageDays > STALE_PRICE_DAYS) {
    return `⚠️ Ces données ont plus de ${Math.floor(ageDays)} jours. Vérifiez les prix actuels au marché.`;
  }
  return null;
}

export function formatSinglePriceResponse(price: PriceRecord, countryCode: CountryCode = 'SN'): string {
  const date = formatFrDate(price.recordedAt);

  const lines = [
    `${capitalizeFirst(price.crop.name)} — ${price.region.name}`,
    `Prix : ${formatCurrencyPerKg(price.pricePerKg, countryCode)}`,
    `Date : ${date}`,
  ];

  if (price.source) {
    lines.push(`Source : ${price.source}`);
  }

  const staleWarning = getStalenessWarning(price.recordedAt);
  if (staleWarning) {
    lines.push('', staleWarning);
  }

  return lines.join('\n');
}

export function formatComparisonResponse(
  cropName: string,
  prices: PriceRecord[],
  countryCode: CountryCode = 'SN',
): string {
  if (prices.length === 0) {
    return `Aucun prix disponible pour ${cropName} dans les marchés demandés.`;
  }

  const sorted = [...prices].sort((a, b) => a.pricePerKg - b.pricePerKg);
  const displayCrop = capitalizeFirst(cropName);

  const lines = [`Comparaison des prix — ${displayCrop}`, ''];

  for (const price of sorted) {
    lines.push(`${price.region.name} : ${formatCurrencyPerKg(price.pricePerKg, countryCode)}`);
  }

  if (sorted.length >= 2) {
    const cheapest = sorted[0];
    const mostExpensive = sorted[sorted.length - 1];
    const ecart = mostExpensive.pricePerKg - cheapest.pricePerKg;

    lines.push('');
    lines.push(`Meilleur prix : ${cheapest.region.name} (${formatCurrencyPerKg(cheapest.pricePerKg, countryCode)})`);
    lines.push(`Écart : ${formatCurrencyPerKg(ecart, countryCode)}`);
  }

  // Check for stale prices — warn about specific regions
  const staleRegions = sorted.filter((p) => {
    const ageDays = (Date.now() - p.recordedAt.getTime()) / (1000 * 60 * 60 * 24);
    return ageDays > STALE_PRICE_DAYS;
  });
  if (staleRegions.length > 0) {
    const regionNames = staleRegions.map((p) => p.region.name).join(', ');
    lines.push('', `⚠️ Données anciennes pour ${regionNames}. Vérifiez les prix actuels au marché.`);
  }

  return lines.join('\n');
}

function getAvailableCrops(region: string, countryCode: CountryCode = 'SN'): string[] {
  return getRegionCrops(countryCode, region);
}

export async function handleMarketPrice(
  context: MarketPriceContext,
  intent: MarketPriceIntent,
): Promise<MarketPriceResult> {
  try {
    const countryCode = context.countryCode ?? 'SN';

    // No crop specified → suggest available crops
    if (intent.crops.length === 0) {
      const region = context.region;
      if (region) {
        const available = getAvailableCrops(region, countryCode);
        if (available.length > 0) {
          return { text: `Quel produit vous intéresse ? Cultures disponibles dans votre région (${region}) : ${available.join(', ')}.` };
        }
      }
      return { text: 'Veuillez préciser la culture dont vous souhaitez connaître le prix (ex: "prix du riz", "prix de la tomate").' };
    }

    const cropName = intent.crops[0];

    // Determine regions to query
    let regions = intent.regions;
    if (regions.length === 0 && context.region) {
      regions = [context.region];
    }

    if (regions.length === 0) {
      return { text: `Veuillez préciser la région pour connaître le prix du ${cropName} (ex: "prix du ${cropName} à Kaolack").` };
    }

    // Comparison flow — no marketplace button (multi-region scope is ambiguous)
    if (intent.type === 'comparison') {
      if (regions.length >= 2) {
        const prices = await lookupPricesMultiRegion(cropName, regions, countryCode);
        if (prices.length === 0) {
          return { text: `Aucun prix disponible pour ${cropName} dans les régions demandées. Essayez une autre culture ou région.` };
        }
        return { text: formatComparisonResponse(cropName, prices, countryCode) };
      }
      const allPrices = await lookupPricesAllRegions(cropName, countryCode);
      if (allPrices.length >= 2) {
        return { text: formatComparisonResponse(cropName, allPrices, countryCode) };
      }
      if (allPrices.length === 1) {
        return buildSinglePriceResult(allPrices[0], countryCode);
      }
      return { text: `Aucun prix disponible pour ${cropName}. Essayez une autre culture.` };
    }

    // Single price flow
    const price = await lookupPrice(cropName, regions[0], countryCode);
    if (!price) {
      return { text: `Prix non disponible pour ${cropName} à ${regions[0]}. Essayez une autre culture ou région.` };
    }

    return buildSinglePriceResult(price, countryCode);
  } catch (err: unknown) {
    return { text: handleServiceError(err, 'Market price', {
      generic: 'Une erreur est survenue lors de la recherche des prix. Veuillez réessayer.',
    }) };
  }
}

function buildSinglePriceResult(price: PriceRecord, countryCode: CountryCode): MarketPriceResult {
  const text = formatSinglePriceResponse(price, countryCode);
  if (!shouldOfferMarketplace(price.recordedAt)) return { text };
  return {
    text,
    marketplaceOffer: {
      cropName: price.crop.name,
      region: price.region.name,
      countryCode,
    },
  };
}
