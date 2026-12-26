import { describe, it, expect, vi, beforeEach } from 'vitest';

const tx = {
  phoneAccount: { findUnique: vi.fn(), updateMany: vi.fn(), delete: vi.fn() },
  profile: { deleteMany: vi.fn() },
  conversation: { findMany: vi.fn(), deleteMany: vi.fn() },
  message: { deleteMany: vi.fn() },
  diagnosisEvent: { deleteMany: vi.fn() },
  priceAlert: { deleteMany: vi.fn() },
  referral: { deleteMany: vi.fn() },
  agentReferral: { deleteMany: vi.fn() },
  userCrop: { deleteMany: vi.fn() },
  failedMessage: { deleteMany: vi.fn() },
  accessRequest: { deleteMany: vi.fn(), updateMany: vi.fn() },
  allowedPhone: { deleteMany: vi.fn(), updateMany: vi.fn() },
  auditLog: { create: vi.fn() },
  $executeRaw: vi.fn(),
};

// The one raw statement in an erasure is the audit scrub: return its SQL text
// and its bound values.
function auditScrub(): { sql: string; values: unknown[] } {
  expect(tx.$executeRaw).toHaveBeenCalledTimes(1);
  const [strings, ...values] = tx.$executeRaw.mock.calls[0] as [TemplateStringsArray, ...unknown[]];
  return { sql: strings.join('?'), values };
}

function expectFreeTextScrubbedForHashedPhone(): void {
  const { sql, values } = auditScrub();
  expect(sql).toContain('UPDATE "AuditLog"');
  for (const key of ['name', 'displayName', 'note', 'reason']) {
    expect(sql).toContain(`- '${key}'`);
  }
  expect(sql).not.toContain('requestId');
  expect(values).toHaveLength(1);
  expect(values[0]).toMatch(/^[a-f0-9]{64}$/);
}

vi.mock('../../src/services/authorization.js', () => ({ clearActiveNumberCache: vi.fn() }));

vi.mock('../../src/lib/prisma.js', () => ({
  prisma: {
    $transaction: (cb: (t: typeof tx) => unknown) => cb(tx),
    phoneAccount: { count: vi.fn() },
    accessRequest: { count: vi.fn() },
    allowedPhone: { count: vi.fn() },
    failedMessage: { count: vi.fn() },
    $queryRaw: vi.fn(),
  },
}));

import { prisma } from '../../src/lib/prisma.js';
import { clearActiveNumberCache } from '../../src/services/authorization.js';
import { eraseProfile, hasDataToReset, resetUserData } from '../../src/services/user-data.js';

describe('resetUserData', () => {
  beforeEach(() => {
    process.env.WHATSAPP_APP_SECRET = 'test-secret';
    vi.clearAllMocks();
    // Default: single-profile account
    tx.phoneAccount.findUnique.mockResolvedValue({ id: 'acct_1', profiles: [{ id: 'prof_1' }] });
    tx.conversation.findMany.mockResolvedValue([{ id: 'c1' }]);
    for (const model of [tx.message, tx.diagnosisEvent, tx.conversation, tx.priceAlert, tx.referral, tx.agentReferral, tx.userCrop, tx.failedMessage, tx.accessRequest, tx.allowedPhone]) {
      model.deleteMany.mockResolvedValue({ count: 1 });
    }
    tx.profile.deleteMany.mockResolvedValue({ count: 1 });
    tx.phoneAccount.delete.mockResolvedValue({});
    tx.auditLog.create.mockResolvedValue({});
  });

  it.each(['soft', 'full'] as const)(
    'removes free text from earlier audit rows on a %s reset, keeping the other keys',
    async (mode) => {
      await resetUserData('224620000001', mode);

      expectFreeTextScrubbedForHashedPhone();
    },
  );

  it('purges dead-letter rows on every reset (keyed by the hashed phone)', async () => {
    await resetUserData('221771234567', 'soft');
    expect(tx.failedMessage.deleteMany).toHaveBeenCalledTimes(1);
    const where = tx.failedMessage.deleteMany.mock.calls[0][0].where;
    // Stored as a one-way hash, never the raw number.
    expect(where.phoneNumber).toMatch(/^[a-f0-9]{64}$/);
    expect(where.phoneNumber).not.toContain('4567');
  });

  it('forgets the number, so that it is a stranger again', async () => {
    await resetUserData('221771234567', 'full');
    expect(clearActiveNumberCache).toHaveBeenCalledOnce();
  });

  it('soft mode keeps the access grant', async () => {
    await resetUserData('221771234567', 'soft');
    expect(tx.accessRequest.deleteMany).not.toHaveBeenCalled();
    expect(tx.allowedPhone.deleteMany).not.toHaveBeenCalled();
  });

  it('full mode erases access request and allowed phone', async () => {
    await resetUserData('221771234567', 'full');
    expect(tx.accessRequest.deleteMany).toHaveBeenCalledWith({ where: { phoneNumber: '221771234567' } });
    expect(tx.allowedPhone.deleteMany).toHaveBeenCalledWith({ where: { phoneNumber: '221771234567' } });
  });

  it('never writes cleartext PII (displayName) into the audit metadata', async () => {
    await resetUserData('221771234567', 'full');
    const data = tx.auditLog.create.mock.calls[0][0].data;
    expect(data.metadata).not.toHaveProperty('displayName');
    expect(data.targetPhone).toMatch(/^[a-f0-9]{64}$/);
    expect(JSON.stringify(data.metadata)).not.toContain('4567');
  });

  it('erases all profiles on a shared phone (multi-profile)', async () => {
    tx.phoneAccount.findUnique.mockResolvedValue({
      id: 'acct_1',
      profiles: [{ id: 'prof_1' }, { id: 'prof_2' }],
    });

    await resetUserData('221771234567', 'soft');

    // Child deleteMany calls must target every profile on the account
    const diagnosisCall = tx.diagnosisEvent.deleteMany.mock.calls[0][0].where;
    expect(diagnosisCall).toEqual({
      profileId: { in: expect.arrayContaining(['prof_1', 'prof_2']) },
    });

    // profile.deleteMany must target both profile ids
    expect(tx.profile.deleteMany).toHaveBeenCalledWith({
      where: { id: { in: expect.arrayContaining(['prof_1', 'prof_2']) } },
    });
  });
});

describe('hasDataToReset', () => {
  const PHONE = '221771234567';

  function mockCounts(accounts: number, accessRequests: number, allowedPhones: number, failed: number, auditRows: number): void {
    process.env.WHATSAPP_APP_SECRET = 'test-secret';
    vi.mocked(prisma.failedMessage.count).mockResolvedValue(failed);
    vi.mocked(prisma.$queryRaw).mockResolvedValue([{ count: auditRows }]);
    vi.mocked(prisma.phoneAccount.count).mockResolvedValue(accounts);
    vi.mocked(prisma.accessRequest.count).mockResolvedValue(accessRequests);
    vi.mocked(prisma.allowedPhone.count).mockResolvedValue(allowedPhones);
  }

  it.each([
    ['a refused applicant', [0, 1, 0, 0, 0], { soft: false, full: true }],
    ['an approved person who never wrote', [0, 0, 1, 0, 0], { soft: false, full: true }],
    ['a person with an account', [1, 0, 0, 0, 0], { soft: true, full: true }],
    ['a person named only in an undelivered reply', [0, 0, 0, 1, 0], { soft: false, full: true }],
    ['a person named only in the journal', [0, 0, 0, 0, 1], { soft: false, full: true }],
    ['an unknown number', [0, 0, 0, 0, 0], { soft: false, full: false }],
  ] as const)('%s', async (_who, counts, expected) => {
    mockCounts(...counts);

    expect(await hasDataToReset(PHONE, 'soft')).toBe(expected.soft);
    expect(await hasDataToReset(PHONE, 'full')).toBe(expected.full);
  });
});

describe('eraseProfile', () => {
  const PHONE = '221771234567';

  function mockAccount(activeProfileId: string, profileIds: string[]): void {
    tx.phoneAccount.findUnique.mockResolvedValueOnce({
      id: 'acct_1',
      activeProfileId,
      profiles: profileIds.map((id) => ({ id })),
    });
  }

  beforeEach(() => {
    process.env.WHATSAPP_APP_SECRET = 'test-secret';
    vi.clearAllMocks();
    tx.conversation.findMany.mockResolvedValue([{ id: 'c2' }]);
    for (const model of [tx.message, tx.diagnosisEvent, tx.conversation, tx.priceAlert, tx.referral, tx.agentReferral, tx.userCrop, tx.failedMessage, tx.accessRequest, tx.allowedPhone, tx.profile]) {
      model.deleteMany.mockResolvedValue({ count: 1 });
    }
    tx.accessRequest.updateMany.mockResolvedValue({ count: 1 });
  });

  it('erases only that profile\'s rows and keeps the phone\'s access', async () => {
    mockAccount('prof_2', ['prof_1', 'prof_2', 'prof_3']);

    expect(await eraseProfile(PHONE, 'prof_2')).toBe('profile');

    expect(tx.diagnosisEvent.deleteMany).toHaveBeenCalledWith({ where: { profileId: { in: ['prof_2'] } } });
    expect(tx.profile.deleteMany).toHaveBeenCalledWith({ where: { id: { in: ['prof_2'] } } });
    expect(tx.phoneAccount.delete).not.toHaveBeenCalled();
    expect(tx.allowedPhone.deleteMany).not.toHaveBeenCalled();
    expect(tx.accessRequest.deleteMany).not.toHaveBeenCalled();
  });

  it('locks the phone\'s account row first, so concurrent erasures see each other', async () => {
    mockAccount('prof_2', ['prof_1', 'prof_2']);

    await eraseProfile(PHONE, 'prof_2');

    // A no-op write takes the row lock before the profiles are read.
    expect(tx.phoneAccount.updateMany).toHaveBeenCalledWith({ where: { phoneNumber: PHONE }, data: { updatedAt: expect.any(Date) } });
    expect(tx.phoneAccount.updateMany.mock.invocationCallOrder[0]).toBeLessThan(tx.phoneAccount.findUnique.mock.invocationCallOrder[0]);
  });

  it('purges the phone\'s dead-letter rows, which can\'t be attributed to one person', async () => {
    mockAccount('prof_2', ['prof_1', 'prof_2']);

    await eraseProfile(PHONE, 'prof_2');

    expect(tx.failedMessage.deleteMany.mock.calls[0][0].where.phoneNumber).toMatch(/^[a-f0-9]{64}$/);
  });

  it('clears the person\'s details from the access request that seeded the profile', async () => {
    mockAccount('prof_2', ['prof_1', 'prof_2']);

    await eraseProfile(PHONE, 'prof_2');

    expect(tx.accessRequest.updateMany).toHaveBeenCalledWith({
      where: { OR: [{ linkedProfileId: 'prof_2' }, { phoneNumber: PHONE, linkedProfileId: null }] },
      data: { displayName: null, name: null, regionName: null, crops: null, adminNote: null },
    });
  });

  it.each(['prof_1', 'prof_2'])('clears the note on the phone\'s access with %s, whoever it names', async (profileId) => {
    mockAccount('prof_1', ['prof_1', 'prof_2']);
    tx.accessRequest.updateMany.mockResolvedValue({ count: 0 });

    await eraseProfile(PHONE, profileId);

    expect(tx.allowedPhone.updateMany).toHaveBeenCalledWith({ where: { phoneNumber: PHONE }, data: { note: null } });
  });

  it('removes free text from earlier audit rows when one profile is erased', async () => {
    mockAccount('prof_2', ['prof_1', 'prof_2']);

    await eraseProfile(PHONE, 'prof_2');

    expectFreeTextScrubbedForHashedPhone();
  });

  it('leaves the audit log alone when nothing is erased', async () => {
    mockAccount('prof_1', ['prof_1', 'prof_2']);

    await eraseProfile(PHONE, 'prof_other');

    expect(tx.$executeRaw).not.toHaveBeenCalled();
  });

  it('audits with counts only — no name, no cleartext phone', async () => {
    mockAccount('prof_2', ['prof_1', 'prof_2']);

    await eraseProfile(PHONE, 'prof_2');

    const data = tx.auditLog.create.mock.calls[0][0].data;
    expect(data.action).toBe('profile_erased');
    expect(data.targetPhone).toMatch(/^[a-f0-9]{64}$/);
    expect(Object.values(data.metadata).every((v) => typeof v === 'number')).toBe(true);
    expect(JSON.stringify(data)).not.toContain('4567');
  });

  it('refuses a profile that is not on this phone', async () => {
    mockAccount('prof_1', ['prof_1', 'prof_2']);

    expect(await eraseProfile(PHONE, 'prof_other')).toBe('none');

    expect(tx.profile.deleteMany).not.toHaveBeenCalled();
    expect(tx.auditLog.create).not.toHaveBeenCalled();
  });

  it('answers none when the phone is already erased', async () => {
    tx.phoneAccount.findUnique.mockResolvedValueOnce(null);

    expect(await eraseProfile(PHONE, 'prof_1')).toBe('none');
    expect(tx.profile.deleteMany).not.toHaveBeenCalled();
  });

  it('erases the whole phone, access included, when it is the last profile', async () => {
    mockAccount('prof_1', ['prof_1']);
    tx.phoneAccount.findUnique.mockResolvedValueOnce({ id: 'acct_1', profiles: [{ id: 'prof_1' }] });

    expect(await eraseProfile(PHONE, 'prof_1')).toBe('phone');
    expect(clearActiveNumberCache).toHaveBeenCalledOnce();

    expect(tx.phoneAccount.delete).toHaveBeenCalledWith({ where: { id: 'acct_1' } });
    expect(tx.allowedPhone.deleteMany).toHaveBeenCalledWith({ where: { phoneNumber: PHONE } });
    expect(tx.auditLog.create.mock.calls[0][0].data.action).toBe('user_reset_full');
  });
});
