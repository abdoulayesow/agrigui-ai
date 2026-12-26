// Admin dashboard CSS — all styles as categorized constants

const adminVariables = `
    :root {
      --color-bg: var(--surface-light);
      --color-bg-alt: #efeee9;
      --color-bg-warm: var(--surface-warm);
      --color-surface: #ffffff;
      --color-text: var(--text-dark);
      --color-text-secondary: var(--text-body);
      --color-text-muted: var(--text-muted);
      --color-accent: var(--green);
      --color-accent-light: var(--green-light);
      --color-accent-hover: #245a42;
      --color-accent-subtle: #e8f5e9;
      --color-accent-glow: rgba(45, 106, 79, 0.08);
      --color-border-light: #f0efea;
      --color-danger-hover: #a83229;
      --shadow-glow: 0 0 0 4px var(--color-accent-glow);
    }

    html { scroll-behavior: smooth; }

    body {
      font-family: var(--font-body);
      font-weight: 400;
      line-height: 1.65;
      color: var(--color-text);
      background: var(--color-bg);
      -webkit-font-smoothing: antialiased;
      -moz-osx-font-smoothing: grayscale;
      min-height: 100vh;
    }`;

const loginCss = `
    /* ══════════════════════════════════════════
       LOGIN SCREEN
       ══════════════════════════════════════════ */
    .login-screen {
      min-height: 100vh;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 2rem;
      background: var(--color-bg);
      position: relative;
      overflow: hidden;
    }

    .login-screen::before {
      content: '';
      position: absolute;
      top: -40%;
      right: -20%;
      width: 800px;
      height: 800px;
      border-radius: 50%;
      background: radial-gradient(circle, rgba(45,106,79,0.06) 0%, transparent 70%);
      pointer-events: none;
    }

    .login-screen::after {
      content: '';
      position: absolute;
      bottom: -30%;
      left: -15%;
      width: 600px;
      height: 600px;
      border-radius: 50%;
      background: radial-gradient(circle, rgba(45,106,79,0.04) 0%, transparent 70%);
      pointer-events: none;
    }

    .login-card {
      width: 100%;
      max-width: 400px;
      background: var(--color-surface);
      border: 1px solid var(--color-border);
      border-radius: var(--radius-lg);
      padding: 3rem 2.5rem;
      box-shadow: var(--shadow-lg);
      animation: fadeUp 0.6s cubic-bezier(0.16, 1, 0.3, 1) forwards;
      position: relative;
      z-index: 1;
    }

    .login-brand {
      text-align: center;
      margin-bottom: 2.5rem;
    }

    .login-brand-icon {
      font-size: 2.25rem;
      display: block;
      margin-bottom: 0.75rem;
    }

    .login-brand h1 {
      font-family: var(--font-display);
      font-size: 1.6rem;
      font-weight: 600;
      color: var(--color-text);
      letter-spacing: -0.01em;
    }

    .login-brand p {
      font-size: 0.88rem;
      color: var(--color-text-muted);
      margin-top: 0.4rem;
      font-weight: 400;
      letter-spacing: 0.01em;
    }

    .form-group {
      margin-bottom: 1.5rem;
    }

    .form-group label {
      display: block;
      font-size: 0.75rem;
      font-weight: 600;
      letter-spacing: 0.08em;
      text-transform: uppercase;
      color: var(--color-text-secondary);
      margin-bottom: 0.6rem;
    }

    .form-input {
      width: 100%;
      padding: 0.85rem 1.1rem;
      font-family: var(--font-body);
      font-size: 0.95rem;
      font-weight: 400;
      color: var(--color-text);
      background: var(--color-bg);
      border: 1.5px solid var(--color-border);
      border-radius: var(--radius);
      outline: none;
      transition: border-color var(--transition), box-shadow var(--transition);
    }

    .form-input:focus {
      border-color: var(--color-accent);
      box-shadow: var(--shadow-glow);
      background: #fff;
    }

    .form-input::placeholder {
      color: var(--color-text-muted);
      font-weight: 300;
    }

    .remember-me {
      display: flex;
      align-items: center;
      gap: 0.5rem;
      font-size: 0.85rem;
      color: var(--color-text-secondary);
      cursor: pointer;
      margin-bottom: 1.25rem;
      user-select: none;
    }

    .remember-me input[type="checkbox"] {
      width: 16px;
      height: 16px;
      accent-color: var(--color-accent);
      cursor: pointer;
    }

    .login-error {
      background: var(--color-danger-subtle);
      color: var(--color-danger);
      font-size: 0.85rem;
      font-weight: 500;
      padding: 0.75rem 1rem;
      border-radius: var(--radius);
      margin-bottom: 1.25rem;
      display: none;
      border-left: 3px solid var(--color-danger);
    }`;

const buttonsCss = `
    /* ══════════════════════════════════════════
       BUTTONS
       ══════════════════════════════════════════ */
    .btn {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 0.5rem;
      font-family: var(--font-body);
      font-size: 0.88rem;
      font-weight: 600;
      padding: 0.7rem 1.5rem;
      border-radius: var(--radius-pill);
      border: none;
      cursor: pointer;
      transition: all var(--transition);
      text-decoration: none;
      letter-spacing: 0.01em;
      white-space: nowrap;
    }

    .btn:active { transform: scale(0.97); }

    .btn-primary {
      background: var(--color-accent);
      color: #fff;
      box-shadow: 0 1px 3px rgba(45, 106, 79, 0.2);
    }

    .btn-primary:hover {
      background: var(--color-accent-hover);
      box-shadow: 0 2px 8px rgba(45, 106, 79, 0.25);
      transform: translateY(-1px);
    }

    .btn-primary:active { transform: translateY(0) scale(0.98); }

    .btn-full { width: 100%; }

    .btn-sm {
      font-size: 0.8rem;
      font-weight: 600;
      padding: 0.4rem 1rem;
    }

    .btn-outline {
      background: transparent;
      color: var(--color-accent);
      border: 1.5px solid var(--color-accent);
    }

    .btn-outline:hover {
      background: var(--color-accent);
      color: #fff;
      box-shadow: 0 2px 8px rgba(45, 106, 79, 0.2);
    }

    .btn-danger-outline {
      background: transparent;
      color: var(--color-danger);
      border: 1.5px solid var(--color-danger);
    }

    .btn-danger-outline:hover {
      background: var(--color-danger);
      color: #fff;
      box-shadow: 0 2px 8px rgba(191, 59, 48, 0.2);
    }

    .btn-ghost {
      background: transparent;
      color: var(--color-text-secondary);
      padding: 0.4rem 0.75rem;
    }

    .btn-ghost:hover {
      background: var(--color-bg-alt);
      color: var(--color-text);
    }`;

const layoutCss = `
    /* ══════════════════════════════════════════
       DASHBOARD LAYOUT
       ══════════════════════════════════════════ */
    .dashboard { display: none; min-height: 100vh; }

    .topbar {
      position: sticky;
      top: 0;
      z-index: 50;
      background: rgba(247,246,243,0.85);
      backdrop-filter: blur(20px) saturate(180%);
      -webkit-backdrop-filter: blur(20px) saturate(180%);
      border-bottom: 1px solid var(--color-border);
    }

    .topbar-inner {
      max-width: 1120px;
      margin: 0 auto;
      padding: 0 2rem;
      height: 64px;
      display: flex;
      align-items: center;
      justify-content: space-between;
    }

    .topbar-brand {
      font-family: var(--font-display);
      font-size: 1.15rem;
      font-weight: 600;
      color: var(--color-text);
      display: flex;
      align-items: center;
      gap: 0.6rem;
      text-decoration: none;
      letter-spacing: -0.01em;
    }

    .topbar-brand span { font-size: 1.2rem; }

    .topbar-badge {
      font-family: var(--font-body);
      font-size: 0.62rem;
      font-weight: 700;
      letter-spacing: 0.1em;
      text-transform: uppercase;
      background: var(--color-accent);
      color: #fff;
      padding: 0.2rem 0.55rem;
      border-radius: var(--radius-pill);
      margin-left: 0.25rem;
    }

    .topbar-actions {
      display: flex;
      align-items: center;
      gap: 0.75rem;
    }

    /* ══════════════════════════════════════════
       MAIN CONTENT
       ══════════════════════════════════════════ */
    .main {
      max-width: 1120px;
      margin: 0 auto;
      padding: 2.5rem 2rem 5rem;
    }

    .page-header {
      margin-bottom: 2rem;
    }

    .page-header h2 {
      font-family: var(--font-display);
      font-size: 2rem;
      font-weight: 700;
      color: var(--color-text);
      letter-spacing: -0.02em;
      margin-bottom: 0.3rem;
    }

    .page-header p {
      font-size: 0.95rem;
      color: var(--color-text-muted);
      font-weight: 400;
    }`;

const tabsCss = `
    /* ══════════════════════════════════════════
       TAB NAVIGATION
       ══════════════════════════════════════════ */
    .tab-bar {
      display: flex;
      gap: 0;
      border-bottom: 1.5px solid var(--color-border);
      margin-bottom: 2.5rem;
    }

    .tab {
      font-family: var(--font-body);
      font-size: 0.92rem;
      font-weight: 500;
      color: var(--color-text-muted);
      background: none;
      border: none;
      border-bottom: 2.5px solid transparent;
      padding: 0.85rem 1.5rem;
      margin-bottom: -1.5px;
      cursor: pointer;
      transition: color var(--transition), border-color var(--transition);
      display: inline-flex;
      align-items: center;
      gap: 0.6rem;
      white-space: nowrap;
    }

    .tab:hover {
      color: var(--color-text-secondary);
    }

    .tab.active {
      color: var(--color-accent);
      font-weight: 600;
      border-bottom-color: var(--color-accent);
    }

    .tab-badge {
      font-size: 0.65rem;
      font-weight: 700;
      background: var(--color-warning);
      color: #fff;
      padding: 0.15rem 0.55rem;
      border-radius: var(--radius-pill);
      min-width: 20px;
      text-align: center;
      line-height: 1.4;
    }`;

const statsCss = `
    /* ══════════════════════════════════════════
       STAT CARDS
       ══════════════════════════════════════════ */
    .stats-row {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
      gap: 1.25rem;
      margin-bottom: 2.5rem;
    }

    .stat-card {
      background: var(--color-surface);
      border: 1px solid var(--color-border);
      border-radius: var(--radius);
      padding: 1.5rem 1.5rem 1.35rem;
      position: relative;
      overflow: hidden;
      transition: box-shadow var(--transition), transform var(--transition);
    }

    .stat-card::before {
      content: '';
      position: absolute;
      top: 0;
      left: 0;
      bottom: 0;
      width: 4px;
      border-radius: 4px 0 0 4px;
      background: var(--color-accent);
      right: auto;
      height: auto;
      opacity: 1;
      transition: opacity var(--transition);
    }

    .stat-card[data-stat="active"]::before,
    .stat-card[data-stat="approved"]::before { background: var(--color-accent); }
    .stat-card[data-stat="pending"]::before { background: var(--color-warning); }
    .stat-card[data-stat="inactive"]::before,
    .stat-card[data-stat="total"]::before { background: var(--color-text-muted); }

    .stat-card:hover {
      box-shadow: var(--shadow-md);
      transform: translateY(-2px);
    }

    .stat-label {
      font-size: 0.72rem;
      font-weight: 600;
      letter-spacing: 0.08em;
      text-transform: uppercase;
      color: var(--color-text-muted);
      margin-bottom: 0.5rem;
    }

    .stat-value {
      font-family: var(--font-display);
      font-size: 2rem;
      font-weight: 700;
      color: var(--color-text);
      letter-spacing: -0.02em;
    }`;

const addFormCss = `
    /* ══════════════════════════════════════════
       ADD PHONE FORM
       ══════════════════════════════════════════ */
    .add-section {
      background: var(--color-surface);
      border: 1px solid var(--color-border);
      border-radius: var(--radius-lg);
      padding: 1.75rem 2rem;
      margin-bottom: 2rem;
      box-shadow: var(--shadow-xs);
    }

    .add-section h3 {
      font-family: var(--font-display);
      font-size: 1.15rem;
      font-weight: 600;
      margin-bottom: 1.25rem;
      color: var(--color-text);
    }

    .add-form {
      display: flex;
      gap: 1rem;
      align-items: flex-end;
      flex-wrap: wrap;
    }

    .add-form .form-group {
      margin-bottom: 0;
      flex: 1;
      min-width: 200px;
      position: relative;
      padding-bottom: 1.25rem;
    }

    .add-form .form-group.note-group {
      flex: 1.5;
    }

    .form-hint {
      font-size: 0.73rem;
      color: var(--color-text-muted);
      margin-top: 0.35rem;
      font-weight: 400;
      position: absolute;
      bottom: 0;
      left: 0;
    }`;

const tableCss = `
    /* ══════════════════════════════════════════
       TABLE
       ══════════════════════════════════════════ */
    .table-section {
      background: var(--color-surface);
      border: 1px solid var(--color-border);
      border-radius: var(--radius-lg);
      overflow: hidden;
      box-shadow: var(--shadow-xs);
    }

    .table-header {
      padding: 1.25rem 1.75rem;
      border-bottom: 1px solid var(--color-border);
      display: flex;
      align-items: center;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 0.85rem;
    }

    .table-header h3 {
      font-family: var(--font-display);
      font-size: 1.1rem;
      font-weight: 600;
      color: var(--color-text);
    }

    .table-filters {
      display: flex;
      gap: 0.5rem;
      align-items: center;
    }

    .filter-btn {
      font-family: var(--font-body);
      font-size: 0.78rem;
      font-weight: 500;
      padding: 0.38rem 0.95rem;
      border-radius: var(--radius-pill);
      border: 1.5px solid var(--color-border);
      background: transparent;
      color: var(--color-text-secondary);
      cursor: pointer;
      transition: all var(--transition);
    }

    .filter-btn:hover {
      border-color: var(--color-accent);
      color: var(--color-accent);
      background: var(--color-accent-glow);
    }

    .filter-btn.active {
      background: var(--color-accent);
      color: #fff;
      border-color: var(--color-accent);
      box-shadow: 0 1px 4px rgba(45, 106, 79, 0.15);
    }

    .table-wrap {
      overflow-x: auto;
    }

    table {
      width: 100%;
      border-collapse: collapse;
    }

    thead th {
      font-size: 0.7rem;
      font-weight: 700;
      letter-spacing: 0.1em;
      text-transform: uppercase;
      color: var(--color-text-muted);
      text-align: left;
      padding: 0.9rem 1.5rem;
      border-bottom: 1.5px solid var(--color-border);
      background: var(--color-bg-warm);
      white-space: nowrap;
    }

    tbody tr {
      transition: background var(--transition-fast);
    }

    tbody tr:hover {
      background: var(--color-accent-glow);
    }

    tbody td {
      padding: 1rem 1.5rem;
      font-size: 0.9rem;
      border-bottom: 1px solid var(--color-border-light);
      vertical-align: middle;
    }

    tbody tr:last-child td {
      border-bottom: none;
    }

    .phone-cell {
      font-weight: 600;
      font-variant-numeric: tabular-nums;
      letter-spacing: 0.03em;
      color: var(--color-text);
    }

    .note-cell {
      color: var(--color-text-secondary);
      max-width: 240px;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .status-badge {
      display: inline-flex;
      align-items: center;
      gap: 0.4rem;
      font-size: 0.76rem;
      font-weight: 600;
      padding: 0.3rem 0.8rem;
      border-radius: var(--radius-pill);
      letter-spacing: 0.01em;
    }

    .status-badge.active {
      background: var(--color-accent-subtle);
      color: var(--color-accent);
    }

    .status-badge.inactive {
      background: var(--color-bg-alt);
      color: var(--color-text-muted);
    }

    .status-dot {
      width: 7px;
      height: 7px;
      border-radius: 50%;
      flex-shrink: 0;
    }

    .status-badge.active .status-dot { background: var(--color-accent); }
    .status-badge.inactive .status-dot { background: var(--color-text-muted); }

    .date-cell {
      font-size: 0.82rem;
      color: var(--color-text-muted);
      white-space: nowrap;
      font-variant-numeric: tabular-nums;
    }

    .actions-cell {
      text-align: right;
      white-space: nowrap;
    }

    .actions-cell .btn + .btn {
      margin-left: 0.4rem;
    }`;

const paginationCss = `
    /* ══════════════════════════════════════════
       PAGINATION
       ══════════════════════════════════════════ */
    .table-footer {
      padding: 1rem 1.5rem;
      border-top: 1px solid var(--color-border-light);
      display: flex;
      align-items: center;
      justify-content: space-between;
      font-size: 0.82rem;
      color: var(--color-text-muted);
      font-weight: 400;
    }

    .pagination {
      display: flex;
      gap: 0.35rem;
    }`;

const statusVariantsCss = `
    /* ══════════════════════════════════════════
       STATUS BADGE VARIANTS
       ══════════════════════════════════════════ */
    .status-badge.pending {
      background: var(--color-warning-subtle);
      color: var(--color-warning);
    }
    .status-badge.pending .status-dot { background: var(--color-warning); }

    .status-badge.approved {
      background: var(--color-accent-subtle);
      color: var(--color-accent);
    }
    .status-badge.approved .status-dot { background: var(--color-accent); }

    .status-badge.denied {
      background: var(--color-danger-subtle);
      color: var(--color-danger);
    }
    .status-badge.denied .status-dot { background: var(--color-danger); }

    .status-badge.in-progress {
      background: var(--color-bg-alt);
      color: var(--color-text-muted);
    }
    .status-badge.in-progress .status-dot { background: var(--color-text-muted); }`;

const activityCss = `
    /* ══════════════════════════════════════════
       ACTIVITY LOG (Story 9.10)
       ══════════════════════════════════════════ */
    .action-badge {
      display: inline-block;
      padding: 0.2rem 0.6rem;
      border-radius: 999px;
      font-size: 0.75rem;
      font-weight: 600;
      color: #fff;
      white-space: nowrap;
    }
    .activity-filters {
      display: flex;
      gap: 0.75rem;
      margin-bottom: 1.25rem;
      flex-wrap: wrap;
      align-items: center;
    }
    .activity-filters .form-input {
      height: 36px;
      font-size: 0.85rem;
    }`;

const detailRowCss = `
    /* ══════════════════════════════════════════
       DETAIL ROW (expandable)
       ══════════════════════════════════════════ */
    .detail-row {
      display: none;
    }

    .detail-row.expanded {
      display: table-row;
    }

    .detail-row td {
      padding: 1.25rem 1.5rem 1.5rem;
      background: var(--color-bg-warm);
      border-bottom: 1px solid var(--color-border);
    }

    .detail-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 0.6rem 2.5rem;
      font-size: 0.88rem;
    }

    .detail-grid dt {
      font-weight: 600;
      color: var(--color-text-muted);
      font-size: 0.7rem;
      text-transform: uppercase;
      letter-spacing: 0.06em;
    }

    .detail-grid dd {
      color: var(--color-text);
      margin-bottom: 0.5rem;
    }`;

const emptyStateCss = `
    /* ══════════════════════════════════════════
       EMPTY STATE
       ══════════════════════════════════════════ */
    .empty-state {
      text-align: center;
      padding: 4rem 2rem;
    }

    .empty-state-icon {
      font-size: 2.5rem;
      margin-bottom: 1rem;
      opacity: 0.5;
    }

    .empty-state h4 {
      font-family: var(--font-display);
      font-size: 1.15rem;
      font-weight: 600;
      margin-bottom: 0.4rem;
      color: var(--color-text);
    }

    .empty-state p {
      font-size: 0.88rem;
      color: var(--color-text-muted);
    }`;

const toastCss = `
    /* ══════════════════════════════════════════
       TOAST NOTIFICATIONS
       ══════════════════════════════════════════ */
    .toast-container {
      position: fixed;
      bottom: 1.75rem;
      right: 1.75rem;
      z-index: 200;
      display: flex;
      flex-direction: column;
      gap: 0.6rem;
    }

    .toast {
      background: var(--color-text);
      color: #fff;
      font-size: 0.88rem;
      font-weight: 500;
      padding: 0.85rem 1.5rem;
      border-radius: var(--radius-pill);
      box-shadow: var(--shadow-lg);
      animation: toastIn 0.35s cubic-bezier(0.16, 1, 0.3, 1) forwards;
      max-width: 380px;
      letter-spacing: 0.01em;
    }

    .toast.success { background: var(--color-accent); }
    .toast.error { background: var(--color-danger); }

    @keyframes toastIn {
      from { opacity: 0; transform: translateY(12px) scale(0.96); }
      to { opacity: 1; transform: translateY(0) scale(1); }
    }

    @keyframes toastOut {
      from { opacity: 1; transform: translateY(0) scale(1); }
      to { opacity: 0; transform: translateY(-8px) scale(0.96); }
    }`;

const spinnerCss = `
    /* ══════════════════════════════════════════
       LOADING SPINNER
       ══════════════════════════════════════════ */
    .spinner {
      display: inline-block;
      width: 16px;
      height: 16px;
      border: 2px solid rgba(255,255,255,0.3);
      border-top-color: #fff;
      border-radius: 50%;
      animation: spin 0.7s linear infinite;
    }

    .spinner.dark {
      border-color: rgba(0,0,0,0.08);
      border-top-color: var(--color-accent);
    }

    @keyframes spin {
      to { transform: rotate(360deg); }
    }`;

const animationsCss = `
    /* ══════════════════════════════════════════
       ANIMATIONS
       ══════════════════════════════════════════ */
    @keyframes fadeUp {
      from { opacity: 0; transform: translateY(16px); }
      to { opacity: 1; transform: translateY(0); }
    }

    .fade-in {
      animation: fadeUp 0.35s cubic-bezier(0.16, 1, 0.3, 1) forwards;
    }

    @keyframes fadeInRow {
      from { opacity: 0; transform: translateY(6px); }
      to { opacity: 1; transform: translateY(0); }
    }

    tbody tr.fade-in {
      animation: fadeInRow 0.3s cubic-bezier(0.16, 1, 0.3, 1) forwards;
      animation-delay: calc(var(--row-index, 0) * 0.04s);
      opacity: 0;
    }

    .date-cell[title] {
      cursor: help;
    }`;

const modalCss = `
    /* ══════════════════════════════════════════
       MODAL
       ══════════════════════════════════════════ */
    .modal-overlay {
      display: none;
      position: fixed;
      top: 0;
      left: 0;
      right: 0;
      bottom: 0;
      background: rgba(0, 0, 0, 0.4);
      backdrop-filter: blur(4px);
      -webkit-backdrop-filter: blur(4px);
      z-index: 300;
      align-items: center;
      justify-content: center;
      padding: 1.5rem;
    }

    .modal-overlay.visible {
      display: flex;
    }

    .modal-card {
      background: var(--color-surface);
      border: 1px solid var(--color-border);
      border-radius: var(--radius-lg);
      padding: 2rem 2rem 1.75rem;
      max-width: 460px;
      width: 100%;
      box-shadow: var(--shadow-lg);
      animation: fadeUp 0.3s cubic-bezier(0.16, 1, 0.3, 1) forwards;
    }

    .modal-card h3 {
      font-family: var(--font-display);
      font-size: 1.15rem;
      font-weight: 600;
      margin-bottom: 0.3rem;
      color: var(--color-text);
    }

    .modal-card p {
      font-size: 0.88rem;
      color: var(--color-text-muted);
      margin-bottom: 1.25rem;
    }

    .modal-card textarea {
      width: 100%;
      min-height: 100px;
      padding: 0.85rem 1.1rem;
      font-family: var(--font-body);
      font-size: 0.9rem;
      color: var(--color-text);
      background: var(--color-bg);
      border: 1.5px solid var(--color-border);
      border-radius: var(--radius);
      outline: none;
      resize: vertical;
      transition: border-color var(--transition), box-shadow var(--transition);
      margin-bottom: 1.25rem;
    }

    .modal-card textarea:focus {
      border-color: var(--color-accent);
      box-shadow: var(--shadow-glow);
    }

    .modal-card textarea::placeholder {
      color: var(--color-text-muted);
      font-weight: 300;
    }

    .modal-actions {
      display: flex;
      gap: 0.75rem;
      justify-content: flex-end;
    }

    /* ── Reset Modal ── */

    .reset-warning {
      background: rgba(191, 59, 48, 0.06);
      border: 1px solid rgba(191, 59, 48, 0.18);
      border-left: 3px solid var(--color-danger);
      border-radius: var(--radius);
      padding: 0.85rem 1rem;
      font-size: 0.84rem;
      line-height: 1.55;
      color: var(--color-danger);
      margin-bottom: 1.25rem;
    }

    .reset-warning strong {
      display: block;
      font-size: 0.86rem;
      margin-bottom: 0.2rem;
    }

    .reset-mode-selector {
      display: flex;
      flex-direction: column;
      gap: 0.6rem;
      margin-bottom: 1.35rem;
    }

    .reset-mode-option {
      display: flex;
      align-items: flex-start;
      gap: 0.75rem;
      cursor: pointer;
      padding: 0.85rem 1rem;
      border: 1.5px solid var(--color-border);
      border-radius: var(--radius);
      transition: border-color var(--transition), box-shadow var(--transition);
      background: var(--color-surface);
    }

    .reset-mode-option:hover {
      border-color: var(--color-text-muted);
    }

    .reset-mode-option:has(input:checked) {
      border-color: var(--color-danger);
      box-shadow: 0 0 0 3px rgba(191, 59, 48, 0.08);
    }

    .reset-mode-option input[type="radio"] {
      margin-top: 0.25rem;
      accent-color: var(--color-danger);
      flex-shrink: 0;
    }

    .reset-mode-label {
      display: flex;
      flex-direction: column;
      gap: 0.15rem;
    }

    .reset-mode-label strong {
      font-size: 0.88rem;
      color: var(--color-text);
    }

    .reset-mode-label span {
      font-size: 0.78rem;
      color: var(--color-text-muted);
      line-height: 1.45;
    }

    .detail-reset-section {
      margin-top: 1.5rem;
      padding-top: 1.25rem;
      border-top: 1px solid var(--color-border-light);
    }`;

const detailPanelCss = `
    /* ══════════════════════════════════════════
       USER DETAIL PANEL
       ══════════════════════════════════════════ */
    .detail-panel-overlay {
      display: none;
      position: fixed;
      top: 0;
      left: 0;
      right: 0;
      bottom: 0;
      background: rgba(0, 0, 0, 0.3);
      z-index: 250;
    }

    .detail-panel-overlay.visible {
      display: block;
    }

    .detail-panel {
      position: fixed;
      top: 0;
      right: -420px;
      width: 400px;
      height: 100vh;
      background: var(--color-surface);
      border-left: 1px solid var(--color-border);
      box-shadow: var(--shadow-lg);
      z-index: 260;
      overflow-y: auto;
      transition: right 0.3s cubic-bezier(0.16, 1, 0.3, 1);
      padding: 1.75rem 1.5rem;
    }

    .detail-panel.open {
      right: 0;
    }

    .detail-panel-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      margin-bottom: 1.5rem;
    }

    .detail-panel-header h3 {
      font-family: var(--font-display);
      font-size: 1.15rem;
      font-weight: 600;
    }

    .detail-panel-close {
      font-size: 1.2rem;
      background: none;
      border: none;
      cursor: pointer;
      color: var(--color-text-muted);
      padding: 0.25rem;
      line-height: 1;
    }

    .detail-panel-close:hover {
      color: var(--color-text);
    }

    .detail-profile-card {
      background: var(--color-bg);
      border: 1px solid var(--color-border-light);
      border-radius: var(--radius);
      padding: 1.25rem;
      margin-bottom: 1.25rem;
    }

    .detail-profile-name {
      font-family: var(--font-display);
      font-size: 1.1rem;
      font-weight: 600;
      margin-bottom: 0.2rem;
    }

    .detail-profile-phone {
      font-size: 0.85rem;
      color: var(--color-text-muted);
      font-variant-numeric: tabular-nums;
      margin-bottom: 0.75rem;
    }

    .detail-profile-meta {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 0.5rem;
      font-size: 0.82rem;
    }

    .detail-profile-meta dt {
      font-weight: 600;
      color: var(--color-text-muted);
      font-size: 0.68rem;
      text-transform: uppercase;
      letter-spacing: 0.06em;
    }

    .detail-profile-meta dd {
      color: var(--color-text);
      margin-bottom: 0.4rem;
    }

    .detail-crops {
      display: flex;
      flex-wrap: wrap;
      gap: 0.35rem;
      margin-bottom: 1.25rem;
    }

    .crop-pill {
      font-size: 0.75rem;
      font-weight: 500;
      padding: 0.25rem 0.7rem;
      border-radius: var(--radius-pill);
      background: var(--color-accent-subtle);
      color: var(--color-accent);
    }

    .detail-section-title {
      font-size: 0.7rem;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.08em;
      color: var(--color-text-muted);
      margin-bottom: 0.75rem;
    }

    .detail-profile-switcher {
      display: flex;
      flex-wrap: wrap;
      gap: 0.35rem;
      margin-bottom: 1.25rem;
    }

    /* Clickable profile chips reuse .crop-pill; reset button chrome and mark the
       current profile. */
    .detail-profile-switcher .crop-pill {
      border: none;
      cursor: pointer;
      font-family: inherit;
    }

    .detail-profile-switcher .crop-pill.active {
      cursor: default;
      background: var(--color-accent);
      color: #fff;
    }

    .detail-messages {
      margin-bottom: 1.25rem;
    }

    .chat-bubble {
      padding: 0.7rem 1rem;
      border-radius: var(--radius);
      font-size: 0.85rem;
      line-height: 1.5;
      margin-bottom: 0.5rem;
      max-width: 90%;
      word-wrap: break-word;
    }

    .chat-bubble.user {
      background: var(--color-accent);
      color: #fff;
      margin-left: auto;
      border-bottom-right-radius: 4px;
    }

    .chat-bubble.assistant {
      background: var(--color-bg);
      color: var(--color-text);
      border: 1px solid var(--color-border-light);
      border-bottom-left-radius: 4px;
    }

    .chat-bubble-time {
      font-size: 0.7rem;
      color: var(--color-text-muted);
      text-align: right;
      margin-top: 0.2rem;
    }

    .chat-bubble.user .chat-bubble-time {
      color: rgba(255,255,255,0.7);
    }

    .detail-note-section {
      margin-top: 1rem;
    }

    .detail-note-input {
      width: 100%;
      padding: 0.7rem 0.9rem;
      font-family: var(--font-body);
      font-size: 0.85rem;
      color: var(--color-text);
      background: var(--color-bg);
      border: 1.5px solid var(--color-border);
      border-radius: var(--radius);
      outline: none;
      transition: border-color var(--transition);
      margin-bottom: 0.5rem;
    }

    .detail-note-input:focus {
      border-color: var(--color-accent);
    }

    .detail-no-user {
      text-align: center;
      padding: 2rem 1rem;
      color: var(--color-text-muted);
      font-size: 0.88rem;
    }

    @media (max-width: 640px) {
      .detail-panel {
        width: 100%;
        right: -100%;
        border-radius: var(--radius-lg) var(--radius-lg) 0 0;
        top: auto;
        bottom: 0;
        max-height: 85vh;
        border-left: none;
        border-top: 1px solid var(--color-border);
      }

      .detail-panel.open {
        right: 0;
      }
    }`;

const searchFilterCss = `
    /* ══════════════════════════════════════════
       SEARCH & COUNTRY FILTERS
       ══════════════════════════════════════════ */
    .search-bar {
      position: relative;
      margin-bottom: 1.25rem;
    }

    .search-bar input {
      width: 100%;
      padding: 0.75rem 1.1rem 0.75rem 2.6rem;
      font-family: var(--font-body);
      font-size: 0.9rem;
      color: var(--color-text);
      background: var(--color-surface);
      border: 1.5px solid var(--color-border);
      border-radius: var(--radius);
      outline: none;
      transition: border-color var(--transition), box-shadow var(--transition);
    }

    .search-bar input:focus {
      border-color: var(--color-accent);
      box-shadow: var(--shadow-glow);
    }

    .search-bar input::placeholder {
      color: var(--color-text-muted);
      font-weight: 300;
    }

    .search-bar::before {
      content: '🔍';
      position: absolute;
      left: 0.9rem;
      top: 50%;
      transform: translateY(-50%);
      font-size: 0.85rem;
      pointer-events: none;
      opacity: 0.5;
    }

    .country-filters {
      display: flex;
      gap: 0.4rem;
      margin-bottom: 1.25rem;
    }

    .country-filter-btn {
      font-family: var(--font-body);
      font-size: 0.78rem;
      font-weight: 500;
      padding: 0.35rem 0.85rem;
      border-radius: var(--radius-pill);
      border: 1.5px solid var(--color-border);
      background: transparent;
      color: var(--color-text-secondary);
      cursor: pointer;
      transition: all var(--transition);
    }

    .country-filter-btn:hover {
      border-color: var(--color-accent);
      color: var(--color-accent);
      background: var(--color-accent-glow);
    }

    .country-filter-btn.active {
      background: var(--color-accent);
      color: #fff;
      border-color: var(--color-accent);
    }

    .country-badge {
      display: inline-flex;
      align-items: center;
      gap: 0.3rem;
      font-size: 0.72rem;
      font-weight: 600;
      padding: 0.2rem 0.55rem;
      border-radius: var(--radius-pill);
      letter-spacing: 0.02em;
    }

    .country-badge.sn {
      background: #e8f5e9;
      color: #2d6a4f;
    }

    .country-badge.gn {
      background: #fff3e0;
      color: #c67f17;
    }

    .country-badge.ci {
      background: #fce4ec;
      color: #bf3b30;
    }

    .country-badge.unknown {
      background: var(--color-bg-alt);
      color: var(--color-text-muted);
    }`;

const responsiveCss = `
    /* ══════════════════════════════════════════
       RESPONSIVE
       ══════════════════════════════════════════ */
    @media (max-width: 768px) {
      .main { padding: 1.75rem 1.25rem 3rem; }
      .topbar-inner { padding: 0 1.25rem; }
      .add-form { flex-direction: column; }
      .add-form .form-group { min-width: 100%; }
      .stats-row { grid-template-columns: 1fr 1fr; gap: 0.85rem; }
      .stat-card { padding: 1.25rem; }
      .stat-value { font-size: 1.6rem; }
      .page-header h2 { font-size: 1.6rem; }
      .table-header { padding: 1rem 1.25rem; }
      thead th, tbody td { padding: 0.75rem 1rem; }
      .login-card { padding: 2.25rem 1.75rem; }
      .detail-grid { grid-template-columns: 1fr; }
      .add-section { padding: 1.5rem; }
      .tab { padding: 0.75rem 1rem; font-size: 0.85rem; }
    }

    @media (max-width: 480px) {
      .stats-row { grid-template-columns: 1fr; }
      .main { padding: 1.25rem 1rem 3rem; }
      .table-filters { flex-wrap: wrap; }
      .country-filters { flex-wrap: wrap; }
    }`;

export function dashboardCss(): string {
  return [
    adminVariables,
    loginCss,
    buttonsCss,
    layoutCss,
    tabsCss,
    statsCss,
    addFormCss,
    tableCss,
    paginationCss,
    statusVariantsCss,
    activityCss,
    detailRowCss,
    emptyStateCss,
    toastCss,
    spinnerCss,
    animationsCss,
    modalCss,
    detailPanelCss,
    searchFilterCss,
    responsiveCss,
  ].join('\n');
}
