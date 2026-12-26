import { prisma } from '../lib/prisma.js';
import { normalizePhone } from '../lib/format.js';
import { createTtlCache } from '../lib/ttl-cache.js';
import {
  APPLICANT_SLOT_MS,
  MAX_APPLICANT_SLOTS_PER_DAY,
  MAX_SLOTS_PER_APPLICANT_PER_DAY,
  PUBLIC_CACHE_TTL_MS,
} from '../lib/constants.js';

export async function isPhoneAuthorized(phoneNumber: string): Promise<boolean> {
  const entry = await prisma.allowedPhone.findUnique({
    where: { phoneNumber },
    select: { isActive: true },
  });

  return entry?.isActive === true;
}

// Only used to tell known numbers from strangers without a query. Access itself
// is always decided by isPhoneAuthorized, so withdrawing it works at once.
const activeNumbers = createTtlCache(async () => {
  const entries = await prisma.allowedPhone.findMany({
    where: { isActive: true },
    select: { phoneNumber: true },
  });
  return new Set(entries.map((entry) => entry.phoneNumber));
}, PUBLIC_CACHE_TTL_MS);

// Call after changing who has access. Until the cache expires, a new number
// would otherwise be held to the limit for strangers.
export function clearActiveNumberCache(): void {
  activeNumbers.clear();
}

// Time slots of the current UTC day in which strangers used the database.
let strangerSlots = { day: '', all: new Set<number>(), byPhone: new Map<string, Set<number>>() };

export function resetStrangerSlots(): void {
  strangerSlots = { day: '', all: new Set(), byPhone: new Map() };
}

// Counts time slots, not messages: what costs us is how long the database stays
// awake, so many applicants writing at the same moment count once.
function takeStrangerSlot(phoneNumber: string): boolean {
  const now = new Date();
  const day = now.toISOString().slice(0, 10);
  if (strangerSlots.day !== day) strangerSlots = { day, all: new Set(), byPhone: new Map() };

  const slot = Math.floor(now.getTime() / APPLICANT_SLOT_MS);
  const ownSlots = strangerSlots.byPhone.get(phoneNumber) ?? new Set<number>();
  if (ownSlots.has(slot)) return true;
  if (ownSlots.size >= MAX_SLOTS_PER_APPLICANT_PER_DAY) return false;
  if (!strangerSlots.all.has(slot) && strangerSlots.all.size >= MAX_APPLICANT_SLOTS_PER_DAY) return false;

  strangerSlots.all.add(slot);
  strangerSlots.byPhone.set(phoneNumber, ownSlots.add(slot));
  return true;
}

// Whether a message from this number may cause queries. Anyone can write to the
// bot, so numbers without access get a daily limit; numbers with access never do.
export async function mayUseDatabase(phoneNumber: string): Promise<boolean> {
  try {
    if ((await activeNumbers.get()).has(phoneNumber)) return true;
  } catch {
    // The list could not be loaded. Let isPhoneAuthorized decide, so that a
    // failed load does not turn people with access away.
    return true;
  }
  return takeStrangerSlot(phoneNumber);
}

// Keeps the rows whose phone still has access. Withdrawing access does not
// delete the account, and that phone can no longer use the "stop" command, so
// every scheduled message must go through this first.
export async function keepAuthorizedPhones<T>(rows: T[], phoneOf: (row: T) => string): Promise<T[]> {
  if (rows.length === 0) return rows;
  const numberOf = (row: T): string => normalizePhone(phoneOf(row));
  const active = await prisma.allowedPhone.findMany({
    where: { phoneNumber: { in: [...new Set(rows.map(numberOf))] }, isActive: true },
    select: { phoneNumber: true },
  });
  const activeSet = new Set(active.map((entry) => entry.phoneNumber));
  return rows.filter((row) => activeSet.has(numberOf(row)));
}
