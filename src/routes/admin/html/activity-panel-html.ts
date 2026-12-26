// Admin activity panel HTML — "Activité" tab (Story 9.10)

export function activityPanelHtml(): string {
  return `
      <!-- ═══════ PANEL: Activity ═══════ -->
      <div id="panelActivity" style="display:none">

        <!-- Header -->
        <div class="page-header">
          <h2>Activité & utilisation</h2>
          <p>Utilisation de la plateforme et historique des actions administratives.</p>
        </div>

        <!-- Usage metrics (7 derniers jours) -->
        <div class="stats-row">
          <div class="stat-card">
            <div class="stat-label">Messages reçus (7j)</div>
            <div class="stat-value" id="statUsageInbound">—</div>
          </div>
          <div class="stat-card">
            <div class="stat-label">Réponses envoyées (7j)</div>
            <div class="stat-value" id="statUsageOutbound">—</div>
          </div>
          <div class="stat-card">
            <div class="stat-label">Profils actifs (7j)</div>
            <div class="stat-value" id="statUsageActive">—</div>
          </div>
          <div class="stat-card">
            <div class="stat-label">Diagnostics photo (7j)</div>
            <div class="stat-value" id="statUsageDiagnoses">—</div>
          </div>
          <div class="stat-card">
            <div class="stat-label">Onboarding complété</div>
            <div class="stat-value" id="statUsageCompletion">—</div>
          </div>
        </div>

        <!-- Stats -->
        <div class="stats-row">
          <div class="stat-card">
            <div class="stat-label">Total actions</div>
            <div class="stat-value" id="statActivityTotal">—</div>
          </div>
          <div class="stat-card">
            <div class="stat-label">Aujourd'hui</div>
            <div class="stat-value" id="statActivityToday">—</div>
          </div>
        </div>

        <!-- Filters -->
        <div class="activity-filters">
          <select id="activityActionFilter" class="form-input" data-chg="loadActivityLogs" style="max-width:220px">
            <option value="">Toutes les actions</option>
            <option value="phone_added">Numéro ajouté</option>
            <option value="phone_reactivated">Numéro réactivé</option>
            <option value="phone_deactivated">Numéro désactivé</option>
            <option value="phone_updated">Numéro modifié</option>
            <option value="request_approved">Demande approuvée</option>
            <option value="request_denied">Demande refusée</option>
            <option value="user_reset_soft">Réinit. douce</option>
            <option value="user_reset_full">Réinit. complète</option>
          </select>
          <input type="date" id="activityStartDate" class="form-input" data-chg="loadActivityLogs" style="max-width:160px" placeholder="Date début">
          <input type="date" id="activityEndDate" class="form-input" data-chg="loadActivityLogs" style="max-width:160px" placeholder="Date fin">
        </div>

        <!-- Table -->
        <div class="table-section">
          <div class="table-header">
            <h3>Historique</h3>
          </div>
          <div class="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Action</th>
                  <th>Téléphone</th>
                  <th>Détails</th>
                  <th>Date</th>
                </tr>
              </thead>
              <tbody id="activityTableBody">
                <tr>
                  <td colspan="4">
                    <div class="empty-state">
                      <div class="spinner dark" style="width:24px;height:24px;margin:0 auto 0.75rem"></div>
                      <p>Chargement...</p>
                    </div>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
          <div class="table-footer">
            <span id="activityTableInfo">—</span>
            <div class="pagination" id="activityPagination"></div>
          </div>
        </div>

      </div>`;
}
