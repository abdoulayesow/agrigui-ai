import { prisma } from '../lib/prisma.js';
import { stripAccents, stripPlural, matchesWithBoundary, sanitizeUserText, normalizeApostrophes } from '../lib/text.js';
import { detectCountryFromPhone, getCountryConfig, getCountryRegions, getRegionCentroids, getRegionCrops, toCountryCode } from '../lib/country-config.js';
import { sendMessage } from './whatsapp.js';
import { hasCompletedSetup } from './profile.js';
import { DEMO_PERSONAS } from '../lib/constants.js';
import { detectDemoIntent, detectCancelIntent, detectResetIntent } from '../lib/intent.js';
import type { WebhookMessage } from '../types/whatsapp.js';
import type { CountryCode } from '../types/domain.js';

// Structural subset of profile.ts's ActiveProfile that onboarding needs. `id` is
// the Profile id (per-person state lives on Profile); `accountId` is the
// PhoneAccount id (phone-level state — country — lives on the account).
interface UserWithRelations {
  id: string;
  accountId: string;
  phoneNumber: string;
  displayName: string | null;
  onboardingState: string;
  countryId: string;
  regionId: string | null;
  region: { id: string; name: string } | null;
  userCrops: Array<{ crop: { id: string; name: string } }>;
}

export async function handleOnboarding(
  user: UserWithRelations,
  message: WebhookMessage,
): Promise<string> {
  // Demo mode: intercept button replies for demo personas
  if (message.type === 'interactive' && message.interactive?.button_reply) {
    const persona = DEMO_PERSONAS.find((p) => p.id === message.interactive?.button_reply?.id);
    if (persona) {
      return applyDemoPersona(user, persona);
    }
  }

  // Demo mode: intercept text keywords
  if (message.type === 'text' && message.text?.body && detectDemoIntent(message.text.body)) {
    return sendDemoPersonaButtons(user.phoneNumber);
  }

  switch (user.onboardingState) {
  case 'NEW':
    return handleNew(user);
  case 'COUNTRY_SET':
    return handleCountrySet(user, message);
  case 'LOCATION_SET':
    return handleLocationSet(user, message);
  case 'CROPS_SET':
    return handleCropsSet(user, message);
  default:
    return handleNew(user);
  }
}

async function handleNew(user: UserWithRelations): Promise<string> {
  // Auto-detect country from phone number
  const detectedCountry = detectCountryFromPhone(user.phoneNumber);

  if (detectedCountry) {
    // Auto-set country (phone-level state) on the account and proceed to welcome
    await prisma.phoneAccount.update({
      where: { id: user.accountId },
      data: { countryId: detectedCountry },
    });
    user.countryId = detectedCountry;
    return sendWelcome(user);
  }

  // Unknown phone prefix — prompt for country selection
  const promptText = `Bienvenue sur Agri'Gui AI ! 🌾

Dans quel pays êtes-vous ?`;

  await sendMessage(user.phoneNumber, {
    type: 'interactive',
    interactive: {
      type: 'button',
      body: { text: promptText },
      action: {
        buttons: [
          { type: 'reply', reply: { id: 'country_SN', title: '🇸🇳 Sénégal' } },
          { type: 'reply', reply: { id: 'country_GN', title: '🇬🇳 Guinée' } },
          { type: 'reply', reply: { id: 'country_CI', title: '🇨🇮 Côte d\'Ivoire' } },
        ],
      },
    },
  });

  await prisma.profile.update({
    where: { id: user.id },
    data: { onboardingState: 'COUNTRY_SET' },
  });

  return promptText;
}

async function handleCountrySet(user: UserWithRelations, message: WebhookMessage): Promise<string> {
  const countryMap: Record<string, CountryCode> = {
    'country_SN': 'SN',
    'country_GN': 'GN',
    'country_CI': 'CI',
  };

  const textCountryMap: Record<string, CountryCode> = {
    'senegal': 'SN',
    'sénégal': 'SN',
    'guinee': 'GN',
    'guinée': 'GN',
    'guiné': 'GN',
    'cote d\'ivoire': 'CI',
    'côte d\'ivoire': 'CI',
    'cote divoire': 'CI',
    'cote d ivoire': 'CI',
    'côte d ivoire': 'CI',
  };

  let selectedCountry: CountryCode | undefined;

  if (message.type === 'interactive' && message.interactive?.button_reply) {
    selectedCountry = countryMap[message.interactive.button_reply.id];
  }

  if (!selectedCountry && message.type === 'text' && message.text?.body) {
    const input = normalizeApostrophes(message.text.body.trim().toLowerCase());
    selectedCountry = textCountryMap[input];
  }

  if (!selectedCountry) {
    const retryText = 'Veuillez choisir votre pays en appuyant sur un bouton ou en tapant le nom du pays (Senegal, Guinée, Côte d\'Ivoire).';
    await sendMessage(user.phoneNumber, {
      type: 'interactive',
      interactive: {
        type: 'button',
        body: { text: retryText },
        action: {
          buttons: [
            { type: 'reply', reply: { id: 'country_SN', title: '🇸🇳 Sénégal' } },
            { type: 'reply', reply: { id: 'country_GN', title: '🇬🇳 Guinée' } },
            { type: 'reply', reply: { id: 'country_CI', title: '🇨🇮 Côte d\'Ivoire' } },
          ],
        },
      },
    });
    return retryText;
  }

  // Advance state BEFORE sending messages — if WhatsApp send fails,
  // the user's state is already correct and the next message can recover.
  // Country is phone-level (account); onboarding state is per-person (profile).
  await prisma.phoneAccount.update({
    where: { id: user.accountId },
    data: { countryId: selectedCountry },
  });
  await prisma.profile.update({
    where: { id: user.id },
    data: { onboardingState: 'LOCATION_SET' },
  });
  user.countryId = selectedCountry;
  user.onboardingState = 'LOCATION_SET';

  return sendWelcome(user);
}

async function sendWelcome(user: UserWithRelations): Promise<string> {
  const config = getCountryConfig(toCountryCode(user.countryId));
  const greeting = user.displayName ? `Bonjour ${user.displayName} !` : 'Bienvenue !';

  const welcomeText = `${greeting} 🌾

Je suis votre assistant agricole pour ${config.nameFr}. Je peux vous aider avec :
• Conseils de culture personnalisés
• Identification de maladies par photo
• Prix du marché
• Fournisseurs d'intrants`;

  await sendMessage(user.phoneNumber, {
    type: 'text',
    text: { body: welcomeText },
  });

  return sendLocationPrompt(user);
}

async function handleLocationSet(
  user: UserWithRelations,
  message: WebhookMessage,
): Promise<string> {
  const countryCode = toCountryCode(user.countryId);

  // Returning user mid-edit (already has crops) who backs out: restore ACTIVE
  // instead of looping on "région non reconnue". New users still onboarding
  // (no crops yet) must finish, so they are intentionally excluded.
  const textBody = message.text?.body;
  if (textBody && hasCompletedSetup(user) && (detectCancelIntent(textBody) || detectResetIntent(textBody))) {
    return endEdit(user, '✅ Changement de région annulé. Vous pouvez continuer à poser vos questions.');
  }

  // Handle GPS location pin
  if (message.type === 'location' && message.location) {
    const regionFromGPS = findRegionFromCoordinates(
      message.location.latitude,
      message.location.longitude,
      countryCode,
    );
    if (regionFromGPS) {
      const region = await prisma.region.findFirst({
        where: { name: regionFromGPS, countryId: countryCode },
      });
      if (region) {
        return saveRegion(user, region, {});
      }
      // GPS matched a centroid but DB lookup failed (e.g. accent mismatch)
      console.warn(`GPS region match "${regionFromGPS}" not found in DB for country ${countryCode}`);
      const gpsFailText = 'Position GPS reçue mais région non trouvée — veuillez choisir dans la liste.';
      await sendMessage(user.phoneNumber, {
        type: 'text',
        text: { body: gpsFailText },
      });
      return gpsFailText;
    }
  }

  // Check if user selected a zone (2-step flow: zone → region)
  const zoneId = parseZoneFromMessage(message, countryCode);
  if (zoneId) {
    return sendRegionSubList(user.phoneNumber, zoneId, countryCode);
  }

  const regionName = parseRegionFromMessage(message, countryCode);

  if (!regionName) {
    const retryText = 'Je n\'ai pas reconnu cette région. Veuillez choisir dans la liste.';
    await sendMessage(user.phoneNumber, {
      type: 'text',
      text: { body: retryText },
    });
    return retryText;
  }

  const region = await prisma.region.findFirst({
    where: { name: regionName, countryId: countryCode },
  });

  if (!region) {
    const retryText = 'Je n\'ai pas reconnu cette région. Veuillez choisir dans la liste.';
    await sendMessage(user.phoneNumber, {
      type: 'text',
      text: { body: retryText },
    });
    return retryText;
  }

  // Optional finer locality typed inline as "Région, village" — never required.
  const subLocation = extractSubLocation(message);
  const subLocationData = subLocation ? { subLocation } : {};

  return saveRegion(user, region, subLocationData);
}

// Save the picked region (list, text or GPS pin). A region change for a user who
// already has crops skips crop re-entry and returns to ACTIVE; first-time setup
// moves on to the crop prompt.
async function saveRegion(
  user: UserWithRelations,
  region: { id: string; name: string },
  subLocationData: { subLocation?: string },
): Promise<string> {
  if (hasCompletedSetup(user)) {
    await prisma.profile.update({
      where: { id: user.id },
      data: { regionId: region.id, onboardingState: 'ACTIVE', ...subLocationData },
    });
    const cropNames = cropNamesOf(user).join(', ');
    const confirmText = `✅ Région mise à jour : *${region.name}*\n\nVos cultures restent inchangées : ${cropNames}.`;
    await sendMessage(user.phoneNumber, { type: 'text', text: { body: confirmText } });
    return confirmText;
  }

  const result = await sendCropPrompt(user.phoneNumber, region.name, toCountryCode(user.countryId));
  await prisma.profile.update({
    where: { id: user.id },
    data: { regionId: region.id, onboardingState: 'CROPS_SET', ...subLocationData },
  });
  return result;
}

async function handleCropsSet(
  user: UserWithRelations,
  message: WebhookMessage,
): Promise<string> {
  if (!user.regionId) {
    return sendLocationPrompt(user);
  }

  const text = message.text?.body;

  // Returning user mid-edit (crops already saved) who backs out: keep the crops
  // and restore ACTIVE. First-time setup has no crops yet and must finish.
  const editing = hasCompletedSetup(user);
  if (text && editing && (detectCancelIntent(text) || detectResetIntent(text))) {
    return endEdit(user, `✅ Changement annulé.\n\nVos cultures restent : ${cropNamesOf(user).join(', ')}.`);
  }

  if (!text) {
    const retryText = 'Veuillez taper vos cultures séparées par des virgules.\nExemple : arachide, mil, tomate';
    await sendMessage(user.phoneNumber, {
      type: 'text',
      text: { body: retryText },
    });
    return retryText;
  }

  const countryCode = toCountryCode(user.countryId);
  const allCrops = await prisma.crop.findMany();
  const knownCropNames = allCrops.map((c) => c.name.toLowerCase());

  // Numeric input: "1, 3" or "1 3" → map to region crop list by index
  let matchedCrops: string[];
  let skipped: string[] = [];
  const numericPattern = /^[\d\s,]+$/;
  if (numericPattern.test(text.trim()) && user.region?.name) {
    const regionCrops = getRegionCrops(countryCode, user.region.name);
    const indices = text.split(/[\s,]+/).map(Number).filter((n) => n >= 1 && n <= regionCrops.length);
    matchedCrops = indices.length > 0
      ? indices.map((n) => regionCrops[n - 1].toLowerCase()).filter((c) => knownCropNames.includes(c))
      : parseCropsFromText(text, knownCropNames);
  } else {
    matchedCrops = parseCropsFromText(text, knownCropNames);
    const inputItems = text.split(',').map((s) => s.trim().toLowerCase()).filter(Boolean);
    skipped = inputItems.filter(
      (item) => !matchedCrops.some((m) => m === item || item.includes(m) || m.includes(item)),
    );
  }

  if (matchedCrops.length === 0) {
    // Mid-edit, an answer with no crop in it is most likely a question: leave the
    // edit rather than holding the profile out of ACTIVE (no alerts, reminders).
    if (editing) {
      return endEdit(user, `Je n'ai reconnu aucune culture, rien n'a été changé.\n\nVos cultures restent : ${cropNamesOf(user).join(', ')}. Tapez « changer mes cultures » pour réessayer.`);
    }
    const retryText = 'Je n\'ai reconnu aucune culture. Veuillez réessayer.\nExemple : arachide, mil, tomate';
    await sendMessage(user.phoneNumber, {
      type: 'text',
      text: { body: retryText },
    });
    return retryText;
  }

  const cropRecords = allCrops.filter((c) =>
    matchedCrops.includes(c.name.toLowerCase()),
  );

  // Replace (not add to) the crop list in one transaction: an edit never leaves
  // the old and new lists mixed, or the profile ACTIVE with no crops.
  await prisma.$transaction([
    prisma.userCrop.deleteMany({ where: { profileId: user.id } }),
    prisma.userCrop.createMany({
      data: cropRecords.map((crop) => ({
        profileId: user.id,
        cropId: crop.id,
      })),
      skipDuplicates: true,
    }),
    prisma.profile.update({
      where: { id: user.id },
      data: { onboardingState: 'ACTIVE' },
    }),
  ]);

  const regionName = user.region?.name ?? 'Non définie';
  const cropNames = cropRecords.map((c) => c.name);

  return sendOnboardingConfirmation(user.phoneNumber, regionName, cropNames, skipped);
}

function cropNamesOf(user: Pick<UserWithRelations, 'userCrops'>): string[] {
  return user.userCrops.map((uc) => uc.crop.name);
}

// Leave a region/crop edit with the saved profile untouched.
async function endEdit(user: UserWithRelations, replyText: string): Promise<string> {
  await prisma.profile.update({
    where: { id: user.id },
    data: { onboardingState: 'ACTIVE' },
  });
  await sendMessage(user.phoneNumber, { type: 'text', text: { body: replyText } });
  return replyText;
}

// Re-send the prompt for the step a profile stopped at (e.g. after switching to
// a half-set-up profile, or after "aide" mid-setup). Never changes state for
// LOCATION_SET/CROPS_SET; NEW/COUNTRY_SET restart from the country step.
export async function resendPendingStep(user: UserWithRelations): Promise<string | null> {
  switch (user.onboardingState) {
  case 'ACTIVE':
    return null;
  case 'LOCATION_SET':
    return sendLocationPrompt(user);
  case 'CROPS_SET':
    return user.region
      ? sendCropPrompt(user.phoneNumber, user.region.name, toCountryCode(user.countryId), cropNamesOf(user))
      : sendLocationPrompt(user);
  default:
    return handleNew(user);
  }
}

export async function sendLocationPrompt(user: UserWithRelations): Promise<string> {
  const promptText = `Pour des conseils adaptés à votre zone, choisissez votre zone géographique.

Vous pouvez aussi taper le nom de votre région directement — et préciser votre village (ex : Kaolack, Ndoffane).`;
  await sendZoneList(user.phoneNumber, toCountryCode(user.countryId), promptText);

  // Only update if not already at LOCATION_SET (handleCountrySet sets it early)
  if (user.onboardingState !== 'LOCATION_SET') {
    await prisma.profile.update({
      where: { id: user.id },
      data: { onboardingState: 'LOCATION_SET' },
    });
  }

  return promptText;
}

// WhatsApp rejects a list of more than 10 rows in total, and every country has
// more regions than that: people pick a zone, then a region in it.
export async function sendZoneList(phoneNumber: string, countryCode: CountryCode, promptText: string): Promise<void> {
  const config = getCountryConfig(countryCode);
  const zones = config.zones;
  const zoneTitles: Record<string, Record<string, { title: string; description: string }>> = {
    'SN': {
      'zone_nord': { title: 'Nord', description: 'Saint-Louis, Matam, Louga' },
      'zone_centre': { title: 'Centre-Ouest', description: 'Dakar, Thiès, Diourbel, Fatick...' },
      'zone_sud': { title: 'Sud (Casamance)', description: 'Kolda, Sédhiou, Ziguinchor' },
      'zone_est': { title: 'Est', description: 'Tambacounda, Kédougou' },
    },
    'GN': {
      'zone_conakry':        { title: 'Conakry', description: 'Capitale' },
      'zone_basse_guinee':   { title: 'Basse-Guinée', description: 'Boké, Fria, Kindia, Coyah, Forécariah...' },
      'zone_moyenne_guinee': { title: 'Moyenne-Guinée', description: 'Labé, Pita, Mamou, Dalaba, Dinguiraye...' },
      'zone_haute_guinee':   { title: 'Haute-Guinée', description: 'Kankan, Faranah, Siguiri, Kouroussa...' },
      'zone_forestiere':     { title: 'Guinée Forestière', description: 'Nzérékoré, Guéckédou, Macenta, Beyla...' },
    },
    'CI': {
      'zone_sud': { title: 'Sud', description: 'Abidjan, San-Pédro, Dabou...' },
      'zone_centre': { title: 'Centre', description: 'Yamoussoukro, Bouaké, Gagnoa...' },
      'zone_ouest': { title: 'Ouest', description: 'Daloa, Man, Soubré...' },
      'zone_nord': { title: 'Nord', description: 'Korhogo, Odienné, Bondoukou' },
      'zone_est': { title: 'Est', description: 'Abengourou' },
    },
  };

  const countryZoneTitles = zoneTitles[countryCode] ?? {};

  const rows = Object.keys(zones).map((zoneId) => ({
    id: zoneId,
    title: countryZoneTitles[zoneId]?.title ?? zoneId,
    description: countryZoneTitles[zoneId]?.description ?? zones[zoneId].join(', '),
  }));

  await sendMessage(phoneNumber, {
    type: 'interactive',
    interactive: {
      type: 'list',
      body: { text: promptText },
      action: {
        button: 'Choisir une zone',
        sections: [
          {
            title: `Zones — ${config.nameFr}`,
            rows,
          },
        ],
      },
    },
  });
}

export async function sendRegionSubList(phoneNumber: string, zoneId: string, countryCode: CountryCode): Promise<string> {
  const config = getCountryConfig(countryCode);
  const regions = config.zones[zoneId] ?? [];
  const promptText = 'Choisissez votre région :';

  await sendMessage(phoneNumber, {
    type: 'interactive',
    interactive: {
      type: 'list',
      body: { text: promptText },
      action: {
        button: 'Choisir une région',
        sections: [
          {
            title: 'Régions',
            rows: regions.map((r) => ({
              id: r,
              title: r === 'Mali' && countryCode === 'GN' ? 'Mali (préfecture)' : r,
              description: (config.regionCrops[r] ?? []).slice(0, 2).join(', '),
            })),
          },
        ],
      },
    },
  });

  return promptText;
}

// Non-empty `currentCrops` means an onboarded profile is editing its crops: the
// header shows what is kept and how to back out, instead of the setup "region saved".
export async function sendCropPrompt(
  phoneNumber: string,
  regionName: string,
  countryCode: CountryCode = 'SN',
  currentCrops: string[] = [],
): Promise<string> {
  const crops = getRegionCrops(countryCode, regionName);
  const cropList = crops.map((c, i) => `${i + 1} — ${c}`).join('\n');
  const editing = currentCrops.length > 0;

  const header = editing
    ? `Vos cultures actuelles : ${currentCrops.join(', ')}`
    : `Région enregistrée : ${regionName} ✓`;
  const footer = editing
    ? 'Tapez les numéros (ex : 1, 3) ou les noms : ils remplaceront la liste actuelle. Tapez « annuler » pour la garder.'
    : 'Tapez les numéros (ex : 1, 3) ou les noms directement.';

  const text = `${header}

Quelles cultures cultivez-vous ? Cultures courantes à ${regionName} :
${cropList}

${footer}`;

  await sendMessage(phoneNumber, {
    type: 'text',
    text: { body: text },
  });

  return text;
}

async function sendOnboardingConfirmation(
  phoneNumber: string,
  region: string,
  crops: string[],
  skipped: string[] = [],
): Promise<string> {
  const cropList = crops.join(', ');

  let text = `Profil enregistré ✓

📍 Région : ${region}
🌾 Cultures : ${cropList}

Vous pouvez maintenant :
• Poser une question agricole
• Envoyer une photo de plante malade
• Taper *prix* pour les cours du marché
• Taper *fournisseur* pour trouver des intrants
• Taper *mon profil* pour voir ou modifier votre profil`;

  if (skipped.length > 0) {
    text += `\n\n⚠️ Non reconnu : ${skipped.join(', ')}. Tapez *modifier mes cultures* pour corriger.`;
  }

  await sendMessage(phoneNumber, {
    type: 'text',
    text: { body: text },
  });

  return text;
}

export function parseZoneFromMessage(message: WebhookMessage, countryCode: CountryCode): string | null {
  if (message.type === 'interactive' && message.interactive?.list_reply) {
    const id = message.interactive.list_reply.id;
    const config = getCountryConfig(countryCode);
    if (id in config.zones) {
      return id;
    }
  }
  return null;
}

function parseRegionFromMessage(message: WebhookMessage, countryCode: CountryCode): string | null {
  const regions = getCountryRegions(countryCode);

  // Interactive list reply — id matches region name directly
  if (message.type === 'interactive' && message.interactive?.list_reply) {
    const id = message.interactive.list_reply.id;
    if (regions.includes(id)) {
      return id;
    }
  }

  // Interactive button reply — should not happen at this stage, but handle gracefully
  if (message.type === 'interactive' && message.interactive?.button_reply) {
    return null;
  }

  // Text input — accent-insensitive match
  if (message.type === 'text' && message.text?.body) {
    return matchRegionName(message.text.body, countryCode);
  }

  return null;
}

// Accent-insensitive match of a free-text region name to a canonical region
// name for the country. Shared by the onboarding text branch and the
// access-request carryover. Returns the canonical name, or null on no match.
export function matchRegionName(rawText: string, countryCode: CountryCode): string | null {
  const regions = getCountryRegions(countryCode);
  // A region name never contains a comma; anything after the first comma is the
  // optional locality ("Kaolack, Ndoffane"), so match only the pre-comma part —
  // otherwise a village word like "...route de Dakar" could hijack the region.
  const input = stripAccents(rawText.split(',')[0].trim().toLowerCase());
  if (input.length < 2) return null;

  // Exact match
  for (const region of regions) {
    if (stripAccents(region.toLowerCase()) === input) {
      return region;
    }
  }

  // Partial match — the region appears as a whole word in the input, or the
  // input is a prefix of the region (partial typing). A minimum length avoids
  // short region names ("Man", "Mali", "Divo") matching unrelated words like
  // "allemand". The previous `input.includes(region)` direction is dropped.
  if (input.length >= 3) {
    for (const region of regions) {
      const normRegion = stripAccents(region.toLowerCase());
      if (matchesWithBoundary(input, normRegion) || normRegion.startsWith(input)) {
        return region;
      }
    }
  }

  return null;
}

// Resolve a free-text region name to its Region row for the country, reusing
// the onboarding matcher. Used to carry an approved access request's collected
// region into the seeded user. Returns null when unmatched or not in the DB.
export async function resolveRegionName(
  name: string,
  countryCode: CountryCode,
): Promise<{ id: string; name: string } | null> {
  const matched = matchRegionName(name, countryCode);
  if (!matched) return null;
  return prisma.region.findFirst({
    where: { name: matched, countryId: countryCode },
    select: { id: true, name: true },
  });
}

// Optional finer locality: when a user types their region as free text with a
// trailing comma segment ("Kaolack, Ndoffane"), treat the remainder as a
// village/landmark used to localize advice. List/GPS selections carry only the
// region, so they return null and never overwrite an existing subLocation.
function extractSubLocation(message: WebhookMessage): string | null {
  if (message.type !== 'text' || !message.text?.body) return null;
  const commaIdx = message.text.body.indexOf(',');
  if (commaIdx === -1) return null;
  const rest = sanitizeUserText(message.text.body.slice(commaIdx + 1).trim(), 60);
  return rest.length >= 2 ? rest : null;
}

// Max squared-distance threshold (~3° ≈ 333 km). Pins beyond this are outside the country.
const MAX_DISTANCE_SQUARED = 9;

export function findRegionFromCoordinates(
  lat: number,
  lng: number,
  countryCode: CountryCode,
): string | null {
  const centroids = getRegionCentroids(countryCode);
  if (!centroids || Object.keys(centroids).length === 0) return null;

  let nearest: string | null = null;
  let minDist = Infinity;

  // Euclidean distance on lat/lng is adequate at 5°N–16°N (distortion <3%)
  for (const [region, [cLat, cLng]] of Object.entries(centroids)) {
    const dist = (lat - cLat) ** 2 + (lng - cLng) ** 2;
    if (dist < minDist) {
      minDist = dist;
      nearest = region;
    }
  }

  if (minDist > MAX_DISTANCE_SQUARED) return null;

  return nearest;
}

export function parseCropsFromText(text: string, knownCrops: string[]): string[] {
  const items = text
    .split(/[,/+]|\bet\b|\band\b/i)
    .map((s) => s.trim().toLowerCase())
    .filter((s) => s.length > 0);

  const normalizedKnown = knownCrops.map((crop) => ({
    original: crop,
    normalized: stripAccents(crop),
    normalizedSingular: stripPlural(stripAccents(crop)),
  }));

  const matched: string[] = [];
  for (const item of items) {
    const normalizedItem = stripAccents(item);
    const normalizedItemSingular = stripPlural(normalizedItem);

    const found = normalizedKnown.find(
      (crop) =>
        crop.normalized === normalizedItem
        || crop.normalizedSingular === normalizedItemSingular,
    );
    if (found) {
      if (!matched.includes(found.original)) {
        matched.push(found.original);
      }
    } else {
      // Free text can hold personal data, so only its length is logged.
      console.warn(`[onboarding] Unknown crop skipped (${item.length} characters)`);
    }
  }

  return matched;
}

export async function sendDemoPersonaButtons(phoneNumber: string): Promise<string> {
  const promptText = 'Mode démo — Choisissez un profil pour tester :';

  await sendMessage(phoneNumber, {
    type: 'interactive',
    interactive: {
      type: 'button',
      body: { text: promptText },
      action: {
        buttons: DEMO_PERSONAS.map((p) => ({
          type: 'reply' as const,
          reply: { id: p.id, title: p.buttonTitle },
        })),
      },
    },
  });

  return promptText;
}

export async function applyDemoPersona(
  user: UserWithRelations,
  persona: typeof DEMO_PERSONAS[number],
): Promise<string> {
  const region = await prisma.region.findFirst({
    where: { name: persona.regionName, countryId: persona.countryCode },
  });

  if (!region) {
    console.error(`Demo persona region not found: ${persona.regionName} (${persona.countryCode})`);
    const errorText = 'Erreur : région du profil démo introuvable. Veuillez continuer l\'inscription normalement.';
    await sendMessage(user.phoneNumber, { type: 'text', text: { body: errorText } });
    return errorText;
  }

  const allCrops = await prisma.crop.findMany();
  const cropRecords = allCrops.filter((c) =>
    persona.crops.includes(c.name.toLowerCase()),
  );

  await prisma.userCrop.deleteMany({ where: { profileId: user.id } });

  // Country is phone-level (account); region + onboarding state are per-person.
  await prisma.phoneAccount.update({
    where: { id: user.accountId },
    data: { countryId: persona.countryCode },
  });
  await prisma.profile.update({
    where: { id: user.id },
    data: {
      regionId: region.id,
      onboardingState: 'ACTIVE',
    },
  });

  if (cropRecords.length > 0) {
    await prisma.userCrop.createMany({
      data: cropRecords.map((crop) => ({
        profileId: user.id,
        cropId: crop.id,
      })),
      skipDuplicates: true,
    });
  }

  const cropNames = cropRecords.map((c) => c.name).join(', ');
  const config = getCountryConfig(persona.countryCode);

  const welcomeText = `Profil démo activé ✓

Vous êtes *${persona.name}*, agriculteur à *${persona.regionName}* (${config.nameFr}).

📍 Région : ${persona.regionName}
🌾 Cultures : ${cropNames}

Posez votre première question ! Exemples :
• "Quand planter le riz à ${persona.regionName} ?"
• "Comment traiter les pucerons sur la banane ?"
• Envoyez une photo de plante malade`;

  await sendMessage(user.phoneNumber, { type: 'text', text: { body: welcomeText } });

  return welcomeText;
}
