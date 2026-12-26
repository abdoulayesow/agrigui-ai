import { prisma } from '../lib/prisma.js';
import { MAX_CONVERSATION_MESSAGES, CONTEXT_EXPIRY_HOURS, MULTI_PHOTO_WINDOW_MS, DEMO_PERSONAS, WHATSAPP_MAX_RETRIES, MAX_PROFILES_PER_ACCOUNT, WHATSAPP_LIST_MAX_ROWS } from '../lib/constants.js';
import { recordOutcome } from '../lib/error-tracker.js';
import { isPrismaNotFound } from '../lib/error-handler.js';
import { redactPhoneNumber, hashPhoneForStorage, normalizePhone } from '../lib/format.js';
import { getConfig } from '../lib/config.js';
import { containsInjectionPattern } from '../lib/prompt-safety.js';
import { isSupportedMessageType } from '../lib/inbound-message.js';
import { detectMarketPriceIntent, detectPriceTrendIntent, detectSupplierIntent, detectCreditIntent, detectInsuranceIntent, detectAgentReferralIntent, detectAgentDashboardIntent, detectResetIntent, detectProfileIntent, detectSwitchProfileIntent, detectAddProfileIntent, extractAddProfileName, detectHelpIntent, detectDemoIntent, detectPriceAlertIntent, detectReminderOptOutIntent, detectWeatherAlertOptOutIntent, detectPriceAlertOptOutIntent, detectStopAllIntent, detectPreferencesIntent, detectDeletionIntent, detectWeatherIntent } from '../lib/intent.js';
import { formatPreferencesSummary } from '../lib/notification-prefs.js';
import type { ProfileIntentType } from '../lib/intent.js';
import { isAccessRequestButton, handleAdminAccessAction } from './access-request.js';
import { resolveActiveProfile, listAccountProfiles, setActiveProfile, createAddedProfile, hasCompletedSetup } from './profile.js';
import type { ActiveProfile } from './profile.js';
import { createPriceAlert, listUserAlerts, cancelAllAlerts } from './price-alert.js';
import { sendMessage } from './whatsapp.js';
import { handleOnboarding, sendLocationPrompt, sendCropPrompt, sendDemoPersonaButtons, applyDemoPersona, resendPendingStep } from './onboarding.js';
import { handleAdvisory, summarizeConversation } from './advisory.js';
import { handlePhotoAnalysis, handleMultiPhotoAnalysis, getRecentPhotoIds } from './photo-analysis.js';
import { handleMarketPrice } from './market-price.js';
import { handlePriceTrend } from './price-trend.js';
import { buildMarketplaceUrl } from './marketplace.js';
import { handleSupplierLookup } from './supplier.js';
import { eraseProfile, resetUserData } from './user-data.js';
import type { ProfileErasure } from './user-data.js';
import { handleWeather } from './weather.js';
import { handleCreditInfo } from './credit.js';
import { handleInsuranceInfo } from './insurance.js';
import { getOrCreateReferralCode, countReferrals, buildAgentReferralLink } from './agent-referral.js';
import { buildAgentDashboardUrl } from './agent-dashboard.js';
import { createDiagnosisEvent, handleFeedbackReply } from './feedback.js';
import { handleVoiceNote } from './voice-transcription.js';
import type { WebhookMessage } from '../types/whatsapp.js';
import type { MessageRole } from '../types/conversation.js';
import { toCountryCode, getCountryConfig } from '../lib/country-config.js';
import type { CountryCode } from '../types/domain.js';

// The active Profile, flattened to flat field names by the resolver (see
// profile.ts). It drives every per-person read in routeMessage.
type ConversationWithMessages = Awaited<ReturnType<typeof getOrCreateConversation>>;

export async function getOrCreateConversation(profileId: string) {
  const existing = await prisma.conversation.findFirst({
    where: { profileId },
    orderBy: { updatedAt: 'desc' },
    include: {
      messages: {
        orderBy: { createdAt: 'desc' },
        take: MAX_CONVERSATION_MESSAGES,
      },
    },
  });

  if (existing) {
    // 24h context expiry — reset stale conversations
    const lastMessage = existing.messages[0];
    if (lastMessage) {
      const hoursSinceLastMessage =
        (Date.now() - new Date(lastMessage.createdAt).getTime()) / (1000 * 60 * 60);
      if (hoursSinceLastMessage >= CONTEXT_EXPIRY_HOURS) {
        const summary = await summarizeConversation(existing.messages);
        await prisma.$transaction([
          prisma.message.deleteMany({ where: { conversationId: existing.id } }),
          prisma.conversation.update({
            where: { id: existing.id },
            data: { state: 'idle', contextSummary: summary },
          }),
        ]);
        return { ...existing, messages: [], state: 'idle' as const, contextSummary: summary };
      }
    }
    return existing;
  }

  return prisma.conversation.create({
    data: {
      profileId,
      state: 'idle',
    },
    include: {
      messages: {
        orderBy: { createdAt: 'desc' },
        take: MAX_CONVERSATION_MESSAGES,
      },
    },
  });
}

export async function addMessage(
  conversationId: string,
  role: MessageRole,
  content: string,
) {
  return prisma.message.create({
    data: {
      conversationId,
      role,
      content,
    },
  });
}

export async function resetConversation(conversationId: string): Promise<void> {
  await prisma.$transaction([
    prisma.message.deleteMany({ where: { conversationId } }),
    prisma.conversation.update({
      where: { id: conversationId },
      data: { state: 'idle', contextSummary: null },
    }),
  ]);
}

async function storeAndReply(
  phoneNumber: string,
  conversationId: string,
  responseText: string,
  // What to persist to history / FailedMessage. Defaults to the sent text, but a
  // caller can pass a redacted version when responseText carries a secret (e.g. a
  // magic-link bearer token) that must never be stored in cleartext.
  storedText: string = responseText,
): Promise<void> {
  let sent = false;
  try {
    await sendMessage(phoneNumber, { type: 'text', text: { body: responseText } });
    recordOutcome(false);
    sent = true;
  } catch (err) {
    console.error(`[conversation] Failed to send message to ...${phoneNumber.slice(-4)}:`, err);
    recordOutcome(true, 'whatsapp');
    await prisma.failedMessage.create({
      data: {
        phoneNumber: hashPhoneForStorage(phoneNumber),
        messageContent: storedText,
        errorType: 'whatsapp_send',
        errorMessage: err instanceof Error ? err.message : String(err),
        attemptCount: 1 + WHATSAPP_MAX_RETRIES,
      },
    }).catch((dbErr: unknown) => {
      console.error('[conversation] Failed to log failed message:', dbErr);
    });
  }
  if (sent) {
    await addMessage(conversationId, 'assistant', storedText);
  }
}

const AGENT_ONLY_MESSAGE = 'Cette fonction est réservée aux agents agricoles. Si vous êtes agent, contactez l\'administrateur pour activer votre compte.';

// Shared agent-role gate for agent-only commands (referral link, dashboard).
// Returns true (and replies with the denial) when the caller is not an agent.
async function denyIfNotAgent(
  role: string,
  phoneNumber: string,
  conversationId: string,
): Promise<boolean> {
  if (role === 'agent') return false;
  await storeAndReply(phoneNumber, conversationId, AGENT_ONLY_MESSAGE);
  return true;
}

// Flips one channel's notification-preference flag on the active profile and
// confirms in French. Centralizes the update + reply boilerplate shared by the
// per-channel opt-out/opt-in toggle branches; the copy stays at each call site
// since it genuinely diverges per channel. (Global STOP is phone-wide: see
// handleAnytimeCommands.)
type NotificationToggleData = {
  remindersOptOut?: boolean;
  weatherAlertsOptOut?: boolean;
  priceAlertsOptOut?: boolean;
};

async function applyNotificationToggle(
  phoneNumber: string,
  conversationId: string,
  profileId: string,
  data: NotificationToggleData,
  message: string,
): Promise<void> {
  await prisma.profile.update({ where: { id: profileId }, data });
  await storeAndReply(phoneNumber, conversationId, message);
}

async function sendConnectAgentButton(
  phoneNumber: string,
  countryCode: CountryCode,
): Promise<void> {
  const config = getCountryConfig(countryCode);
  await sendMessage(phoneNumber, {
    type: 'interactive',
    interactive: {
      type: 'button',
      body: { text: `Pour une assistance sur le terrain, vous pouvez contacter un agent ${config.extensionService}.` },
      action: {
        buttons: [
          { type: 'reply', reply: { id: 'connect_agent', title: `Contacter ${config.extensionService}` } },
        ],
      },
    },
  });
}

async function sendFeedbackButtons(phoneNumber: string, eventId: string): Promise<void> {
  await sendMessage(phoneNumber, {
    type: 'interactive',
    interactive: {
      type: 'button',
      body: { text: 'Ce diagnostic vous a-t-il été utile ?' },
      action: {
        buttons: [
          { type: 'reply', reply: { id: `feedback_oui:${eventId}`, title: 'Oui ✅' } },
          { type: 'reply', reply: { id: `feedback_non:${eventId}`, title: 'Non ❌' } },
          { type: 'reply', reply: { id: `feedback_unsure:${eventId}`, title: 'Pas sûr 🤷' } },
        ],
      },
    },
  });
}

async function handleConnectAgentButton(
  phoneNumber: string,
  conversationId: string,
  countryCode: CountryCode,
  userContent: string,
  regionName?: string,
): Promise<void> {
  const config = getCountryConfig(countryCode);
  const agentInfo = `${config.extensionService} — Service de conseil agricole pour ${config.nameFr}.\n\nRendez-vous au bureau ${config.extensionService} le plus proche de ${regionName ?? 'votre région'} avec les photos de vos cultures pour un diagnostic sur le terrain.`;
  await sendMessage(phoneNumber, { type: 'text', text: { body: agentInfo } });
  await addMessage(conversationId, 'user', userContent);
  await addMessage(conversationId, 'assistant', agentInfo);
}

// Diagnosis feedback buttons: the immediate ones under a diagnosis
// (feedback_*) and the follow-up a week later (followup_*). Since shared-phone
// support the id ends with the diagnosis id (`feedback_oui:<eventId>`); the
// bare legacy ids still work for buttons already sent.
const FEEDBACK_BUTTON_RESULTS: Record<string, string> = {
  feedback_oui: 'oui',
  feedback_non: 'non',
  feedback_unsure: 'pas_sur',
  followup_oui: 'oui',
  followup_non: 'non',
  followup_pas_sur: 'pas_sur',
};

async function handleFeedbackButtonReply(
  profile: ActiveProfile,
  phoneNumber: string,
  conversationId: string,
  btnId: string,
  userContent: string,
  countryCode: CountryCode,
): Promise<boolean> {
  const [prefix, eventId] = btnId.split(':', 2);
  const feedbackResult = FEEDBACK_BUTTON_RESULTS[prefix];
  if (!feedbackResult) return false;
  const { message: responseText, escalateToAgent } = await handleFeedbackReply(profile.id, feedbackResult, {
    conversationId: prefix.startsWith('followup_') ? undefined : conversationId,
    eventRef: eventId ? { eventId, accountId: profile.accountId } : undefined,
  });
  await addMessage(conversationId, 'user', userContent);
  await storeAndReply(phoneNumber, conversationId, responseText);
  if (escalateToAgent) {
    await sendConnectAgentButton(phoneNumber, countryCode);
  }
  return true;
}

// Enter the crop step for an onboarded profile. The current crops stay saved
// until the farmer sends the new list (replaced atomically); "annuler" or an
// answer with no crop in it returns the profile to ACTIVE unchanged.
async function startCropEdit(profile: ActiveProfile, countryCode: CountryCode): Promise<void> {
  await prisma.profile.update({
    where: { id: profile.id },
    data: { onboardingState: 'CROPS_SET' },
  });
  await sendCropPrompt(profile.phoneNumber, profile.region?.name ?? 'votre région', countryCode,
    profile.userCrops.map((uc) => uc.crop.name));
}

async function handleProfileIntent(
  profile: ActiveProfile,
  phoneNumber: string,
  conversationId: string,
  countryCode: CountryCode,
  intentType: ProfileIntentType,
): Promise<void> {
  switch (intentType) {
  case 'view_profile': {
    const region = profile.region?.name ?? 'Non définie';
    const crops = profile.userCrops.map((uc) => uc.crop.name);
    const cropList = crops.length > 0 ? crops.join(', ') : 'Aucune';
    const config = getCountryConfig(countryCode);
    const profileText = `👤 *Votre profil*\n\n📍 Région : ${region}\n🌾 Cultures : ${cropList}\n🌍 Pays : ${config.nameFr}`;
    await sendMessage(phoneNumber, { type: 'text', text: { body: profileText } });
    await addMessage(conversationId, 'user', 'mon profil');
    await addMessage(conversationId, 'assistant', profileText);
    return;
  }
  case 'change_region': {
    await addMessage(conversationId, 'user', 'changer ma région');
    await sendLocationPrompt(profile);
    return;
  }
  case 'change_crops': {
    await addMessage(conversationId, 'user', 'changer mes cultures');
    await startCropEdit(profile, countryCode);
    return;
  }
  case 'change_profile': {
    await sendMessage(phoneNumber, {
      type: 'interactive',
      interactive: {
        type: 'button',
        body: { text: 'Que souhaitez-vous modifier ?' },
        action: {
          buttons: [
            { type: 'reply', reply: { id: 'profile_change_region', title: 'Changer la région' } },
            { type: 'reply', reply: { id: 'profile_change_crops', title: 'Changer les cultures' } },
            { type: 'reply', reply: { id: 'profile_view', title: 'Voir mon profil' } },
          ],
        },
      },
    });
    await addMessage(conversationId, 'user', 'changer mon profil');
    return;
  }
  }
}

async function handleProfileButton(
  profile: ActiveProfile,
  phoneNumber: string,
  conversationId: string,
  countryCode: CountryCode,
  buttonId: string,
): Promise<void> {
  if (buttonId === 'profile_change_region') {
    await addMessage(conversationId, 'user', 'Changer la région');
    await sendLocationPrompt(profile);
  } else if (buttonId === 'profile_change_crops') {
    await addMessage(conversationId, 'user', 'Changer les cultures');
    await startCropEdit(profile, countryCode);
  } else if (buttonId === 'profile_view') {
    await handleProfileIntent(profile, phoneNumber, conversationId, countryCode, 'view_profile');
  }
}

// Interactive-list reply id prefix for picking a profile to switch to.
const PROFILE_SWITCH_PREFIX = 'profile_switch_';
const PROFILE_LIST_TITLE_MAX = 24; // WhatsApp list-row title limit

function profileLabel(profile: { displayName: string | null }, index: number): string {
  const name = profile.displayName?.trim();
  const label = name && name.length > 0 ? name : `Profil ${index + 1}`;
  return label.slice(0, PROFILE_LIST_TITLE_MAX);
}

// "/switch" (or "changer de profil") on a shared phone. Single-profile accounts
// get a hint and no state change (the frictionless invariant); multi-profile
// accounts get an interactive list of the people on the phone.
async function handleSwitchProfileIntent(
  profile: ActiveProfile,
  phoneNumber: string,
  conversationId: string,
): Promise<void> {
  await addMessage(conversationId, 'user', 'changer de profil');
  const profiles = await listAccountProfiles(profile.accountId);

  if (profiles.length <= 1) {
    const hint = 'Vous n\'avez qu\'un seul profil sur ce téléphone. Tapez "ajouter un profil" pour en créer un nouveau (par exemple pour un autre membre de la famille).';
    await sendMessage(phoneNumber, { type: 'text', text: { body: hint } });
    await addMessage(conversationId, 'assistant', hint);
    return;
  }

  // Active profile first. One WhatsApp list holds at most 10 rows, so accounts
  // from before the profile cap show only the oldest others.
  const labelled = profiles.map((p, i) => ({ ...p, label: profileLabel(p, i) }));
  const shown = [...labelled.filter((p) => p.isActive), ...labelled.filter((p) => !p.isActive)]
    .slice(0, WHATSAPP_LIST_MAX_ROWS);

  const promptText = 'Quel profil souhaitez-vous utiliser ?';
  await sendMessage(phoneNumber, {
    type: 'interactive',
    interactive: {
      type: 'list',
      body: { text: promptText },
      action: {
        button: 'Choisir un profil',
        sections: [
          {
            title: 'Profils',
            rows: shown.map((p) => ({
              id: `${PROFILE_SWITCH_PREFIX}${p.id}`,
              title: p.label,
              description: p.isActive ? 'Profil actif' : '',
            })),
          },
        ],
      },
    },
  });
  await addMessage(conversationId, 'assistant', promptText);
}

// Apply a profile-switch list selection. Validates account ownership of the
// target id (never trust an id from a WhatsApp reply).
async function handleProfileSwitchSelection(
  profile: ActiveProfile,
  phoneNumber: string,
  profileId: string,
): Promise<void> {
  const switched = await setActiveProfile(
    { id: profile.accountId, phoneNumber: profile.phoneNumber, countryId: profile.countryId },
    profileId,
  );
  if (!switched) {
    console.warn(`[profile] Rejected switch to unowned profile from ...${phoneNumber.slice(-4)}`);
    const errText = 'Profil introuvable. Tapez "changer de profil" pour réessayer.';
    await sendMessage(phoneNumber, { type: 'text', text: { body: errText } });
    return;
  }
  if (switched.onboardingState !== 'ACTIVE') {
    // Half-set-up profile: pick up its setup where it stopped.
    const resumeText = '✅ Profil changé. Terminons sa configuration.';
    await sendMessage(phoneNumber, { type: 'text', text: { body: resumeText } });
    await resendPendingStep(switched);
    return;
  }
  const confirmText = '✅ Profil changé. Vous utilisez maintenant ce profil — posez votre question.';
  await sendMessage(phoneNumber, { type: 'text', text: { body: confirmText } });
}

// "Ajouter un profil [pour Fatou]": create a new person on the account (country
// inherited, landed at LOCATION_SET and set active) and kick off its location
// onboarding. Refused while the current profile is mid-setup (it would be left
// half-done) and at the per-phone cap.
async function handleAddProfile(
  profile: ActiveProfile,
  phoneNumber: string,
  conversationId: string,
  userContent: string,
): Promise<void> {
  await addMessage(conversationId, 'user', 'ajouter un profil');
  // First-time setup only (no crops yet): a profile editing its region or crops
  // can add someone; switching back resumes the edit.
  if (profile.onboardingState !== 'ACTIVE' && !hasCompletedSetup(profile)) {
    await storeAndReply(phoneNumber, conversationId, 'Terminez d\'abord la configuration de ce profil, ou tapez « changer de profil ».');
    await resendPendingStep(profile);
    return;
  }
  const profileCount = await prisma.profile.count({ where: { accountId: profile.accountId } });
  if (profileCount >= MAX_PROFILES_PER_ACCOUNT) {
    await storeAndReply(phoneNumber, conversationId,
      `Ce téléphone a déjà ${MAX_PROFILES_PER_ACCOUNT} profils, le maximum. Tapez « changer de profil » pour en utiliser un.`);
    return;
  }
  const name = extractAddProfileName(userContent);
  const newProfile = await createAddedProfile(profile.accountId, name);
  const intro = `➕ ${name ? `Profil de ${name}` : 'Nouveau profil'} créé. Configurons-le pour des conseils séparés.`;
  await sendMessage(phoneNumber, { type: 'text', text: { body: intro } });
  await sendLocationPrompt(newProfile);
  await addMessage(conversationId, 'assistant', intro);
}

function buildHelpMessage(): string {
  return `Voici ce que je peux faire pour vous :

📋 *Conseils agricoles* — Posez une question
   Ex : « Comment traiter les pucerons sur mes tomates ? »

📸 *Diagnostic photo* — Envoyez une photo de votre culture
   Ex : Prenez une photo des feuilles malades

💰 *Prix du marché* — Tapez « prix » + une culture
   Ex : « Prix du riz à Kaolack »

🏪 *Fournisseurs* — Tapez « fournisseur » + un produit
   Ex : « Fournisseur d'engrais »

💳 *Crédit agricole* — Tapez « crédit »

👤 *Mon profil* — Tapez « mon profil » ou « changer ma région »

👥 *Téléphone partagé* — « ajouter un profil pour Fatou » pour une autre personne (5 au maximum), « changer de profil » pour basculer

🎤 *Notes vocales* — Envoyez un message vocal en français

🔔 *Alertes de prix* — Ex : « Préviens-moi quand le riz dépasse 300 »

🌤️ *Météo* — Tapez « météo » pour les prévisions de votre région

⚠️ *Alertes météo* — Automatiques en cas de conditions extrêmes
   « stop météo » / « activer alertes météo »

🔄 *Nouveau sujet* — Tapez « nouveau sujet »

🗑️ *Supprimer mon compte* — Tapez « supprimer mon compte »

❓ *Aide* — Tapez « aide » pour revoir ce menu`;
}

async function handlePhotoMessage(
  phoneNumber: string,
  conversationId: string,
  profile: ActiveProfile,
  countryCode: CountryCode,
  message: WebhookMessage,
  conversationMessages: ConversationWithMessages['messages'],
): Promise<void> {
  await prisma.conversation.update({
    where: { id: conversationId },
    data: { state: 'photo_analysis' },
  });

  const photoContext = {
    region: profile.region?.name,
    crops: profile.userCrops.map((uc) => uc.crop.name),
    role: profile.role,
    displayName: profile.displayName,
    countryCode,
  };

  // Check for recent photos to enable multi-image comparison
  const recentPhotoIds = getRecentPhotoIds(conversationMessages, MULTI_PHOTO_WINDOW_MS);

  let responseText: string;
  if (recentPhotoIds.length > 0) {
    // Extract most recent diagnosis from conversation for comparison context
    const previousDiagnosis = extractPreviousDiagnosis(conversationMessages);
    responseText = await handleMultiPhotoAnalysis(photoContext, message, recentPhotoIds, previousDiagnosis);
  } else {
    responseText = await handlePhotoAnalysis(photoContext, message);
  }

  await storeAndReply(phoneNumber, conversationId, responseText);

  if (looksLikeDiagnosis(responseText)) {
    const eventId = await createDiagnosisEvent(profile.id, conversationId, responseText, 'photo', profile.regionId);
    if (eventId) {
      await sendFeedbackButtons(phoneNumber, eventId);
    }
  }
}

const DELETION_PROFILE_PREFIX = 'deletion_profile:';

// GDPR right-to-erasure, from the deletion confirmation buttons: the whole
// phone (every profile, its access grant and dead-letter rows — the user must
// re-request access to return), or one person on a shared phone. The erased
// conversation can't hold the turn, so the replies are sent only.
async function handleDeletionButton(phoneNumber: string, btnId: string): Promise<void> {
  let erased: ProfileErasure;
  try {
    if (btnId === 'deletion_confirm') {
      await resetUserData(phoneNumber, 'full');
      erased = 'phone';
    } else {
      erased = await eraseProfile(phoneNumber, btnId.slice(DELETION_PROFILE_PREFIX.length));
    }
  } catch (err: unknown) {
    // A double tap can race the first erasure to the account row.
    if (!isPrismaNotFound(err)) throw err;
    erased = 'none';
  }

  let reply: string;
  if (erased === 'none') {
    reply = '✅ Ces données ont déjà été supprimées.';
  } else if (erased === 'phone') {
    reply = '✅ Vos données ont été supprimées.\n\nMerci d\'avoir utilisé Agri\'Gui AI. Pour revenir, il faudra refaire une demande d\'accès en nous envoyant un message.';
  } else {
    // The next message runs as whichever profile is now active — say who, so
    // the person who erased theirs doesn't write into a relative's history.
    const active = await resolveActiveProfile(phoneNumber);
    const activeName = active.displayName?.trim() || 'un autre profil';
    reply = `✅ Ce profil et ses données ont été supprimés. Les autres profils de ce téléphone restent actifs.\n\nProfil actif maintenant : *${activeName}*. Si ce n'est pas vous, tapez « changer de profil ».`;
  }
  await sendMessage(phoneNumber, { type: 'text', text: { body: reply } });
  if (erased !== 'none') {
    console.warn(`[gdpr] ${erased === 'phone' ? 'User' : 'Profile'} data deleted: phone=${redactPhoneNumber(phoneNumber)}`);
  }
}

// Commands that must work whatever state the profile is in, including mid-setup,
// where every other message goes to the onboarding flow: help, account deletion,
// global STOP, feedback buttons and the admin's access-request buttons. Returns
// true when the message was handled.
async function handleAnytimeCommands(
  profile: ActiveProfile,
  phoneNumber: string,
  conversationId: string,
  countryCode: CountryCode,
  message: WebhookMessage,
  userContent: string,
): Promise<boolean> {
  const btnId = message.interactive?.button_reply?.id;
  if (btnId) {
    // Access request admin buttons (ar_approve_*, ar_deny_*).
    // These are privileged: only the configured admin may approve/deny.
    if (isAccessRequestButton(btnId)) {
      const adminPhone = getConfig().ADMIN_PHONE;
      if (!adminPhone || normalizePhone(phoneNumber) !== normalizePhone(adminPhone)) {
        console.warn(`[security] Non-admin ${redactPhoneNumber(phoneNumber)} attempted access-request action`);
        return true;
      }
      await handleAdminAccessAction(btnId, phoneNumber);
      return true;
    }

    if (btnId === 'deletion_confirm' || btnId.startsWith(DELETION_PROFILE_PREFIX)) {
      await handleDeletionButton(phoneNumber, btnId);
      return true;
    }
    if (btnId === 'deletion_cancel') {
      await addMessage(conversationId, 'user', userContent);
      await storeAndReply(phoneNumber, conversationId, '✅ Suppression annulée. Votre compte reste actif.');
      return true;
    }

    if (await handleFeedbackButtonReply(profile, phoneNumber, conversationId, btnId, userContent, countryCode)) {
      return true;
    }
  }

  if (detectHelpIntent(userContent)) {
    await addMessage(conversationId, 'user', userContent);
    await storeAndReply(phoneNumber, conversationId, buildHelpMessage());
    // Mid-setup: show the step again so the farmer knows how to continue.
    await resendPendingStep(profile);
    return true;
  }

  if (detectDeletionIntent(userContent)) {
    // On a shared phone, offer to erase only the person asking (the active
    // profile) or the whole phone.
    const profileCount = await prisma.profile.count({ where: { accountId: profile.accountId } });
    const shared = profileCount > 1;
    const confirmText = shared
      ? `⚠️ Ce téléphone a ${profileCount} profils. Que voulez-vous supprimer ?\n\n• *Ce profil seulement* (${profile.displayName?.trim() || 'profil actif'}) : ses conversations, cultures et alertes. Les autres profils restent.\n• *Tout le téléphone* : tous les profils et l'accès au service.\n\nLa suppression est définitive.`
      : '⚠️ Êtes-vous sûr de vouloir supprimer votre compte ?\n\nToutes vos données (conversations, alertes, profil) seront effacées définitivement.';
    const button = (id: string, title: string) => ({ type: 'reply' as const, reply: { id, title } });
    const buttons = [
      ...(shared ? [button(`${DELETION_PROFILE_PREFIX}${profile.id}`, 'Ce profil seulement')] : []),
      button('deletion_confirm', shared ? 'Tout le téléphone' : 'Oui, supprimer ❌'),
      button('deletion_cancel', shared ? 'Annuler' : 'Non, annuler ✅'),
    ];
    await sendMessage(phoneNumber, {
      type: 'interactive',
      interactive: { type: 'button', body: { text: confirmText }, action: { buttons } },
    });
    await addMessage(conversationId, 'user', userContent);
    await addMessage(conversationId, 'assistant', confirmText);
    return true;
  }

  // Global STOP — mute/unmute every proactive notification for every profile on
  // the phone (a WhatsApp opt-out is per number). A whole-message command, so
  // "stop rappels"/"stop météo" still reach their own channel toggle.
  const stopAllIntent = detectStopAllIntent(userContent);
  if (stopAllIntent) {
    const optOut = stopAllIntent === 'opt_out';
    await prisma.profile.updateMany({ where: { accountId: profile.accountId }, data: { allNotificationsOptOut: optOut } });
    await addMessage(conversationId, 'user', userContent);
    await storeAndReply(phoneNumber, conversationId,
      optOut
        ? '🔕 Toutes les notifications sont désactivées. Tapez "tout activer" pour les réactiver, ou "mes préférences" pour gérer chaque type.'
        : '🔔 Notifications réactivées. Tapez "mes préférences" pour voir le détail.');
    return true;
  }

  return false;
}

export async function routeMessage(
  phoneNumber: string,
  displayName: string | undefined,
  message: WebhookMessage,
): Promise<void> {
  console.warn(`[conversation] routeMessage entered: phone=...${phoneNumber.slice(-4)} type=${message.type}`);
  try {
    const profile = await resolveActiveProfile(phoneNumber, displayName);
    const conversation = await getOrCreateConversation(profile.id);
    const countryCode = toCountryCode(profile.countryId ?? 'SN');
    console.warn(`[conversation] profile=${profile.id} onboarding=${profile.onboardingState} country=${countryCode} convState=${conversation.state}`);

    // A voice note is a question spoken aloud: once onboarded, transcribe it and
    // handle it as a text message from here on (commands, intents, history).
    if (message.type === 'audio' && message.audio?.id && profile.onboardingState === 'ACTIVE') {
      try {
        message = { ...message, type: 'text', text: { body: await handleVoiceNote(message.audio.id) } };
      } catch (err) {
        console.error('[voice] Transcription failed:', err);
        await sendMessage(phoneNumber, {
          type: 'text',
          text: { body: 'Je n\'ai pas pu traiter votre message vocal. Veuillez réessayer ou taper votre question.' },
        });
        return;
      }
    }

    const userContent = extractMessageContent(message);

    if (containsInjectionPattern(userContent)) {
      console.warn(`[safety] Possible prompt injection from ${redactPhoneNumber(phoneNumber)}`);
    }

    // Multi-profile (shared phone) routing runs BEFORE the onboarding gate so a
    // just-added profile (still mid-onboarding) can be switched away from, and
    // before profile edit/view intents since "changer de profil" (switch) must
    // not be read as "changer mon profil".
    const switchSelectionId = message.interactive?.list_reply?.id;
    if (switchSelectionId?.startsWith(PROFILE_SWITCH_PREFIX)) {
      await handleProfileSwitchSelection(profile, phoneNumber, switchSelectionId.slice(PROFILE_SWITCH_PREFIX.length));
      return;
    }
    if (detectAddProfileIntent(userContent)) {
      await handleAddProfile(profile, phoneNumber, conversation.id, userContent);
      return;
    }
    if (detectSwitchProfileIntent(userContent)) {
      await handleSwitchProfileIntent(profile, phoneNumber, conversation.id);
      return;
    }

    if (await handleAnytimeCommands(profile, phoneNumber, conversation.id, countryCode, message, userContent)) {
      return;
    }

    if (profile.onboardingState !== 'ACTIVE') {
      await addMessage(conversation.id, 'user', userContent);
      const responseText = await handleOnboarding(profile, message);
      await addMessage(conversation.id, 'assistant', responseText);
      return;
    }

    // Check for conversation reset before storing user message
    if (detectResetIntent(userContent)) {
      await resetConversation(conversation.id);
      await sendMessage(phoneNumber, {
        type: 'text',
        text: { body: 'Conversation réinitialisée. Posez votre nouvelle question !' },
      });
      return;
    }

    // Profile intent routing (after reset, before message store)
    const profileIntent = detectProfileIntent(userContent);
    if (profileIntent) {
      await handleProfileIntent(profile, phoneNumber, conversation.id, countryCode, profileIntent);
      return;
    }

    // Demo mode: text keyword check for active users
    if (detectDemoIntent(userContent)) {
      const demoText = await sendDemoPersonaButtons(phoneNumber);
      await addMessage(conversation.id, 'user', userContent);
      await addMessage(conversation.id, 'assistant', demoText);
      return;
    }

    // Button reply routing (single check for all interactive button replies)
    if (message.type === 'interactive' && message.interactive?.button_reply) {
      const btnId = message.interactive.button_reply.id;

      // Profile buttons
      if (btnId === 'profile_change_region' || btnId === 'profile_change_crops' || btnId === 'profile_view') {
        await handleProfileButton(profile, phoneNumber, conversation.id, countryCode, btnId);
        return;
      }

      // Demo persona buttons
      const persona = DEMO_PERSONAS.find((p) => p.id === btnId);
      if (persona) {
        const demoText = await applyDemoPersona(profile, persona);
        await addMessage(conversation.id, 'user', userContent);
        await addMessage(conversation.id, 'assistant', demoText);
        return;
      }

      // Extension agent button
      if (btnId === 'connect_agent') {
        await handleConnectAgentButton(phoneNumber, conversation.id, countryCode, userContent, profile.region?.name);
        return;
      }
    }

    // Store user message (after reset check to avoid writing then immediately deleting)
    await addMessage(conversation.id, 'user', userContent);

    // First message after the 24h context expiry (the summary carries the old
    // context): greet, then answer below. No greeting after an explicit reset,
    // which clears the summary.
    if (conversation.messages.length === 0 && conversation.contextSummary) {
      const greeting = profile.displayName ? `Rebonjour ${profile.displayName} !` : 'Rebonjour !';
      await storeAndReply(phoneNumber, conversation.id, greeting);
    }

    // Photo analysis
    if (message.type === 'image' && message.image) {
      await handlePhotoMessage(phoneNumber, conversation.id, profile, countryCode, message, conversation.messages);
      return;
    }

    // Anything the router doesn't handle (documents, stickers, contacts, new Meta types…)
    if (!isSupportedMessageType(message.type)) {
      const unsupportedText = 'Je ne peux pas traiter ce type de fichier. Vous pouvez :\n• Envoyer une *photo* pour un diagnostic\n• Envoyer un *message vocal* pour poser une question\n• Taper votre question en texte';
      await storeAndReply(phoneNumber, conversation.id, unsupportedText);
      return;
    }

    // Price-alert opt-out/opt-in — must run BEFORE the price branches: its keywords
    // ("stop alertes prix", "activer alertes prix"…) all contain "prix", which the
    // market-price branch would otherwise capture first.
    const priceAlertOptOut = detectPriceAlertOptOutIntent(userContent);
    if (priceAlertOptOut) {
      const optOut = priceAlertOptOut === 'opt_out';
      await applyNotificationToggle(phoneNumber, conversation.id, profile.id, { priceAlertsOptOut: optOut },
        optOut
          ? '✅ Alertes de prix désactivées. Tapez "activer alertes prix" pour les réactiver.'
          : '✅ Alertes de prix réactivées.');
      return;
    }

    // Check for price trend intent — must run BEFORE the point-in-time price branch
    // ("tendance du prix" also contains the "prix" keyword).
    const trendIntent = detectPriceTrendIntent(userContent, countryCode);
    if (trendIntent) {
      await prisma.conversation.update({
        where: { id: conversation.id },
        data: { state: 'market_price' },
      });
      const trendText = await handlePriceTrend(
        {
          region: profile.region?.name,
          crops: profile.userCrops.map((uc) => uc.crop.name),
          countryCode,
        },
        trendIntent,
      );
      await storeAndReply(phoneNumber, conversation.id, trendText);
      return;
    }

    // Check for market price intent
    const priceIntent = detectMarketPriceIntent(userContent, countryCode);
    if (priceIntent) {
      await prisma.conversation.update({
        where: { id: conversation.id },
        data: { state: 'market_price' },
      });
      const result = await handleMarketPrice(
        {
          region: profile.region?.name,
          crops: profile.userCrops.map((uc) => uc.crop.name),
          countryCode,
        },
        priceIntent,
      );
      await storeAndReply(phoneNumber, conversation.id, result.text);
      if (result.marketplaceOffer) {
        await sendMarketplaceOffer(phoneNumber, result.marketplaceOffer);
      }
      return;
    }

    // Weather alert opt-out/opt-in — must run before weather intent (both match "météo")
    const weatherAlertIntent = detectWeatherAlertOptOutIntent(userContent);
    if (weatherAlertIntent) {
      const optOut = weatherAlertIntent === 'opt_out';
      await applyNotificationToggle(phoneNumber, conversation.id, profile.id, { weatherAlertsOptOut: optOut },
        optOut
          ? '✅ Alertes météo désactivées. Tapez "activer alertes météo" pour les réactiver.'
          : '✅ Alertes météo réactivées. Vous serez prévenu en cas de conditions météo extrêmes.');
      return;
    }

    // Check for weather intent
    if (detectWeatherIntent(userContent)) {
      const regionName = profile.region?.name;
      if (!regionName) {
        const noRegionText = 'Veuillez d\'abord définir votre région pour consulter la météo. Tapez "changer ma région".';
        await storeAndReply(phoneNumber, conversation.id, noRegionText);
        return;
      }
      const weatherText = await handleWeather(regionName, countryCode);
      await storeAndReply(phoneNumber, conversation.id, weatherText);
      return;
    }

    // Check for supplier intent
    const supplierIntent = detectSupplierIntent(userContent, countryCode);
    if (supplierIntent) {
      await prisma.conversation.update({
        where: { id: conversation.id },
        data: { state: 'supplier_lookup' },
      });
      const responseText = await handleSupplierLookup(
        {
          profileId: profile.id,
          region: profile.region?.name,
          crops: profile.userCrops.map((uc) => uc.crop.name),
          countryCode,
        },
        supplierIntent,
      );
      await storeAndReply(phoneNumber, conversation.id, responseText);
      return;
    }

    // Check for credit/microfinance intent
    // No state update — credit returns static data (no async LLM call), not worth a DB write
    if (detectCreditIntent(userContent)) {
      const responseText = handleCreditInfo(countryCode);
      await storeAndReply(phoneNumber, conversation.id, responseText);
      return;
    }

    // Check for agricultural insurance intent
    // No state update — insurance returns static data (no async LLM call), not worth a DB write
    if (detectInsuranceIntent(userContent)) {
      const responseText = handleInsuranceInfo(countryCode);
      await storeAndReply(phoneNumber, conversation.id, responseText);
      return;
    }

    // Extension-agent referral link + count (Story 1.5)
    if (detectAgentReferralIntent(userContent)) {
      if (await denyIfNotAgent(profile.role, phoneNumber, conversation.id)) return;
      const code = await getOrCreateReferralCode(profile.id);
      const count = await countReferrals(profile.id);
      const link = buildAgentReferralLink(code);
      await storeAndReply(phoneNumber, conversation.id,
        `🔗 Votre lien de parrainage :\n${link}\n\nPartagez-le avec les agriculteurs que vous accompagnez — ils seront comptés automatiquement.\n\n👥 Agriculteurs parrainés : ${count}`);
      return;
    }

    // Extension-agent web dashboard magic-link (Story 8.4). The link embeds a live
    // bearer token, so the stored copy is redacted — the token must never land in
    // conversation history or FailedMessage in cleartext.
    if (detectAgentDashboardIntent(userContent)) {
      if (await denyIfNotAgent(profile.role, phoneNumber, conversation.id)) return;
      const url = await buildAgentDashboardUrl(profile.id);
      const tail = '\n\n⏱️ Ce lien est valable 48 heures et remplace les précédents. Tapez « mon tableau de bord » pour en obtenir un nouveau.';
      await storeAndReply(phoneNumber, conversation.id,
        `📊 Votre tableau de bord agent :\n${url}${tail}`,
        `📊 Tableau de bord agent : [lien sécurisé envoyé]${tail}`);
      return;
    }

    // Price alert intent routing
    const priceAlertIntent = detectPriceAlertIntent(userContent);
    if (priceAlertIntent) {
      let responseText: string;
      switch (priceAlertIntent.type) {
      case 'create': {
        const regionName = profile.region?.name;
        if (!regionName) {
          responseText = 'Veuillez d\'abord définir votre région pour créer une alerte de prix.';
        } else {
          responseText = await createPriceAlert(
            profile.id,
            priceAlertIntent.cropName,
            priceAlertIntent.regionName ?? regionName,
            priceAlertIntent.targetPrice,
            priceAlertIntent.direction,
          );
        }
        break;
      }
      case 'list':
        responseText = await listUserAlerts(profile.id);
        break;
      case 'cancel':
      case 'cancel_all':
        responseText = await cancelAllAlerts(profile.id);
        break;
      default: {
        const _exhaustive: never = priceAlertIntent;
        responseText = `Type d'alerte non reconnu: ${(_exhaustive as { type: string }).type}`;
        break;
      }
      }
      await storeAndReply(phoneNumber, conversation.id, responseText);
      return;
    }

    // Reminder opt-out/opt-in handling
    const reminderIntent = detectReminderOptOutIntent(userContent);
    if (reminderIntent) {
      const optOut = reminderIntent === 'opt_out';
      await applyNotificationToggle(phoneNumber, conversation.id, profile.id, { remindersOptOut: optOut },
        optOut
          ? '✅ Rappels saisonniers désactivés. Tapez "activer rappels" pour les réactiver.'
          : '✅ Rappels saisonniers réactivés. Vous recevrez un rappel chaque lundi.');
      return;
    }

    // Notification preferences summary
    if (detectPreferencesIntent(userContent)) {
      const prefs = await prisma.profile.findUnique({
        where: { id: profile.id },
        select: {
          remindersOptOut: true,
          weatherAlertsOptOut: true,
          priceAlertsOptOut: true,
          allNotificationsOptOut: true,
          quietHoursStart: true,
          quietHoursEnd: true,
        },
      });
      const responseText = prefs
        ? formatPreferencesSummary(prefs)
        : 'Préférences indisponibles pour le moment. Veuillez réessayer.';
      await storeAndReply(phoneNumber, conversation.id, responseText);
      return;
    }

    // Default: advisory
    await prisma.conversation.update({
      where: { id: conversation.id },
      data: { state: 'advisory' },
    });
    const responseText = await handleAdvisory(
      {
        region: profile.region?.name,
        subLocation: profile.subLocation,
        crops: profile.userCrops.map((uc) => uc.crop.name),
        role: profile.role,
        displayName: profile.displayName,
        contextSummary: conversation.contextSummary,
        countryCode,
      },
      conversation.messages,
      userContent,
    );
    await storeAndReply(phoneNumber, conversation.id, responseText);

    // Track text advisory diagnoses and send feedback buttons
    // For text advisories, only trigger when user describes a problem (not general farming questions)
    if (looksLikeDiagnosisQuery(userContent) && looksLikeDiagnosis(responseText)) {
      const eventId = await createDiagnosisEvent(profile.id, conversation.id, responseText, 'text', profile.regionId);
      if (eventId) {
        await sendFeedbackButtons(phoneNumber, eventId);
      }
    }

    console.warn(`[conversation] routeMessage completed for phone=...${phoneNumber.slice(-4)}`);
  } catch (err) {
    console.error(
      `Error routing message from ${redactPhoneNumber(phoneNumber)}:`,
      err,
    );
    recordOutcome(true, 'general');
    const errorMsg = 'Désolé, une erreur est survenue. Veuillez réessayer.\n\nTapez « aide » pour voir mes commandes.';
    try {
      await sendMessage(phoneNumber, {
        type: 'text',
        text: { body: errorMsg },
      });
    } catch (sendErr) {
      await prisma.failedMessage.create({
        data: {
          phoneNumber: hashPhoneForStorage(phoneNumber),
          messageContent: errorMsg,
          errorType: 'whatsapp_send_error_recovery',
          errorMessage: sendErr instanceof Error ? sendErr.message : String(sendErr),
          attemptCount: 1 + WHATSAPP_MAX_RETRIES,
        },
      }).catch((dbErr: unknown) => {
        console.error('[conversation] Failed to log failed message:', dbErr);
      });
    }
  }
}

const SYMPTOM_KEYWORDS = [
  'maladie', 'malade', 'tache', 'jauni', 'flétr', 'pourri',
  'séch', 'mourant', 'mort', 'attaqu', 'ravageur', 'insecte',
  'chenille', 'puceron', 'champignon', 'infecté', 'symptôme',
  'problème', 'aide', 'urgence', 'traitement', 'soigner',
];

export function looksLikeDiagnosisQuery(text: string): boolean {
  const lower = text.toLowerCase();
  return SYMPTOM_KEYWORDS.some((kw) => lower.includes(kw));
}

const SPECIFIC_DIAGNOSIS_KEYWORDS = [
  'cercosporiose', 'mildiou', 'rouille', 'pourriture', 'chenille',
  'puceron', 'nématode', 'fongicide', 'insecticide', 'infection',
];

const GENERAL_DIAGNOSIS_KEYWORDS = [
  'maladie', 'ravageur', 'traitement', 'carence', 'symptôme',
];

const GENERAL_KEYWORD_MIN_WORDS = 80;
const GENERAL_KEYWORD_MIN_MATCHES = 3;

export function looksLikeDiagnosis(text: string): boolean {
  const lower = text.toLowerCase();

  if (SPECIFIC_DIAGNOSIS_KEYWORDS.some((kw) => lower.includes(kw))) {
    return true;
  }

  const wordCount = text.split(/\s+/).length;
  if (wordCount < GENERAL_KEYWORD_MIN_WORDS) {
    return false;
  }

  const generalMatches = GENERAL_DIAGNOSIS_KEYWORDS.filter((kw) => lower.includes(kw)).length;
  return generalMatches >= GENERAL_KEYWORD_MIN_MATCHES;
}

function extractPreviousDiagnosis(
  messages: Array<{ role: string; content: string }>,
): string | undefined {
  // Messages are in DESC order (newest first) — find most recent assistant diagnosis
  for (const msg of messages) {
    if (msg.role === 'assistant' && looksLikeDiagnosis(msg.content)) {
      return msg.content;
    }
  }
  return undefined;
}

function extractMessageContent(message: WebhookMessage): string {
  if (message.type === 'text' && message.text?.body) {
    return message.text.body;
  }
  if (message.type === 'interactive') {
    if (message.interactive?.button_reply) {
      return message.interactive.button_reply.title;
    }
    if (message.interactive?.list_reply) {
      return message.interactive.list_reply.title;
    }
  }
  if (message.type === 'image') {
    const mediaTag = `[photo:${message.image?.id ?? 'unknown'}]`;
    return message.image?.caption ? `${mediaTag} ${message.image.caption}` : mediaTag;
  }
  if (message.type === 'audio') {
    return '[audio]';
  }
  if (message.type === 'location') {
    return `[location: ${message.location?.latitude}, ${message.location?.longitude}]`;
  }
  return `[${message.type}]`;
}

async function sendMarketplaceOffer(
  phoneNumber: string,
  offer: { cropName: string; region: string; countryCode: CountryCode },
): Promise<void> {
  const url = buildMarketplaceUrl(offer.cropName, offer.region, offer.countryCode);
  await sendMessage(phoneNumber, {
    type: 'interactive',
    interactive: {
      type: 'cta_url',
      body: { text: `💼 Prêt à vendre votre ${offer.cropName} à ${offer.region} ? Voyez les acheteurs actifs près de chez vous.` },
      action: {
        name: 'cta_url',
        parameters: {
          display_text: 'Voir les acheteurs',
          url,
        },
      },
    },
  });
}
