// Admin dashboard sticky topbar HTML

export function topbarHtml(): string {
  return `
    <!-- Topbar -->
    <div class="topbar">
      <div class="topbar-inner">
        <a href="/" class="topbar-brand">
          <span>🌾</span> Agri'Gui AI
          <span class="topbar-badge">Admin</span>
        </a>
        <div class="topbar-actions">
          <button class="btn btn-ghost btn-sm" data-act="handleLogout" title="Se déconnecter">
            Déconnexion
          </button>
        </div>
      </div>
    </div>`;
}
