import { hashPhoneForStorage } from '../lib/format.js';
import { prisma } from '../lib/prisma.js';
import { clearActiveNumberCache } from './authorization.js';
import type { Prisma } from '@prisma/client';

// Delete every per-person row owned by these profiles, then the profiles. An
// account's activeProfileId pointing at one of them is cleared by its FK
// (ON DELETE SET NULL); resolveActiveProfile heals it to the oldest profile left.
// Returns the deleted-row counts for the audit log.
async function eraseProfileRows(
  tx: Prisma.TransactionClient,
  profileIds: string[],
): Promise<Record<string, number>> {
  // Match every per-person row by its owning profile. Empty `in: []` matches no
  // rows, so this is safe even when the account has no profiles.
  const owners = { profileId: { in: profileIds } };

  const messages = await tx.message.deleteMany({ where: { conversation: owners } });
  const diagnosisEvents = await tx.diagnosisEvent.deleteMany({ where: owners });
  const conversations = await tx.conversation.deleteMany({ where: owners });
  const priceAlerts = await tx.priceAlert.deleteMany({ where: owners });
  const referrals = await tx.referral.deleteMany({ where: owners });
  // Agent referrals reference profiles on BOTH sides (RESTRICT FKs), so clear any
  // row where one of these profiles is the agent OR the referred farmer.
  const agentReferrals = await tx.agentReferral.deleteMany({
    where: {
      OR: [{ agentProfileId: { in: profileIds } }, { referredProfileId: { in: profileIds } }],
    },
  });
  const userCrops = await tx.userCrop.deleteMany({ where: owners });
  const profiles = await tx.profile.deleteMany({ where: { id: { in: profileIds } } });

  return {
    messages: messages.count,
    diagnosisEvents: diagnosisEvents.count,
    conversations: conversations.count,
    priceAlerts: priceAlerts.count,
    referrals: referrals.count,
    agentReferrals: agentReferrals.count,
    userCrops: userCrops.count,
    profiles: profiles.count,
  };
}

// Remove the free text a person typed (an admin note, a denial reason, and in
// older rows a name) from earlier audit rows about this phone. Other keys, such
// as the request id and the erasure counts, stay.
// Rows written before 2026-06-16 stored the phone in other formats; migration
// 20261226090000 cleared them.
async function scrubAuditFreeText(tx: Prisma.TransactionClient, targetPhone: string): Promise<void> {
  await tx.$executeRaw`
    UPDATE "AuditLog"
    SET "metadata" = "metadata" - 'name' - 'displayName' - 'note' - 'reason'
    WHERE "targetPhone" = ${targetPhone} AND jsonb_typeof("metadata") = 'object'`;
}

// Shared tail of every erasure. Dead-letter rows store message content (PII)
// keyed by the hashed phone, not by person, so they are purged on every erasure.
// The audit keeps the action + counts for compliance, but never cleartext PII
// (e.g. displayName), so earlier free-text metadata for this phone is cleared.
async function purgeDeadLettersAndAudit(
  tx: Prisma.TransactionClient,
  phoneNumber: string,
  action: string,
  counts: Record<string, number>,
): Promise<void> {
  const targetPhone = hashPhoneForStorage(phoneNumber);
  const failedMessages = await tx.failedMessage.deleteMany({ where: { phoneNumber: targetPhone } });
  counts.failedMessages = failedMessages.count;
  await scrubAuditFreeText(tx, targetPhone);
  await tx.auditLog.create({ data: { action, targetPhone, metadata: { ...counts } } });
}

// Erase all data for a phone number, inside the caller's transaction. Spans
// every Profile on the PhoneAccount — the data subject is the phone owner.
async function erasePhone(
  tx: Prisma.TransactionClient,
  phoneNumber: string,
  mode: 'soft' | 'full',
): Promise<Record<string, number>> {
  const account = await tx.phoneAccount.findUnique({
    where: { phoneNumber },
    select: { id: true, profiles: { select: { id: true } } },
  });
  const counts = await eraseProfileRows(tx, account?.profiles.map((p) => p.id) ?? []);
  if (account) {
    await tx.phoneAccount.delete({ where: { id: account.id } });
  }

  if (mode === 'full') {
    const accessRequests = await tx.accessRequest.deleteMany({
      where: { phoneNumber },
    });
    const allowedPhones = await tx.allowedPhone.deleteMany({
      where: { phoneNumber },
    });
    counts.accessRequests = accessRequests.count;
    counts.allowedPhones = allowedPhones.count;
  }

  await purgeDeadLettersAndAudit(tx, phoneNumber, mode === 'soft' ? 'user_reset_soft' : 'user_reset_full', counts);
  return counts;
}

// Earlier audit rows about this phone that scrubAuditFreeText would change.
async function countAuditFreeText(targetPhone: string): Promise<number> {
  const [row] = await prisma.$queryRaw<[{ count: number }]>`
    SELECT count(*)::int AS count FROM "AuditLog"
    WHERE "targetPhone" = ${targetPhone} AND jsonb_typeof("metadata") = 'object'
      AND jsonb_strip_nulls("metadata") ?| array['name', 'displayName', 'note', 'reason']`;
  return row.count;
}

// Whether a reset would remove anything. A full reset also covers people without
// an account: applicants, refused people, and approved people who never wrote.
export async function hasDataToReset(phoneNumber: string, mode: 'soft' | 'full'): Promise<boolean> {
  const where = { phoneNumber };
  const hashedPhone = hashPhoneForStorage(phoneNumber);
  const counts = await Promise.all([
    prisma.phoneAccount.count({ where }),
    ...(mode === 'full'
      ? [
        prisma.accessRequest.count({ where }),
        prisma.allowedPhone.count({ where }),
        prisma.failedMessage.count({ where: { phoneNumber: hashedPhone } }),
        countAuditFreeText(hashedPhone),
      ]
      : []),
  ]);
  return counts.some((count) => count > 0);
}

// Erase all data for a phone number. On a shared phone this spans every Profile
// on the PhoneAccount — "delete my account" wipes the whole phone, the GDPR-safe
// default since the data subject is the phone owner. Never persists cleartext PII
// (e.g. displayName) in the audit log.
export async function resetUserData(
  phoneNumber: string,
  mode: 'soft' | 'full',
): Promise<Record<string, number>> {
  const counts = await prisma.$transaction((tx) => erasePhone(tx, phoneNumber, mode));
  clearActiveNumberCache();
  return counts;
}

// What eraseProfile removed: one profile (the phone keeps its access and its
// other profiles), the whole phone (it was the last profile), or nothing (the
// profile is already gone or is not on this phone).
export type ProfileErasure = 'profile' | 'phone' | 'none';

// Erase one person on a shared phone. The profile must belong to this phone's
// account — the id comes from a WhatsApp button, so it is never trusted on its
// own. The phone keeps its access grant; the access requests sent by this person
// keep their rows but lose the person's details. Erasing the last profile is a
// full erasure of the phone.
export async function eraseProfile(phoneNumber: string, profileId: string): Promise<ProfileErasure> {
  const erased = await prisma.$transaction(async (tx): Promise<ProfileErasure> => {
    // Lock the account row (a no-op write) to serialize erasures on this phone:
    // two people erasing their own profiles at once must not each see the other
    // as "remaining", which would skip the last-profile full erasure.
    await tx.phoneAccount.updateMany({ where: { phoneNumber }, data: { updatedAt: new Date() } });
    const account = await tx.phoneAccount.findUnique({
      where: { phoneNumber },
      select: { profiles: { select: { id: true } } },
    });
    if (!account?.profiles.some((p) => p.id === profileId)) return 'none';

    if (account.profiles.length === 1) {
      await erasePhone(tx, phoneNumber, 'full');
      return 'phone';
    }

    const counts = await eraseProfileRows(tx, [profileId]);
    // Requests without a profile, and the note on the phone's access, can name
    // anyone who shares the phone. Clear them rather than guess whose they are.
    const accessRequests = await tx.accessRequest.updateMany({
      where: { OR: [{ linkedProfileId: profileId }, { phoneNumber, linkedProfileId: null }] },
      data: { displayName: null, name: null, regionName: null, crops: null, adminNote: null },
    });
    counts.accessRequestsScrubbed = accessRequests.count;
    await tx.allowedPhone.updateMany({ where: { phoneNumber }, data: { note: null } });

    await purgeDeadLettersAndAudit(tx, phoneNumber, 'profile_erased', counts);
    return 'profile';
  });
  if (erased === 'phone') clearActiveNumberCache();
  return erased;
}
