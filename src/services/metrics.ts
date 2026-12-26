import { prisma } from '../lib/prisma.js';

// Lightweight usage/observability aggregates for the admin dashboard. Read-only,
// computed from existing tables (Message, Conversation, DiagnosisEvent, Profile) —
// no new schema. Results are memoised for CACHE_TTL_MS so an admin refreshing the
// dashboard does not re-run the query batch each time (Neon compute budget).

const RECENT_WINDOW_DAYS = 7;
const EXTENDED_WINDOW_DAYS = 30;
const CACHE_TTL_MS = 5 * 60 * 1000;

interface MessageCounts {
  inbound: number;
  outbound: number;
  total: number;
}

export interface UsageMetrics {
  generatedAt: string;
  windowDays: { recent: number; extended: number };
  messages: { recent: MessageCounts; extended: MessageCounts };
  activeProfiles: { recent: number; extended: number };
  diagnoses: { recent: number; extended: number };
  onboarding: { totalProfiles: number; activeProfiles: number; completionRate: number };
}

let cache: { at: number; data: UsageMetrics } | null = null;
let inflight: Promise<UsageMetrics> | null = null;

function daysAgo(days: number): Date {
  return new Date(Date.now() - days * 24 * 60 * 60 * 1000);
}

async function countMessagesByRole(since: Date): Promise<MessageCounts> {
  const grouped = await prisma.message.groupBy({
    by: ['role'],
    where: { createdAt: { gte: since } },
    _count: { _all: true },
  });

  const counts: MessageCounts = { inbound: 0, outbound: 0, total: 0 };
  for (const row of grouped) {
    const n = row._count._all;
    counts.total += n;
    if (row.role === 'user') counts.inbound += n;
    else if (row.role === 'assistant') counts.outbound += n;
  }
  return counts;
}

async function countActiveProfiles(since: Date): Promise<number> {
  const rows = await prisma.conversation.findMany({
    where: { updatedAt: { gte: since } },
    select: { profileId: true },
    distinct: ['profileId'],
  });
  return rows.length;
}

async function computeMetrics(): Promise<UsageMetrics> {
  const recentSince = daysAgo(RECENT_WINDOW_DAYS);
  const extendedSince = daysAgo(EXTENDED_WINDOW_DAYS);

  const [
    msgRecent,
    msgExtended,
    activeRecent,
    activeExtended,
    diagRecent,
    diagExtended,
    totalProfiles,
    activeProfiles,
  ] = await Promise.all([
    countMessagesByRole(recentSince),
    countMessagesByRole(extendedSince),
    countActiveProfiles(recentSince),
    countActiveProfiles(extendedSince),
    prisma.diagnosisEvent.count({ where: { createdAt: { gte: recentSince } } }),
    prisma.diagnosisEvent.count({ where: { createdAt: { gte: extendedSince } } }),
    prisma.profile.count(),
    prisma.profile.count({ where: { onboardingState: 'ACTIVE' } }),
  ]);

  const completionRate = totalProfiles > 0 ? Math.round((activeProfiles / totalProfiles) * 100) : 0;

  return {
    generatedAt: new Date().toISOString(),
    windowDays: { recent: RECENT_WINDOW_DAYS, extended: EXTENDED_WINDOW_DAYS },
    messages: { recent: msgRecent, extended: msgExtended },
    activeProfiles: { recent: activeRecent, extended: activeExtended },
    diagnoses: { recent: diagRecent, extended: diagExtended },
    onboarding: { totalProfiles, activeProfiles, completionRate },
  };
}

export async function getUsageMetrics(): Promise<UsageMetrics> {
  if (cache && Date.now() - cache.at < CACHE_TTL_MS) {
    return cache.data;
  }
  // Coalesce concurrent cold-cache callers onto a single query batch.
  if (!inflight) {
    inflight = computeMetrics()
      .then((data) => {
        cache = { at: Date.now(), data };
        return data;
      })
      .finally(() => {
        inflight = null;
      });
  }
  return inflight;
}

// Test-only: clears the memo so each test starts from a cold cache.
export function resetMetricsCache(): void {
  cache = null;
  inflight = null;
}
