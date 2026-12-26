import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('../../src/lib/prisma.js', () => ({
  prisma: {
    phoneAccount: { findUnique: vi.fn(), update: vi.fn() },
    profile: { findFirst: vi.fn(), count: vi.fn(), update: vi.fn() },
  },
}));

import { prisma } from '../../src/lib/prisma.js';
import { resolveActiveProfile } from '../../src/services/profile.js';

const mockPrisma = vi.mocked(prisma);

function mockAccountWithActiveProfile(displayName: string | null): void {
  mockPrisma.phoneAccount.findUnique.mockResolvedValueOnce({
    id: 'acct_1',
    phoneNumber: '221771234567',
    countryId: 'SN',
    activeProfile: {
      id: 'prof_2',
      accountId: 'acct_1',
      displayName,
      onboardingState: 'ACTIVE',
      createdAt: new Date('2026-10-01'),
      region: null,
      userCrops: [],
    },
  } as never);
}

describe('resolveActiveProfile: WhatsApp contact name', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('fills the name of the phone\'s first profile', async () => {
    mockAccountWithActiveProfile(null);
    mockPrisma.profile.count.mockResolvedValueOnce(0);

    const profile = await resolveActiveProfile('221771234567', 'Moussa');

    expect(mockPrisma.profile.update).toHaveBeenCalledWith({ where: { id: 'prof_2' }, data: { displayName: 'Moussa' } });
    expect(profile.displayName).toBe('Moussa');
  });

  it('never copies the phone owner\'s name onto an added profile', async () => {
    mockAccountWithActiveProfile(null);
    mockPrisma.profile.count.mockResolvedValueOnce(1); // an older profile exists

    const profile = await resolveActiveProfile('221771234567', 'Moussa');

    expect(mockPrisma.profile.update).not.toHaveBeenCalled();
    expect(profile.displayName).toBeNull();
  });

  it('never overwrites a name already set, without an extra query', async () => {
    mockAccountWithActiveProfile('Fatou');

    await resolveActiveProfile('221771234567', 'Moussa');

    expect(mockPrisma.profile.count).not.toHaveBeenCalled();
    expect(mockPrisma.profile.update).not.toHaveBeenCalled();
  });
});
