import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  getOrCreateReferralCode,
  buildAgentReferralLink,
  extractReferralCode,
  attributeReferral,
  countReferrals,
} from '../../src/services/agent-referral.js';

vi.mock('../../src/lib/prisma.js', () => ({
  prisma: {
    profile: { findUnique: vi.fn(), update: vi.fn() },
    agentReferral: { create: vi.fn(), count: vi.fn() },
  },
}));

const { prisma } = await import('../../src/lib/prisma.js');
const profileFindUnique = prisma.profile.findUnique as unknown as ReturnType<typeof vi.fn>;
const profileUpdate = prisma.profile.update as unknown as ReturnType<typeof vi.fn>;
const agentReferralCreate = prisma.agentReferral.create as unknown as ReturnType<typeof vi.fn>;
const agentReferralCount = prisma.agentReferral.count as unknown as ReturnType<typeof vi.fn>;

beforeEach(() => {
  vi.clearAllMocks();
});

describe('getOrCreateReferralCode', () => {
  it('returns the existing code without minting a new one', async () => {
    profileFindUnique.mockResolvedValue({ referralCode: 'ABC123' });

    const code = await getOrCreateReferralCode('prof_agent');

    expect(code).toBe('ABC123');
    expect(profileUpdate).not.toHaveBeenCalled();
  });

  it('mints and persists a code when none exists', async () => {
    profileFindUnique.mockResolvedValue({ referralCode: null });
    profileUpdate.mockResolvedValue({});

    const code = await getOrCreateReferralCode('prof_agent');

    expect(code).toMatch(/^[A-Z0-9]{6}$/);
    expect(profileUpdate).toHaveBeenCalledWith({
      where: { id: 'prof_agent' },
      data: { referralCode: code },
    });
  });
});

describe('extractReferralCode', () => {
  it('pulls a REF-XXXX code out of the greeting text', () => {
    expect(extractReferralCode('Bonjour, je viens de la part d\'un agent (REF-ABC123)')).toBe('ABC123');
  });

  it('is case-insensitive and uppercases the result', () => {
    expect(extractReferralCode('ref-xy12ab')).toBe('XY12AB');
  });

  it('returns null when there is no code', () => {
    expect(extractReferralCode('Bonjour')).toBeNull();
    expect(extractReferralCode(null)).toBeNull();
    expect(extractReferralCode(undefined)).toBeNull();
  });
});

describe('buildAgentReferralLink', () => {
  it('builds a wa.me link to the business number embedding the code', () => {
    const link = buildAgentReferralLink('ABC123');
    expect(link).toContain('https://wa.me/224623098676?text=');
    expect(decodeURIComponent(link)).toContain('REF-ABC123');
  });
});

describe('attributeReferral', () => {
  it('creates an AgentReferral when the code resolves to an agent', async () => {
    profileFindUnique.mockResolvedValue({ id: 'prof_agent', role: 'agent' });
    agentReferralCreate.mockResolvedValue({});

    await attributeReferral('prof_farmer', 'ABC123');

    expect(agentReferralCreate).toHaveBeenCalledWith({
      data: { agentProfileId: 'prof_agent', referredProfileId: 'prof_farmer' },
    });
  });

  it('does nothing when the code is null', async () => {
    await attributeReferral('prof_farmer', null);
    expect(profileFindUnique).not.toHaveBeenCalled();
    expect(agentReferralCreate).not.toHaveBeenCalled();
  });

  it('does nothing when the code resolves to a non-agent', async () => {
    profileFindUnique.mockResolvedValue({ id: 'prof_x', role: 'farmer' });

    await attributeReferral('prof_farmer', 'ABC123');

    expect(agentReferralCreate).not.toHaveBeenCalled();
  });

  it('does not let a profile refer itself', async () => {
    profileFindUnique.mockResolvedValue({ id: 'prof_farmer', role: 'agent' });

    await attributeReferral('prof_farmer', 'ABC123');

    expect(agentReferralCreate).not.toHaveBeenCalled();
  });

  it('swallows a duplicate-attribution unique clash', async () => {
    profileFindUnique.mockResolvedValue({ id: 'prof_agent', role: 'agent' });
    agentReferralCreate.mockRejectedValue(new Error('Unique constraint failed'));

    await expect(attributeReferral('prof_farmer', 'ABC123')).resolves.toBeUndefined();
  });
});

describe('countReferrals', () => {
  it('returns the agent referral count', async () => {
    agentReferralCount.mockResolvedValue(4);
    expect(await countReferrals('prof_agent')).toBe(4);
  });
});
