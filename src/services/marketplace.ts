import { prisma } from '../lib/prisma.js';
import { getConfig } from '../lib/config.js';
import {
  MARKETPLACE_MAX_CLICKS_SAVED_PER_ADDRESS,
  MARKETPLACE_MAX_CLICKS_SAVED_PER_DAY,
  PUBLIC_CACHE_TTL_MS,
} from '../lib/constants.js';
import { sanitizeUserText } from '../lib/text.js';
import { createTtlCache } from '../lib/ttl-cache.js';
import type { MarketplaceBuyer, BuyerOffering, Crop, Region } from '@prisma/client';

export interface BuyerListing extends MarketplaceBuyer {
  region: Region;
  offerings: (BuyerOffering & { crop: Crop })[];
}

// The marketplace is public, so it reads every active buyer once and filters in
// memory. A buyer edited in the database shows up when the cache expires or the
// service restarts.
const activeBuyers = createTtlCache<BuyerListing[]>(
  () =>
    prisma.marketplaceBuyer.findMany({
      where: { isActive: true },
      include: { region: true, offerings: { include: { crop: true } } },
      orderBy: [{ createdAt: 'desc' }],
    }),
  PUBLIC_CACHE_TTL_MS,
);

export function clearBuyerCache(): void {
  activeBuyers.clear();
}

function isSameName(a: string, b: string): boolean {
  return a.normalize('NFC').toLowerCase() === b.normalize('NFC').toLowerCase();
}

// Buyers for this crop in this region, each with only the offerings for the crop.
export async function listBuyers(
  cropName: string,
  regionName: string,
  countryCode: string,
): Promise<BuyerListing[]> {
  const buyers = await activeBuyers.get();
  return buyers
    .filter((buyer) => buyer.countryCode === countryCode && isSameName(buyer.region.name, regionName))
    .map((buyer) => ({
      ...buyer,
      offerings: buyer.offerings.filter((offering) => isSameName(offering.crop.name, cropName)),
    }))
    .filter((buyer) => buyer.offerings.length > 0);
}

export async function findActiveBuyer(buyerId: string): Promise<BuyerListing | undefined> {
  return (await activeBuyers.get()).find((buyer) => buyer.id === buyerId);
}

// Page views go to the server log only. Anyone can open the page, so a database
// row per view would let a stranger keep the database awake.
export function logMarketplaceView(cropName: string, region: string, countryCode: string): void {
  const view = sanitizeUserText(JSON.stringify({ cropName, region, countryCode }), 300);
  console.warn(`[marketplace] view ${view}`);
}

// Clicks saved today, counted per client address.
let savedClicks = { day: '', total: 0, byAddress: new Map<string, number>() };

export function resetClickAllowance(): void {
  savedClicks = { day: '', total: 0, byAddress: new Map() };
}

function takeClickAllowance(address: string): boolean {
  const day = new Date().toISOString().slice(0, 10);
  if (savedClicks.day !== day) savedClicks = { day, total: 0, byAddress: new Map() };

  const fromAddress = savedClicks.byAddress.get(address) ?? 0;
  if (
    savedClicks.total >= MARKETPLACE_MAX_CLICKS_SAVED_PER_DAY ||
    fromAddress >= MARKETPLACE_MAX_CLICKS_SAVED_PER_ADDRESS
  ) {
    return false;
  }
  savedClicks.total++;
  savedClicks.byAddress.set(address, fromAddress + 1);
  return true;
}

// Clicks are anonymous. The address only counts towards the allowance, in
// memory; it is never stored or logged.
export async function logMarketplaceContactClick(
  address: string,
  buyerId: string,
  cropName: string,
  region: string,
): Promise<void> {
  if (!takeClickAllowance(address)) return;

  const cropId = await resolveCropId(cropName);

  // Raw analytics (AuditLog) + structured referral record (BuyerContact, for
  // buyer-performance reporting). Run independently so one failure can't drop
  // the other; the caller already treats this whole call as best-effort.
  await Promise.allSettled([
    prisma.auditLog.create({
      data: {
        action: 'marketplace.contact_click',
        targetPhone: 'anonymous',
        metadata: { buyerId, cropName, region },
      },
    }),
    prisma.buyerContact.create({
      data: {
        buyerId,
        cropId,
        regionName: region || null,
      },
    }),
  ]);
}

// Best-effort case-insensitive crop name → id lookup (mirrors supplier referral
// tracking). Returns null when the crop is unknown or the lookup fails.
async function resolveCropId(cropName: string): Promise<string | null> {
  if (!cropName) return null;
  try {
    const crop = await prisma.crop.findFirst({
      where: { name: { equals: cropName, mode: 'insensitive' } },
      select: { id: true },
    });
    return crop?.id ?? null;
  } catch {
    return null;
  }
}

export function buildMarketplaceUrl(cropName: string, regionName: string, countryCode: string): string {
  const base = getConfig().PUBLIC_APP_URL;
  const params = new URLSearchParams({ crop: cropName, region: regionName, country: countryCode });
  return `${base}/marketplace?${params.toString()}`;
}

const STALE_PRICE_DAYS = 30;

export function shouldOfferMarketplace(recordedAt: Date): boolean {
  const ageDays = (Date.now() - recordedAt.getTime()) / (1000 * 60 * 60 * 24);
  return ageDays <= STALE_PRICE_DAYS;
}
