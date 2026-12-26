import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { resetConfigCache } from '../../src/lib/config.js';
import {
  signDashboardToken,
  verifyDashboardToken,
  AGENT_DASHBOARD_TOKEN_TTL_MS,
} from '../../src/lib/dashboard-token.js';

const TEST_ENV = {
  DATABASE_URL: 'postgresql://localhost/test',
  WHATSAPP_TOKEN: 'test_wa_token',
  WHATSAPP_VERIFY_TOKEN: 'my_verify_token',
  WHATSAPP_PHONE_NUMBER_ID: '999888777',
  CLAUDE_API_KEY: 'sk-ant-test',
  ADMIN_API_KEY: 'admin_secret_key',
  WHATSAPP_APP_SECRET: 'test_app_secret',
};

describe('dashboard-token', () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    resetConfigCache();
    process.env = { ...originalEnv, ...TEST_ENV };
  });

  afterEach(() => {
    process.env = { ...originalEnv };
    resetConfigCache();
  });

  it('round-trips a valid token to its claims', () => {
    const token = signDashboardToken('prof_agent', 3);
    expect(verifyDashboardToken(token)).toEqual({ profileId: 'prof_agent', tokenVersion: 3 });
  });

  it('rejects a token with a tampered signature', () => {
    const token = signDashboardToken('prof_agent', 0);
    const tampered = token.slice(0, -2) + (token.endsWith('aa') ? 'bb' : 'aa');
    expect(verifyDashboardToken(tampered)).toBeNull();
  });

  it('rejects a token with a tampered payload (signature no longer matches)', () => {
    const token = signDashboardToken('prof_agent', 0);
    const [, sig] = token.split('.');
    const forgedBody = Buffer.from(JSON.stringify({ s: 'agent', p: 'prof_attacker', v: 0, e: Date.now() + 10000 })).toString('base64url');
    expect(verifyDashboardToken(`${forgedBody}.${sig}`)).toBeNull();
  });

  it('rejects an expired token', () => {
    const token = signDashboardToken('prof_agent', 0, -1000);
    expect(verifyDashboardToken(token)).toBeNull();
  });

  it('rejects a token signed with a different secret', () => {
    const token = signDashboardToken('prof_agent', 0);
    process.env.WHATSAPP_APP_SECRET = 'a_different_secret';
    resetConfigCache();
    expect(verifyDashboardToken(token)).toBeNull();
  });

  it('rejects malformed / empty input', () => {
    expect(verifyDashboardToken('')).toBeNull();
    expect(verifyDashboardToken(undefined)).toBeNull();
    expect(verifyDashboardToken(null)).toBeNull();
    expect(verifyDashboardToken('no-dot')).toBeNull();
    expect(verifyDashboardToken('.onlysig')).toBeNull();
  });

  it('uses a 48h default TTL', () => {
    expect(AGENT_DASHBOARD_TOKEN_TTL_MS).toBe(48 * 60 * 60 * 1000);
  });

  it('refuses a signature with multi-byte characters instead of throwing', () => {
    expect(verifyDashboardToken(`x.${'é'.repeat(43)}`)).toBeNull();
  });
});
