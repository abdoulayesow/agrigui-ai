// Admin access requests panel HTML — "Demandes d'accès" tab

export function requestsPanelHtml(): string {
  return `
      <!-- ═══════ PANEL: Access Requests ═══════ -->
      <div id="panelRequests" style="display:none">

        <!-- Header -->
        <div class="page-header">
          <h2>Demandes d'accès</h2>
          <p>Consultez et gérez les demandes d'accès des utilisateurs.</p>
        </div>

        <!-- Stats -->
        <div class="stats-row">
          <div class="stat-card" data-stat="pending">
            <div class="stat-label">En attente</div>
            <div class="stat-value" id="statPending">—</div>
          </div>
          <div class="stat-card" data-stat="approved">
            <div class="stat-label">Approuvées aujourd'hui</div>
            <div class="stat-value" id="statApprovedToday">—</div>
          </div>
          <div class="stat-card" data-stat="total">
            <div class="stat-label">Total demandes</div>
            <div class="stat-value" id="statTotalRequests">—</div>
          </div>
        </div>

        <!-- Add Request Form -->
        <div class="add-section">
          <h3>Ajouter une demande</h3>
          <form class="add-form" id="addRequestForm">
            <div class="form-group">
              <label for="newRequestPhone">Numéro de téléphone</label>
              <input type="tel" id="newRequestPhone" class="form-input" placeholder="224623098676" required>
              <div class="form-hint">Format sans + ni espaces (ex: 224623098676)</div>
            </div>
            <div class="form-group">
              <label for="newRequestName">Nom (optionnel)</label>
              <input type="text" id="newRequestName" class="form-input" placeholder="Ex: Moussa Camara">
            </div>
            <button type="submit" class="btn btn-primary btn-sm">Ajouter</button>
          </form>
        </div>

        <!-- Table -->
        <div class="table-section">
          <div class="table-header">
            <h3>Liste des demandes</h3>
            <div class="table-filters">
              <button class="filter-btn active" data-rfilter="all" data-act="setRequestFilter">Tous</button>
              <button class="filter-btn" data-rfilter="IN_PROGRESS" data-act="setRequestFilter">En cours</button>
              <button class="filter-btn" data-rfilter="PENDING" data-act="setRequestFilter">En attente</button>
              <button class="filter-btn" data-rfilter="APPROVED" data-act="setRequestFilter">Approuvées</button>
              <button class="filter-btn" data-rfilter="DENIED" data-act="setRequestFilter">Refusées</button>
              <button class="btn btn-ghost btn-sm" data-act="loadAccessRequests" title="Actualiser">&#8635; Actualiser</button>
            </div>
          </div>
          <div class="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Nom</th>
                  <th>Téléphone</th>
                  <th>Pays</th>
                  <th>Région</th>
                  <th>Cultures</th>
                  <th>Rôle</th>
                  <th>Statut</th>
                  <th>Date</th>
                  <th style="text-align:right">Actions</th>
                </tr>
              </thead>
              <tbody id="requestTableBody">
                <tr>
                  <td colspan="9">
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
            <span id="requestTableInfo">—</span>
            <div class="pagination" id="requestPagination"></div>
          </div>
        </div>

      </div>

  <!-- Denial Reason Modal -->
  <div class="modal-overlay" id="denyModal" role="dialog" aria-modal="true" aria-labelledby="denyModalTitle">
    <div class="modal-card">
      <h3 id="denyModalTitle">Refuser la demande</h3>
      <p id="denyModalSubject"></p>
      <textarea id="denyReasonInput" placeholder="Motif du refus (optionnel)..."></textarea>
      <div class="modal-actions">
        <button class="btn btn-ghost btn-sm" data-act="closeDenyModal">Annuler</button>
        <button class="btn btn-danger-outline btn-sm" id="denyModalConfirmBtn" data-act="confirmDeny">Confirmer le refus</button>
      </div>
    </div>
  </div>`;
}
