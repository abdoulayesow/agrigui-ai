import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { resetConfigCache } from '../../src/lib/config.js';

vi.mock('../../src/lib/prisma.js', () => ({
  prisma: {
    profile: { findUnique: vi.fn() },
    allowedPhone: { findUnique: vi.fn() },
  },
}));

vi.mock('../../src/services/agent-dashboard.js', () => ({
  getAgentDashboard: vi.fn(),
  buildAgentDashboardUrl: vi.fn(),
}));

import { prisma } from '../../src/lib/prisma.js';
import { getAgentDashboard } from '../../src/services/agent-dashboard.js';
import { signDashboardToken } from '../../src/lib/dashboard-token.js';
import { app } from '../../src/index.js';

const profileFindUnique = prisma.profile.findUnique as unknown as ReturnType<typeof vi.fn>;
const mockGetDashboard = getAgentDashboard as unknown as ReturnType<typeof vi.fn>;

const TEST_ENV = {
  DATABASE_URL: 'postgresql://localhost/test',
  WHATSAPP_TOKEN: 'test_wa_token',
  WHATSAPP_VERIFY_TOKEN: 'my_verify_token',
  WHATSAPP_PHONE_NUMBER_ID: '999888777',
  CLAUDE_API_KEY: 'sk-ant-test',
  ADMIN_API_KEY: 'admin_secret_key',
  WHATSAPP_APP_SECRET: 'test_app_secret',
};

const AGENT_PROFILE = { role: 'agent', tokenVersion: 0, displayName: 'Aminata', account: { phoneNumber: '224620000001' } };

const DASHBOARD_DATA = {
  agentName: 'Aminata',
  referralLink: 'https://wa.me/224623098676?text=REF',
  totalReferred: 2,
  farmers: [],
  topCrops: [],
};

describe('agent dashboard routes', () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    resetConfigCache();
    process.env = { ...originalEnv, ...TEST_ENV };
    vi.clearAllMocks();
  });

  afterEach(() => {
    process.env = { ...originalEnv };
    resetConfigCache();
  });

  describe('GET /agent/api/dashboard', () => {
    it('returns 401 without a cookie', async () => {
      const res = await app.request('/agent/api/dashboard');
      expect(res.status).toBe(401);
      expect(profileFindUnique).not.toHaveBeenCalled();
    });

    it('returns 401 for a tampered cookie token', async () => {
      const res = await app.request('/agent/api/dashboard', {
        headers: { Cookie: 'agrigui_agent=garbage.value' },
      });
      expect(res.status).toBe(401);
    });

    it('returns dashboard data for a valid agent token', async () => {
      profileFindUnique.mockResolvedValue(AGENT_PROFILE);
      vi.mocked(prisma.allowedPhone.findUnique).mockResolvedValue({ isActive: true } as never);
      mockGetDashboard.mockResolvedValue(DASHBOARD_DATA);
      const token = signDashboardToken('prof_agent', 0);

      const res = await app.request('/agent/api/dashboard', {
        headers: { Cookie: `agrigui_agent=${token}` },
      });

      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.agentName).toBe('Aminata');
      expect(body.totalReferred).toBe(2);
      expect(mockGetDashboard).toHaveBeenCalledWith('prof_agent', 'Aminata');
    });

    it('returns 401 when the agent\'s access was withdrawn', async () => {
      profileFindUnique.mockResolvedValue(AGENT_PROFILE);
      vi.mocked(prisma.allowedPhone.findUnique).mockResolvedValue({ isActive: false } as never);

      const res = await app.request('/agent/api/dashboard', {
        headers: { Cookie: `agrigui_agent=${signDashboardToken('prof_agent', 0)}` },
      });

      expect(res.status).toBe(401);
      expect(mockGetDashboard).not.toHaveBeenCalled();
    });

    it('returns 401 when the profile is not an agent', async () => {
      profileFindUnique.mockResolvedValue({ role: 'farmer', tokenVersion: 0 });
      const token = signDashboardToken('prof_x', 0);

      const res = await app.request('/agent/api/dashboard', {
        headers: { Cookie: `agrigui_agent=${token}` },
      });

      expect(res.status).toBe(401);
      expect(mockGetDashboard).not.toHaveBeenCalled();
    });

    it('returns 401 when tokenVersion no longer matches (revoked)', async () => {
      profileFindUnique.mockResolvedValue({ role: 'agent', tokenVersion: 1 });
      const token = signDashboardToken('prof_agent', 0); // old version

      const res = await app.request('/agent/api/dashboard', {
        headers: { Cookie: `agrigui_agent=${token}` },
      });

      expect(res.status).toBe(401);
      expect(mockGetDashboard).not.toHaveBeenCalled();
    });

    it('returns 401 when the profile no longer exists', async () => {
      profileFindUnique.mockResolvedValue(null);
      const token = signDashboardToken('prof_gone', 0);

      const res = await app.request('/agent/api/dashboard', {
        headers: { Cookie: `agrigui_agent=${token}` },
      });

      expect(res.status).toBe(401);
    });
  });

  describe('GET /agent', () => {
    it('moves a magic-link token into an HttpOnly cookie and redirects to a clean URL', async () => {
      const token = signDashboardToken('prof_agent', 0);
      const res = await app.request(`/agent?token=${encodeURIComponent(token)}`);

      expect(res.status).toBe(302);
      expect(res.headers.get('location')).toBe('/agent');
      const setCookie = res.headers.get('set-cookie') ?? '';
      expect(setCookie).toContain('agrigui_agent=');
      expect(setCookie).toContain('HttpOnly');
      expect(setCookie).toContain('SameSite=Strict');
      // PUBLIC_APP_URL defaults to the prod https origin → Secure is set
      expect(setCookie).toContain('Secure');
    });

    it('omits Secure when the configured public origin is http (dev/staging)', async () => {
      process.env.PUBLIC_APP_URL = 'http://localhost:3000';
      resetConfigCache();
      const token = signDashboardToken('prof_agent', 0);
      const res = await app.request(`/agent?token=${encodeURIComponent(token)}`);

      expect(res.status).toBe(302);
      // http origin → non-Secure cookie so the browser still stores it and the flow works
      expect(res.headers.get('set-cookie') ?? '').not.toContain('Secure');
    });

    it('serves the dashboard shell HTML without a token', async () => {
      const res = await app.request('/agent');
      expect(res.status).toBe(200);
      const html = await res.text();
      expect(html).toContain('Tableau de bord agent');
      expect(html).toContain('id="content"');
    });
  });
});
