import crypto from 'node:crypto';
import type { CountryCode } from '../types/domain.js';
import { sanitizeUserText } from './text.js';

const cfaFormatter = new Intl.NumberFormat('fr-SN', {
  style: 'currency',
  currency: 'XOF',
  minimumFractionDigits: 0,
});

const gnfFormatter = new Intl.NumberFormat('fr-GN', {
  style: 'currency',
  currency: 'GNF',
  minimumFractionDigits: 0,
});

export function formatCurrency(amount: number, countryCode: CountryCode = 'SN'): string {
  if (countryCode === 'GN') {
    return gnfFormatter.format(amount);
  }
  return cfaFormatter.format(amount);
}

export function formatCurrencyPerKg(amount: number, countryCode: CountryCode = 'SN'): string {
  return `${formatCurrency(amount, countryCode)}/kg`;
}

/** @deprecated Use formatCurrency(amount, countryCode) instead */
export function formatCFA(amount: number): string {
  return cfaFormatter.format(amount);
}

/** @deprecated Use formatCurrencyPerKg(amount, countryCode) instead */
export function formatCFAPerKg(amount: number): string {
  return `${formatCFA(amount)}/kg`;
}

/** Long French date, e.g. "15 mars 2026" (used in price messages). */
export function formatFrDate(date: Date): string {
  return date.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
}

export function formatPhoneNumber(phone: string): string {
  const cleaned = phone.replace(/\D/g, '');

  // Senegal: 9 local digits starting with 7 or 3
  if (cleaned.length === 9 && (cleaned.startsWith('7') || cleaned.startsWith('3'))) {
    return formatPhoneNumber(`221${cleaned}`);
  }

  // Senegal: +221 XX XXX XX XX (12 digits total)
  if (cleaned.startsWith('221') && cleaned.length === 12) {
    const local = cleaned.slice(3);
    return `+221 ${local.slice(0, 2)} ${local.slice(2, 5)} ${local.slice(5, 7)} ${local.slice(7)}`;
  }

  // Guinea: +224 XXX XX XX XX (12 digits total)
  if (cleaned.startsWith('224') && cleaned.length === 12) {
    const local = cleaned.slice(3);
    return `+224 ${local.slice(0, 3)} ${local.slice(3, 5)} ${local.slice(5, 7)} ${local.slice(7)}`;
  }

  // Ivory Coast: +225 XX XX XX XX XX (13 digits total, 10-digit local)
  if (cleaned.startsWith('225') && cleaned.length === 13) {
    const local = cleaned.slice(3);
    return `+225 ${local.slice(0, 2)} ${local.slice(2, 4)} ${local.slice(4, 6)} ${local.slice(6, 8)} ${local.slice(8)}`;
  }

  return `+${cleaned}`;
}

/**
 * One-way HMAC of a phone number for storage in audit/dead-letter tables.
 * Returns the full HMAC-SHA256 hex with no cleartext digits, so the stored
 * value is not reversible to the original number. Requires a secret — there is
 * deliberately no default key fallback (a weak default would defeat the hash).
 */
export function hashPhoneForStorage(phone: string, secret?: string): string {
  const cleaned = phone.replace(/\D/g, '');
  const key = secret ?? process.env.WHATSAPP_APP_SECRET;
  if (!key) {
    throw new Error('hashPhoneForStorage requires WHATSAPP_APP_SECRET or an explicit secret');
  }
  return crypto.createHmac('sha256', key).update(cleaned).digest('hex');
}

export function redactPhoneNumber(phone: string): string {
  const cleaned = phone.replace(/\D/g, '');
  if (cleaned.length >= 6) {
    return `${cleaned.slice(0, 3)}***${cleaned.slice(-3)}`;
  }
  return '***';
}

const MAX_LOGGED_PATH_LENGTH = 300;
// Six digits or more, with up to three separators between two digits, which a URL
// may percent-encode. The upper bound keeps the match time linear.
const PHONE_IN_PATH = /\d(?:(?:%[0-9a-f]{2}|[-.+() ]){0,3}\d){5,}/gi;

/**
 * A URL path as it may appear in the log: one short line, without phone numbers.
 * Anyone can choose the path, and an encoded line break would start a fake entry.
 */
export function pathForLog(path: string): string {
  return sanitizeUserText(path, MAX_LOGGED_PATH_LENGTH).replace(PHONE_IN_PATH, '[redacted]');
}

/**
 * Normalize a phone number for equality comparison by stripping the leading
 * `+`, spaces, and hyphens. Used to compare a WhatsApp sender (e.g. `224623...`)
 * against a configured value that may carry formatting (e.g. `+224 623 ...`).
 */
export function normalizePhone(phone: string): string {
  return phone.replace(/[+\s-]/g, '');
}
