import crypto from 'node:crypto';
import { prisma } from '../lib/prisma.js';
import { createTtlCache } from '../lib/ttl-cache.js';
import { PUBLIC_CACHE_TTL_MS } from '../lib/constants.js';

const PARTNER_KEY_BYTES = 32;
const PARTNER_KEY_PATTERN = /^[0-9a-f]{64}$/;

export function generatePartnerKey(): string {
  return crypto.randomBytes(PARTNER_KEY_BYTES).toString('hex');
}

export function hashPartnerKey(plaintextKey: string): string {
  return crypto.createHash('sha256').update(plaintextKey).digest('hex');
}

// Only used to turn unknown keys away without a query. A key found here is
// still confirmed in the database, so deactivating a partner works at once.
const activeKeyHashes = createTtlCache(async () => {
  const partners = await prisma.partner.findMany({
    where: { isActive: true },
    select: { apiKey: true },
  });
  return new Set(partners.map((p) => p.apiKey));
}, PUBLIC_CACHE_TTL_MS);

// Call after a partner is added or reactivated, or its key is refused until the
// cache expires.
export function clearPartnerKeyCache(): void {
  activeKeyHashes.clear();
}

export async function authenticatePartner(
  plaintextKey: string | undefined,
): Promise<{ id: string; supplierId: string } | null> {
  if (!plaintextKey || !PARTNER_KEY_PATTERN.test(plaintextKey)) return null;

  const apiKey = hashPartnerKey(plaintextKey);
  if (!(await activeKeyHashes.get()).has(apiKey)) return null;

  return prisma.partner.findFirst({ where: { apiKey, isActive: true } });
}
