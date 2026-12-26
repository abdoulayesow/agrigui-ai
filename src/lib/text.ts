/**
 * Shared text normalization utilities for intent detection and onboarding.
 */

const COMBINING_MARKS = new RegExp('[\\u0300-\\u036f]', 'g');

export function stripAccents(text: string): string {
  return text.normalize('NFD').replace(COMBINING_MARKS, '');
}

export function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function matchesWithBoundary(normalizedText: string, normalizedTerm: string): boolean {
  const pattern = new RegExp(`\\b${escapeRegExp(normalizedTerm)}\\b`, 'i');
  return pattern.test(normalizedText);
}

/**
 * One precompiled whole-word matcher for a keyword list, tested against
 * accent-stripped lowercase text. With `plural`, each keyword may end in "s"/"x"
 * ("tarifs", "fournisseurs", "semences").
 */
export function buildWordPattern(terms: readonly string[], { plural = false } = {}): RegExp {
  const alternation = terms.map((term) => escapeRegExp(stripAccents(term.toLowerCase()))).join('|');
  return new RegExp(`\\b(?:${alternation})${plural ? '[sx]?' : ''}\\b`);
}

/** Straighten typographic apostrophes (‘ ’ ′ and backtick) to ASCII "'". */
export function normalizeApostrophes(text: string): string {
  return text.replace(/[\u2018\u2019\u2032`]/g, '\'');
}

/** Uppercase the first character (used to display crop names). */
export function capitalizeFirst(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

export function stripPlural(word: string): string {
  return word.endsWith('s') && word.length > 4 ? word.slice(0, -1) : word;
}

// Control chars (except tab/newline/CR, handled as whitespace), zero-width and bidi overrides.
// eslint-disable-next-line no-control-regex -- matching control characters is the point
const INVISIBLE_OR_CONTROL = /[\x00-\x08\x0b\x0c\x0e-\x1f\x7f-\x9f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g;

/**
 * Sanitize user free text at ingestion: drop control/zero-width/bidi characters,
 * collapse whitespace runs to one space — a single line unless `multiline`, which
 * keeps single line breaks — and cap at `maxLength` code points.
 */
export function sanitizeUserText(text: string, maxLength = 200, { multiline = false } = {}): string {
  const cleaned = text.replace(INVISIBLE_OR_CONTROL, '');
  const collapsed = (
    multiline
      ? cleaned.replace(/[^\S\n]+/g, ' ').replace(/\s*\n\s*/g, '\n')
      : cleaned.replace(/\s+/g, ' ')
  ).trim();
  // UTF-16 length ≥ code points, so short text needs no split; long text is cut by
  // code point so an emoji at the boundary is never halved.
  return collapsed.length <= maxLength ? collapsed : Array.from(collapsed).slice(0, maxLength).join('');
}
