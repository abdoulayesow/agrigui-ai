import crypto from 'node:crypto';
import { prisma } from '../lib/prisma.js';
import { BUSINESS_WHATSAPP_NUMBER } from '../lib/constants.js';

const REFERRAL_CODE_PREFIX = 'REF-';
const REFERRAL_CODE_RE = /REF-([A-Z0-9]{4,10})/i;
const MINT_ATTEMPTS = 5;

// 6 base36 chars, uppercase — short enough to type, large enough (~2e9) to avoid clashes.
function generateCode(): string {
  return crypto.randomBytes(4).readUInt32BE(0).toString(36).toUpperCase().padStart(6, '0').slice(0, 6);
}

/** Returns the agent's referral code, minting + persisting one on first use. */
export async function getOrCreateReferralCode(profileId: string): Promise<string> {
  const current = await prisma.profile.findUnique({
    where: { id: profileId },
    select: { referralCode: true },
  });
  if (current?.referralCode) return current.referralCode;

  for (let attempt = 0; attempt < MINT_ATTEMPTS; attempt++) {
    const code = generateCode();
    try {
      await prisma.profile.update({ where: { id: profileId }, data: { referralCode: code } });
      return code;
    } catch (err) {
      // Only a unique clash (P2002, astronomically rare) is retryable; rethrow
      // anything else (e.g. a transient connection error) instead of masking it.
      if ((err as { code?: string })?.code !== 'P2002') throw err;
    }
  }
  throw new Error('Could not mint a unique referral code');
}

export function buildAgentReferralLink(code: string): string {
  const greeting = `Bonjour, je viens de la part d'un agent (${REFERRAL_CODE_PREFIX}${code})`;
  return `https://wa.me/${BUSINESS_WHATSAPP_NUMBER}?text=${encodeURIComponent(greeting)}`;
}

/** Extracts a referral code (REF-XXXX) from free text, or null. */
export function extractReferralCode(text: string | null | undefined): string | null {
  if (!text) return null;
  const match = text.match(REFERRAL_CODE_RE);
  return match ? match[1].toUpperCase() : null;
}

/**
 * Attribute a newly-seeded farmer Profile to the agent whose code they used.
 * Idempotent (referredProfileId is unique); no-op if the code doesn't resolve to
 * an agent or points at the referred profile itself.
 */
export async function attributeReferral(referredProfileId: string, code: string | null): Promise<void> {
  if (!code) return;
  const agent = await prisma.profile.findUnique({
    where: { referralCode: code },
    select: { id: true, role: true },
  });
  if (!agent || agent.role !== 'agent' || agent.id === referredProfileId) return;

  await prisma.agentReferral
    .create({ data: { agentProfileId: agent.id, referredProfileId } })
    .catch(() => {
      // Unique clash on referredProfileId → already attributed; ignore.
    });
}

export async function countReferrals(agentProfileId: string): Promise<number> {
  return prisma.agentReferral.count({ where: { agentProfileId } });
}
