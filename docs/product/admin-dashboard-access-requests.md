# Admin Dashboard — Phase 2: Access Requests Management

> Implementation plan for adding the "Demandes d'acces" section to the admin dashboard UI.

## 1. Overview

The admin dashboard (`/admin/dashboard`) currently provides a single view for managing **Numeros autorises** (allowed phone numbers). Phase 2 adds a second view — **Demandes d'acces** — so administrators can review, approve, and deny access requests directly from the browser instead of relying solely on WhatsApp notification buttons.

The two views share the same page and are toggled via a tab navigation bar inserted below the topbar. All data comes from the existing API endpoints; no new backend routes are required.

### Scope

- Tab navigation system (two tabs)
- Access requests stats row
- Access requests table with filters, pagination, and action buttons
- Detail expansion for each request row
- Confirmation dialog before denying a request
- Pending count badge on the tab
- Single file change: `src/routes/admin-ui.ts` (since split into `src/routes/admin/`)

---

## 2. UI Design

### 2.1 Tab Navigation

A horizontal tab bar sits directly below the topbar, inside `.main`, replacing the current static `<div class="page-header">`. Each tab controls which content panel is visible.

```
+-------------------------------+------------------------------+
|  Numeros autorises            |  Demandes d'acces  [3]       |
+-------------------------------+------------------------------+
```

- Two tabs: **Numeros autorises** and **Demandes d'acces**
- The active tab has a bottom border accent and bold text; inactive tab is muted.
- The "Demandes d'acces" tab displays an orange badge with the count of PENDING requests. The badge is hidden when the count is zero.
- Clicking a tab shows its content panel and hides the other. The page header subtitle updates to match the active tab context.

**HTML structure:**

```html
<div class="tab-bar">
  <button class="tab active" data-tab="phones" onclick="switchTab('phones')">
    Numeros autorises
  </button>
  <button class="tab" data-tab="requests" onclick="switchTab('requests')">
    Demandes d'acces
    <span class="tab-badge" id="pendingBadge" style="display:none">0</span>
  </button>
</div>
```

**CSS (new):**

```css
.tab-bar {
  display: flex;
  gap: 0;
  border-bottom: 1px solid var(--color-border);
  margin-bottom: 2rem;
}

.tab {
  font-family: var(--font-body);
  font-size: 0.9rem;
  font-weight: 500;
  color: var(--color-text-muted);
  background: none;
  border: none;
  border-bottom: 2px solid transparent;
  padding: 0.75rem 1.25rem;
  cursor: pointer;
  transition: color 0.2s, border-color 0.2s;
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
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
  font-size: 0.7rem;
  font-weight: 700;
  background: var(--color-warning);
  color: #fff;
  padding: 0.15rem 0.5rem;
  border-radius: 10px;
  min-width: 20px;
  text-align: center;
}
```

### 2.2 Content Panels

Two sibling `<div>` elements, one per tab. Only the active panel has `display: block`; the other is `display: none`.

```html
<div id="panelPhones">
  <!-- existing: page-header, stats-row, add-section, table-section -->
</div>

<div id="panelRequests" style="display:none">
  <!-- new: page-header, stats-row, table-section for access requests -->
</div>
```

The existing phones UI (stats, add form, table) moves inside `#panelPhones` unchanged.

### 2.3 Access Requests Stats Row

Three stat cards, mirroring the phones stats pattern:

| Card | Label | Value Source |
|------|-------|-------------|
| En attente | Pending count | `GET /admin/access-requests?state=PENDING&limit=1` -> `total` |
| Approuvees aujourd'hui | Approved today | `GET /admin/access-requests?state=APPROVED&limit=1` -> filter client-side by `updatedAt` today, OR count from full list. See implementation note below. |
| Total demandes | All-time count | `GET /admin/access-requests?limit=1` -> `total` |

**Implementation note on "Approved today":** The current API does not support date filtering. Two options:

- **Option A (recommended):** Fetch all APPROVED requests (up to a reasonable limit like 200) and count those whose `updatedAt` falls on today's date client-side. This is acceptable for the current scale.
- **Option B (future):** Add `from`/`to` query parameters to the access-requests endpoint. Out of scope for this phase.

```html
<div class="stats-row">
  <div class="stat-card">
    <div class="stat-label">En attente</div>
    <div class="stat-value" id="statPending">--</div>
  </div>
  <div class="stat-card">
    <div class="stat-label">Approuvees aujourd'hui</div>
    <div class="stat-value" id="statApprovedToday">--</div>
  </div>
  <div class="stat-card">
    <div class="stat-label">Total demandes</div>
    <div class="stat-value" id="statTotalRequests">--</div>
  </div>
</div>
```

### 2.4 Access Requests Table

Follows the same structure as the phones table: `.table-section` with `.table-header`, filter buttons, `<table>`, and `.table-footer` with pagination.

**Columns:**

| Column | CSS class | Content |
|--------|-----------|---------|
| Nom | `.name-cell` | `request.name` (fallback to `request.displayName` or "---") |
| Telephone | `.phone-cell` | `request.phoneNumber` |
| Pays | (default) | `request.countryId` mapped to display name (SN -> Senegal, GN -> Guinee, CI -> Cote d'Ivoire) |
| Region | (default) | `request.regionName` or "---" |
| Cultures | `.crops-cell` | `request.crops` truncated to ~30 chars with ellipsis, full text in `title` attribute |
| Role | (default) | `request.role` or "---" |
| Statut | (default) | Status badge (see 2.5) |
| Date | `.date-cell` | `request.createdAt` formatted as `dd MMM yyyy` in French locale |
| Actions | `.actions-cell` | Approve/Deny buttons for PENDING rows; empty for others |

**Filter buttons:**

```html
<div class="table-filters">
  <button class="filter-btn active" data-rfilter="all" onclick="setRequestFilter('all')">Tous</button>
  <button class="filter-btn" data-rfilter="PENDING" onclick="setRequestFilter('PENDING')">En attente</button>
  <button class="filter-btn" data-rfilter="APPROVED" onclick="setRequestFilter('APPROVED')">Approuvees</button>
  <button class="filter-btn" data-rfilter="DENIED" onclick="setRequestFilter('DENIED')">Refusees</button>
</div>
```

**Action buttons on PENDING rows:**

```html
<button class="btn btn-outline btn-sm" onclick="approveRequest('REQ_ID')">Approuver</button>
<button class="btn btn-danger-outline btn-sm" onclick="denyRequest('REQ_ID')">Refuser</button>
```

Both buttons are hidden for non-PENDING states. For APPROVED and DENIED rows, the actions cell is empty.

### 2.5 Status Badge Styling

Reuse the existing `.status-badge` class, adding new modifier classes:

| State | Class | Dot color | Background | Text color |
|-------|-------|-----------|------------|------------|
| PENDING | `.status-badge.pending` | `var(--color-warning)` | `var(--color-warning-subtle)` | `var(--color-warning)` |
| APPROVED | `.status-badge.approved` | `var(--color-accent)` | `var(--color-accent-subtle)` | `var(--color-accent)` |
| DENIED | `.status-badge.denied` | `var(--color-danger)` | `var(--color-danger-subtle)` | `var(--color-danger)` |
| WELCOME, NAME_ASKED, REGION_ASKED, CROPS_ASKED, ROLE_ASKED | `.status-badge.in-progress` | `var(--color-text-muted)` | `var(--color-bg-alt)` | `var(--color-text-muted)` |

**New CSS:**

```css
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
.status-badge.in-progress .status-dot { background: var(--color-text-muted); }
```

### 2.6 Detail View (Expandable Row)

Clicking anywhere on a request row (except the action buttons) toggles a detail row below it. The detail row spans the full table width and shows the complete request information in a two-column layout.

```
+----------+-------------+--------+--------+----------+------+---------+----------+---------+
| Moussa   | 221771234.. | SN     | Kaolack| Arachide | farmer| En att. | 18 mar.. | [V] [X] |
+----------+-------------+--------+--------+----------+------+---------+----------+---------+
| Detail:                                                                                    |
|   Nom complet: Moussa Diallo            Telephone: +221 00 123 45 67                       |
|   Pays: Senegal                         Region: Kaolack                                    |
|   Cultures: Arachide, mil, niebe        Role: Agriculteur                                  |
|   Nom WhatsApp: Moussa D.               Date de demande: 18 mars 2026 a 14:32              |
|   Note admin: ---                       Derniere mise a jour: 18 mars 2026 a 14:35         |
+--------------------------------------------------------------------------------------------+
```

**Implementation:** Insert a `<tr class="detail-row">` with a single `<td colspan="9">` after the data row. Toggle its visibility with a `.detail-row.expanded` class. The detail row uses a CSS grid or flex layout for the two-column format.

**New CSS:**

```css
.detail-row {
  display: none;
}

.detail-row.expanded {
  display: table-row;
}

.detail-row td {
  padding: 1rem 1.25rem 1.25rem;
  background: var(--color-bg);
  border-bottom: 1px solid var(--color-border);
}

.detail-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 0.5rem 2rem;
  font-size: 0.85rem;
}

.detail-grid dt {
  font-weight: 600;
  color: var(--color-text-secondary);
  font-size: 0.75rem;
  text-transform: uppercase;
  letter-spacing: 0.04em;
}

.detail-grid dd {
  color: var(--color-text);
  margin-bottom: 0.5rem;
}
```

### 2.7 Empty State

When there are no access requests matching the current filter:

```html
<div class="empty-state">
  <div class="empty-state-icon">📋</div>
  <h4>Aucune demande trouvee</h4>
  <p>Les demandes d'acces des utilisateurs apparaitront ici.</p>
</div>
```

### 2.8 Confirmation Dialog Before Deny

Before executing a deny action, display a lightweight confirmation using `window.confirm()`:

```javascript
if (!confirm('Refuser la demande de ' + requestName + ' (' + phoneNumber + ') ?')) {
  return;
}
```

This avoids the complexity of a custom modal while still preventing accidental denials. A custom modal can be added in a future iteration if needed.

### 2.9 Refresh Button

A manual refresh button appears in the table header, next to the filter buttons:

```html
<button class="btn btn-ghost btn-sm" onclick="loadAccessRequests()" title="Actualiser">
  ↻ Actualiser
</button>
```

Auto-refresh is out of scope for this phase. The pending badge updates each time the user switches to the requests tab or clicks refresh.

---

## 3. JavaScript Functions

All functions are added to the existing `<script>` block in the HTML template string.

### 3.1 State Variables

```javascript
// Access requests state (mirrors the phones pattern)
let requestFilter = 'all';
let requestOffset = 0;
```

### 3.2 Tab Switching

```javascript
function switchTab(tab) {
  // Update tab button styles
  document.querySelectorAll('.tab').forEach(function(t) {
    t.classList.toggle('active', t.dataset.tab === tab);
  });

  // Toggle panels
  document.getElementById('panelPhones').style.display = tab === 'phones' ? 'block' : 'none';
  document.getElementById('panelRequests').style.display = tab === 'requests' ? 'block' : 'none';

  // Load data for the active tab
  if (tab === 'requests') {
    loadAccessRequests();
  }
}
```

### 3.3 Data Loading

```javascript
async function loadAccessRequests() {
  const filterParam = requestFilter !== 'all' ? '&state=' + requestFilter : '';
  try {
    const res = await apiFetch(
      '/access-requests?limit=' + PAGE_SIZE + '&offset=' + requestOffset + filterParam
    );
    const data = await res.json();

    renderAccessRequestsTable(data.requests);
    renderRequestPagination(data.total);
    updateRequestStats();
  } catch (err) {
    console.error('Failed to load access requests:', err);
  }
}
```

### 3.4 Stats Update

```javascript
async function updateRequestStats() {
  try {
    const [allRes, pendingRes, approvedRes] = await Promise.all([
      apiFetch('/access-requests?limit=1'),
      apiFetch('/access-requests?state=PENDING&limit=1'),
      apiFetch('/access-requests?state=APPROVED&limit=200'),
    ]);

    const [allData, pendingData, approvedData] = await Promise.all([
      allRes.json(), pendingRes.json(), approvedRes.json()
    ]);

    // Total requests
    document.getElementById('statTotalRequests').textContent = allData.total;

    // Pending count
    document.getElementById('statPending').textContent = pendingData.total;

    // Update tab badge
    var badge = document.getElementById('pendingBadge');
    if (pendingData.total > 0) {
      badge.textContent = pendingData.total;
      badge.style.display = 'inline-block';
    } else {
      badge.style.display = 'none';
    }

    // Approved today (client-side filter)
    var today = new Date().toDateString();
    var approvedToday = approvedData.requests.filter(function(r) {
      return new Date(r.updatedAt).toDateString() === today;
    }).length;
    document.getElementById('statApprovedToday').textContent = approvedToday;
  } catch (err) {
    console.error('Failed to update request stats:', err);
  }
}
```

### 3.5 Table Rendering

```javascript
function renderAccessRequestsTable(requests) {
  var tbody = document.getElementById('requestTableBody');

  if (!requests || requests.length === 0) {
    tbody.innerHTML = '<tr><td colspan="9">' +
      '<div class="empty-state">' +
      '<div class="empty-state-icon">📋</div>' +
      '<h4>Aucune demande trouvee</h4>' +
      '<p>Les demandes d\\'acces des utilisateurs apparaitront ici.</p>' +
      '</div></td></tr>';
    return;
  }

  tbody.innerHTML = requests.map(function(req) {
    var date = new Date(req.createdAt);
    var dateStr = date.toLocaleDateString('fr-FR', {
      day: '2-digit', month: 'short', year: 'numeric'
    });
    var badgeClass = getStateBadgeClass(req.state);
    var stateLabel = getStateLabel(req.state);
    var countryLabel = getCountryLabel(req.countryId);
    var displayName = escapeHtml(req.name || req.displayName || '---');
    var crops = escapeHtml(req.crops || '---');
    var cropsShort = crops.length > 30 ? crops.substring(0, 30) + '...' : crops;

    var actions = '';
    if (req.state === 'PENDING') {
      actions =
        '<button class="btn btn-outline btn-sm" onclick="event.stopPropagation(); approveRequest(\\''+req.id+'\\')">Approuver</button> ' +
        '<button class="btn btn-danger-outline btn-sm" onclick="event.stopPropagation(); denyRequest(\\''+req.id+'\\', \\''+escapeHtml(req.name || req.phoneNumber)+'\\', \\''+escapeHtml(req.phoneNumber)+'\\')">Refuser</button>';
    }

    // Main row
    var row = '<tr class="fade-in" onclick="toggleRequestDetail(\\''+req.id+'\\')" style="cursor:pointer">' +
      '<td>' + displayName + '</td>' +
      '<td class="phone-cell">' + escapeHtml(req.phoneNumber) + '</td>' +
      '<td>' + countryLabel + '</td>' +
      '<td>' + escapeHtml(req.regionName || '---') + '</td>' +
      '<td class="note-cell" title="' + crops + '">' + cropsShort + '</td>' +
      '<td>' + escapeHtml(req.role || '---') + '</td>' +
      '<td><span class="status-badge ' + badgeClass + '"><span class="status-dot"></span>' + stateLabel + '</span></td>' +
      '<td class="date-cell">' + dateStr + '</td>' +
      '<td class="actions-cell">' + actions + '</td>' +
      '</tr>';

    // Detail row (hidden by default)
    var updatedDate = new Date(req.updatedAt).toLocaleString('fr-FR', {
      day: '2-digit', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit'
    });
    var createdDate = new Date(req.createdAt).toLocaleString('fr-FR', {
      day: '2-digit', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit'
    });

    var detail = '<tr class="detail-row" id="detail-' + req.id + '">' +
      '<td colspan="9"><div class="detail-grid">' +
      '<div><dt>Nom complet</dt><dd>' + displayName + '</dd></div>' +
      '<div><dt>Telephone</dt><dd>' + escapeHtml(req.phoneNumber) + '</dd></div>' +
      '<div><dt>Pays</dt><dd>' + countryLabel + '</dd></div>' +
      '<div><dt>Region</dt><dd>' + escapeHtml(req.regionName || '---') + '</dd></div>' +
      '<div><dt>Cultures</dt><dd>' + escapeHtml(req.crops || '---') + '</dd></div>' +
      '<div><dt>Role</dt><dd>' + escapeHtml(req.role || '---') + '</dd></div>' +
      '<div><dt>Nom WhatsApp</dt><dd>' + escapeHtml(req.displayName || '---') + '</dd></div>' +
      '<div><dt>Date de demande</dt><dd>' + createdDate + '</dd></div>' +
      '<div><dt>Note admin</dt><dd>' + escapeHtml(req.adminNote || '---') + '</dd></div>' +
      '<div><dt>Derniere mise a jour</dt><dd>' + updatedDate + '</dd></div>' +
      '</div></td></tr>';

    return row + detail;
  }).join('');
}
```

### 3.6 Helper Functions

```javascript
function getStateBadgeClass(state) {
  switch (state) {
    case 'PENDING': return 'pending';
    case 'APPROVED': return 'approved';
    case 'DENIED': return 'denied';
    default: return 'in-progress';  // WELCOME, NAME_ASKED, etc.
  }
}

function getStateLabel(state) {
  switch (state) {
    case 'PENDING': return 'En attente';
    case 'APPROVED': return 'Approuvee';
    case 'DENIED': return 'Refusee';
    case 'WELCOME': return 'Debut';
    case 'NAME_ASKED': return 'Nom';
    case 'REGION_ASKED': return 'Region';
    case 'CROPS_ASKED': return 'Cultures';
    case 'ROLE_ASKED': return 'Role';
    default: return state;
  }
}

function getCountryLabel(countryId) {
  switch (countryId) {
    case 'SN': return 'Senegal';
    case 'GN': return 'Guinee';
    case 'CI': return "Cote d'Ivoire";
    default: return countryId || '---';
  }
}

function toggleRequestDetail(id) {
  var row = document.getElementById('detail-' + id);
  if (row) {
    row.classList.toggle('expanded');
  }
}
```

### 3.7 Actions

```javascript
async function approveRequest(id) {
  try {
    var res = await apiFetch('/access-requests/' + id + '/approve', { method: 'POST' });
    if (res.ok) {
      var data = await res.json();
      showToast('Demande approuvee — ' + data.phoneNumber + ' ajoute aux numeros autorises');
      loadAccessRequests();
    } else {
      var err = await res.json();
      showToast(err.error || "Erreur lors de l'approbation", 'error');
    }
  } catch (err) {
    showToast('Erreur de connexion', 'error');
  }
}

async function denyRequest(id, name, phone) {
  if (!confirm('Refuser la demande de ' + name + ' (' + phone + ') ?')) {
    return;
  }
  try {
    var res = await apiFetch('/access-requests/' + id + '/deny', { method: 'POST' });
    if (res.ok) {
      showToast('Demande refusee');
      loadAccessRequests();
    } else {
      var err = await res.json();
      showToast(err.error || 'Erreur lors du refus', 'error');
    }
  } catch (err) {
    showToast('Erreur de connexion', 'error');
  }
}
```

### 3.8 Filter and Pagination

```javascript
function setRequestFilter(filter) {
  requestFilter = filter;
  requestOffset = 0;
  document.querySelectorAll('[data-rfilter]').forEach(function(btn) {
    btn.classList.toggle('active', btn.dataset.rfilter === filter);
  });
  loadAccessRequests();
}

function renderRequestPagination(total) {
  var info = document.getElementById('requestTableInfo');
  var from = total === 0 ? 0 : requestOffset + 1;
  var to = Math.min(requestOffset + PAGE_SIZE, total);
  info.textContent = from + '–' + to + ' sur ' + total;

  var pagination = document.getElementById('requestPagination');
  var totalPages = Math.ceil(total / PAGE_SIZE);
  var currentPage = Math.floor(requestOffset / PAGE_SIZE);

  if (totalPages <= 1) {
    pagination.innerHTML = '';
    return;
  }

  var html = '';
  if (currentPage > 0) {
    html += '<button class="btn btn-ghost btn-sm" onclick="goToRequestPage(' + (currentPage - 1) + ')">&#8592;</button>';
  }
  for (var i = 0; i < totalPages; i++) {
    if (i === currentPage) {
      html += '<button class="btn btn-primary btn-sm">' + (i + 1) + '</button>';
    } else {
      html += '<button class="btn btn-ghost btn-sm" onclick="goToRequestPage(' + i + ')">' + (i + 1) + '</button>';
    }
  }
  if (currentPage < totalPages - 1) {
    html += '<button class="btn btn-ghost btn-sm" onclick="goToRequestPage(' + (currentPage + 1) + ')">&#8594;</button>';
  }
  pagination.innerHTML = html;
}

function goToRequestPage(page) {
  requestOffset = page * PAGE_SIZE;
  loadAccessRequests();
}
```

### 3.9 Updated Init and Login

The `showDashboard()` function and init block need minor updates:

```javascript
function showDashboard() {
  document.getElementById('loginScreen').style.display = 'none';
  document.getElementById('dashboard').style.display = 'block';
}

// On login success, load phones (default tab) and update the pending badge
// loadPhones() stays as the initial load
// Also call updateRequestStats() to populate the pending badge on the tab
(function init() {
  if (getApiKey()) {
    showDashboard();
    loadPhones();
    updateRequestStats(); // populate pending badge even when on phones tab
  }
})();
```

On successful login:

```javascript
if (res.ok) {
  showDashboard();
  loadPhones();
  updateRequestStats(); // new: populate pending badge
}
```

### 3.10 Complete Function Index

| Function | Purpose |
|----------|---------|
| `switchTab(tab)` | Toggle between phones and requests panels |
| `loadAccessRequests()` | Fetch access requests from API with current filter/offset |
| `updateRequestStats()` | Fetch and display stats (pending, approved today, total) + update badge |
| `renderAccessRequestsTable(requests)` | Build table HTML from request data |
| `renderRequestPagination(total)` | Build pagination controls for requests table |
| `approveRequest(id)` | POST approve, show toast, reload table |
| `denyRequest(id, name, phone)` | Confirm dialog, POST deny, show toast, reload table |
| `setRequestFilter(filter)` | Set filter state, reset offset, reload |
| `goToRequestPage(page)` | Set offset, reload |
| `getStateBadgeClass(state)` | Map AccessRequestState to CSS class |
| `getStateLabel(state)` | Map AccessRequestState to French label |
| `getCountryLabel(countryId)` | Map country code to display name |
| `toggleRequestDetail(id)` | Toggle detail row visibility |

---

## 4. UX Considerations

### 4.1 Pending Count Badge

The orange badge on the "Demandes d'acces" tab is the primary attention driver. It should:

- Update on initial page load (even if the phones tab is active)
- Update after every approve/deny action
- Update when switching to the requests tab
- Disappear when count reaches zero

### 4.2 Approve Side Effects

When an admin clicks "Approuver," the backend automatically creates an AllowedPhone entry (or reactivates an existing one). The toast message should communicate this clearly:

> "Demande approuvee -- 221001234567 ajoute aux numeros autorises"

This ensures the admin understands the phone number is now authorized without needing to manually add it in the other tab.

### 4.3 Deny Confirmation

A `window.confirm()` dialog prevents accidental denials. The message includes the requester's name and phone number for context. No confirmation is needed for approvals, as approvals are additive and easily reversible (the admin can deactivate the phone later).

### 4.4 In-Progress Requests

Requests in states WELCOME through ROLE_ASKED represent users who started the flow but have not completed it. These appear in the "Tous" filter view with gray badges. The admin cannot approve or deny these (no action buttons). They provide visibility into drop-off within the request funnel.

### 4.5 Table Row Click for Details

Clicking a row expands a detail panel below it. This avoids navigating away from the list or opening a modal, keeping the admin's context. Clicking again collapses the detail. Action buttons use `event.stopPropagation()` to prevent toggling the detail when clicking approve/deny.

### 4.6 Responsive Behavior

On mobile (under 640px):

- The tab bar remains horizontal (the two tabs are short enough)
- The access requests table scrolls horizontally (existing `.table-wrap` overflow behavior)
- The detail grid collapses to a single column
- Action buttons stack vertically within the cell

Add to the existing `@media (max-width: 640px)` block:

```css
.detail-grid {
  grid-template-columns: 1fr;
}
```

---

## 5. Implementation Notes

### 5.1 Single File Change

All changes go into `src/routes/admin-ui.ts`. This is the inline HTML template that serves the dashboard. No other files need modification.

### 5.2 CSS Reuse

The following existing classes are reused without modification:

- `.stat-card`, `.stat-label`, `.stat-value` -- stats row
- `.table-section`, `.table-header`, `.table-wrap`, `.table-footer` -- table container
- `.filter-btn`, `.filter-btn.active` -- filter pill buttons
- `.status-badge`, `.status-dot` -- status indicators (new modifier classes added)
- `.phone-cell`, `.date-cell`, `.note-cell`, `.actions-cell` -- table cell styling
- `.empty-state`, `.empty-state-icon` -- empty state display
- `.btn`, `.btn-sm`, `.btn-outline`, `.btn-danger-outline`, `.btn-ghost`, `.btn-primary` -- buttons
- `.pagination` -- pagination container
- `.fade-in` -- row entry animation

### 5.3 New CSS Required

Only these new styles are needed:

1. `.tab-bar`, `.tab`, `.tab.active`, `.tab-badge` -- tab navigation
2. `.status-badge.pending`, `.status-badge.approved`, `.status-badge.denied`, `.status-badge.in-progress` -- new badge colors
3. `.detail-row`, `.detail-row.expanded`, `.detail-grid` -- expandable detail rows
4. `.crops-cell` -- truncated crops column (can reuse `.note-cell` pattern)

### 5.4 No New API Endpoints

All data access uses the existing endpoints:

| Action | Method | Endpoint |
|--------|--------|----------|
| List requests | GET | `/admin/access-requests?state=X&limit=N&offset=N` |
| Approve | POST | `/admin/access-requests/:id/approve` |
| Deny | POST | `/admin/access-requests/:id/deny` |
| Stats (pending count) | GET | `/admin/access-requests?state=PENDING&limit=1` |
| Stats (total) | GET | `/admin/access-requests?limit=1` |
| Stats (approved list) | GET | `/admin/access-requests?state=APPROVED&limit=200` |

### 5.5 HTML Element IDs

New element IDs to add (must not collide with existing ones):

| ID | Element | Purpose |
|----|---------|---------|
| `panelPhones` | div | Wrapper for all existing phones UI |
| `panelRequests` | div | Wrapper for access requests UI |
| `pendingBadge` | span | Orange badge on requests tab |
| `statPending` | div | Pending stat value |
| `statApprovedToday` | div | Approved today stat value |
| `statTotalRequests` | div | Total requests stat value |
| `requestTableBody` | tbody | Access requests table body |
| `requestTableInfo` | span | Pagination info text |
| `requestPagination` | div | Pagination buttons container |
| `detail-{id}` | tr | Detail row per request (dynamic) |

---

## 6. Step-by-Step Implementation Sequence

1. **Add new CSS** -- Insert tab navigation styles, new status badge modifiers, and detail row styles into the existing `<style>` block.

2. **Add tab bar HTML** -- Insert the `.tab-bar` element at the top of `.main`, above the existing page header.

3. **Wrap existing UI in panel** -- Surround the existing page header, stats row, add form, and table section with `<div id="panelPhones">`.

4. **Add requests panel HTML** -- Insert `<div id="panelRequests" style="display:none">` after the phones panel, containing the requests page header, stats row, and table section.

5. **Add JavaScript state variables** -- Add `requestFilter` and `requestOffset` alongside the existing phone state variables.

6. **Add JavaScript functions** -- Insert all new functions (section 3) into the existing `<script>` block: `switchTab`, `loadAccessRequests`, `updateRequestStats`, `renderAccessRequestsTable`, `renderRequestPagination`, `approveRequest`, `denyRequest`, `setRequestFilter`, `goToRequestPage`, helpers.

7. **Update init and login** -- Add `updateRequestStats()` calls to the init block and login success handler.

8. **Test manually** -- Verify tab switching, data loading, filtering, pagination, approve/deny flows, pending badge, detail expansion, empty states, and responsive layout.

---

## 7. Testing Considerations

### 7.1 Manual Testing Checklist

- [ ] Tab switching shows/hides correct panels
- [ ] Pending badge appears with correct count on page load
- [ ] Pending badge updates after approve/deny actions
- [ ] Pending badge hides when count reaches zero
- [ ] Stats row shows correct numbers for all three cards
- [ ] Requests table loads and displays data correctly
- [ ] All four filters work (Tous, En attente, Approuvees, Refusees)
- [ ] Pagination works with more than 25 requests
- [ ] Approve button triggers API call and shows success toast
- [ ] Approve toast mentions the phone was added to allowed numbers
- [ ] Deny button shows confirmation dialog
- [ ] Canceling deny dialog does not call API
- [ ] Confirming deny triggers API call and shows toast
- [ ] Row click expands/collapses detail view
- [ ] Action buttons do not trigger detail toggle (stopPropagation)
- [ ] Detail view shows all request fields correctly
- [ ] Empty state displays when no requests match filter
- [ ] In-progress requests (WELCOME, NAME_ASKED, etc.) show gray badges and no action buttons
- [ ] Country codes display as readable names
- [ ] Responsive layout works on mobile widths
- [ ] Logout and re-login preserves tab state (defaults to phones tab)

### 7.2 Automated Testing

The existing test file `tests/routes/admin.test.ts` covers the API endpoints. No new test file is needed for the UI since it is an inline HTML template. However, consider adding:

- A smoke test that `GET /admin/dashboard` returns 200 and contains expected HTML markers (e.g., `data-tab="requests"`, `panelRequests`)
- Verification that the response contains all new element IDs

### 7.3 Edge Cases

- **No access requests exist:** Both the table and stats should show zero/empty state gracefully
- **Many in-progress requests:** These should appear in "Tous" but not in "En attente" (PENDING is a specific state, not a catch-all for incomplete)
- **Rapid approve/deny clicks:** Buttons should be disabled during API call to prevent double-submission. Consider adding a loading spinner similar to the add phone pattern.
- **Concurrent admin actions:** If another admin approves via WhatsApp while the dashboard is open, the next refresh will reflect the change. No real-time sync is needed for the current scale.
- **Already approved/denied (409):** Display the API error message in a toast. The UI will update on next reload to reflect the actual state.

---

## 8. Future Enhancements (Out of Scope)

These are not part of this implementation but are worth noting for future iterations:

- **Auto-refresh:** Poll the pending count every 30 seconds to surface new requests
- **Admin notes:** Allow the admin to add a note when approving/denying (requires API change to accept a body on approve/deny)
- **Date filter on API:** Add `from`/`to` query params to `/access-requests` for accurate "approved today" stats
- **Bulk actions:** Select multiple pending requests and approve/deny in batch
- **Search:** Filter requests by phone number or name
- **Export:** Download requests as CSV for reporting
