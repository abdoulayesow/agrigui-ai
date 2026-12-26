import { isIPv6 } from 'node:net';
import type { Context } from 'hono';

// Production sits behind Cloudflare (via Render), which overwrites this header
// with the address it saw.
export const TRUSTED_CLIENT_IP_HEADER = 'cf-connecting-ip';

const FORWARDED_FOR_HEADER = 'x-forwarded-for';

export const UNKNOWN_CLIENT_IP = 'unknown';

// Degraded fallback for hosting without Cloudflare. Only the right-most entry
// is used: the nearest proxy appended it, while a caller can put anything in
// the entries to its left.
function nearestProxyEntry(forwardedFor: string | undefined): string | undefined {
  return forwardedFor?.split(',').at(-1)?.trim() || undefined;
}

// One IPv6 connection usually owns a whole /64 and can send from any address in
// it, so limits must count the /64. IPv4 addresses are returned unchanged.
function asOneCaller(address: string): string {
  if (!isIPv6(address) || address.includes('.')) return address;
  const [head, tail] = address.split('::').map((part) => (part ? part.split(':') : []));
  const zeros = tail ? Array<string>(8 - head.length - tail.length).fill('0') : [];
  const network = [...head, ...zeros, ...(tail ?? [])].slice(0, 4);
  return `${network.map((group) => parseInt(group, 16).toString(16)).join(':')}::/64`;
}

// The address Cloudflare saw (its /64 for IPv6), or undefined when the header
// is absent.
export function trustedClientIp(c: Context): string | undefined {
  const address = c.req.header(TRUSTED_CLIENT_IP_HEADER)?.trim();
  return address ? asOneCaller(address) : undefined;
}

export function clientIp(c: Context): string {
  const forwarded = nearestProxyEntry(c.req.header(FORWARDED_FOR_HEADER));
  return trustedClientIp(c) ?? (forwarded ? asOneCaller(forwarded) : UNKNOWN_CLIENT_IP);
}

let trustedHeaderReported = false;

// Says once per process whether the trusted header arrives, so a deploy can be
// checked from the logs. Never logs an address.
export function reportTrustedHeaderOnce(c: Context): void {
  if (trustedHeaderReported) return;
  trustedHeaderReported = true;
  const present = trustedClientIp(c) !== undefined;
  console.warn(
    present
      ? `[client-ip] ${TRUSTED_CLIENT_IP_HEADER} is present; rate limits use it.`
      : `[client-ip] ${TRUSTED_CLIENT_IP_HEADER} is missing; rate limits fall back to ${FORWARDED_FOR_HEADER}.`,
  );
}

export function resetTrustedHeaderReport(): void {
  trustedHeaderReported = false;
}
