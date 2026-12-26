// Stateless, signed magic-link tokens for the self-service agent dashboard
// (Story 8.4). Reuses the same HMAC-SHA256 + WHATSAPP_APP_SECRET trust anchor as
// hashPhoneForStorage — no new credential store, no session table.
//
// A token is `base64url(payload).hmac` where payload binds the agent's profileId
// and their Profile.tokenVersion. Bumping tokenVersion (per-agent) or rotating
// WHATSAPP_APP_SECRET (global) invalidates every outstanding link. The verifier
// only proves the payload is authentic and unexpired; the caller MUST re-load the
// profile and re-check role + tokenVersion at request time (a baked-in role must
// never be trusted after a demotion/deletion).

import crypto from 'node:crypto';
import { getConfig } from './config.js';

const SUBJECT = 'agent';

/** Magic-links are short-lived; the agent re-requests one in WhatsApp on demand. */
export const AGENT_DASHBOARD_TOKEN_TTL_MS = 48 * 60 * 60 * 1000; // 48h

export interface DashboardTokenClaims {
  profileId: string;
  tokenVersion: number;
}

interface TokenPayload {
  s: string; // subject
  p: string; // profileId
  v: number; // tokenVersion
  e: number; // expiry (epoch ms)
}

function hmac(data: string): string {
  return crypto.createHmac('sha256', getConfig().WHATSAPP_APP_SECRET).update(data).digest('base64url');
}

export function signDashboardToken(
  profileId: string,
  tokenVersion: number,
  ttlMs: number = AGENT_DASHBOARD_TOKEN_TTL_MS,
): string {
  const payload: TokenPayload = { s: SUBJECT, p: profileId, v: tokenVersion, e: Date.now() + ttlMs };
  const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
  return `${body}.${hmac(body)}`;
}

/**
 * Verify a token's signature, subject, and expiry. Returns the claims, or null
 * if anything fails. Does NOT touch the DB — the caller validates tokenVersion
 * and role against the live profile.
 */
export function verifyDashboardToken(token: string | undefined | null): DashboardTokenClaims | null {
  if (!token || typeof token !== 'string') return null;
  const dot = token.lastIndexOf('.');
  if (dot <= 0) return null;

  const body = token.slice(0, dot);
  const sig = Buffer.from(token.slice(dot + 1));
  const expected = Buffer.from(hmac(body));
  // Compare bytes, not characters: timingSafeEqual throws on unequal byte lengths.
  if (sig.length !== expected.length) return null;
  if (!crypto.timingSafeEqual(sig, expected)) return null;

  let payload: TokenPayload;
  try {
    payload = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')) as TokenPayload;
  } catch {
    return null;
  }

  if (payload.s !== SUBJECT) return null;
  if (typeof payload.p !== 'string' || typeof payload.v !== 'number' || typeof payload.e !== 'number') return null;
  if (Date.now() > payload.e) return null;

  return { profileId: payload.p, tokenVersion: payload.v };
}
