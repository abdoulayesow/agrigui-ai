import { describe, it, expect, vi, beforeEach } from 'vitest';
import { getUsageMetrics, resetMetricsCache } from '../../src/services/metrics.js';

vi.mock('../../src/lib/prisma.js', () => ({
  prisma: {
    message: { groupBy: vi.fn() },
    conversation: { findMany: vi.fn() },
    diagnosisEvent: { count: vi.fn() },
    profile: { count: vi.fn() },
  },
}));

const { prisma } = await import('../../src/lib/prisma.js');
const messageGroupBy = prisma.message.groupBy as unknown as ReturnType<typeof vi.fn>;
const conversationFindMany = prisma.conversation.findMany as unknown as ReturnType<typeof vi.fn>;
const diagnosisCount = prisma.diagnosisEvent.count as unknown as ReturnType<typeof vi.fn>;
const profileCount = prisma.profile.count as unknown as ReturnType<typeof vi.fn>;

function seedMocks() {
  messageGroupBy.mockResolvedValue([
    { role: 'user', _count: { _all: 10 } },
    { role: 'assistant', _count: { _all: 8 } },
    { role: 'system', _count: { _all: 1 } },
  ]);
  conversationFindMany.mockResolvedValue([{ profileId: 'a' }, { profileId: 'b' }, { profileId: 'c' }]);
  diagnosisCount.mockResolvedValue(5);
  profileCount.mockImplementation((args?: { where?: { onboardingState?: string } }) =>
    Promise.resolve(args?.where?.onboardingState === 'ACTIVE' ? 4 : 6),
  );
}

describe('getUsageMetrics', () => {
  beforeEach(() => {
    resetMetricsCache();
    messageGroupBy.mockReset();
    conversationFindMany.mockReset();
    diagnosisCount.mockReset();
    profileCount.mockReset();
    seedMocks();
  });

  it('aggregates messages by role into inbound/outbound/total', async () => {
    const metrics = await getUsageMetrics();

    expect(metrics.messages.recent).toEqual({ inbound: 10, outbound: 8, total: 19 });
    expect(metrics.windowDays).toEqual({ recent: 7, extended: 30 });
  });

  it('counts distinct active profiles and diagnoses', async () => {
    const metrics = await getUsageMetrics();

    expect(metrics.activeProfiles.recent).toBe(3);
    expect(metrics.diagnoses.recent).toBe(5);
  });

  it('computes the onboarding completion rate', async () => {
    const metrics = await getUsageMetrics();

    expect(metrics.onboarding).toEqual({ totalProfiles: 6, activeProfiles: 4, completionRate: 67 });
  });

  it('serves a cached result on the second call (no extra queries inside TTL)', async () => {
    await getUsageMetrics();
    const callsAfterFirst = messageGroupBy.mock.calls.length;

    await getUsageMetrics();

    // Second call must hit the cache — query count unchanged.
    expect(messageGroupBy.mock.calls.length).toBe(callsAfterFirst);
  });

  it('returns a zero completion rate when there are no profiles', async () => {
    profileCount.mockResolvedValue(0);
    resetMetricsCache();

    const metrics = await getUsageMetrics();

    expect(metrics.onboarding.completionRate).toBe(0);
  });
});
