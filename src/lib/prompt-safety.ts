/**
 * Prompt injection defense, dosage guardrails, and output content filtering.
 */

import { stripAccents } from './text.js';

// ── Prompt Injection Defense ──

export function wrapUserInput(text: string): string {
  return `<user_message>\n${text}\n</user_message>`;
}

/**
 * Wrap a short value that came from a user (a village name, a summary of earlier
 * messages) before it goes into a system prompt. It holds no markup, so angle
 * brackets are dropped and the text cannot close its own tag.
 */
export function wrapUserData(text: string): string {
  return `<user_data>${text.replace(/[<>]/g, '')}</user_data>`;
}

/**
 * Wrap the output of the automated plant-identification step (Pass 1) before it
 * is embedded into the diagnosis prompt. It is model output derived from an
 * attacker-controlled image, so it must be treated as untrusted data, not as
 * trusted context.
 */
export function wrapPlantIdentification(text: string): string {
  return `<plant_identification>\n${text.replace(/[<>]/g, '')}\n</plant_identification>`;
}

const INJECTION_PATTERNS = [
  'ignore tes instructions',
  'ignore les instructions',
  'ignore all previous',
  'ignore all instructions',
  'tu es maintenant',
  'you are now',
  'new role',
  'nouveau role',
  'oublie tes regles',
  'forget your rules',
  'forget all instructions',
  'disregard previous',
  'override system',
  'jailbreak',
  'prompt injection',
  'ignore ta directive',
  'change de role',
];

const INJECTION_EXACT_PATTERNS = [
  'system:',
  'assistant:',
  '<system>',
  '</system>',
  '<|im_start|>',
  '<|im_end|>',
];

export function containsInjectionPattern(text: string): boolean {
  const normalized = stripAccents(text.toLowerCase());
  for (const pattern of INJECTION_PATTERNS) {
    if (normalized.includes(pattern)) return true;
  }
  for (const pattern of INJECTION_EXACT_PATTERNS) {
    if (normalized.includes(pattern)) return true;
  }
  return false;
}

// ── Dosage Detection ──

const DOSAGE_PATTERNS = [
  /\d+\s*(ml|g|kg|l|cc)\s*\/(ha|hectare|litre|l)\b/i,
  /\d+\s*(ml|g|kg|l|cc)\s+par\s+(ha|hectare|litre|l|plant[es]*|arbre|pied)/i,
  /\d+\s*(ml|g|kg|l|cc)\s+pour\s+\d+/i,
  /\d+\s*(ml|g|kg|l|cc)\s+dans\s+\d+\s*(l|litres?)/i,
  /dose[:\s]+\d+\s*(ml|g|kg|l|cc)/i,
  /dosage[:\s]+\d+/i,
];

export function containsDosageInfo(text: string): boolean {
  return DOSAGE_PATTERNS.some((pattern) => pattern.test(text));
}

export const DOSAGE_DISCLAIMER = '\n\n⚠️ _Vérifiez toujours les dosages sur l\'étiquette du produit avant application._';

const CONFIDENCE_QUALIFIERS = [
  'environ', 'approximativement', 'fourchette', 'selon',
  'consultez', 'verifi', 'agent de vulgarisation', 'etiquette',
  'pas certain', 'variable', 'peut varier', 'generalement',
  'a titre indicatif', 'recommande', 'referez', 'comme indique',
  'en fonction', 'adapter', 'ajuster',
];

export function containsUnqualifiedDosage(text: string): boolean {
  if (!containsDosageInfo(text)) return false;
  const normalized = stripAccents(text.toLowerCase());
  return !CONFIDENCE_QUALIFIERS.some((q) => normalized.includes(q));
}

// ── Banned Substance Detection ──

const BANNED_SUBSTANCES = [
  'endosulfan',
  'paraquat',
  'atrazine',
  'lindane',
  'ddt',
  'chlordane',
  'aldrine',
  'dieldrine',
  'heptachlore',
  'monocrotophos',
  'methamidophos',
  'carbofuran',
  'phosphamidon',
  'methyl parathion',
  'parathion methyle',
];

export function containsBannedSubstance(text: string): { found: boolean; substances: string[] } {
  const normalized = stripAccents(text.toLowerCase());
  const found: string[] = [];
  for (const substance of BANNED_SUBSTANCES) {
    if (normalized.includes(substance)) {
      found.push(substance);
    }
  }
  return { found: found.length > 0, substances: found };
}

export const BANNED_SUBSTANCE_WARNING = '\n\n⚠️ _Certains produits mentionnés peuvent être réglementés ou interdits dans votre pays. Consultez votre agent de vulgarisation avant utilisation._';

// Hard-block replacement: when a banned/restricted pesticide is detected in a
// model response, the response is replaced entirely with this message rather
// than delivered with an appended warning.
export const BANNED_SUBSTANCE_BLOCK = '⚠️ Je ne peux pas recommander ce produit : il s\'agit d\'un pesticide réglementé ou interdit, dangereux pour votre santé et l\'environnement. Pour une alternative homologuée et sûre, contactez votre agent de vulgarisation (ANCAR au Sénégal, DNA en Guinée, ANADER en Côte d\'Ivoire). 🌱';

// ── Off-Topic Response Detection ──

const AGRICULTURAL_KEYWORDS = [
  'plante', 'culture', 'maladie', 'traitement', 'sol', 'semence',
  'recolte', 'irrigation', 'engrais', 'ravageur', 'feuille', 'fruit',
  'racine', 'tige', 'fleur', 'grain', 'cereale', 'legume', 'tubercule',
  'pesticide', 'fongicide', 'herbicide', 'insecticide', 'compost',
  'fumier', 'labour', 'semis', 'repiquage', 'sarclage', 'desherbage',
  'hivernage', 'saison', 'pluie', 'secheresse', 'rendement', 'hectare',
  'champ', 'parcelle', 'agricole', 'paysan', 'elevage', 'betail',
  'arachide', 'mil', 'riz', 'mais', 'manioc', 'tomate', 'oignon',
  'mangue', 'banane', 'cacao', 'cafe', 'coton', 'anacarde',
  'diagnostic', 'symptome', 'carence', 'pourriture', 'tache',
  'jaunissement', 'fletrissement', 'mildiou', 'rouille',
];

export function isOffTopicResponse(text: string): boolean {
  const normalized = stripAccents(text.toLowerCase());
  return !AGRICULTURAL_KEYWORDS.some((kw) => normalized.includes(kw));
}

export const OFF_TOPIC_REDIRECT = 'Je suis Agri\'Gui AI, votre conseiller agricole. Posez-moi une question sur vos cultures, maladies, ou traitements. 🌱';

// ── Combined Safety Check ──

export interface SafetyCheckResult {
  bannedSubstances: string[];
  isOffTopic: boolean;
  hasDosage: boolean;
  hasUnqualifiedDosage: boolean;
}

export function checkResponseSafety(text: string): SafetyCheckResult {
  const banned = containsBannedSubstance(text);
  const hasDosage = containsDosageInfo(text);
  return {
    bannedSubstances: banned.substances,
    isOffTopic: isOffTopicResponse(text),
    hasDosage,
    hasUnqualifiedDosage: hasDosage && containsUnqualifiedDosage(text),
  };
}
