import { CROP_CATEGORIES, SENEGAL_REGIONS, DEMO_KEYWORDS } from './constants.js';
import { getCountryRegions } from './country-config.js';
import { stripAccents, matchesWithBoundary, escapeRegExp, buildWordPattern, normalizeApostrophes, capitalizeFirst, sanitizeUserText } from './text.js';
import type { CountryCode } from '../types/domain.js';

export type PriceAlertIntent =
  | { type: 'create'; cropName: string; targetPrice: number; direction: 'above' | 'below'; regionName?: string }
  | { type: 'list' }
  | { type: 'cancel' }
  | { type: 'cancel_all' };

export type OptInOutIntent = 'opt_out' | 'opt_in';
export type ReminderOptOutIntent = OptInOutIntent;

// Polite filler around a command: "Bonjour, nouveau sujet svp" is still the command.
// No negations here ("je ne veux"): they flip the meaning of the phrase they precede.
const COMMAND_FILLER = [
  'bonjour', 'bonsoir', 'salut', 'svp', 'stp', 's\'il vous plait', 's\'il te plait', 'merci',
  'je veux', 'je voudrais', 'je souhaite', 'j\'aimerais', 'ok', 'oui', 'please',
];
const FILLER_ALTERNATION = COMMAND_FILLER.map(escapeRegExp).join('|');
const COMMAND_FILLER_PATTERN = new RegExp(`^(?:(?:${FILLER_ALTERNATION})\\s+)+|(?:\\s+(?:${FILLER_ALTERNATION}))+$`, 'g');

// Lowercase, no accents, straight apostrophes, punctuation dropped.
function normalizeCommand(text: string): string {
  return normalizeApostrophes(stripAccents(text.toLowerCase()))
    .replace(/[^\p{L}\p{N}'/]+/gu, ' ')
    .trim();
}

/** The message as a command candidate: normalized, polite filler removed. */
function toCommandMessage(text: string): string {
  return normalizeCommand(text).replace(COMMAND_FILLER_PATTERN, '');
}

// "ajouter un profil pour ma femme": a short "pour …" clause after the command.
const MAX_FOR_CLAUSE_WORDS = 3;

type CommandMatcher = (commandMessage: string) => boolean;

/**
 * Matches a message that IS the command (up to polite filler), not a sentence that
 * happens to contain it. Used for commands that change state or switch flows, where
 * a false positive (a reset, a new profile, muted alerts) costs far more than a
 * miss, which just falls through to the advisor. `allowForClause` also accepts
 * "<command> pour …". Takes a `toCommandMessage` result.
 */
function commandMatcher(phrases: readonly string[], { allowForClause = false } = {}): CommandMatcher {
  const commands = phrases.map(normalizeCommand);
  const exact = new Set(commands);
  const prefixes = allowForClause ? commands.map((command) => `${command} pour `) : [];
  return (message) => exact.has(message) || prefixes.some((prefix) =>
    message.startsWith(prefix) && message.slice(prefix.length).split(' ').length <= MAX_FOR_CLAUSE_WORDS);
}

function toggleDetector(
  optOutKeywords: readonly string[],
  optInKeywords: readonly string[],
): (text: string) => OptInOutIntent | null {
  const isOptOut = commandMatcher(optOutKeywords);
  const isOptIn = commandMatcher(optInKeywords);
  return (text) => {
    const message = toCommandMessage(text);
    if (isOptOut(message)) return 'opt_out';
    if (isOptIn(message)) return 'opt_in';
    return null;
  };
}

export function detectDemoIntent(text: string): boolean {
  const normalized = text.trim().toLowerCase();
  return DEMO_KEYWORDS.includes(normalized);
}

export interface MarketPriceIntent {
  type: 'single_price' | 'comparison';
  crops: string[];
  regions: string[];
}

export interface SupplierIntent {
  products: string[];
  regions: string[];
}

// A price question needs price wording. A bare "combien" ("combien de temps…"),
// "marché" ("ça ne marche pas") or "vend" misrouted farming questions.
const PRICE_KEYWORD_PATTERN = buildWordPattern(['prix', 'coute', 'coutent', 'tarif'], { plural: true });

// "combien" counts only in a price frame: "le maïs à combien ?", "combien le kilo"
// — not "il y a combien de variétés" nor "à combien de centimètres semer".
const COMBIEN_PRICE_PATTERN = /(?<!\by )\ba combien\b(?!\s+d(?:es?|u)?\b)|\bcombien (?:le|la|l') ?(?:kilo|kg|sac|tonne|tas)\b/;

const COMPARISON_KEYWORDS = [
  'compare',
  'comparez',
  'comparaison',
  'entre',
  'vs',
  'versus',
];

// A supplier lookup needs buying wording; a product alone ("quelle dose d'engrais")
// is an agronomy question. "magasin" is left out: farmers also mean a storage shed.
const SUPPLIER_KEYWORD_PATTERN = buildWordPattern(
  ['fournisseur', 'acheter', 'achete', 'achat', 'ou trouver', 'boutique', 'vendeur', 'qui vend', 'procurer'],
  { plural: true },
);

// "je cherche des intrants / de l'engrais": looking for an input is a lookup. Not
// "besoin": "mes tomates ont besoin de quel engrais ?" is an agronomy question.
// "intrant" is not a product: it would filter the supplier list down to nothing.
const SUPPLIER_SEARCH_PATTERN = /\bcherche/;
const INTRANT_PATTERN = buildWordPattern(['intrant'], { plural: true });

const SUPPLIER_PRODUCT_KEYWORDS = [
  'semence',
  'engrais',
  'pesticide',
  'herbicide',
  'fongicide',
  'irrigation',
  'outils',
];

// Whole words, plural allowed: "semences" counts, "ensemencement" doesn't.
const SUPPLIER_PRODUCT_PATTERNS = SUPPLIER_PRODUCT_KEYWORDS.map((product) => ({
  product,
  pattern: buildWordPattern([product], { plural: true }),
}));

function extractRegions(normalizedText: string, regionList?: readonly string[]): string[] {
  const regions = regionList ?? SENEGAL_REGIONS;
  const matched: string[] = [];
  for (const region of regions) {
    const normalizedRegion = stripAccents(region.toLowerCase());
    if (matchesWithBoundary(normalizedText, normalizedRegion)) {
      matched.push(region);
    }
  }
  return matched;
}

// Each word of a crop name may take a plural "s"/"x" ("pommes de terre", "choux"),
// except the linking words. An optional suffix, not stripPlural(), so "maïs" and
// "ananas" keep their final "s".
const CROP_LINKING_WORDS = new Set(['de', 'a', 'du']);

// Sorted by length DESC so "patate douce" matches before "patate".
const CROP_PATTERNS = Object.keys(CROP_CATEGORIES)
  .sort((a, b) => b.length - a.length)
  .map((crop) => {
    const words = stripAccents(crop.toLowerCase()).split(' ');
    const body = words
      .map((w) => (CROP_LINKING_WORDS.has(w) ? escapeRegExp(w) : `${escapeRegExp(w)}[sx]?`))
      .join('\\s+');
    return { crop, pattern: new RegExp(`\\b${body}\\b`, 'g') };
  });

// Extract crop names from already-normalized text, removing each match to avoid
// substring re-matching (e.g. "riz" inside "prix"). Shared by the price and
// price-trend detectors.
function extractCrops(normalizedText: string): string[] {
  const matchedCrops: string[] = [];
  let remaining = normalizedText;

  for (const { crop, pattern } of CROP_PATTERNS) {
    const next = remaining.replace(pattern, ' ');
    if (next !== remaining) {
      matchedCrops.push(crop);
      remaining = next;
    }
  }

  return matchedCrops;
}

export function detectMarketPriceIntent(text: string, countryCode?: CountryCode): MarketPriceIntent | null {
  const normalizedText = stripAccents(text.toLowerCase());

  if (!PRICE_KEYWORD_PATTERN.test(normalizedText) && !COMBIEN_PRICE_PATTERN.test(normalizedText)) {
    return null;
  }

  const matchedCrops = extractCrops(normalizedText);

  // Extract region names — use country-specific regions when countryCode provided
  const regionList = countryCode ? getCountryRegions(countryCode) : undefined;
  const matchedRegions = extractRegions(normalizedText, regionList);

  // Check for comparison intent
  const isComparison = COMPARISON_KEYWORDS.some((kw) => {
    const normalizedKw = stripAccents(kw);
    return normalizedText.includes(normalizedKw);
  }) || matchedRegions.length > 1;

  return {
    type: isComparison ? 'comparison' : 'single_price',
    crops: matchedCrops,
    regions: matchedRegions,
  };
}

const PRICE_TREND_KEYWORDS = [
  'tendance',
  'evolution du prix',
  'evolution des prix',
  'evolution prix',
  'prix monte',
  'prix montent',
  'prix augmente',
  'prix baisse',
  'prix baissent',
  'historique des prix',
  'historique prix',
];

export interface PriceTrendIntent {
  crops: string[];
  regions: string[];
}

// Detects a "how is the price evolving" question (distinct from the point-in-time
// price check). Must be checked BEFORE detectMarketPriceIntent in routing, since a
// trend question also contains the "prix" keyword.
export function detectPriceTrendIntent(text: string, countryCode?: CountryCode): PriceTrendIntent | null {
  const normalizedText = stripAccents(text.toLowerCase());

  const hasTrendKeyword = PRICE_TREND_KEYWORDS.some((kw) => normalizedText.includes(stripAccents(kw)));
  if (!hasTrendKeyword) {
    return null;
  }

  const regionList = countryCode ? getCountryRegions(countryCode) : undefined;
  return {
    crops: extractCrops(normalizedText),
    regions: extractRegions(normalizedText, regionList),
  };
}

// Word-start stems, so inflections count: crédits, financements, financé, emprunté.
const CREDIT_STEM_PATTERN = /\b(?:credit|microfinanc|financ|emprunt)/;

// "prêt" (loan) and "prêt" (ready) are the same word once accents are stripped:
// count it only as a noun — after a determiner ("un prêt") or as "prêt agricole".
const LOAN_PATTERN = /\b(?:(?:un|mon|ton|son|le|du|de|des|ce|votre|notre|leur)\s+prets?|prets?\s+(?:agricole|bancaire|de campagne))\b/;

export function detectCreditIntent(text: string): boolean {
  const normalizedText = stripAccents(text.toLowerCase());
  return LOAN_PATTERN.test(normalizedText) || CREDIT_STEM_PATTERN.test(normalizedText);
}

// Extension agent asking for their referral link / count (Story 1.5). Keep the
// phrases specific — bare "parrainage"/"mon code" would hijack unrelated questions.
const AGENT_REFERRAL_KEYWORDS = ['ma reference', 'mon lien de parrainage', 'mon code de parrainage', 'mes filleuls', 'combien de filleuls', 'lien de parrainage', 'mon parrainage'];

export function detectAgentReferralIntent(text: string): boolean {
  const normalized = stripAccents(text.toLowerCase().trim());
  return AGENT_REFERRAL_KEYWORDS.some((kw) => normalized.includes(stripAccents(kw)));
}

// Extension agent requesting a link to their web dashboard (Story 8.4). Keep the
// phrases specific — a bare "tableau de bord" would hijack unrelated advisory
// questions (e.g. "comment lire le tableau de bord des prix ?").
const AGENT_DASHBOARD_KEYWORDS = ['mon tableau de bord', 'mon dashboard', 'mon espace agent', 'tableau de bord agent'];

export function detectAgentDashboardIntent(text: string): boolean {
  const normalized = stripAccents(text.toLowerCase().trim());
  return AGENT_DASHBOARD_KEYWORDS.some((kw) => normalized.includes(stripAccents(kw)));
}

const INSURANCE_KEYWORDS = [
  'assurance agricole',
  'assurance recolte',
  'assurer ma recolte',
  'assurer recolte',
  'assurance recoltes',
  'cnaas',
  'indemnisation',
  'assurer mes cultures',
  'assurance climatique',
];

// "assurance maladie" / health insurance belongs to the future health domain, not here.
const INSURANCE_EXCLUSIONS = ['assurance maladie', 'assurance sante'];

export function detectInsuranceIntent(text: string): boolean {
  const normalizedText = stripAccents(text.toLowerCase());
  if (INSURANCE_EXCLUSIONS.some((kw) => normalizedText.includes(stripAccents(kw)))) {
    return false;
  }
  return INSURANCE_KEYWORDS.some((kw) => normalizedText.includes(stripAccents(kw)));
}

// Standalone only: "J'ai une autre question : …" is a question, not a reset.
const RESET_KEYWORDS = [
  'nouveau sujet',
  'nouvelle question',
  'autre question',
  'une autre question',
  'autre sujet',
  'reinitialiser',
  'recommencer',
  'reset',
];

const RESET_COMMAND = commandMatcher(RESET_KEYWORDS);

export function detectResetIntent(text: string): boolean {
  return RESET_COMMAND(toCommandMessage(text));
}

const CANCEL_KEYWORDS = [
  'annuler',
  'annule',
  'laisse tomber',
  'laisser tomber',
  'abandonner',
  'retour',
  'arreter',
  'arrêter',
];

/** Detects an abort/cancel request (e.g. a user backing out of a profile edit). */
export function detectCancelIntent(text: string): boolean {
  const normalizedText = stripAccents(text.toLowerCase().trim());

  return CANCEL_KEYWORDS.some((kw) => {
    const normalizedKw = stripAccents(kw);
    return matchesWithBoundary(normalizedText, normalizedKw);
  });
}

export type ProfileIntentType = 'view_profile' | 'change_region' | 'change_crops' | 'change_profile';

const PROFILE_CHANGE_REGION_KEYWORDS = [
  'changer ma région',
  'changer ma region',
  'modifier ma région',
  'modifier ma region',
  '/region',
];

const PROFILE_CHANGE_CROPS_KEYWORDS = [
  'changer mes cultures',
  'modifier mes cultures',
];

const PROFILE_CHANGE_KEYWORDS = [
  'changer mon profil',
  'modifier mon profil',
  'mettre à jour mon profil',
  'mettre a jour mon profil',
];

const PROFILE_VIEW_KEYWORDS = [
  'mon profil',
  'voir mon profil',
];

// Standalone only: "mon profil de sol" is an agronomy question.
const PROFILE_COMMANDS: ReadonlyArray<[ProfileIntentType, CommandMatcher]> = [
  ['change_region', commandMatcher(PROFILE_CHANGE_REGION_KEYWORDS)],
  ['change_crops', commandMatcher(PROFILE_CHANGE_CROPS_KEYWORDS)],
  ['change_profile', commandMatcher(PROFILE_CHANGE_KEYWORDS)],
  ['view_profile', commandMatcher(PROFILE_VIEW_KEYWORDS)],
];

export function detectProfileIntent(text: string): ProfileIntentType | null {
  const message = toCommandMessage(text);
  return PROFILE_COMMANDS.find(([, matches]) => matches(message))?.[0] ?? null;
}

// Switch the active person on a shared phone. Distinct from PROFILE_CHANGE_*
// above, which edit the current profile's region/crops. "de profil" / "de
// compte" never overlaps "mon profil".
const SWITCH_PROFILE_KEYWORDS = [
  '/switch',
  'changer de profil',
  'changer de compte',
  'changer d\'utilisateur',
  'changer de personne',
  'basculer',
];

const SWITCH_PROFILE_COMMAND = commandMatcher(SWITCH_PROFILE_KEYWORDS, { allowForClause: true });

export function detectSwitchProfileIntent(text: string): boolean {
  return SWITCH_PROFILE_COMMAND(toCommandMessage(text));
}

// Add a new person (profile) to the shared phone. Standalone only, and no bare
// "nouveau membre": a cooperative gets new members too.
const ADD_PROFILE_KEYWORDS = [
  'ajouter un profil',
  'ajouter profil',
  'nouveau profil',
  'ajouter un membre',
  'ajouter une personne',
];

const ADD_PROFILE_COMMAND = commandMatcher(ADD_PROFILE_KEYWORDS, { allowForClause: true });

export function detectAddProfileIntent(text: string): boolean {
  return ADD_PROFILE_COMMAND(toCommandMessage(text));
}

const FILLER_PHRASES = new Set(COMMAND_FILLER.map(normalizeCommand));
const MAX_FILLER_WORDS = Math.max(...COMMAND_FILLER.map((f) => f.split(' ').length));

// Pops trailing polite filler ("svp", "s'il vous plaît") off a word list.
function dropTrailingFiller(words: string[]): string[] {
  for (let n = Math.min(MAX_FILLER_WORDS, words.length); n > 0; n--) {
    if (FILLER_PHRASES.has(normalizeCommand(words.slice(-n).join(' ')))) {
      return dropTrailingFiller(words.slice(0, -n));
    }
  }
  return words;
}

const MAX_PROFILE_NAME_LENGTH = 40;

/**
 * The name in "ajouter un profil pour Fatou", as typed (first letter capitalized),
 * or undefined when there is no "pour …" clause. Call only on a message that
 * `detectAddProfileIntent` accepted. Filler is matched word by word on the
 * normalized form so the name itself keeps its accents.
 */
export function extractAddProfileName(text: string): string | undefined {
  const clause = /\bpour\s+(.+)$/iu.exec(text)?.[1];
  if (!clause) return undefined;
  const words = clause.replace(/[^\p{L}\p{N}'’\s-]+/gu, ' ').split(/\s+/).filter(Boolean);
  const name = sanitizeUserText(dropTrailingFiller(words).join(' '), MAX_PROFILE_NAME_LENGTH);
  return name ? capitalizeFirst(name) : undefined;
}

const HELP_EXACT_KEYWORDS = ['aide', 'help', 'menu'];
const HELP_BOUNDARY_KEYWORDS = ['commandes', '/aide'];
const HELP_SHORT_MSG_MAX_WORDS = 4;

export function detectHelpIntent(text: string): boolean {
  const normalizedText = stripAccents(text.toLowerCase().trim());
  const wordCount = normalizedText.split(/\s+/).length;

  // Short keywords only match in short messages (avoid "j'ai besoin d'aide pour mes tomates")
  if (wordCount <= HELP_SHORT_MSG_MAX_WORDS) {
    if (HELP_EXACT_KEYWORDS.some((kw) => matchesWithBoundary(normalizedText, stripAccents(kw)))) {
      return true;
    }
  }

  // Longer/unambiguous keywords match anywhere via word boundary
  return HELP_BOUNDARY_KEYWORDS.some((kw) => matchesWithBoundary(normalizedText, stripAccents(kw)));
}

const PRICE_ALERT_CREATE_PATTERNS = [
  /pr[eé]viens[- ]moi\s+quand\s+(?:le\s+)?(.{1,60}?)\s+(d[eé]passe|descend(?:\s+sous)?)\s+(\d[\d\s]*)/i,
  /alerte\s+(?:moi\s+)?(?:quand\s+)?(?:le\s+)?(.{1,60}?)\s+(d[eé]passe|descend(?:\s+sous)?)\s+(\d[\d\s]*)/i,
  /alerter\s+(?:quand\s+)?(?:le\s+)?(.{1,60}?)\s+(d[eé]passe|descend(?:\s+sous)?)\s+(\d[\d\s]*)/i,
  /quand\s+(?:le\s+prix\s+d[ue]\s+)?(.{1,60}?)\s+(d[eé]passe|descend(?:\s+sous)?)\s+(\d[\d\s]*)/i,
];

// Standalone only: cancelling deletes every alert, so "comment annuler alerte…"
// in a sentence must not trigger it.
const PRICE_ALERT_LIST_COMMAND = commandMatcher(['mes alertes', 'voir mes alertes', 'liste alertes']);
const PRICE_ALERT_CANCEL_COMMAND = commandMatcher(['annuler alerte', 'supprimer alerte']);
const PRICE_ALERT_CANCEL_ALL_COMMAND = commandMatcher(['arreter les alertes', 'supprimer toutes les alertes', 'annuler toutes les alertes']);

export function detectPriceAlertIntent(text: string): PriceAlertIntent | null {
  const message = toCommandMessage(text);
  if (PRICE_ALERT_CANCEL_ALL_COMMAND(message)) return { type: 'cancel_all' };
  if (PRICE_ALERT_CANCEL_COMMAND(message)) return { type: 'cancel' };
  if (PRICE_ALERT_LIST_COMMAND(message)) return { type: 'list' };

  // Create — on the original text (accents kept for the crop name). Collapse whitespace
  // first: even bounded, the lazy crop group backtracks badly across long runs.
  const alertText = text.replace(/\s+/g, ' ');
  for (const pattern of PRICE_ALERT_CREATE_PATTERNS) {
    const match = alertText.match(pattern);
    if (match) {
      const cropName = match[1].trim().toLowerCase();
      const dirWord = stripAccents(match[2].toLowerCase());
      const priceStr = match[3].replace(/\s/g, '');
      const targetPrice = parseInt(priceStr, 10);

      if (isNaN(targetPrice) || targetPrice <= 0) continue;

      const direction: 'above' | 'below' = dirWord.includes('depasse') ? 'above' : 'below';

      return { type: 'create', cropName, targetPrice, direction };
    }
  }

  return null;
}

// Notification toggles are standalone commands. Keywords are written unaccented:
// matching strips accents on both sides, so one spelling covers both.
const REMINDER_TOGGLE = toggleDetector(
  ['stop rappels', 'arreter rappels', 'desactiver rappels'],
  ['activer rappels', 'activer les rappels', 'recevoir rappels'],
);

export function detectReminderOptOutIntent(text: string): ReminderOptOutIntent | null {
  return REMINDER_TOGGLE(text);
}

const WEATHER_ALERT_TOGGLE = toggleDetector(
  ['stop meteo', 'desactiver alertes meteo', 'arreter alertes meteo'],
  ['activer alertes meteo', 'recevoir alertes meteo'],
);

export type WeatherAlertOptOutIntent = OptInOutIntent;

export function detectWeatherAlertOptOutIntent(text: string): WeatherAlertOptOutIntent | null {
  return WEATHER_ALERT_TOGGLE(text);
}

const PRICE_ALERT_TOGGLE = toggleDetector(
  ['stop alertes prix', 'stop alerte prix', 'desactiver alertes prix'],
  ['activer alertes prix', 'recevoir alertes prix'],
);

export function detectPriceAlertOptOutIntent(text: string): OptInOutIntent | null {
  return PRICE_ALERT_TOGGLE(text);
}

// Global "STOP" — mutes/unmutes every proactive send. Standalone only: "je ne
// reçois plus de messages" is a complaint. No bare "plus de messages": after
// "je voudrais" it asks for MORE.
const STOP_ALL_TOGGLE = toggleDetector(
  [
    'stop', 'ne plus rien recevoir', 'plus rien recevoir', 'je ne veux plus rien recevoir',
    'je ne veux plus de messages', 'je ne veux plus de notifications',
    'stop notifications', 'stop messages', 'tout desactiver', 'couper les notifications',
  ],
  ['activer notifications', 'reactiver notifications', 'activer les notifications', 'reactiver les notifications', 'tout activer', 'tout reactiver'],
);

export function detectStopAllIntent(text: string): OptInOutIntent | null {
  return STOP_ALL_TOGGLE(text);
}

// Standalone only: "quels paramètres du sol ?" is an agronomy question.
const PREFERENCES_COMMAND = commandMatcher(['mes preferences', 'preferences notifications', 'parametres', 'gerer notifications', 'gerer mes notifications']);

export function detectPreferencesIntent(text: string): boolean {
  return PREFERENCES_COMMAND(toCommandMessage(text));
}

// The command the privacy page tells users to send.
export const ACCOUNT_DELETION_COMMAND = 'supprimer mon compte';

const DELETION_KEYWORDS = [
  ACCOUNT_DELETION_COMMAND,
  'effacer mes données',
  'effacer mes donnees',
  'supprimer mes données',
  'supprimer mes donnees',
  'supprime-moi',
  'delete my account',
];

export function detectDeletionIntent(text: string): boolean {
  const normalizedText = stripAccents(text.toLowerCase().trim());
  return DELETION_KEYWORDS.some((kw) => {
    const normalizedKw = stripAccents(kw);
    return normalizedText.includes(normalizedKw);
  });
}

const WEATHER_KEYWORDS = [
  'météo',
  'meteo',
  'prévisions',
  'previsions',
  'temps qu\'il fait',
  'pluie demain',
  'température',
  'temperature',
  'forecast',
];

export function detectWeatherIntent(text: string): boolean {
  const normalizedText = stripAccents(text.toLowerCase().trim());
  return WEATHER_KEYWORDS.some((kw) => {
    const normalizedKw = stripAccents(kw);
    return matchesWithBoundary(normalizedText, normalizedKw);
  });
}

export function detectSupplierIntent(text: string, countryCode?: CountryCode): SupplierIntent | null {
  const normalizedText = stripAccents(text.toLowerCase());

  const matchedProducts = SUPPLIER_PRODUCT_PATTERNS
    .filter(({ pattern }) => pattern.test(normalizedText))
    .map(({ product }) => product);

  const hasBuyingFrame = SUPPLIER_KEYWORD_PATTERN.test(normalizedText)
    || (SUPPLIER_SEARCH_PATTERN.test(normalizedText)
      && (matchedProducts.length > 0 || INTRANT_PATTERN.test(normalizedText)));

  if (!hasBuyingFrame) {
    return null;
  }

  const regionList = countryCode ? getCountryRegions(countryCode) : undefined;
  const matchedRegions = extractRegions(normalizedText, regionList);

  return {
    products: matchedProducts,
    regions: matchedRegions,
  };
}
