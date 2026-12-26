import { Hono } from 'hono';
import { z } from 'zod';
import { requireAdminKey } from '../lib/admin-auth.js';
import { isPrismaNotFound } from '../lib/error-handler.js';
import { redactPhoneNumber, hashPhoneForStorage, normalizePhone } from '../lib/format.js';
import { prisma } from '../lib/prisma.js';
import { clearPartnerKeyCache, generatePartnerKey, hashPartnerKey } from '../services/partner-auth.js';
import { clearActiveNumberCache } from '../services/authorization.js';
import { hasDataToReset, resetUserData } from '../services/user-data.js';
import { sendMessage } from '../services/whatsapp.js';
import { getUsageMetrics } from '../services/metrics.js';

const admin = new Hono();

admin.use('*', requireAdminKey);

// --- Partner Registration (Story 8.1) ---

const registerPartnerSchema = z.object({
  supplierId: z.string().min(1),
});

admin.onError((err, c) => {
  if (err instanceof SyntaxError) return c.json({ error: 'Invalid JSON' }, 400);
  console.error('[admin] Request failed:', err);
  return c.text('Internal Server Error', 500);
});

admin.post('/partners', async (c) => {
  const body = await c.req.json();
  const parsed = registerPartnerSchema.safeParse(body);

  if (!parsed.success) {
    return c.json({ error: 'Invalid request', details: parsed.error.issues }, 400);
  }

  const { supplierId } = parsed.data;

  const supplier = await prisma.supplier.findUnique({ where: { id: supplierId } });
  if (!supplier) {
    return c.json({ error: 'Supplier not found' }, 404);
  }

  const existing = await prisma.partner.findUnique({ where: { supplierId } });
  if (existing) {
    return c.json({ error: 'Partner already registered for this supplier' }, 409);
  }

  const plaintextKey = generatePartnerKey();

  const partner = await prisma.partner.create({
    data: { supplierId, apiKey: hashPartnerKey(plaintextKey) },
  });
  clearPartnerKeyCache();

  return c.json({
    id: partner.id,
    supplierId: partner.supplierId,
    apiKey: plaintextKey,
    isActive: partner.isActive,
    createdAt: partner.createdAt,
  }, 201);
});

// --- Referral Report (Story 8.2) ---

const referralQuerySchema = z.object({
  from: z.coerce.date().optional(),
  to: z.coerce.date().optional(),
});

admin.get('/referrals/:supplierId', async (c) => {
  const { supplierId } = c.req.param();
  const query = referralQuerySchema.safeParse(c.req.query());

  if (!query.success) {
    return c.json({ error: 'Invalid query parameters' }, 400);
  }

  const supplier = await prisma.supplier.findUnique({
    where: { id: supplierId },
    include: { partner: true, region: { select: { name: true } } },
  });

  if (!supplier) {
    return c.json({ error: 'Supplier not found' }, 404);
  }

  const dateFilter: Record<string, Date> = {};
  if (query.data.from) dateFilter.gte = query.data.from;
  if (query.data.to) dateFilter.lte = query.data.to;

  const referrals = await prisma.referral.findMany({
    where: {
      supplierId,
      ...(Object.keys(dateFilter).length > 0 ? { createdAt: dateFilter } : {}),
    },
    include: {
      crop: { select: { name: true } },
    },
    orderBy: { createdAt: 'desc' },
  });

  const totalReferrals = referrals.length;
  const uniqueUsers = new Set(referrals.map((r) => r.profileId)).size;
  const cropBreakdown: Record<string, number> = {};

  for (const referral of referrals) {
    const cropName = referral.crop?.name ?? 'non spécifié';
    cropBreakdown[cropName] = (cropBreakdown[cropName] ?? 0) + 1;
  }

  return c.json({
    supplierId,
    supplierName: supplier.name,
    region: supplier.region?.name ?? supplier.regionId,
    isPartner: !!supplier.partner,
    totalReferrals,
    uniqueUsers,
    cropBreakdown,
    period: {
      from: query.data.from?.toISOString() ?? null,
      to: query.data.to?.toISOString() ?? null,
    },
  });
});

// --- Market Price Entry (Story 5.1) ---

const createMarketPriceSchema = z.object({
  countryCode: z.enum(['SN', 'GN', 'CI']),
  region: z.string().min(1),
  cropName: z.string().min(1),
  pricePerKg: z.number().int().positive(),
  source: z.string().optional(),
  recordedAt: z.coerce.date().optional(),
});

const marketPriceQuerySchema = z.object({
  countryCode: z.enum(['SN', 'GN', 'CI']).optional(),
  region: z.string().optional(),
  limit: z.coerce.number().int().positive().default(20),
});

admin.post('/market-prices', async (c) => {
  const body = await c.req.json();
  const parsed = createMarketPriceSchema.safeParse(body);

  if (!parsed.success) {
    return c.json({ error: 'Invalid request', details: parsed.error.issues }, 400);
  }

  const { countryCode, region, cropName, pricePerKg, source, recordedAt } = parsed.data;

  const regionRecord = await prisma.region.findFirst({
    where: { name: { equals: region, mode: 'insensitive' }, countryId: countryCode },
  });
  if (!regionRecord) {
    return c.json({ error: 'Region not found' }, 404);
  }

  const cropRecord = await prisma.crop.findFirst({
    where: { name: { equals: cropName, mode: 'insensitive' } },
  });
  if (!cropRecord) {
    return c.json({ error: 'Crop not found' }, 404);
  }

  const created = await prisma.marketPrice.create({
    data: {
      cropId: cropRecord.id,
      regionId: regionRecord.id,
      pricePerKg,
      source: source ?? null,
      recordedAt: recordedAt ?? new Date(),
    },
  });

  return c.json({
    ...created,
    cropName: cropRecord.name,
    regionName: regionRecord.name,
  }, 201);
});

// --- Batch Market Price Update (Story 5.3) ---

const batchMarketPriceSchema = z.array(
  z.object({
    countryCode: z.enum(['SN', 'GN', 'CI']),
    region: z.string().min(1),
    cropName: z.string().min(1),
    pricePerKg: z.number().int().positive(),
    source: z.string().optional(),
  }),
).min(1).max(50);

admin.put('/market-prices', async (c) => {
  const body = await c.req.json();
  const parsed = batchMarketPriceSchema.safeParse(body);

  if (!parsed.success) {
    return c.json({ error: 'Invalid request', details: parsed.error.issues }, 400);
  }

  const items = parsed.data;
  const results: Array<{ cropName: string; regionName: string; pricePerKg: number; status: string }> = [];

  // Pre-fetch all regions and crops (2 queries instead of N+1)
  const allRegions = await prisma.region.findMany({
    select: { id: true, name: true, countryId: true },
  });
  const allCrops = await prisma.crop.findMany({
    select: { id: true, name: true },
  });

  const regionMap = new Map(
    allRegions.map((r) => [`${r.name.toLowerCase()}:${r.countryId}`, r]),
  );
  const cropMap = new Map(
    allCrops.map((c) => [c.name.toLowerCase(), c]),
  );

  for (const item of items) {
    const regionRecord = regionMap.get(`${item.region.toLowerCase()}:${item.countryCode}`);
    if (!regionRecord) {
      results.push({ cropName: item.cropName, regionName: item.region, pricePerKg: item.pricePerKg, status: 'region_not_found' });
      continue;
    }

    const cropRecord = cropMap.get(item.cropName.toLowerCase());
    if (!cropRecord) {
      results.push({ cropName: item.cropName, regionName: item.region, pricePerKg: item.pricePerKg, status: 'crop_not_found' });
      continue;
    }

    await prisma.marketPrice.create({
      data: {
        cropId: cropRecord.id,
        regionId: regionRecord.id,
        pricePerKg: item.pricePerKg,
        source: item.source ?? null,
        recordedAt: new Date(),
      },
    });

    results.push({ cropName: cropRecord.name, regionName: regionRecord.name, pricePerKg: item.pricePerKg, status: 'created' });
  }

  const created = results.filter((r) => r.status === 'created').length;
  const failed = results.length - created;

  return c.json({ total: results.length, created, failed, results }, created > 0 ? 200 : 400);
});

admin.get('/market-prices', async (c) => {
  const query = marketPriceQuerySchema.safeParse(c.req.query());

  if (!query.success) {
    return c.json({ error: 'Invalid query parameters' }, 400);
  }

  const { countryCode, region, limit } = query.data;

  const prices = await prisma.marketPrice.findMany({
    where: {
      ...(countryCode || region
        ? {
          region: {
            ...(countryCode ? { countryId: countryCode } : {}),
            ...(region ? { name: { equals: region, mode: 'insensitive' } } : {}),
          },
        }
        : {}),
    },
    orderBy: { recordedAt: 'desc' },
    take: limit,
    include: {
      crop: { select: { name: true } },
      region: { select: { name: true, countryId: true } },
    },
  });

  return c.json(prices);
});

// --- Feedback Stats (Story 7.4) ---

admin.get('/feedback-stats', async (c) => {
  const total = await prisma.diagnosisEvent.count();
  const withFeedback = await prisma.diagnosisEvent.count({
    where: { feedbackResult: { not: null } },
  });

  const grouped = await prisma.diagnosisEvent.groupBy({
    by: ['feedbackResult'],
    _count: { feedbackResult: true },
    where: { feedbackResult: { not: null } },
  });

  const breakdown: Record<string, number> = {};
  for (const g of grouped) {
    if (g.feedbackResult) {
      breakdown[g.feedbackResult] = g._count.feedbackResult;
    }
  }

  const responseRate = total > 0 ? Math.round((withFeedback / total) * 100) : 0;

  return c.json({
    totalDiagnoses: total,
    totalWithFeedback: withFeedback,
    responseRate,
    breakdown,
  });
});

// --- Usage Metrics (observability) ---

admin.get('/metrics', async (c) => {
  const metrics = await getUsageMetrics();
  return c.json(metrics);
});

// --- Allowed Phones (Story 9.1) ---

const addAllowedPhoneSchema = z.union([
  z.object({
    phoneNumber: z.string().min(1),
    note: z.string().optional(),
  }),
  z.array(z.object({
    phoneNumber: z.string().min(1),
    note: z.string().optional(),
  })).min(1).max(100),
]);

admin.post('/allowed-phones', async (c) => {
  const body = await c.req.json();
  const parsed = addAllowedPhoneSchema.safeParse(body);

  if (!parsed.success) {
    return c.json({ error: 'Invalid request', details: parsed.error.issues }, 400);
  }

  const items = Array.isArray(parsed.data) ? parsed.data : [parsed.data];
  const results: Array<{ phoneNumber: string; status: string }> = [];

  for (const item of items) {
    const phoneNumber = normalizePhone(item.phoneNumber);

    const existing = await prisma.allowedPhone.findUnique({ where: { phoneNumber } });
    if (existing) {
      if (!existing.isActive) {
        await prisma.allowedPhone.update({
          where: { phoneNumber },
          data: { isActive: true, note: item.note ?? existing.note },
        });
        results.push({ phoneNumber, status: 'reactivated' });
      } else {
        results.push({ phoneNumber, status: 'already_exists' });
      }
    } else {
      await prisma.allowedPhone.create({
        data: { phoneNumber, note: item.note },
      });
      results.push({ phoneNumber, status: 'created' });
    }
    // Inside the loop: if a later number fails, this one already has access.
    clearActiveNumberCache();
  }

  // Audit log for each added/reactivated phone (fire-and-forget, don't block response)
  await Promise.all(
    results
      .filter((r) => r.status === 'created' || r.status === 'reactivated')
      .map((r) =>
        prisma.auditLog.create({
          data: {
            action: r.status === 'created' ? 'phone_added' : 'phone_reactivated',
            targetPhone: hashPhoneForStorage(r.phoneNumber),
            metadata: { note: items.find((i) => normalizePhone(i.phoneNumber) === r.phoneNumber)?.note ?? null },
          },
        }).catch(() => { console.warn(`[admin] Audit log failed for ${redactPhoneNumber(r.phoneNumber)}`); }),
      ),
  );

  return c.json({ total: results.length, results }, 201);
});

const allowedPhoneQuerySchema = z.object({
  active: z.enum(['true', 'false']).optional(),
  search: z.string().max(100).optional(),
  limit: z.coerce.number().int().positive().default(50),
  offset: z.coerce.number().int().min(0).default(0),
});

admin.get('/allowed-phones', async (c) => {
  const query = allowedPhoneQuerySchema.safeParse(c.req.query());

  if (!query.success) {
    return c.json({ error: 'Invalid query parameters' }, 400);
  }

  const { active, search, limit, offset } = query.data;

  const where: Record<string, unknown> = {};
  if (active !== undefined) {
    where.isActive = active === 'true';
  }
  if (search) {
    where.OR = [
      { phoneNumber: { contains: search, mode: 'insensitive' } },
      { note: { contains: search, mode: 'insensitive' } },
    ];
  }

  const [phones, total] = await Promise.all([
    prisma.allowedPhone.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      take: limit,
      skip: offset,
    }),
    prisma.allowedPhone.count({ where }),
  ]);

  return c.json({ total, phones });
});

admin.delete('/allowed-phones/:phoneNumber', async (c) => {
  const phoneNumber = normalizePhone(c.req.param('phoneNumber'));

  const existing = await prisma.allowedPhone.findUnique({ where: { phoneNumber } });
  if (!existing) {
    return c.json({ error: 'Phone number not found' }, 404);
  }

  await prisma.allowedPhone.update({
    where: { phoneNumber },
    data: { isActive: false },
  });
  clearActiveNumberCache();

  await prisma.auditLog.create({
    data: {
      action: 'phone_deactivated',
      targetPhone: hashPhoneForStorage(phoneNumber),
      metadata: { note: existing.note },
    },
  }).catch(() => { console.warn('[admin] Audit log failed for phone_deactivated'); });

  return c.json({ phoneNumber, isActive: false });
});

// --- Access Requests ---

const IN_PROGRESS_STATES = ['WELCOME', 'NAME_ASKED', 'REGION_ASKED', 'CROPS_ASKED', 'ROLE_ASKED'];

const accessRequestQuerySchema = z.object({
  state: z.enum(['WELCOME', 'NAME_ASKED', 'REGION_ASKED', 'CROPS_ASKED', 'ROLE_ASKED', 'PENDING', 'APPROVED', 'DENIED', 'IN_PROGRESS']).optional(),
  limit: z.coerce.number().int().positive().default(50),
  offset: z.coerce.number().int().min(0).default(0),
});

admin.get('/access-requests', async (c) => {
  const query = accessRequestQuerySchema.safeParse(c.req.query());

  if (!query.success) {
    return c.json({ error: 'Invalid query parameters' }, 400);
  }

  const { state, limit, offset } = query.data;
  const where = state === 'IN_PROGRESS'
    ? { state: { in: IN_PROGRESS_STATES } as never }
    : state ? { state: state as never } : {};

  const [requests, total] = await Promise.all([
    prisma.accessRequest.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      take: limit,
      skip: offset,
    }),
    prisma.accessRequest.count({ where }),
  ]);

  return c.json({ total, requests });
});

admin.post('/access-requests/:id/approve', async (c) => {
  const { id } = c.req.param();

  const request = await prisma.accessRequest.findUnique({ where: { id } });
  if (!request) {
    return c.json({ error: 'Access request not found' }, 404);
  }

  if (request.state === 'APPROVED' || request.state === 'DENIED') {
    return c.json({ error: `Impossible — demande déjà ${request.state === 'APPROVED' ? 'approuvée' : 'refusée'}` }, 409);
  }

  await prisma.accessRequest.update({
    where: { id },
    data: { state: 'APPROVED', adminNote: request.adminNote ?? `Approuvé via dashboard (était: ${request.state})` },
  });

  // Create AllowedPhone entry
  const existing = await prisma.allowedPhone.findUnique({
    where: { phoneNumber: request.phoneNumber },
  });
  if (!existing) {
    await prisma.allowedPhone.create({
      data: {
        phoneNumber: request.phoneNumber,
        note: `Approuvé via dashboard — ${request.name ?? request.phoneNumber}`,
      },
    });
  } else if (!existing.isActive) {
    await prisma.allowedPhone.update({
      where: { phoneNumber: request.phoneNumber },
      data: { isActive: true },
    });
  }
  clearActiveNumberCache();

  // Notify user via WhatsApp
  try {
    await sendMessage(request.phoneNumber, {
      type: 'text',
      text: {
        body: 'Bonne nouvelle ! Votre demande d\'accès à Agri\'Gui AI a été approuvée. 🎉\n\nEnvoyez un message pour commencer !',
      },
    });
  } catch {
    console.warn(`[admin] Failed to notify ${redactPhoneNumber(request.phoneNumber)} of approval`);
  }

  await prisma.auditLog.create({
    data: {
      action: 'request_approved',
      targetPhone: hashPhoneForStorage(request.phoneNumber),
      metadata: { requestId: id },
    },
  }).catch(() => { console.warn('[admin] Audit log failed for request_approved'); });

  return c.json({ id, state: 'APPROVED', phoneNumber: request.phoneNumber });
});

const denyRequestSchema = z.object({
  reason: z.string().max(500).optional(),
}).optional();

admin.post('/access-requests/:id/deny', async (c) => {
  const { id } = c.req.param();

  const request = await prisma.accessRequest.findUnique({ where: { id } });
  if (!request) {
    return c.json({ error: 'Access request not found' }, 404);
  }

  if (request.state === 'DENIED' || request.state === 'APPROVED') {
    return c.json({ error: `Cannot deny — already ${request.state.toLowerCase()}` }, 409);
  }

  let reason: string | undefined;
  try {
    const body = await c.req.json();
    const parsed = (denyRequestSchema as z.ZodType).safeParse(body);
    if (parsed.success && parsed.data?.reason) {
      reason = parsed.data.reason;
    }
  } catch {
    // No body or invalid JSON — proceed without reason
  }

  await prisma.accessRequest.update({
    where: { id },
    data: {
      state: 'DENIED',
      ...(reason ? { adminNote: reason } : {}),
    },
  });

  // Notify user via WhatsApp
  try {
    const denyMessage = reason
      ? `Nous sommes désolés, votre demande d'accès n'a pas été approuvée.\n\nMotif : ${reason}\n\nVous pouvez nous recontacter ultérieurement.`
      : 'Nous sommes désolés, votre demande d\'accès n\'a pas été approuvée pour le moment. Vous pouvez nous recontacter ultérieurement.';
    await sendMessage(request.phoneNumber, {
      type: 'text',
      text: { body: denyMessage },
    });
  } catch {
    console.warn(`[admin] Failed to notify ${redactPhoneNumber(request.phoneNumber)} of denial`);
  }

  await prisma.auditLog.create({
    data: {
      action: 'request_denied',
      targetPhone: hashPhoneForStorage(request.phoneNumber),
      metadata: { requestId: id, reason: reason ?? null },
    },
  }).catch(() => { console.warn('[admin] Audit log failed for request_denied'); });

  return c.json({ id, state: 'DENIED', phoneNumber: request.phoneNumber });
});

// Update an access request (edit fields)
const updateAccessRequestSchema = z.object({
  name: z.string().max(100).optional(),
  regionName: z.string().max(100).optional(),
  crops: z.string().max(500).optional(),
  role: z.enum(['farmer', 'supplier', 'agent']).optional(),
  adminNote: z.string().max(500).optional(),
  countryId: z.enum(['SN', 'GN', 'CI']).optional(),
});

admin.patch('/access-requests/:id', async (c) => {
  const { id } = c.req.param();

  const request = await prisma.accessRequest.findUnique({ where: { id } });
  if (!request) {
    return c.json({ error: 'Access request not found' }, 404);
  }

  const body = await c.req.json();
  const parsed = updateAccessRequestSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: 'Invalid request', details: parsed.error.issues }, 400);
  }

  const updated = await prisma.accessRequest.update({
    where: { id },
    data: parsed.data,
  });

  return c.json(updated);
});

// Delete an access request
admin.delete('/access-requests/:id', async (c) => {
  const { id } = c.req.param();

  const request = await prisma.accessRequest.findUnique({ where: { id } });
  if (!request) {
    return c.json({ error: 'Access request not found' }, 404);
  }

  await prisma.accessRequest.delete({ where: { id } });

  return c.json({ id, deleted: true });
});

// Create an access request manually (admin-initiated)
const createAccessRequestSchema = z.object({
  phoneNumber: z.string().regex(/^\d{9,15}$/, 'Numéro invalide — 9 à 15 chiffres requis'),
  name: z.string().max(100).optional(),
});

admin.post('/access-requests', async (c) => {
  const body = await c.req.json();
  const parsed = createAccessRequestSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: 'Invalid request', details: parsed.error.issues }, 400);
  }

  const phoneNumber = normalizePhone(parsed.data.phoneNumber);

  // Check for existing non-terminal request
  const existing = await prisma.accessRequest.findFirst({
    where: {
      phoneNumber,
      state: { notIn: ['APPROVED', 'DENIED'] },
    },
  });
  if (existing) {
    return c.json({ error: 'Une demande active existe deja pour ce numero' }, 409);
  }

  const request = await prisma.accessRequest.create({
    data: {
      phoneNumber,
      name: parsed.data.name ?? null,
      displayName: parsed.data.name ?? null,
      state: 'PENDING',
    },
  });

  return c.json(request, 201);
});

// --- User Detail (Story 9.5) ---

// Pick which profile of a shared phone to act on: an explicit ?profileId= only
// if owned by the account (reject a foreign id rather than leaking another
// profile), else the active profile, else the first. Single-sourced so the
// detail and messages endpoints agree.
type ProfileSelection = { kind: 'ok'; id: string } | { kind: 'foreign' } | { kind: 'empty' };
function selectProfileId(
  profiles: { id: string }[],
  activeProfileId: string | null,
  requestedId: string | undefined,
): ProfileSelection {
  if (requestedId && !profiles.some((p) => p.id === requestedId)) return { kind: 'foreign' };
  const id = requestedId ?? activeProfileId ?? profiles[0]?.id;
  return id ? { kind: 'ok', id } : { kind: 'empty' };
}

admin.get('/users/:phoneNumber', async (c) => {
  const phoneNumber = normalizePhone(c.req.param('phoneNumber'));

  const account = await prisma.phoneAccount.findUnique({
    where: { phoneNumber },
    include: {
      country: { select: { id: true, name: true } },
      profiles: {
        orderBy: { createdAt: 'asc' },
        include: {
          region: { select: { name: true } },
          userCrops: { include: { crop: { select: { name: true } } } },
          conversations: { select: { updatedAt: true, _count: { select: { messages: true } } } },
        },
      },
    },
  });

  if (!account) {
    return c.json({ error: 'User not found' }, 404);
  }

  const selected = selectProfileId(account.profiles, account.activeProfileId, c.req.query('profileId'));
  if (selected.kind === 'foreign') {
    return c.json({ error: 'Profile not found' }, 404);
  }
  if (selected.kind === 'empty') {
    return c.json({ error: 'User not found' }, 404);
  }
  const profile = account.profiles.find((p) => p.id === selected.id)!;

  const totalMessages = profile.conversations.reduce(
    (sum, conv) => sum + conv._count.messages, 0
  );

  // Steady-state messaging updates the conversation, not the profile, so use the
  // most recent conversation activity as "last active" (falling back to profile).
  const lastConversationAt = profile.conversations.reduce<Date | null>(
    (latest, conv) => (latest && latest > conv.updatedAt ? latest : conv.updatedAt),
    null,
  );

  return c.json({
    phoneNumber: account.phoneNumber,
    displayName: profile.displayName,
    role: profile.role,
    onboardingState: profile.onboardingState,
    countryId: account.countryId,
    countryName: account.country?.name ?? account.countryId,
    regionName: profile.region?.name ?? null,
    crops: profile.userCrops.map((uc) => uc.crop.name),
    totalMessages,
    lastActive: lastConversationAt ?? profile.updatedAt,
    createdAt: profile.createdAt,
    // Multi-profile switcher metadata (a shared phone may hold several people).
    profileId: profile.id,
    profiles: account.profiles.map((p) => ({
      id: p.id,
      displayName: p.displayName,
      isActive: p.id === account.activeProfileId,
    })),
  });
});

admin.get('/users/:phoneNumber/messages', async (c) => {
  const phoneNumber = normalizePhone(c.req.param('phoneNumber'));

  const account = await prisma.phoneAccount.findUnique({
    where: { phoneNumber },
    select: { activeProfileId: true, profiles: { select: { id: true } } },
  });

  if (!account) {
    return c.json({ error: 'User not found' }, 404);
  }

  const selected = selectProfileId(account.profiles, account.activeProfileId, c.req.query('profileId'));
  if (selected.kind === 'foreign') {
    return c.json({ error: 'Profile not found' }, 404);
  }
  if (selected.kind === 'empty') {
    return c.json({ messages: [] });
  }

  const messages = await prisma.message.findMany({
    where: { conversation: { profileId: selected.id } },
    orderBy: { createdAt: 'desc' },
    take: 5,
    select: { role: true, content: true, createdAt: true },
  });

  return c.json({ messages: messages.reverse() });
});

// ── User Reset (Story 9.13) ──

const resetUserSchema = z.object({
  mode: z.enum(['soft', 'full']),
});

admin.post('/users/:phoneNumber/reset', async (c) => {
  const phoneNumber = normalizePhone(c.req.param('phoneNumber'));
  const body = await c.req.json();
  const parsed = resetUserSchema.safeParse(body);

  if (!parsed.success) {
    return c.json({ error: 'Invalid request', details: parsed.error.issues }, 400);
  }

  const { mode } = parsed.data;

  // "Delete account" erases the whole phone (all profiles on it).
  if (!(await hasDataToReset(phoneNumber, mode))) {
    return c.json({ error: 'User not found' }, 404);
  }

  try {
    const counts = await resetUserData(phoneNumber, mode);
    console.warn(`[admin] User reset (${mode}): phone=${redactPhoneNumber(phoneNumber)} counts=${JSON.stringify(counts)}`);
    return c.json({ success: true, phoneNumber, mode, counts });
  } catch (err: unknown) {
    if (isPrismaNotFound(err)) {
      return c.json({ error: 'User already deleted' }, 404);
    }
    throw err;
  }
});

// resetUserData() extracted to src/services/user-data.ts for reuse by WhatsApp deletion flow

const updatePhoneNoteSchema = z.object({
  note: z.string().max(500),
});

admin.patch('/allowed-phones/:phoneNumber', async (c) => {
  const phoneNumber = normalizePhone(c.req.param('phoneNumber'));
  const body = await c.req.json();
  const parsed = updatePhoneNoteSchema.safeParse(body);

  if (!parsed.success) {
    return c.json({ error: 'Invalid request', details: parsed.error.issues }, 400);
  }

  const existing = await prisma.allowedPhone.findUnique({ where: { phoneNumber } });
  if (!existing) {
    return c.json({ error: 'Phone number not found' }, 404);
  }

  const updated = await prisma.allowedPhone.update({
    where: { phoneNumber },
    data: { note: parsed.data.note },
  });

  await prisma.auditLog.create({
    data: {
      action: 'phone_updated',
      targetPhone: hashPhoneForStorage(phoneNumber),
      metadata: { note: parsed.data.note },
    },
  }).catch(() => { console.warn('[admin] Audit log failed for phone_updated'); });

  return c.json(updated);
});

// --- Audit Logs (Story 9.10) ---

const AUDIT_ACTIONS = [
  'phone_added', 'phone_reactivated', 'phone_deactivated', 'phone_updated',
  'request_approved', 'request_denied', 'user_reset_soft', 'user_reset_full',
] as const;

const datePattern = /^\d{4}-\d{2}-\d{2}$/;

const auditLogQuerySchema = z.object({
  action: z.enum(AUDIT_ACTIONS).optional(),
  startDate: z.string().regex(datePattern, 'Expected YYYY-MM-DD').optional(),
  endDate: z.string().regex(datePattern, 'Expected YYYY-MM-DD').optional(),
  limit: z.coerce.number().int().positive().max(200).default(100),
  offset: z.coerce.number().int().min(0).default(0),
});

admin.get('/audit-logs', async (c) => {
  const parsed = auditLogQuerySchema.safeParse(c.req.query());
  if (!parsed.success) {
    return c.json({ error: 'Invalid query', details: parsed.error.issues }, 400);
  }

  const { action, startDate, endDate, limit, offset } = parsed.data;

  const where: Record<string, unknown> = {};
  if (action) where.action = action;
  if (startDate || endDate) {
    where.createdAt = {
      ...(startDate ? { gte: new Date(startDate) } : {}),
      ...(endDate ? { lte: new Date(endDate + 'T23:59:59.999Z') } : {}),
    };
  }

  const [logs, total] = await Promise.all([
    prisma.auditLog.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      take: limit,
      skip: offset,
    }),
    prisma.auditLog.count({ where }),
  ]);

  return c.json({ logs, total, limit, offset });
});

export { admin };
