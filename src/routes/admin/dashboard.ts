// Admin dashboard route — composes all modules into the full page

import { Hono } from 'hono';
import { headBoilerplate, CSS_RESET, CSS_VARIABLES } from '../../lib/html-shell.js';
import { dashboardCss } from './css/dashboard-css.js';
import { loginHtml } from './html/login-html.js';
import { topbarHtml } from './html/topbar-html.js';
import { phonesPanelHtml } from './html/phones-panel-html.js';
import { requestsPanelHtml } from './html/requests-panel-html.js';
import { activityPanelHtml } from './html/activity-panel-html.js';
import { dashboardJs } from './js/dashboard-js.js';

const adminUi = new Hono();

adminUi.get('/dashboard', (c) => {
  const nonce = c.get('secureHeadersNonce') ?? '';
  return c.html(`<!DOCTYPE html>
<html lang="fr">
<head>
  ${headBoilerplate('Administration')}
  <style>
    ${CSS_RESET}
    ${CSS_VARIABLES}
    ${dashboardCss()}
  </style>
</head>
<body>

  ${loginHtml()}

  <!-- ═══════ DASHBOARD ═══════ -->
  <div id="dashboard" class="dashboard">

    ${topbarHtml()}

    <!-- Main -->
    <div class="main">

      <!-- Tab Bar -->
      <div class="tab-bar">
        <button class="tab active" data-tab="phones" data-act="switchTab">
          Numéros autorisés
        </button>
        <button class="tab" data-tab="requests" data-act="switchTab">
          Demandes d'accès
          <span class="tab-badge" id="pendingBadge" style="display:none">0</span>
        </button>
        <button class="tab" data-tab="activity" data-act="switchTab">
          Activité
        </button>
      </div>

      ${phonesPanelHtml()}

      ${requestsPanelHtml()}

      ${activityPanelHtml()}

    </div>
  </div>

  <!-- Toast Container -->
  <div class="toast-container" id="toastContainer"></div>

  <script nonce="${nonce}">
    ${dashboardJs()}
  </script>

</body>
</html>`);
});

export { adminUi };
