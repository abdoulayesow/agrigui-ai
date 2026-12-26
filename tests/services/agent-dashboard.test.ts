import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { resetConfigCache } from '../../src/lib/config.js';
import { verifyDashboardToken } from '../../src/lib/dashboard-token.js';

vi.mock('../../src/lib/prisma.js', () => ({
  prisma: {
    profile: { update: vi.fn() },
    agentReferral: { findMany: vi.fn() },
    diagnosisEvent: { findMany: vi.fn() },
    crop: { findMany: vi.fn() },
  },
}));

vi.mock('../../src/services/agent-referral.js', () => ({
  getOrCreateReferralCode: vi.fn(),
  buildAgentReferralLink: vi.fn(),
}));

const { prisma } = await import('../../src/lib/prisma.js');
const { getOrCreateReferralCode, buildAgentReferralLink } = await import('../../src/services/agent-referral.js');
const { getAgentDashboard, buildAgentDashboardUrl } = await import('../../src/services/agent-dashboard.js');

const profileUpdate = prisma.profile.update as unknown as ReturnType<typeof vi.fn>;
const agentReferralFindMany = prisma.agentReferral.findMany as unknown as ReturnType<typeof vi.fn>;
const diagnosisFindMany = prisma.diagnosisEvent.findMany as unknown as ReturnType<typeof vi.fn>;
const cropFindMany = prisma.crop.findMany as unknown as ReturnType<typeof vi.fn>;

const TEST_ENV = {
  DATABASE_URL: 'postgresql://localhost/test',
  WHATSAPP_TOKEN: 'test_wa_token',
  WHATSAPP_VERIFY_TOKEN: 'my_verify_token',
  WHATSAPP_PHONE_NUMBER_ID: '999888777',
  CLAUDE_API_KEY: 'sk-ant-test',
  ADMIN_API_KEY: 'admin_secret_key',
  WHATSAPP_APP_SECRET: 'test_app_secret',
  PUBLIC_APP_URL: 'https://agrigui.example',
};

const originalEnv = { ...process.env };

beforeEach(() => {
  resetConfigCache();
  process.env = { ...originalEnv, ...TEST_ENV };
  vi.clearAllMocks();
  (getOrCreateReferralCode as ReturnType<typeof vi.fn>).mockResolvedValue('ABC123');
  (buildAgentReferralLink as ReturnType<typeof vi.fn>).mockReturnValue('https://wa.me/224623098676?text=REF');
});

afterEach(() => {
  process.env = { ...originalEnv };
  resetConfigCache();
});

function farmerRow(referredProfileId = 'prof_f1', overrides: Record<string, unknown> = {}) {
  return {
    createdAt: new Date('2026-06-01T00:00:00Z'),
    referredProfileId,
    referredProfile: {
      displayName: 'Moussa',
      onboardingState: 'ACTIVE',
      region: { name: 'Kindia' },
      userCrops: [{ crop: { name: 'banane' } }, { crop: { name: 'mangue' } }],
      account: { phoneNumber: '224623098676' },
      conversations: [{ updatedAt: new Date('2026-06-20T00:00:00Z') }],
    },
    ...overrides,
  };
}

// Under the display cap the display set IS the full referral set, so both
// agentReferral queries (hydrated display list + id-only count/trend scan) return
// the same rows; the id-only reader only touches `referredProfileId`, present on
// each row. Use mockReferrals() when the display list is capped below the total.
function mockDisplayRows(rows: unknown[]) {
  agentReferralFindMany.mockResolvedValue(rows);
}

// Capped case: distinct returns for the display query (hydrated, ≤100) and the
// id-only scan (all referred ids).
function mockReferrals(display: unknown[], allIds: string[]) {
  agentReferralFindMany
    .mockResolvedValueOnce(display)
    .mockResolvedValueOnce(allIds.map((id) => ({ referredProfileId: id })));
}

describe('getAgentDashboard', () => {
  it('returns an empty dashboard and skips diagnosis queries when no referrals', async () => {
    mockDisplayRows([]);

    const data = await getAgentDashboard('prof_agent', 'Aminata');

    expect(data.agentName).toBe('Aminata');
    expect(data.totalReferred).toBe(0);
    expect(data.farmers).toEqual([]);
    expect(data.topCrops).toEqual([]);
    expect(data.referralLink).toBe('https://wa.me/224623098676?text=REF');
    expect(agentReferralFindMany).toHaveBeenCalledTimes(2); // hydrated display + id-only scan
    expect(diagnosisFindMany).not.toHaveBeenCalled(); // no referred ids → no diagnosis query
  });

  it('maps referred farmers and masks the phone to last-4', async () => {
    mockDisplayRows([farmerRow('prof_f1')]);
    diagnosisFindMany.mockResolvedValue([{ profileId: 'prof_f1' }]); // 1 distinct farmer < threshold

    const data = await getAgentDashboard('prof_agent', 'Aminata');

    expect(data.totalReferred).toBe(1);
    expect(data.farmers).toHaveLength(1);
    const f = data.farmers[0];
    expect(f.displayName).toBe('Moussa');
    expect(f.phoneLast4).toBe('8676');
    expect(f.region).toBe('Kindia');
    expect(f.crops).toEqual(['banane', 'mangue']);
    expect(f.onboardingState).toBe('ACTIVE');
    expect(f.lastActiveAt).toBe('2026-06-20T00:00:00.000Z');
    expect(f.referredAt).toBe('2026-06-01T00:00:00.000Z');
  });

  it('suppresses top crops when fewer than 3 distinct farmers have tagged diagnoses', async () => {
    mockDisplayRows([farmerRow('prof_f1'), farmerRow('prof_f2')]);
    // 2 distinct farmers < 3, regardless of how many crop pairs they produce
    diagnosisFindMany.mockResolvedValue([
      { cropId: 'c_riz', profileId: 'prof_f1' },
      { cropId: 'c_riz', profileId: 'prof_f2' },
    ]);

    const data = await getAgentDashboard('prof_agent', 'Aminata');

    expect(data.topCrops).toBeNull();
    expect(cropFindMany).not.toHaveBeenCalled();
  });

  it('ranks crops by distinct reporting farmers when the cohort clears the gate', async () => {
    mockDisplayRows([farmerRow('prof_f1'), farmerRow('prof_f2'), farmerRow('prof_f3')]);
    diagnosisFindMany.mockResolvedValue([
      { cropId: 'c_riz', profileId: 'prof_f1' },
      { cropId: 'c_riz', profileId: 'prof_f2' },
      { cropId: 'c_riz', profileId: 'prof_f3' },
      { cropId: 'c_mais', profileId: 'prof_f1' },
      { cropId: 'c_mais', profileId: 'prof_f2' },
    ]);
    cropFindMany.mockResolvedValue([
      { id: 'c_riz', name: 'riz' },
      { id: 'c_mais', name: 'maïs' },
    ]);

    const data = await getAgentDashboard('prof_agent', 'Aminata');

    // counts are DISTINCT farmers per crop, not raw diagnosis volume
    expect(data.topCrops).toEqual([
      { crop: 'riz', count: 3 },
      { crop: 'maïs', count: 2 },
    ]);
    // scoped to the full referred id list, only tagged diagnoses, distinct (crop, farmer)
    expect(diagnosisFindMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          profileId: { in: ['prof_f1', 'prof_f2', 'prof_f3'] },
          cropId: { not: null },
        }),
        distinct: ['cropId', 'profileId'],
      }),
    );
  });

  it('drops single-farmer crops but keeps crops backed by >= 2 distinct farmers', async () => {
    mockDisplayRows([farmerRow('prof_f1'), farmerRow('prof_f2'), farmerRow('prof_f3')]);
    diagnosisFindMany.mockResolvedValue([
      { cropId: 'c_riz', profileId: 'prof_f1' },
      { cropId: 'c_riz', profileId: 'prof_f2' },
      { cropId: 'c_oignon', profileId: 'prof_f3' }, // single farmer → de-anonymizing, dropped
    ]);
    cropFindMany.mockResolvedValue([{ id: 'c_riz', name: 'riz' }]);

    const data = await getAgentDashboard('prof_agent', 'Aminata');

    expect(data.topCrops).toEqual([{ crop: 'riz', count: 2 }]);
    // only the surviving crop id is looked up
    expect(cropFindMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: { in: ['c_riz'] } } }),
    );
  });

  it('suppresses entirely when the cohort clears the gate but every crop has a single farmer', async () => {
    mockDisplayRows([farmerRow('prof_f1'), farmerRow('prof_f2'), farmerRow('prof_f3')]);
    diagnosisFindMany.mockResolvedValue([
      { cropId: 'c_riz', profileId: 'prof_f1' },
      { cropId: 'c_mais', profileId: 'prof_f2' },
      { cropId: 'c_oignon', profileId: 'prof_f3' },
    ]);

    const data = await getAgentDashboard('prof_agent', 'Aminata');

    expect(data.topCrops).toBeNull(); // 3 farmers, 3 different crops → nothing safe to show
    expect(cropFindMany).not.toHaveBeenCalled();
  });

  it('returns an empty (not suppressed) top-crops list when farmers have no recent diagnoses', async () => {
    mockDisplayRows([farmerRow('prof_f1'), farmerRow('prof_f2'), farmerRow('prof_f3')]);
    diagnosisFindMany.mockResolvedValue([]); // referred farmers exist, but no tagged diagnoses in window

    const data = await getAgentDashboard('prof_agent', 'Aminata');

    expect(data.topCrops).toEqual([]); // neutral "no diagnoses yet" state, NOT null suppression
    expect(cropFindMany).not.toHaveBeenCalled();
  });

  it('caps the displayed farmer list at 100 while count + trends use the full id list', async () => {
    const display = Array.from({ length: 100 }, (_, i) => farmerRow('prof_f' + i));
    const allIds = Array.from({ length: 150 }, (_, i) => 'prof_f' + i);
    mockReferrals(display, allIds);
    diagnosisFindMany.mockResolvedValue([]); // no diagnoses → keeps the test focused

    const data = await getAgentDashboard('prof_agent', 'Aminata');

    expect(data.farmers).toHaveLength(100); // display stays capped at 100
    expect(data.totalReferred).toBe(150); // count comes from the id-only scan
    // trend scope is the full 150 referred ids, not the capped display list
    expect(diagnosisFindMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: expect.objectContaining({ profileId: { in: allIds } }) }),
    );
  });
});

describe('buildAgentDashboardUrl', () => {
  it('bumps tokenVersion and signs a magic-link bound to the new version', async () => {
    profileUpdate.mockResolvedValue({ tokenVersion: 3 });

    const url = await buildAgentDashboardUrl('prof_agent');

    expect(profileUpdate).toHaveBeenCalledWith({
      where: { id: 'prof_agent' },
      data: { tokenVersion: { increment: 1 } },
      select: { tokenVersion: true },
    });
    expect(url.startsWith('https://agrigui.example/agent?token=')).toBe(true);
    const token = decodeURIComponent(url.split('token=')[1]);
    expect(verifyDashboardToken(token)).toEqual({ profileId: 'prof_agent', tokenVersion: 3 });
  });
});
