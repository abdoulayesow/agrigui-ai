// Extension-agent dashboard data (Story 8.4). All data is scoped to a single
// agent's referral relationships (AgentReferral). Queries run per page load —
// the dashboard is authenticated and loaded rarely, so the no-DB-on-poll budget
// rule (which targets frequently-polled public routes) does not apply.

import { prisma } from '../lib/prisma.js';
import { getConfig } from '../lib/config.js';
import { getOrCreateReferralCode, buildAgentReferralLink } from './agent-referral.js';
import { signDashboardToken, AGENT_DASHBOARD_TOKEN_TTL_MS } from '../lib/dashboard-token.js';

// Cap the rendered farmer list — a prolific agent could refer hundreds; the
// headline count and the trend scope stay unbounded, the list is paginated client-side.
const FARMER_LIST_LIMIT = 100;
const TOP_CROPS_LIMIT = 5;
const TOP_CROPS_WINDOW_MS = 30 * 24 * 60 * 60 * 1000; // 30 days
// Suppress the "most-reported crops" panel unless at least this many DISTINCT
// referred farmers have a crop-tagged diagnosis in the window.
const MIN_FARMERS_FOR_TRENDS = 3;
// Never surface an individual crop bar backed by fewer than this many DISTINCT
// farmers — a single-farmer bar would de-anonymize that person even when the
// cohort as a whole clears MIN_FARMERS_FOR_TRENDS.
const MIN_FARMERS_PER_CROP = 2;

export interface AgentDashboardFarmer {
  displayName: string | null;
  phoneLast4: string;
  region: string | null;
  crops: string[];
  onboardingState: string;
  lastActiveAt: string | null; // ISO; null if no conversation yet
  referredAt: string; // ISO
}

export interface AgentDashboardTopCrop {
  crop: string;
  count: number;
}

export interface AgentDashboardData {
  agentName: string | null;
  referralLink: string;
  totalReferred: number;
  farmers: AgentDashboardFarmer[];
  /**
   * Ranked crops; `[]` when the cohort has referred farmers but no tagged diagnoses
   * (neutral "no diagnoses yet" state), or `null` when suppressed for privacy — too
   * few distinct farmers overall or no crop clears the per-crop anonymity floor.
   */
  topCrops: AgentDashboardTopCrop[] | null;
}

function last4(phone: string): string {
  return phone.replace(/\D/g, '').slice(-4);
}

/**
 * Build the agent dashboard payload. `agentName` is passed in by the caller (which
 * has already loaded the profile for the auth check) to avoid a duplicate query.
 */
export async function getAgentDashboard(
  agentProfileId: string,
  agentName: string | null,
): Promise<AgentDashboardData> {
  const [code, displayRows, allReferred] = await Promise.all([
    getOrCreateReferralCode(agentProfileId),
    prisma.agentReferral.findMany({
      where: { agentProfileId },
      orderBy: { createdAt: 'desc' },
      take: FARMER_LIST_LIMIT,
      select: {
        createdAt: true,
        referredProfileId: true,
        referredProfile: {
          select: {
            displayName: true,
            onboardingState: true,
            region: { select: { name: true } },
            userCrops: { select: { crop: { select: { name: true } } } },
            account: { select: { phoneNumber: true } },
            conversations: { orderBy: { updatedAt: 'desc' }, take: 1, select: { updatedAt: true } },
          },
        },
      },
    }),
    // Cheap id-only scan drives the headline count + trend scope so neither is truncated
    // by the display cap. Runs unconditionally in the same round-trip batch: one indexed
    // id-only query on an authed, infrequent route isn't worth the boundary/over-fetch
    // complexity of trying to detect the cap from the display rows.
    prisma.agentReferral.findMany({ where: { agentProfileId }, select: { referredProfileId: true } }),
  ]);

  const referredIds = allReferred.map((r) => r.referredProfileId);

  const farmers: AgentDashboardFarmer[] = displayRows.map((r) => {
    const p = r.referredProfile;
    return {
      displayName: p.displayName,
      phoneLast4: last4(p.account.phoneNumber),
      region: p.region?.name ?? null,
      crops: p.userCrops.map((uc) => uc.crop.name),
      onboardingState: p.onboardingState,
      lastActiveAt: p.conversations[0]?.updatedAt.toISOString() ?? null,
      referredAt: r.createdAt.toISOString(),
    };
  });

  return {
    agentName,
    referralLink: buildAgentReferralLink(code),
    totalReferred: referredIds.length,
    farmers,
    topCrops: await computeTopCrops(referredIds),
  };
}

// Returns crops ranked by DISTINCT reporting farmers, `[]` when the cohort has no
// tagged diagnoses, or `null` when suppressed — either because too few distinct
// farmers are represented overall, or because no single crop clears the per-crop
// anonymity floor. The `count` is a distinct-farmer count, never a raw diagnosis
// tally, so a bar can never expose an individual.
async function computeTopCrops(referredProfileIds: string[]): Promise<AgentDashboardTopCrop[] | null> {
  if (referredProfileIds.length === 0) {
    return [];
  }

  // One pass over distinct (crop, farmer) pairs drives both the cohort-level gate
  // and the per-crop distinct-farmer counts — only crop-tagged diagnoses count.
  const pairs = await prisma.diagnosisEvent.findMany({
    where: {
      profileId: { in: referredProfileIds },
      createdAt: { gte: new Date(Date.now() - TOP_CROPS_WINDOW_MS) },
      cropId: { not: null },
    },
    distinct: ['cropId', 'profileId'],
    select: { cropId: true, profileId: true },
  });

  // No tagged diagnoses at all → neutral "no diagnoses yet" empty state (`[]`),
  // distinct from privacy suppression (`null`) below.
  if (pairs.length === 0) {
    return [];
  }

  const distinctFarmers = new Set(pairs.map((p) => p.profileId));
  if (distinctFarmers.size < MIN_FARMERS_FOR_TRENDS) {
    return null;
  }

  // Distinct farmers per crop; drop any crop below the per-crop anonymity floor.
  const farmersByCrop = new Map<string, number>();
  for (const p of pairs) {
    const cropId = p.cropId as string; // `where` pins cropId not-null
    farmersByCrop.set(cropId, (farmersByCrop.get(cropId) ?? 0) + 1);
  }
  const ranked = [...farmersByCrop.entries()]
    .filter(([, count]) => count >= MIN_FARMERS_PER_CROP)
    .sort((a, b) => b[1] - a[1])
    .slice(0, TOP_CROPS_LIMIT);
  if (ranked.length === 0) {
    return null;
  }

  const crops = await prisma.crop.findMany({
    where: { id: { in: ranked.map(([cropId]) => cropId) } },
    select: { id: true, name: true },
  });
  const nameById = new Map(crops.map((c) => [c.id, c.name]));

  return ranked.map(([cropId, count]) => ({
    crop: nameById.get(cropId) ?? 'Inconnu',
    count,
  }));
}

/**
 * Mint a signed, time-limited magic-link to the agent's dashboard. Bumps the
 * profile's tokenVersion so the new link supersedes (revokes) any outstanding one
 * — a leaked link stops working as soon as the agent requests a fresh one.
 */
export async function buildAgentDashboardUrl(agentProfileId: string): Promise<string> {
  const { tokenVersion } = await prisma.profile.update({
    where: { id: agentProfileId },
    data: { tokenVersion: { increment: 1 } },
    select: { tokenVersion: true },
  });
  const token = signDashboardToken(agentProfileId, tokenVersion, AGENT_DASHBOARD_TOKEN_TTL_MS);
  return `${getConfig().PUBLIC_APP_URL}/agent?token=${encodeURIComponent(token)}`;
}
