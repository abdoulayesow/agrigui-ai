import { prisma } from '../lib/prisma.js';
import type { Prisma, UserRole, OnboardingState } from '@prisma/client';

// Relations every consumer of a resolved profile expects (mirrors the include
// the old findOrCreateUser used on User).
const PROFILE_INCLUDE = {
  region: true,
  userCrops: { include: { crop: true } },
} satisfies Prisma.ProfileInclude;

type ProfileWithRelations = Prisma.ProfileGetPayload<{ include: typeof PROFILE_INCLUDE }>;

// Either the real client or a transaction client — attachAccountAndProfile is
// called both inside and outside a $transaction.
type PrismaClientLike = typeof prisma | Prisma.TransactionClient;

// The fields needed to seed a new identity: the account's phone/country plus the
// person state copied onto the Profile. Kept as a type so the copy is exhaustive.
type NewIdentityFields = {
  phoneNumber: string;
  countryId: string;
  displayName: string | null;
  subLocation: string | null;
  role: UserRole;
  language: string;
  onboardingState: OnboardingState;
  regionId: string | null;
  remindersOptOut: boolean;
  lastReminderSentAt: Date | null;
  weatherAlertsOptOut: boolean;
  lastWeatherAlertAt: Date | null;
};

// The active Profile flattened to the field names the routing layer used on
// `User`, so the conversation code reads it unchanged. `id` is the Profile id —
// every per-person relation (conversations, crops, alerts, diagnoses) keys on it.
export interface ActiveProfile {
  id: string;
  accountId: string;
  phoneNumber: string;
  countryId: string;
  displayName: string | null;
  subLocation: string | null;
  role: UserRole;
  language: string;
  onboardingState: OnboardingState;
  regionId: string | null;
  region: ProfileWithRelations['region'];
  remindersOptOut: boolean;
  lastReminderSentAt: Date | null;
  weatherAlertsOptOut: boolean;
  lastWeatherAlertAt: Date | null;
  userCrops: ProfileWithRelations['userCrops'];
}

// A profile with crops has finished first-time setup, so a non-ACTIVE state
// means it is editing its region or crops (which can be abandoned), not setting up.
export function hasCompletedSetup(profile: { userCrops: readonly unknown[] }): boolean {
  return profile.userCrops.length > 0;
}

function flattenProfile(
  account: { id: string; phoneNumber: string; countryId: string },
  profile: ProfileWithRelations,
): ActiveProfile {
  return {
    id: profile.id,
    accountId: account.id,
    phoneNumber: account.phoneNumber,
    countryId: account.countryId,
    displayName: profile.displayName,
    subLocation: profile.subLocation,
    role: profile.role,
    language: profile.language,
    onboardingState: profile.onboardingState,
    regionId: profile.regionId,
    region: profile.region,
    remindersOptOut: profile.remindersOptOut,
    lastReminderSentAt: profile.lastReminderSentAt,
    weatherAlertsOptOut: profile.weatherAlertsOptOut,
    lastWeatherAlertAt: profile.lastWeatherAlertAt,
    userCrops: profile.userCrops,
  };
}

// Create a PhoneAccount and its default Profile, set the profile active, and
// return the created rows (profile with relations). Shared by the resolver's
// new-phone path and access-request seeding. A freshly created profile has no
// crops/region, so the included relations are empty.
export async function attachAccountAndProfile(
  client: PrismaClientLike,
  fields: NewIdentityFields,
): Promise<{ account: { id: string; phoneNumber: string; countryId: string }; profile: ProfileWithRelations }> {
  const account = await client.phoneAccount.create({
    data: { phoneNumber: fields.phoneNumber, countryId: fields.countryId },
  });
  const profile = await client.profile.create({
    data: {
      accountId: account.id,
      displayName: fields.displayName,
      subLocation: fields.subLocation,
      role: fields.role,
      language: fields.language,
      onboardingState: fields.onboardingState,
      regionId: fields.regionId,
      remindersOptOut: fields.remindersOptOut,
      lastReminderSentAt: fields.lastReminderSentAt,
      weatherAlertsOptOut: fields.weatherAlertsOptOut,
      lastWeatherAlertAt: fields.lastWeatherAlertAt,
    },
    include: PROFILE_INCLUDE,
  });
  await client.phoneAccount.update({
    where: { id: account.id },
    data: { activeProfileId: profile.id },
  });
  return { account, profile };
}

// Point an account's stale/null activeProfileId at its earliest profile and
// return it. Self-heals an account whose pointer was lost.
async function healActivePointer(accountId: string): Promise<ProfileWithRelations | null> {
  const first = await prisma.profile.findFirst({
    where: { accountId },
    orderBy: { createdAt: 'asc' },
    include: PROFILE_INCLUDE,
  });
  if (!first) return null;
  await prisma.phoneAccount.update({
    where: { id: accountId },
    data: { activeProfileId: first.id },
  });
  return first;
}

async function syncDisplayName(
  profile: ProfileWithRelations,
  displayName?: string,
): Promise<ProfileWithRelations> {
  // Only fill an empty name — never overwrite one already set. On a shared phone
  // the inbound WhatsApp contact name is always the phone owner's, so it only
  // belongs on the account's first profile, never on an added one (e.g. "Fatou").
  if (!displayName || profile.displayName) return profile;
  const olderProfiles = await prisma.profile.count({
    where: { accountId: profile.accountId, createdAt: { lt: profile.createdAt } },
  });
  if (olderProfiles > 0) return profile;
  await prisma.profile.update({ where: { id: profile.id }, data: { displayName } });
  return { ...profile, displayName };
}

// Seed the identity for a phone with no PhoneAccount yet: a PhoneAccount and a
// default Profile, set active. Country defaults to SN and is corrected during
// onboarding (auto-detected from the phone prefix).
async function createPrimaryIdentity(
  phoneNumber: string,
  displayName?: string,
): Promise<ActiveProfile> {
  const { account, profile } = await prisma.$transaction((tx) =>
    attachAccountAndProfile(tx, {
      phoneNumber,
      countryId: 'SN',
      displayName: displayName ?? null,
      subLocation: null,
      role: 'farmer',
      language: 'fr',
      onboardingState: 'NEW',
      regionId: null,
      remindersOptOut: false,
      lastReminderSentAt: null,
      weatherAlertsOptOut: false,
      lastWeatherAlertAt: null,
    }),
  );
  return flattenProfile(account, profile);
}

// Resolve the inbound phone number to the Profile currently driving the
// conversation. Single-profile accounts (≈ all current users) behave exactly as
// before — no extra messages, no prompts. Creates the identity for new phones.
export async function resolveActiveProfile(
  phoneNumber: string,
  displayName?: string,
): Promise<ActiveProfile> {
  const account = await prisma.phoneAccount.findUnique({
    where: { phoneNumber },
    include: { activeProfile: { include: PROFILE_INCLUDE } },
  });

  if (account) {
    const active = account.activeProfile ?? (await healActivePointer(account.id));
    if (active) {
      const synced = await syncDisplayName(active, displayName);
      return flattenProfile(account, synced);
    }
    // Account with no profiles at all is a corrupt state — fall through to seed.
  }

  return createPrimaryIdentity(phoneNumber, displayName);
}

export interface ProfileSummary {
  id: string;
  displayName: string | null;
  isActive: boolean;
}

// All profiles on the account, with the active one flagged. Ordered oldest-first
// so the list is stable across calls.
export async function listAccountProfiles(accountId: string): Promise<ProfileSummary[]> {
  const account = await prisma.phoneAccount.findUnique({
    where: { id: accountId },
    select: {
      activeProfileId: true,
      profiles: {
        orderBy: { createdAt: 'asc' },
        select: { id: true, displayName: true },
      },
    },
  });
  if (!account) return [];
  return account.profiles.map((p) => ({
    id: p.id,
    displayName: p.displayName,
    isActive: p.id === account.activeProfileId,
  }));
}

// Flip the account's active profile and return it. Validates that the target
// profile is owned by the account (same class as the admin-gate check — never
// trust an id from a WhatsApp reply). Returns null if the id is not owned.
export async function setActiveProfile(
  account: { id: string; phoneNumber: string; countryId: string },
  profileId: string,
): Promise<ActiveProfile | null> {
  const owned = await prisma.profile.findFirst({
    where: { id: profileId, accountId: account.id },
    include: PROFILE_INCLUDE,
  });
  if (!owned) return null;
  await prisma.phoneAccount.update({
    where: { id: account.id },
    data: { activeProfileId: profileId },
  });
  return flattenProfile(account, owned);
}

// Add a new person to an account: a Profile with no backing User, landed at
// LOCATION_SET (country is inherited from the account, so the country step is
// skipped) and set active so the next message routes into onboarding.
export async function createAddedProfile(
  accountId: string,
  displayName?: string,
): Promise<ActiveProfile> {
  const account = await prisma.phoneAccount.findUniqueOrThrow({
    where: { id: accountId },
    select: { id: true, phoneNumber: true, countryId: true },
  });
  // Global STOP is phone-wide (a WhatsApp opt-out is per number): a person added
  // after it starts muted too.
  const mutedProfiles = await prisma.profile.count({ where: { accountId, allNotificationsOptOut: true } });
  const profile = await prisma.profile.create({
    data: {
      accountId: account.id,
      displayName: displayName ?? null,
      onboardingState: 'LOCATION_SET',
      allNotificationsOptOut: mutedProfiles > 0,
    },
    include: PROFILE_INCLUDE,
  });
  await prisma.phoneAccount.update({
    where: { id: account.id },
    data: { activeProfileId: profile.id },
  });
  return flattenProfile(account, profile);
}
