// Extension-agent dashboard (Story 8.4). Self-service, scoped to one agent.
//
// Mounted at its own top-level /agent prefix — agents are not admins and this app
// brings its own cookie/magic-link auth, so it deliberately sits outside the
// ADMIN_API_KEY-gated `admin` namespace (no mount-order coupling). Auth is a
// WhatsApp-delivered magic-link: GET /agent?token=… stashes the token in an
// HttpOnly cookie and redirects to a clean URL, so the secret never lingers in
// browser history / referrer / logs. The JSON API reads the cookie and re-checks
// role + tokenVersion against the live profile.

import { Hono } from 'hono';
import { getCookie, setCookie } from 'hono/cookie';
import { headBoilerplate, CSS_RESET, CSS_VARIABLES } from '../../lib/html-shell.js';
import { getConfig } from '../../lib/config.js';
import { prisma } from '../../lib/prisma.js';
import { verifyDashboardToken, AGENT_DASHBOARD_TOKEN_TTL_MS } from '../../lib/dashboard-token.js';
import { isPhoneAuthorized } from '../../services/authorization.js';
import { getAgentDashboard } from '../../services/agent-dashboard.js';
import { agentCss } from './agent-css.js';
import { agentJs } from './agent-js.js';

const COOKIE_NAME = 'agrigui_agent';

const agentUi = new Hono();

// Token-authed JSON data. Re-loads the profile and re-checks role + tokenVersion —
// a baked-in role is never trusted (handles demotion/deletion/revocation).
agentUi.get('/api/dashboard', async (c) => {
  const claims = verifyDashboardToken(getCookie(c, COOKIE_NAME));
  if (!claims) return c.json({ error: 'Unauthorized' }, 401);

  const profile = await prisma.profile.findUnique({
    where: { id: claims.profileId },
    select: { role: true, tokenVersion: true, displayName: true, account: { select: { phoneNumber: true } } },
  });
  if (!profile || profile.role !== 'agent' || profile.tokenVersion !== claims.tokenVersion) {
    return c.json({ error: 'Unauthorized' }, 401);
  }
  // Withdrawing access must also close the dashboard: it shows other people's data.
  if (!(await isPhoneAuthorized(profile.account.phoneNumber))) {
    return c.json({ error: 'Unauthorized' }, 401);
  }

  const data = await getAgentDashboard(claims.profileId, profile.displayName);
  return c.json(data);
});

agentUi.get('/', (c) => {
  // First hit from the magic-link: move a VALID token into an HttpOnly cookie and
  // redirect to a clean URL so it leaves the address bar / history. A malformed or
  // expired token is ignored (no cookie set) — we fall through to the shell, which
  // renders the error state, rather than persisting garbage for 48h.
  const token = c.req.query('token');
  if (token && verifyDashboardToken(token)) {
    setCookie(c, COOKIE_NAME, token, {
      httpOnly: true,
      // Secure is derived from the configured public origin, NOT a per-request
      // X-Forwarded-Proto header: PUBLIC_APP_URL is the authoritative, proxy-independent
      // scheme of the URL the magic link itself points to, so it can't be silently
      // downgraded by a proxy that drops the header. An http dev/staging deployment
      // already sets an http PUBLIC_APP_URL (its magic links require it), so Secure
      // correctly relaxes there while prod (https) always gets it.
      secure: getConfig().PUBLIC_APP_URL.startsWith('https'),
      sameSite: 'Strict',
      path: '/agent',
      maxAge: Math.floor(AGENT_DASHBOARD_TOKEN_TTL_MS / 1000),
    });
    return c.redirect('/agent');
  }

  const nonce = c.get('secureHeadersNonce') ?? '';
  return c.html(`<!DOCTYPE html>
<html lang="fr">
<head>
  ${headBoilerplate('Tableau de bord agent')}
  <style>
    ${CSS_RESET}
    ${CSS_VARIABLES}
    ${agentCss()}
  </style>
</head>
<body>
  <div class="topbar"><span class="emoji">🌾</span> Agri'Gui AI — Agent</div>
  <div class="wrap">
    <div id="content"><div class="loading">Chargement…</div></div>
  </div>
  <script nonce="${nonce}">
    ${agentJs()}
  </script>
</body>
</html>`);
});

export { agentUi };
