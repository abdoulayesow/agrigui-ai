// Admin phones panel HTML — "Numéros autorisés" tab

export function phonesPanelHtml(): string {
  return `
      <!-- ═══════ PANEL: Phones ═══════ -->
      <div id="panelPhones">

        <!-- Header -->
        <div class="page-header">
          <h2>Numéros autorisés</h2>
          <p>Gérez les numéros de téléphone ayant accès au service Agri'Gui AI.</p>
        </div>

        <!-- Stats -->
        <div class="stats-row">
          <div class="stat-card" data-stat="total">
            <div class="stat-label">Total</div>
            <div class="stat-value" id="statTotal">—</div>
          </div>
          <div class="stat-card" data-stat="active">
            <div class="stat-label">Actifs</div>
            <div class="stat-value" id="statActive">—</div>
          </div>
          <div class="stat-card" data-stat="inactive">
            <div class="stat-label">Désactivés</div>
            <div class="stat-value" id="statInactive">—</div>
          </div>
        </div>

        <!-- Add Form -->
        <div class="add-section">
          <h3>Ajouter un numéro</h3>
          <form class="add-form" id="addForm">
            <div class="form-group">
              <label for="phoneInput">Numéro de téléphone</label>
              <input type="tel" id="phoneInput" class="form-input" placeholder="221771234567" required>
              <div class="form-hint">Format sans + ni espaces (ex: 221771234567)</div>
            </div>
            <div class="form-group note-group">
              <label for="noteInput">Note (optionnel)</label>
              <input type="text" id="noteInput" class="form-input" placeholder="Ex: Moussa — coopérative de Kaolack">
            </div>
            <button type="submit" class="btn btn-primary btn-sm" id="addBtn">
              Ajouter
            </button>
          </form>
        </div>

        <!-- Search & Country Filters -->
        <div class="search-bar">
          <input type="search" id="phoneSearch" placeholder="Rechercher par numéro ou note..." data-inp="handleSearch">
        </div>
        <div class="country-filters">
          <button class="country-filter-btn active" data-country="all" data-act="setCountryFilter">Tous</button>
          <button class="country-filter-btn" data-country="SN" data-act="setCountryFilter">🇸🇳 SN</button>
          <button class="country-filter-btn" data-country="GN" data-act="setCountryFilter">🇬🇳 GN</button>
          <button class="country-filter-btn" data-country="CI" data-act="setCountryFilter">🇨🇮 CI</button>
        </div>

        <!-- Table -->
        <div class="table-section">
          <div class="table-header">
            <h3>Liste des numéros</h3>
            <div class="table-filters">
              <button class="filter-btn active" data-filter="all" data-act="setFilter">Tous</button>
              <button class="filter-btn" data-filter="true" data-act="setFilter">Actifs</button>
              <button class="filter-btn" data-filter="false" data-act="setFilter">Inactifs</button>
            </div>
          </div>
          <div class="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Téléphone</th>
                  <th>Pays</th>
                  <th>Note</th>
                  <th>Statut</th>
                  <th>Date d'ajout</th>
                  <th style="text-align:right">Actions</th>
                </tr>
              </thead>
              <tbody id="phoneTableBody">
                <tr>
                  <td colspan="6">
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
            <span id="tableInfo">—</span>
            <div class="pagination" id="pagination"></div>
          </div>
        </div>

      </div>

  <!-- User Detail Panel -->
  <div class="detail-panel-overlay" id="detailOverlay" data-act="closeDetailPanel"></div>
  <div class="detail-panel" id="detailPanel">
    <div class="detail-panel-header">
      <h3>Détail utilisateur</h3>
      <button class="detail-panel-close" data-act="closeDetailPanel">&times;</button>
    </div>
    <div id="detailPanelContent">
      <div class="detail-no-user">Sélectionnez un numéro pour voir les détails.</div>
    </div>
  </div>

  <!-- Reset User Modal -->
  <div class="modal-overlay" id="resetModal" role="dialog" aria-modal="true" aria-labelledby="resetModalTitle">
    <div class="modal-card">
      <h3 id="resetModalTitle">Réinitialiser l'utilisateur</h3>
      <p id="resetModalSubject"></p>
      <div class="reset-warning">
        <strong>⚠ Action irréversible</strong>
        Toutes les données de l'utilisateur (profil, conversations, messages, diagnostics) seront définitivement supprimées.
      </div>
      <div class="reset-mode-selector">
        <label class="reset-mode-option">
          <input type="radio" name="resetMode" value="soft" checked>
          <div class="reset-mode-label">
            <strong>Réinitialisation douce</strong>
            <span>Supprime le profil et les données. Le numéro reste autorisé — l'utilisateur recommencera l'inscription.</span>
          </div>
        </label>
        <label class="reset-mode-option">
          <input type="radio" name="resetMode" value="full">
          <div class="reset-mode-label">
            <strong>Réinitialisation complète</strong>
            <span>Supprime tout, y compris l'autorisation du numéro et les demandes d'accès. Le numéro devra être réautorisé.</span>
          </div>
        </label>
      </div>
      <div class="modal-actions">
        <button class="btn btn-ghost btn-sm" data-act="closeResetModal">Annuler</button>
        <button class="btn btn-danger-outline btn-sm" id="resetModalConfirmBtn" data-act="confirmReset">Réinitialiser</button>
      </div>
    </div>
  </div>`;
}
