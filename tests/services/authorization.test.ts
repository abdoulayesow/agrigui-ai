import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

vi.mock('../../src/lib/prisma.js', () => ({
  prisma: {
    allowedPhone: {
      findUnique: vi.fn(),
      findMany: vi.fn(),
    },
  },
}));

import { prisma } from '../../src/lib/prisma.js';
import { MAX_APPLICANT_SLOTS_PER_DAY, MAX_SLOTS_PER_APPLICANT_PER_DAY } from '../../src/lib/constants.js';
import {
  clearActiveNumberCache,
  isPhoneAuthorized,
  keepAuthorizedPhones,
  mayUseDatabase,
  resetStrangerSlots,
} from '../../src/services/authorization.js';

const mockPrisma = vi.mocked(prisma);

describe('isPhoneAuthorized', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('returns true for an active allowed phone', async () => {
    mockPrisma.allowedPhone.findUnique.mockResolvedValueOnce({ isActive: true } as never);

    const result = await isPhoneAuthorized('221771234567');
    expect(result).toBe(true);
    expect(mockPrisma.allowedPhone.findUnique).toHaveBeenCalledWith({
      where: { phoneNumber: '221771234567' },
      select: { isActive: true },
    });
  });

  it('returns false for a deactivated phone', async () => {
    mockPrisma.allowedPhone.findUnique.mockResolvedValueOnce({ isActive: false } as never);

    const result = await isPhoneAuthorized('221771234567');
    expect(result).toBe(false);
  });

  it('returns false for an unknown phone', async () => {
    mockPrisma.allowedPhone.findUnique.mockResolvedValueOnce(null as never);

    const result = await isPhoneAuthorized('999999999999');
    expect(result).toBe(false);
  });
});

describe('mayUseDatabase', () => {
  const KNOWN = '221771234567';
  const STRANGER = '221779999999';
  const MIDNIGHT = new Date('2026-03-02T00:00:00Z');
  const SLOT_MS = 5 * 60 * 1000;

  const goToSlot = (slot: number) => vi.setSystemTime(MIDNIGHT.getTime() + slot * SLOT_MS);

  // Uses up every slot strangers share, with as many numbers as that takes.
  async function useAllSharedSlots(): Promise<void> {
    for (let slot = 0; slot < MAX_APPLICANT_SLOTS_PER_DAY; slot++) {
      goToSlot(slot);
      expect(await mayUseDatabase(`2217700000${String(slot).padStart(2, '0')}`)).toBe(true);
    }
    goToSlot(MAX_APPLICANT_SLOTS_PER_DAY);
  }

  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(MIDNIGHT);
    vi.resetAllMocks();
    clearActiveNumberCache();
    resetStrangerSlots();
    mockPrisma.allowedPhone.findMany.mockResolvedValue([{ phoneNumber: KNOWN }] as never);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('reads the list of numbers once, not once per message', async () => {
    for (let i = 0; i < 5; i++) {
      await mayUseDatabase(KNOWN);
      await mayUseDatabase(STRANGER);
    }
    expect(mockPrisma.allowedPhone.findMany).toHaveBeenCalledTimes(1);
    expect(mockPrisma.allowedPhone.findMany).toHaveBeenCalledWith(expect.objectContaining({ where: { isActive: true } }));
    expect(mockPrisma.allowedPhone.findUnique).not.toHaveBeenCalled();
  });

  it('counts a conversation inside one time slot once', async () => {
    for (let i = 0; i < 20; i++) expect(await mayUseDatabase(STRANGER)).toBe(true);
    goToSlot(1);
    expect(await mayUseDatabase(STRANGER)).toBe(true);
  });

  it('refuses a stranger who used their slots, until the next day', async () => {
    for (let slot = 0; slot < MAX_SLOTS_PER_APPLICANT_PER_DAY; slot++) {
      goToSlot(slot);
      expect(await mayUseDatabase(STRANGER)).toBe(true);
    }
    goToSlot(MAX_SLOTS_PER_APPLICANT_PER_DAY);
    expect(await mayUseDatabase(STRANGER)).toBe(false);
    expect(await mayUseDatabase('221778888888')).toBe(true);

    vi.setSystemTime(MIDNIGHT.getTime() + 24 * 60 * 60 * 1000);
    expect(await mayUseDatabase(STRANGER)).toBe(true);
  });

  it('caps all strangers together, and never a number with access', async () => {
    await useAllSharedSlots();

    expect(await mayUseDatabase(STRANGER)).toBe(false);
    expect(await mayUseDatabase(KNOWN)).toBe(true);
  });

  it('lets many applicants write in the same slot', async () => {
    for (let i = 0; i < 100; i++) {
      expect(await mayUseDatabase(`2217700001${String(i).padStart(2, '0')}`)).toBe(true);
    }
    goToSlot(1);
    expect(await mayUseDatabase(STRANGER)).toBe(true);
  });

  it('knows a new number at once when the cache is cleared', async () => {
    await useAllSharedSlots();
    expect(await mayUseDatabase(STRANGER)).toBe(false);

    mockPrisma.allowedPhone.findMany.mockResolvedValue([{ phoneNumber: STRANGER }] as never);
    clearActiveNumberCache();

    expect(await mayUseDatabase(STRANGER)).toBe(true);
  });

  it('turns nobody away when the list cannot be loaded', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    await useAllSharedSlots();
    clearActiveNumberCache();
    mockPrisma.allowedPhone.findMany.mockRejectedValue(new Error('database unavailable'));

    expect(await mayUseDatabase(KNOWN)).toBe(true);
  });
});

describe('keepAuthorizedPhones', () => {
  const rows = [{ phone: '+221 77 100 00 01' }, { phone: '221771000002' }];

  beforeEach(() => {
    vi.resetAllMocks();
  });

  it('keeps the rows whose phone has access, whatever the number format', async () => {
    mockPrisma.allowedPhone.findMany.mockResolvedValue([{ phoneNumber: '221771000001' }] as never);

    expect(await keepAuthorizedPhones(rows, (row) => row.phone)).toEqual([rows[0]]);
    expect(mockPrisma.allowedPhone.findMany).toHaveBeenCalledWith({
      where: { phoneNumber: { in: ['221771000001', '221771000002'] }, isActive: true },
      select: { phoneNumber: true },
    });
  });

  it('makes no query when there is nothing to send', async () => {
    expect(await keepAuthorizedPhones([], () => '')).toEqual([]);
    expect(mockPrisma.allowedPhone.findMany).not.toHaveBeenCalled();
  });
});
