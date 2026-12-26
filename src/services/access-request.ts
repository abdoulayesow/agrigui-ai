import { prisma } from '../lib/prisma.js';
import { getConfig } from '../lib/config.js';
import { hashPhoneForStorage, normalizePhone, redactPhoneNumber } from '../lib/format.js';
import { sanitizeUserText } from '../lib/text.js';
import { detectCountryFromPhone, getCountryConfig } from '../lib/country-config.js';
import { clearActiveNumberCache } from './authorization.js';
import { sendMessage } from './whatsapp.js';
import {
  matchRegionName,
  parseCropsFromText,
  parseZoneFromMessage,
  resolveRegionName,
  sendRegionSubList,
  sendZoneList,
} from './onboarding.js';
import { attachAccountAndProfile } from './profile.js';
import { extractReferralCode, attributeReferral } from './agent-referral.js';
import type { WebhookMessage } from '../types/whatsapp.js';
import type { CountryCode } from '../types/domain.js';
import type { AccessRequest, OnboardingState, UserRole } from '@prisma/client';

// --- Button ID helpers ---

export function isAccessRequestButton(buttonId: string): boolean {
  return buttonId.startsWith('ar_approve_') || buttonId.startsWith('ar_deny_');
}

// --- Unauthorized user flow ---

export async function handleUnauthorizedMessage(
  phoneNumber: string,
  displayName: string | undefined,
  message: WebhookMessage,
): Promise<void> {
  // Find active (non-terminal) request for this phone
  const existing = await prisma.accessRequest.findFirst({
    where: {
      phoneNumber,
      state: { notIn: ['APPROVED', 'DENIED'] },
    },
    orderBy: { createdAt: 'desc' },
  });

  if (existing?.state === 'PENDING') {
    await sendMessage(phoneNumber, {
      type: 'text',
      text: { body: 'Votre demande d\'acces est en cours de traitement. Vous recevrez une notification des qu\'elle sera examinee.' },
    });
    return;
  }

  if (existing) {
    await handleFlowStep(existing, message);
    return;
  }

  // No active request — start new flow (also covers previously denied users).
  // Capture an agent referral code (Story 1.5) from the wa.me pre-filled greeting,
  // which arrives as this first inbound message.
  const referredByCode = extractReferralCode(message.type === 'text' ? message.text?.body : undefined);
  const request = await prisma.accessRequest.create({
    data: {
      phoneNumber,
      displayName: displayName ?? null,
      state: 'WELCOME',
      referredByCode,
    },
  });

  await sendWelcomeMessage(phoneNumber);
  // If the user sent a text that looks like they want access, skip straight to welcome buttons
  // Otherwise the welcome message with buttons is sufficient
  console.warn(`[access-request] New request ${request.id} for phone=...${phoneNumber.slice(-4)}`);
}

// --- Flow step handler ---

async function handleFlowStep(
  request: AccessRequest,
  message: WebhookMessage,
): Promise<void> {

  switch (request.state) {
  case 'WELCOME':
    await handleWelcomeResponse(request, message);
    break;
  case 'NAME_ASKED':
    await handleNameResponse(request, message);
    break;
  case 'REGION_ASKED':
    await handleRegionResponse(request, message);
    break;
  case 'CROPS_ASKED':
    await handleCropsResponse(request, message);
    break;
  case 'ROLE_ASKED':
    await handleRoleResponse(request, message);
    break;
  default:
    // Unexpected state — re-send welcome
    await sendWelcomeMessage(request.phoneNumber);
    break;
  }
}

// --- Welcome ---

async function sendWelcomeMessage(phoneNumber: string): Promise<void> {
  await sendMessage(phoneNumber, {
    type: 'interactive',
    interactive: {
      type: 'button',
      body: {
        text: 'Bienvenue ! Agri\'Gui AI est un conseiller agricole intelligent sur WhatsApp pour les agriculteurs d\'Afrique de l\'Ouest.\n\nCe service est actuellement sur invitation. Vous pouvez demander l\'acces ci-dessous.',
      },
      action: {
        buttons: [
          { type: 'reply', reply: { id: 'ar_request_access', title: 'Demander l\'acces' } },
          { type: 'reply', reply: { id: 'ar_learn_more', title: 'En savoir plus' } },
        ],
      },
    },
  });
}

async function handleWelcomeResponse(
  request: AccessRequest,
  message: WebhookMessage,
): Promise<void> {
  const buttonId = message.interactive?.button_reply?.id;

  if (buttonId === 'ar_learn_more') {
    await sendMessage(request.phoneNumber, {
      type: 'text',
      text: {
        body: 'Agri\'Gui AI vous offre :\n\n🌾 Conseils agricoles personnalises par region\n📸 Diagnostic de maladies par photo\n💰 Prix du marche indicatifs\n🏪 Localisation de fournisseurs d\'intrants\n🎙️ Support vocal en francais\n\nLe service est gratuit et fonctionne directement sur WhatsApp.',
      },
    });
    // Re-offer the access button
    await sendMessage(request.phoneNumber, {
      type: 'interactive',
      interactive: {
        type: 'button',
        body: { text: 'Souhaitez-vous demander l\'acces ?' },
        action: {
          buttons: [
            { type: 'reply', reply: { id: 'ar_request_access', title: 'Demander l\'acces' } },
          ],
        },
      },
    });
    return;
  }

  if (buttonId === 'ar_request_access' || isTextIntent(message, ['acces', 'demander', 'oui', 'yes'])) {
    await prisma.accessRequest.update({
      where: { id: request.id },
      data: { state: 'NAME_ASKED' },
    });
    await sendMessage(request.phoneNumber, {
      type: 'text',
      text: { body: 'Quel est votre nom complet ?' },
    });
    return;
  }

  // Unexpected input — re-send welcome
  await sendWelcomeMessage(request.phoneNumber);
}

// --- Name ---

async function handleNameResponse(
  request: AccessRequest,
  message: WebhookMessage,
): Promise<void> {
  const raw = extractText(message);
  const text = raw ? sanitizeUserText(raw, 100) : '';
  if (text.length < 2) {
    await sendMessage(request.phoneNumber, {
      type: 'text',
      text: { body: 'Veuillez entrer votre nom complet.' },
    });
    return;
  }

  await prisma.accessRequest.update({
    where: { id: request.id },
    data: { name: text, state: 'REGION_ASKED' },
  });

  // Detect country and send region selection
  const countryCode = detectCountryFromPhone(request.phoneNumber);
  if (countryCode) {
    await prisma.accessRequest.update({
      where: { id: request.id },
      data: { countryId: countryCode },
    });
    await sendRegionPrompt(request.phoneNumber, countryCode);
  } else {
    // Unknown prefix — ask for country first
    await sendCountryPrompt(request.phoneNumber);
  }
}

// --- Country (for unknown prefixes) ---

async function sendCountryPrompt(phoneNumber: string): Promise<void> {
  await sendMessage(phoneNumber, {
    type: 'interactive',
    interactive: {
      type: 'button',
      body: { text: 'Dans quel pays etes-vous ?' },
      action: {
        buttons: [
          { type: 'reply', reply: { id: 'ar_country_SN', title: 'Senegal' } },
          { type: 'reply', reply: { id: 'ar_country_GN', title: 'Guinee' } },
          { type: 'reply', reply: { id: 'ar_country_CI', title: 'Cote d\'Ivoire' } },
        ],
      },
    },
  });
}

// --- Region ---

async function sendRegionPrompt(phoneNumber: string, countryCode: CountryCode): Promise<void> {
  const { nameFr } = getCountryConfig(countryCode);
  await sendZoneList(
    phoneNumber,
    countryCode,
    `Dans quelle zone de ${nameFr} etes-vous ?\n\nVous pouvez aussi taper le nom de votre region.`,
  );
}

async function handleRegionResponse(
  request: AccessRequest,
  message: WebhookMessage,
): Promise<void> {
  // Handle country button for unknown prefix flow
  const buttonId = message.interactive?.button_reply?.id;
  if (buttonId?.startsWith('ar_country_')) {
    const countryCode = buttonId.replace('ar_country_', '') as CountryCode;
    if (countryCode === 'SN' || countryCode === 'GN' || countryCode === 'CI') {
      await prisma.accessRequest.update({
        where: { id: request.id },
        data: { countryId: countryCode },
      });
      await sendRegionPrompt(request.phoneNumber, countryCode);
      return;
    }
  }

  // A list reply (id is client-supplied) or typed text, matched against the
  // country's regions with the same accent-insensitive matcher onboarding uses.
  const countryCode = (request.countryId as CountryCode | null) ?? detectCountryFromPhone(request.phoneNumber);
  const zoneId = countryCode && parseZoneFromMessage(message, countryCode);
  if (zoneId) {
    // Someone correcting their region may type it next: read that as a region, not a crop.
    if (request.state !== 'REGION_ASKED') {
      await prisma.accessRequest.update({ where: { id: request.id }, data: { state: 'REGION_ASKED' } });
    }
    await sendRegionSubList(request.phoneNumber, zoneId, countryCode);
    return;
  }
  // Lists sent before the zone step used an "ar_region_" prefix.
  const candidate = message.interactive?.list_reply?.id.replace(/^ar_region_/, '') ?? extractText(message);
  const regionName = countryCode && candidate ? matchRegionName(candidate, countryCode) : null;
  if (regionName) {
    await prisma.accessRequest.update({
      where: { id: request.id },
      data: { regionName, state: 'CROPS_ASKED' },
    });
    await sendCropsPrompt(request.phoneNumber, regionName);
    return;
  }

  // Unrecognized — re-prompt
  if (countryCode) {
    await sendMessage(request.phoneNumber, {
      type: 'text',
      text: { body: 'Region non reconnue. Veuillez choisir dans la liste ou taper le nom exact de votre region.' },
    });
    await sendRegionPrompt(request.phoneNumber, countryCode);
  } else {
    await sendCountryPrompt(request.phoneNumber);
  }
}

// --- Crops ---

async function sendCropsPrompt(phoneNumber: string, regionName: string): Promise<void> {
  await sendMessage(phoneNumber, {
    type: 'text',
    text: { body: `Region : ${regionName} ✓\n\nQuelles sont vos cultures principales ?\n(Ex : riz, arachide, mil)` },
  });
}

async function handleCropsResponse(
  request: AccessRequest,
  message: WebhookMessage,
): Promise<void> {
  // Only the zone and region lists are lists: the person is correcting their region.
  if (message.interactive?.list_reply) {
    await handleRegionResponse(request, message);
    return;
  }

  const raw = extractText(message);
  const text = raw ? sanitizeUserText(raw, 120) : '';
  if (text.length < 2) {
    await sendMessage(request.phoneNumber, {
      type: 'text',
      text: { body: 'Veuillez indiquer vos cultures principales (ex : riz, arachide, mil).' },
    });
    return;
  }

  await prisma.accessRequest.update({
    where: { id: request.id },
    data: { crops: text, state: 'ROLE_ASKED' },
  });

  await sendMessage(request.phoneNumber, {
    type: 'interactive',
    interactive: {
      type: 'button',
      body: { text: 'Quel est votre role ?' },
      action: {
        buttons: [
          { type: 'reply', reply: { id: 'ar_role_farmer', title: 'Agriculteur' } },
          { type: 'reply', reply: { id: 'ar_role_supplier', title: 'Fournisseur' } },
          { type: 'reply', reply: { id: 'ar_role_agent', title: 'Agent agricole' } },
        ],
      },
    },
  });
}

// --- Role ---

async function handleRoleResponse(
  request: AccessRequest,
  message: WebhookMessage,
): Promise<void> {
  const buttonId = message.interactive?.button_reply?.id;
  const roleMap: Record<string, string> = {
    ar_role_farmer: 'Agriculteur',
    ar_role_supplier: 'Fournisseur',
    ar_role_agent: 'Agent agricole',
  };

  const role = buttonId ? roleMap[buttonId] : undefined;
  if (!role) {
    // Check text fallback
    const text = extractText(message)?.toLowerCase();
    const textRoleMap: Record<string, string> = {
      agriculteur: 'Agriculteur',
      fournisseur: 'Fournisseur',
      agent: 'Agent agricole',
    };
    const textRole = text ? textRoleMap[text] : undefined;
    if (!textRole) {
      await sendMessage(request.phoneNumber, {
        type: 'interactive',
        interactive: {
          type: 'button',
          body: { text: 'Veuillez choisir votre role :' },
          action: {
            buttons: [
              { type: 'reply', reply: { id: 'ar_role_farmer', title: 'Agriculteur' } },
              { type: 'reply', reply: { id: 'ar_role_supplier', title: 'Fournisseur' } },
              { type: 'reply', reply: { id: 'ar_role_agent', title: 'Agent agricole' } },
            ],
          },
        },
      });
      return;
    }
    await finishRequest(request, textRole);
    return;
  }

  await finishRequest(request, role);
}

async function finishRequest(request: AccessRequest, role: string): Promise<void> {
  const countryCode = (request.countryId as CountryCode) ?? detectCountryFromPhone(request.phoneNumber);
  const countryName = countryCode ? getCountryConfig(countryCode).nameFr : 'Inconnu';

  await prisma.accessRequest.update({
    where: { id: request.id },
    data: { role, state: 'PENDING' },
  });

  // Send confirmation to user
  await sendMessage(request.phoneNumber, {
    type: 'text',
    text: {
      body: `Merci ! Votre demande d'acces a ete enregistree.\n\nRecapitulatif :\n👤 Nom : ${request.name}\n🌍 Pays : ${countryName}\n📍 Region : ${request.regionName}\n🌾 Cultures : ${request.crops}\n💼 Role : ${role}\n\nVous recevrez une notification lorsque votre demande sera examinee.`,
    },
  });

  // Notify admin
  await notifyAdmin(request, role, countryName);
  console.warn(`[access-request] Request ${request.id} now PENDING, admin notified`);
}

async function notifyAdmin(request: AccessRequest, role: string, countryName: string): Promise<void> {
  const config = getConfig();
  const adminPhone = config.ADMIN_PHONE;
  if (!adminPhone) {
    console.warn('[access-request] No ADMIN_PHONE configured — skipping admin notification');
    return;
  }

  const notification = `📋 Nouvelle demande d'acces\n👤 Nom : ${request.name}\n📞 Telephone : ${request.phoneNumber}\n🌍 Pays : ${countryName}\n📍 Region : ${request.regionName}\n🌾 Cultures : ${request.crops}\n💼 Role : ${role}`;

  await sendMessage(adminPhone, {
    type: 'text',
    text: { body: notification },
  });

  await sendMessage(adminPhone, {
    type: 'interactive',
    interactive: {
      type: 'button',
      body: { text: `Approuver ou refuser ${request.name} ?` },
      action: {
        buttons: [
          { type: 'reply', reply: { id: `ar_approve_${request.id}`, title: 'Approuver' } },
          { type: 'reply', reply: { id: `ar_deny_${request.id}`, title: 'Refuser' } },
        ],
      },
    },
  });
}

// --- Admin actions (from WhatsApp buttons) ---

export async function handleAdminAccessAction(
  buttonId: string,
  adminPhone: string,
): Promise<void> {
  // Defense-in-depth: this privileged action must only run for the configured
  // admin. Callers are expected to gate already, but never trust the caller.
  const configuredAdmin = getConfig().ADMIN_PHONE;
  if (!configuredAdmin || normalizePhone(adminPhone) !== normalizePhone(configuredAdmin)) {
    console.warn(`[security] handleAdminAccessAction rejected non-admin ${redactPhoneNumber(adminPhone)}`);
    return;
  }

  const isApprove = buttonId.startsWith('ar_approve_');
  const requestId = buttonId.replace(/^ar_(approve|deny)_/, '');

  const request = await prisma.accessRequest.findUnique({
    where: { id: requestId },
  });

  if (!request) {
    await sendMessage(adminPhone, {
      type: 'text',
      text: { body: 'Demande introuvable.' },
    });
    return;
  }

  if (request.state === 'APPROVED' || request.state === 'DENIED') {
    await sendMessage(adminPhone, {
      type: 'text',
      text: { body: `Cette demande a deja ete ${request.state === 'APPROVED' ? 'approuvee' : 'refusee'}.` },
    });
    return;
  }

  if (isApprove) {
    await approveRequest(request, adminPhone);
  } else {
    await denyRequest(request, adminPhone);
  }
}

async function auditDecision(request: AccessRequest, action: 'request_approved' | 'request_denied'): Promise<void> {
  await prisma.auditLog.create({
    data: { action, targetPhone: hashPhoneForStorage(request.phoneNumber), metadata: { requestId: request.id } },
  }).catch(() => { console.warn(`[access-request] Audit log failed for ${action}`); });
}

async function approveRequest(request: AccessRequest, adminPhone: string): Promise<void> {
  // Update request state
  await prisma.accessRequest.update({
    where: { id: request.id },
    data: { state: 'APPROVED' },
  });

  // Create AllowedPhone entry
  const existing = await prisma.allowedPhone.findUnique({
    where: { phoneNumber: request.phoneNumber },
  });
  if (!existing) {
    await prisma.allowedPhone.create({
      data: {
        phoneNumber: request.phoneNumber,
        note: `Approuve via WhatsApp — ${request.name}`,
      },
    });
  } else if (!existing.isActive) {
    await prisma.allowedPhone.update({
      where: { phoneNumber: request.phoneNumber },
      data: { isActive: true, note: `Reactive via WhatsApp — ${request.name}` },
    });
  }
  clearActiveNumberCache();

  await auditDecision(request, 'request_approved');

  // Carry the collected profile (name/region/crops/role) into the user so the
  // approved user is not asked for it again. Best-effort: a failure here just
  // falls back to normal onboarding, so it must never block approval.
  try {
    await seedProfileFromAccessRequest(request);
  } catch (err) {
    console.error(`[access-request] Seeding user from request ${request.id} failed:`, err);
  }

  // Notify user
  await sendMessage(request.phoneNumber, {
    type: 'text',
    text: {
      body: 'Bonne nouvelle ! Votre demande d\'acces a Agri\'Gui AI a ete approuvee. 🎉\n\nEnvoyez un message pour commencer !',
    },
  });

  // Confirm to admin
  await sendMessage(adminPhone, {
    type: 'text',
    text: { body: `✅ ${request.name} (${request.phoneNumber}) a ete approuve.` },
  });

  console.warn(`[access-request] Request ${request.id} APPROVED by admin`);
}

// Map the French role label collected during the access request to a UserRole.
function mapRole(roleLabel: string | null): UserRole {
  switch ((roleLabel ?? '').trim().toLowerCase()) {
  case 'fournisseur':
    return 'supplier';
  case 'agent agricole':
  case 'agent':
    return 'agent';
  default:
    return 'farmer';
  }
}

// Seed the identity (PhoneAccount + default Profile) from an approved
// AccessRequest, mapping the free-text region/crops into structured relations.
// Idempotent via `linkedProfileId`. Lands the profile at ACTIVE when region +
// crops both resolved, otherwise at the earliest still-missing onboarding step.
async function seedProfileFromAccessRequest(request: AccessRequest): Promise<void> {
  if (request.linkedProfileId) return; // already seeded

  const countryCode =
    (request.countryId as CountryCode) ?? detectCountryFromPhone(request.phoneNumber) ?? 'SN';

  const region = request.regionName
    ? await resolveRegionName(request.regionName, countryCode)
    : null;

  const allCrops = await prisma.crop.findMany();
  const matchedCropNames = request.crops
    ? parseCropsFromText(request.crops, allCrops.map((c) => c.name.toLowerCase()))
    : [];
  const cropRecords = allCrops.filter((c) => matchedCropNames.includes(c.name.toLowerCase()));

  const onboardingState: OnboardingState =
    region && cropRecords.length > 0 ? 'ACTIVE' : !region ? 'LOCATION_SET' : 'CROPS_SET';

  // Only seed brand-new phones. An existing account has already onboarded (or is
  // mid-onboarding), so overwriting its profile would lose data (e.g. null out
  // regionId / regress onboardingState). Link the request to the active profile
  // for audit/idempotency and stop.
  const existing = await prisma.phoneAccount.findUnique({
    where: { phoneNumber: request.phoneNumber },
    select: { activeProfileId: true },
  });
  if (existing) {
    await prisma.accessRequest.update({
      where: { id: request.id },
      data: { linkedProfileId: existing.activeProfileId },
    });
    return;
  }

  // Create the PhoneAccount + default Profile. Crops and the request link hang
  // off the Profile.
  const { profile } = await attachAccountAndProfile(prisma, {
    phoneNumber: request.phoneNumber,
    countryId: countryCode,
    displayName: request.name ?? null,
    subLocation: null,
    role: mapRole(request.role),
    language: 'fr',
    onboardingState,
    regionId: region?.id ?? null,
    remindersOptOut: false,
    lastReminderSentAt: null,
    weatherAlertsOptOut: false,
    lastWeatherAlertAt: null,
  });

  if (cropRecords.length > 0) {
    await prisma.userCrop.createMany({
      data: cropRecords.map((c) => ({ profileId: profile.id, cropId: c.id })),
      skipDuplicates: true,
    });
  }

  await prisma.accessRequest.update({
    where: { id: request.id },
    data: { linkedProfileId: profile.id },
  });

  // Story 1.5 — attribute this farmer to the referring agent, if any.
  await attributeReferral(profile.id, request.referredByCode);

  console.warn(
    `[access-request] Seeded profile ${profile.id} from request ${request.id} → ${onboardingState}`,
  );
}

async function denyRequest(request: AccessRequest, adminPhone: string): Promise<void> {
  await prisma.accessRequest.update({
    where: { id: request.id },
    data: { state: 'DENIED' },
  });

  await auditDecision(request, 'request_denied');

  // Notify user
  await sendMessage(request.phoneNumber, {
    type: 'text',
    text: {
      body: 'Nous sommes desoles, votre demande d\'acces n\'a pas ete approuvee pour le moment. Vous pouvez nous recontacter ulterieurement.',
    },
  });

  // Confirm to admin
  await sendMessage(adminPhone, {
    type: 'text',
    text: { body: `❌ ${request.name} (${request.phoneNumber}) a ete refuse.` },
  });

  console.warn(`[access-request] Request ${request.id} DENIED by admin`);
}

// --- Helpers ---

function extractText(message: WebhookMessage): string | undefined {
  if (message.type === 'text' && message.text?.body) {
    return message.text.body.trim();
  }
  if (message.interactive?.button_reply?.title) {
    return message.interactive.button_reply.title.trim();
  }
  if (message.interactive?.list_reply?.title) {
    return message.interactive.list_reply.title.trim();
  }
  return undefined;
}

function isTextIntent(message: WebhookMessage, keywords: string[]): boolean {
  const text = extractText(message)?.toLowerCase();
  if (!text) return false;
  return keywords.some((kw) => text.includes(kw));
}
