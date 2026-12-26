// Admin dashboard client-side JavaScript

import { CLIENT_ESCAPE_HTML } from '../../shared/client-js.js';

export function dashboardJs(): string {
  return `
    const PAGE_SIZE = 25;
    let currentFilter = 'all';
    let currentOffset = 0;
    let currentCountryFilter = 'all';
    let currentSearch = '';
    let searchTimeout = null;
    let requestFilter = 'all';
    let requestOffset = 0;
    let activityOffset = 0;

    function getApiKey() {
      return localStorage.getItem('agrigui_admin_key') || sessionStorage.getItem('agrigui_admin_key') || '';
    }

    async function apiFetch(path, options = {}) {
      const key = getApiKey();
      const res = await fetch('/admin' + path, {
        ...options,
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': key,
          ...(options.headers || {}),
        },
      });

      if (res.status === 401) {
        showToast('Session expirée — veuillez vous reconnecter', 'error');
        handleLogout();
        throw new Error('Unauthorized');
      }

      if (res.status === 429) {
        showToast('Trop de tentatives — réessayez dans 5 minutes', 'error');
        throw new Error('Too many attempts');
      }

      return res;
    }

    // ── Toast ──
    function showToast(message, type = 'success') {
      const container = document.getElementById('toastContainer');
      const toast = document.createElement('div');
      toast.className = 'toast ' + type;
      toast.textContent = message;
      container.appendChild(toast);
      setTimeout(() => {
        toast.style.animation = 'toastOut 0.3s ease forwards';
        setTimeout(() => toast.remove(), 300);
      }, 3000);
    }

    // ── Auth ──
    document.getElementById('loginForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const key = document.getElementById('apiKeyInput').value.trim();
      if (!key) return;

      const loginBtn = document.getElementById('loginBtn');
      loginBtn.innerHTML = '<span class="spinner"></span>';
      loginBtn.disabled = true;

      var remember = document.getElementById('rememberMe').checked;
      var storage = remember ? localStorage : sessionStorage;
      storage.setItem('agrigui_admin_key', key);

      try {
        const res = await apiFetch('/allowed-phones?limit=1');
        if (res.ok) {
          showDashboard();
          loadPhones();
          updateRequestStats();
        } else {
          document.getElementById('loginError').style.display = 'block';
          storage.removeItem('agrigui_admin_key');
        }
      } catch {
        document.getElementById('loginError').style.display = 'block';
        storage.removeItem('agrigui_admin_key');
      }

      loginBtn.innerHTML = 'Se connecter';
      loginBtn.disabled = false;
    });

    function handleLogout() {
      localStorage.removeItem('agrigui_admin_key');
      sessionStorage.removeItem('agrigui_admin_key');
      document.getElementById('loginScreen').style.display = 'flex';
      document.getElementById('dashboard').style.display = 'none';
      document.getElementById('apiKeyInput').value = '';
      document.getElementById('loginError').style.display = 'none';
    }

    function showDashboard() {
      document.getElementById('loginScreen').style.display = 'none';
      document.getElementById('dashboard').style.display = 'block';
    }

    // ── Search & Country Filters ──
    function handleSearch() {
      if (searchTimeout) clearTimeout(searchTimeout);
      searchTimeout = setTimeout(function() {
        currentSearch = document.getElementById('phoneSearch').value.trim();
        currentOffset = 0;
        loadPhones();
      }, 300);
    }

    function setCountryFilter(country) {
      currentCountryFilter = country;
      currentOffset = 0;
      document.querySelectorAll('.country-filter-btn').forEach(function(btn) {
        btn.classList.toggle('active', btn.dataset.country === country);
      });
      loadPhones();
    }

    function detectCountry(phoneNumber) {
      if (phoneNumber.startsWith('221')) return 'SN';
      if (phoneNumber.startsWith('224')) return 'GN';
      if (phoneNumber.startsWith('225')) return 'CI';
      return null;
    }

    function getCountryBadge(phoneNumber) {
      var country = detectCountry(phoneNumber);
      switch (country) {
        case 'SN': return '<span class="country-badge sn">🇸🇳 SN</span>';
        case 'GN': return '<span class="country-badge gn">🇬🇳 GN</span>';
        case 'CI': return '<span class="country-badge ci">🇨🇮 CI</span>';
        default: return '<span class="country-badge unknown">—</span>';
      }
    }

    // ── Load Phones ──
    async function loadPhones() {
      var filterParam = currentFilter !== 'all' ? '&active=' + currentFilter : '';
      var searchParam = currentSearch ? '&search=' + encodeURIComponent(currentSearch) : '';
      try {
        var res = await apiFetch('/allowed-phones?limit=' + PAGE_SIZE + '&offset=' + currentOffset + filterParam + searchParam);
        var data = await res.json();

        // Client-side country filtering
        var phones = data.phones;
        if (currentCountryFilter !== 'all') {
          phones = phones.filter(function(p) {
            return detectCountry(p.phoneNumber) === currentCountryFilter;
          });
        }

        renderTable(phones);
        renderPagination(currentCountryFilter !== 'all' ? phones.length : data.total);
        updateStats();
      } catch (err) {
        console.error('Failed to load phones:', err);
      }
    }

    async function updateStats() {
      try {
        const [allRes, activeRes, inactiveRes] = await Promise.all([
          apiFetch('/allowed-phones?limit=1'),
          apiFetch('/allowed-phones?limit=1&active=true'),
          apiFetch('/allowed-phones?limit=1&active=false'),
        ]);

        const [allData, activeData, inactiveData] = await Promise.all([
          allRes.json(), activeRes.json(), inactiveRes.json()
        ]);

        animateCountUp(document.getElementById('statTotal'), allData.total);
        animateCountUp(document.getElementById('statActive'), activeData.total);
        animateCountUp(document.getElementById('statInactive'), inactiveData.total);
      } catch (err) {
        console.error('Failed to update stats:', err);
      }
    }

    function renderTable(phones) {
      const tbody = document.getElementById('phoneTableBody');

      if (!phones || phones.length === 0) {
        tbody.innerHTML = '<tr><td colspan="6">' +
          '<div class="empty-state">' +
          '<div class="empty-state-icon">📱</div>' +
          '<h4>Aucun numéro trouvé</h4>' +
          '<p>Ajoutez un numéro de téléphone pour commencer.</p>' +
          '</div></td></tr>';
        return;
      }

      tbody.innerHTML = phones.map(function(phone, index) {
        var dateRel = relativeDate(phone.createdAt);
        var dateFull = formatFullDate(phone.createdAt);
        var statusClass = phone.isActive ? 'active' : 'inactive';
        var statusLabel = phone.isActive ? 'Actif' : 'Inactif';
        var phoneAttr = escapeHtml(phone.phoneNumber);
        var actionBtn = phone.isActive
          ? '<button class="btn btn-danger-outline btn-sm" data-act="togglePhone" data-phone="' + phoneAttr + '" data-activate="false">Désactiver</button>'
          : '<button class="btn btn-outline btn-sm" data-act="togglePhone" data-phone="' + phoneAttr + '" data-activate="true">Réactiver</button>';

        return '<tr class="fade-in" style="--row-index:' + index + ';cursor:pointer" data-act="openDetailPanel" data-phone="' + phoneAttr + '">' +
          '<td class="phone-cell">' + escapeHtml(phone.phoneNumber) + '</td>' +
          '<td>' + getCountryBadge(phone.phoneNumber) + '</td>' +
          '<td class="note-cell" title="' + escapeHtml(phone.note || '') + '">' + escapeHtml(phone.note || '—') + '</td>' +
          '<td><span class="status-badge ' + statusClass + '"><span class="status-dot"></span>' + statusLabel + '</span></td>' +
          '<td class="date-cell" title="' + dateFull + '">' + dateRel + '</td>' +
          '<td class="actions-cell">' + actionBtn + '</td>' +
          '</tr>';
      }).join('');
    }

    function renderPagination(total) {
      var info = document.getElementById('tableInfo');
      var from = total === 0 ? 0 : currentOffset + 1;
      var to = Math.min(currentOffset + PAGE_SIZE, total);
      info.textContent = from + '–' + to + ' sur ' + total;

      var pagination = document.getElementById('pagination');
      var totalPages = Math.ceil(total / PAGE_SIZE);
      var currentPage = Math.floor(currentOffset / PAGE_SIZE);

      if (totalPages <= 1) {
        pagination.innerHTML = '';
        return;
      }

      var html = '';
      if (currentPage > 0) {
        html += '<button class="btn btn-ghost btn-sm" data-act="goToPage" data-page="' + (currentPage - 1) + '">&#8592;</button>';
      }
      for (var i = 0; i < totalPages; i++) {
        if (i === currentPage) {
          html += '<button class="btn btn-primary btn-sm">' + (i + 1) + '</button>';
        } else {
          html += '<button class="btn btn-ghost btn-sm" data-act="goToPage" data-page="' + i + '">' + (i + 1) + '</button>';
        }
      }
      if (currentPage < totalPages - 1) {
        html += '<button class="btn btn-ghost btn-sm" data-act="goToPage" data-page="' + (currentPage + 1) + '">&#8594;</button>';
      }
      pagination.innerHTML = html;
    }

    function goToPage(page) {
      currentOffset = page * PAGE_SIZE;
      loadPhones();
    }

    function setFilter(filter) {
      currentFilter = filter;
      currentOffset = 0;
      document.querySelectorAll('.filter-btn').forEach(function(btn) {
        btn.classList.toggle('active', btn.dataset.filter === filter);
      });
      loadPhones();
    }

    // ── Add Phone ──
    document.getElementById('addForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const phone = document.getElementById('phoneInput').value.trim().replace(/[+\\s-]/g, '');
      const note = document.getElementById('noteInput').value.trim() || undefined;

      if (!phone) return;

      const addBtn = document.getElementById('addBtn');
      addBtn.innerHTML = '<span class="spinner"></span>';
      addBtn.disabled = true;

      try {
        const res = await apiFetch('/allowed-phones', {
          method: 'POST',
          body: JSON.stringify({ phoneNumber: phone, note: note }),
        });
        const data = await res.json();

        if (res.ok) {
          const status = data.results[0]?.status;
          if (status === 'created') {
            showToast('Numéro ' + phone + ' ajouté avec succès');
          } else if (status === 'reactivated') {
            showToast('Numéro ' + phone + ' réactivé');
          } else {
            showToast('Le numéro ' + phone + ' existe déjà', 'error');
          }
          document.getElementById('phoneInput').value = '';
          document.getElementById('noteInput').value = '';
          loadPhones();
        } else {
          showToast(data.error || 'Erreur lors de l\\'ajout', 'error');
        }
      } catch (err) {
        showToast('Erreur de connexion', 'error');
      }

      addBtn.innerHTML = 'Ajouter';
      addBtn.disabled = false;
    });

    // ── Toggle Phone ──
    async function togglePhone(phoneNumber, activate) {
      try {
        if (activate) {
          const res = await apiFetch('/allowed-phones', {
            method: 'POST',
            body: JSON.stringify({ phoneNumber: phoneNumber }),
          });
          if (res.ok) {
            showToast('Numéro ' + phoneNumber + ' réactivé');
            loadPhones();
          }
        } else {
          const res = await apiFetch('/allowed-phones/' + phoneNumber, {
            method: 'DELETE',
          });
          if (res.ok) {
            showToast('Numéro ' + phoneNumber + ' désactivé');
            loadPhones();
          }
        }
      } catch (err) {
        showToast('Erreur lors de la modification', 'error');
      }
    }

    // ── Util ──
${CLIENT_ESCAPE_HTML}

    // ── Event delegation ──
    // All interactivity is wired via data-* attributes + delegated listeners
    // (no inline on* handlers) so the page can run under a strict CSP with no
    // 'unsafe-inline' in script-src. Handlers read their arguments from dataset.
    var CLICK_ACTIONS = {
      switchTab: function (el) { switchTab(el.dataset.tab); },
      setCountryFilter: function (el) { setCountryFilter(el.dataset.country); },
      setFilter: function (el) { setFilter(el.dataset.filter); },
      setRequestFilter: function (el) { setRequestFilter(el.dataset.rfilter); },
      loadAccessRequests: function () { loadAccessRequests(); },
      handleLogout: function () { handleLogout(); },
      closeDetailPanel: function () { closeDetailPanel(); },
      closeResetModal: function () { closeResetModal(); },
      confirmReset: function () { confirmReset(); },
      closeDenyModal: function () { closeDenyModal(); },
      confirmDeny: function () { confirmDeny(); },
      togglePhone: function (el) { togglePhone(el.dataset.phone, el.dataset.activate === 'true'); },
      openDetailPanel: function (el) { openDetailPanel(el.dataset.phone); },
      switchDetailProfile: function (el) { openDetailPanel(el.dataset.phone, el.dataset.profileId); },
      goToPage: function (el) { goToPage(Number(el.dataset.page)); },
      goToRequestPage: function (el) { goToRequestPage(Number(el.dataset.page)); },
      goToActivityPage: function (el) { activityOffset = Number(el.dataset.offset); loadActivityLogs(false); },
      approveRequest: function (el) { approveRequest(el.dataset.id); },
      denyRequest: function (el) { denyRequest(el.dataset.id, el.dataset.name, el.dataset.phone); },
      deleteRequest: function (el) { deleteRequest(el.dataset.id, el.dataset.name); },
      toggleRequestDetail: function (el) { toggleRequestDetail(el.dataset.id); },
      saveDetailNote: function (el) { saveDetailNote(el.dataset.phone); },
      openResetModal: function (el) { openResetModal(el.dataset.phone, el.dataset.name, el.dataset.mode); },
    };
    document.addEventListener('click', function (e) {
      var el = e.target.closest('[data-act]');
      if (!el) return;
      var fn = CLICK_ACTIONS[el.dataset.act];
      if (fn) fn(el, e);
    });
    document.addEventListener('change', function (e) {
      var el = e.target.closest('[data-chg]');
      if (el && el.dataset.chg === 'loadActivityLogs') loadActivityLogs();
    });
    document.addEventListener('input', function (e) {
      var el = e.target.closest('[data-inp]');
      if (el && el.dataset.inp === 'handleSearch') handleSearch();
    });
    document.addEventListener('keydown', function (e) {
      if (e.target && e.target.id === 'detailNoteInput' && e.key === 'Enter') {
        saveDetailNote(e.target.dataset.phone);
      }
    });
    document.addEventListener('submit', function (e) {
      if (e.target && e.target.id === 'addRequestForm') {
        e.preventDefault();
        createAccessRequest();
      }
    });

    // ── Count-up Animation ──
    function animateCountUp(el, target, duration) {
      duration = duration || 600;
      var start = 0;
      var startTime = null;
      function step(timestamp) {
        if (!startTime) startTime = timestamp;
        var progress = Math.min((timestamp - startTime) / duration, 1);
        var eased = 1 - Math.pow(1 - progress, 3);
        el.textContent = Math.round(eased * target);
        if (progress < 1) requestAnimationFrame(step);
      }
      if (target > 0) requestAnimationFrame(step);
      else el.textContent = '0';
    }

    // ── Relative Date ──
    function relativeDate(dateStr) {
      var now = new Date();
      var date = new Date(dateStr);
      var diffMs = now - date;
      var diffSec = Math.floor(diffMs / 1000);
      var diffMin = Math.floor(diffSec / 60);
      var diffHour = Math.floor(diffMin / 60);
      var diffDay = Math.floor(diffHour / 24);

      if (diffDay > 30) return date.toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' });
      if (diffDay > 1) return 'il y a ' + diffDay + ' jours';
      if (diffDay === 1) return 'hier';
      if (diffHour > 1) return 'il y a ' + diffHour + 'h';
      if (diffHour === 1) return 'il y a 1h';
      if (diffMin > 1) return 'il y a ' + diffMin + ' min';
      return "à l'instant";
    }

    function formatFullDate(dateStr) {
      return new Date(dateStr).toLocaleString('fr-FR', {
        weekday: 'long', day: '2-digit', month: 'long', year: 'numeric',
        hour: '2-digit', minute: '2-digit'
      });
    }

    // ── Tab Switching ──
    function switchTab(tab) {
      document.querySelectorAll('.tab').forEach(function(t) {
        t.classList.toggle('active', t.dataset.tab === tab);
      });
      document.getElementById('panelPhones').style.display = tab === 'phones' ? 'block' : 'none';
      document.getElementById('panelRequests').style.display = tab === 'requests' ? 'block' : 'none';
      document.getElementById('panelActivity').style.display = tab === 'activity' ? 'block' : 'none';
      if (tab === 'requests') {
        loadAccessRequests();
      }
      if (tab === 'activity') {
        loadActivityLogs();
        loadUsageMetrics();
      }
    }

    // ── Usage Metrics (observability) ──
    async function loadUsageMetrics() {
      try {
        var res = await apiFetch('/metrics');
        if (!res.ok) return;
        var m = await res.json();
        document.getElementById('statUsageInbound').textContent = m.messages.recent.inbound;
        document.getElementById('statUsageOutbound').textContent = m.messages.recent.outbound;
        document.getElementById('statUsageActive').textContent = m.activeProfiles.recent;
        document.getElementById('statUsageDiagnoses').textContent = m.diagnoses.recent;
        document.getElementById('statUsageCompletion').textContent = m.onboarding.completionRate + '%';
      } catch (err) {
        console.error('Failed to load usage metrics:', err);
      }
    }

    // ── Access Requests ──
    async function loadAccessRequests() {
      var filterParam = requestFilter !== 'all' ? '&state=' + requestFilter : '';
      try {
        var res = await apiFetch('/access-requests?limit=' + PAGE_SIZE + '&offset=' + requestOffset + filterParam);
        var data = await res.json();
        renderAccessRequestsTable(data.requests);
        renderRequestPagination(data.total);
        updateRequestStats();
      } catch (err) {
        console.error('Failed to load access requests:', err);
      }
    }

    async function updateRequestStats() {
      try {
        var results = await Promise.all([
          apiFetch('/access-requests?limit=1'),
          apiFetch('/access-requests?state=PENDING&limit=1'),
          apiFetch('/access-requests?state=APPROVED&limit=200'),
          apiFetch('/access-requests?state=IN_PROGRESS&limit=1'),
        ]);
        var allData = await results[0].json();
        var pendingData = await results[1].json();
        var approvedData = await results[2].json();
        var inProgressData = await results[3].json();

        animateCountUp(document.getElementById('statTotalRequests'), allData.total);
        animateCountUp(document.getElementById('statPending'), pendingData.total + inProgressData.total);

        var badge = document.getElementById('pendingBadge');
        if (pendingData.total > 0) {
          badge.textContent = pendingData.total;
          badge.style.display = 'inline-block';
        } else {
          badge.style.display = 'none';
        }

        var today = new Date().toDateString();
        var approvedToday = approvedData.requests.filter(function(r) {
          return new Date(r.updatedAt).toDateString() === today;
        }).length;
        animateCountUp(document.getElementById('statApprovedToday'), approvedToday);
      } catch (err) {
        console.error('Failed to update request stats:', err);
      }
    }

    function getStateBadgeClass(state) {
      switch (state) {
        case 'PENDING': return 'pending';
        case 'APPROVED': return 'approved';
        case 'DENIED': return 'denied';
        default: return 'in-progress';
      }
    }

    function getStateLabel(state) {
      switch (state) {
        case 'PENDING': return 'En attente';
        case 'APPROVED': return 'Approuvée';
        case 'DENIED': return 'Refusée';
        case 'WELCOME': return 'Début';
        case 'NAME_ASKED': return 'Nom';
        case 'REGION_ASKED': return 'Région';
        case 'CROPS_ASKED': return 'Cultures';
        case 'ROLE_ASKED': return 'Rôle';
        default: return state;
      }
    }

    function getCountryLabel(countryId) {
      switch (countryId) {
        case 'SN': return 'Sénégal';
        case 'GN': return 'Guinée';
        case 'CI': return "Côte d'Ivoire";
        default: return countryId || '---';
      }
    }

    function getRoleLabel(role) {
      switch (role) {
        case 'farmer': return 'Agriculteur';
        case 'supplier': return 'Fournisseur';
        case 'agent': return 'Agent agricole';
        default: return role || '---';
      }
    }

    function toggleRequestDetail(id) {
      var row = document.getElementById('detail-' + id);
      if (row) {
        row.classList.toggle('expanded');
      }
    }

    function renderAccessRequestsTable(requests) {
      var tbody = document.getElementById('requestTableBody');

      if (!requests || requests.length === 0) {
        tbody.innerHTML = '<tr><td colspan="9">' +
          '<div class="empty-state">' +
          '<div class="empty-state-icon">📋</div>' +
          '<h4>Aucune demande trouvée</h4>' +
          '<p>Les demandes d\\'accès des utilisateurs apparaîtront ici.</p>' +
          '</div></td></tr>';
        return;
      }

      tbody.innerHTML = requests.map(function(req, index) {
        var dateRel = relativeDate(req.createdAt);
        var dateFull = formatFullDate(req.createdAt);
        var badgeClass = getStateBadgeClass(req.state);
        var stateLabel = getStateLabel(req.state);
        var countryLabel = getCountryLabel(req.countryId);
        var displayName = escapeHtml(req.name || req.displayName || '---');
        var crops = escapeHtml(req.crops || '---');
        var cropsShort = crops.length > 30 ? crops.substring(0, 30) + '...' : crops;
        var roleLabel = getRoleLabel(req.role);

        var inProgressStates = ['WELCOME', 'NAME_ASKED', 'REGION_ASKED', 'CROPS_ASKED', 'ROLE_ASKED'];
        var isActionable = req.state === 'PENDING' || inProgressStates.indexOf(req.state) !== -1;
        var reqIdAttr = escapeHtml(req.id);
        var reqNameAttr = escapeHtml(req.name || req.phoneNumber);
        var reqPhoneAttr = escapeHtml(req.phoneNumber);
        var actions = '';
        if (isActionable) {
          actions =
            '<button class="btn btn-outline btn-sm" data-act="approveRequest" data-id="' + reqIdAttr + '">Approuver</button> ' +
            '<button class="btn btn-danger-outline btn-sm" data-act="denyRequest" data-id="' + reqIdAttr + '" data-name="' + reqNameAttr + '" data-phone="' + reqPhoneAttr + '">Refuser</button> ';
        }
        actions += '<button class="btn btn-ghost btn-sm" style="color:var(--danger,#e53e3e)" data-act="deleteRequest" data-id="' + reqIdAttr + '" data-name="' + reqNameAttr + '" title="Supprimer">&times;</button>';

        var row = '<tr class="fade-in" data-act="toggleRequestDetail" data-id="' + reqIdAttr + '" style="cursor:pointer;--row-index:' + index + '">' +
          '<td>' + displayName + '</td>' +
          '<td class="phone-cell">' + escapeHtml(req.phoneNumber) + '</td>' +
          '<td>' + countryLabel + '</td>' +
          '<td>' + escapeHtml(req.regionName || '---') + '</td>' +
          '<td class="note-cell" title="' + crops + '">' + cropsShort + '</td>' +
          '<td>' + roleLabel + '</td>' +
          '<td><span class="status-badge ' + badgeClass + '"><span class="status-dot"></span>' + stateLabel + '</span></td>' +
          '<td class="date-cell" title="' + dateFull + '">' + dateRel + '</td>' +
          '<td class="actions-cell">' + actions + '</td>' +
          '</tr>';

        var updatedDate = new Date(req.updatedAt).toLocaleString('fr-FR', {
          day: '2-digit', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit'
        });
        var createdDate = new Date(req.createdAt).toLocaleString('fr-FR', {
          day: '2-digit', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit'
        });

        var detail = '<tr class="detail-row" id="detail-' + req.id + '">' +
          '<td colspan="9"><div class="detail-grid">' +
          '<div><dt>Nom complet</dt><dd>' + displayName + '</dd></div>' +
          '<div><dt>Téléphone</dt><dd>' + escapeHtml(req.phoneNumber) + '</dd></div>' +
          '<div><dt>Pays</dt><dd>' + countryLabel + '</dd></div>' +
          '<div><dt>Région</dt><dd>' + escapeHtml(req.regionName || '---') + '</dd></div>' +
          '<div><dt>Cultures</dt><dd>' + escapeHtml(req.crops || '---') + '</dd></div>' +
          '<div><dt>Rôle</dt><dd>' + roleLabel + '</dd></div>' +
          '<div><dt>Nom WhatsApp</dt><dd>' + escapeHtml(req.displayName || '---') + '</dd></div>' +
          '<div><dt>Date de demande</dt><dd>' + createdDate + '</dd></div>' +
          '<div><dt>Note admin</dt><dd>' + escapeHtml(req.adminNote || '---') + '</dd></div>' +
          '<div><dt>Dernière mise à jour</dt><dd>' + updatedDate + '</dd></div>' +
          '</div></td></tr>';

        return row + detail;
      }).join('');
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
        html += '<button class="btn btn-ghost btn-sm" data-act="goToRequestPage" data-page="' + (currentPage - 1) + '">&#8592;</button>';
      }
      for (var i = 0; i < totalPages; i++) {
        if (i === currentPage) {
          html += '<button class="btn btn-primary btn-sm">' + (i + 1) + '</button>';
        } else {
          html += '<button class="btn btn-ghost btn-sm" data-act="goToRequestPage" data-page="' + i + '">' + (i + 1) + '</button>';
        }
      }
      if (currentPage < totalPages - 1) {
        html += '<button class="btn btn-ghost btn-sm" data-act="goToRequestPage" data-page="' + (currentPage + 1) + '">&#8594;</button>';
      }
      pagination.innerHTML = html;
    }

    function goToRequestPage(page) {
      requestOffset = page * PAGE_SIZE;
      loadAccessRequests();
    }

    function setRequestFilter(filter) {
      requestFilter = filter;
      requestOffset = 0;
      document.querySelectorAll('[data-rfilter]').forEach(function(btn) {
        btn.classList.toggle('active', btn.dataset.rfilter === filter);
      });
      loadAccessRequests();
    }

    var approvingIds = {};
    async function approveRequest(id) {
      if (approvingIds[id]) return;
      approvingIds[id] = true;
      try {
        var res = await apiFetch('/access-requests/' + id + '/approve', { method: 'POST' });
        if (res.ok) {
          var data = await res.json();
          showToast('Demande approuvée — ' + data.phoneNumber + ' ajouté aux numéros autorisés');
          loadAccessRequests();
        } else {
          var errData = await res.json();
          showToast(errData.error || "Erreur lors de l'approbation", 'error');
        }
      } catch (err) {
        showToast('Erreur de connexion', 'error');
      }
      delete approvingIds[id];
    }

    // ── Denial Modal ──
    var pendingDenyId = null;

    function denyRequest(id, name, phone) {
      pendingDenyId = id;
      document.getElementById('denyModalSubject').textContent = name + ' (' + phone + ')';
      document.getElementById('denyReasonInput').value = '';
      document.getElementById('denyModal').classList.add('visible');
    }

    function closeDenyModal() {
      pendingDenyId = null;
      document.getElementById('denyModal').classList.remove('visible');
    }

    async function confirmDeny() {
      if (!pendingDenyId) return;
      var reason = document.getElementById('denyReasonInput').value.trim();
      var btn = document.getElementById('denyModalConfirmBtn');
      btn.innerHTML = '<span class="spinner"></span>';
      btn.disabled = true;

      try {
        var res = await apiFetch('/access-requests/' + pendingDenyId + '/deny', {
          method: 'POST',
          body: JSON.stringify({ reason: reason || undefined }),
        });
        if (res.ok) {
          showToast('Demande refusée');
          closeDenyModal();
          loadAccessRequests();
        } else {
          var errData = await res.json();
          showToast(errData.error || 'Erreur lors du refus', 'error');
        }
      } catch (err) {
        showToast('Erreur de connexion', 'error');
      }

      btn.innerHTML = 'Confirmer le refus';
      btn.disabled = false;
    }

    // Close modal on overlay click
    document.getElementById('denyModal').addEventListener('click', function(e) {
      if (e.target === this) closeDenyModal();
    });

    // ── Delete Request ──
    async function deleteRequest(id, label) {
      if (!confirm('Supprimer la demande de ' + label + ' ? Cette action est irréversible.')) return;
      try {
        var res = await apiFetch('/access-requests/' + id, { method: 'DELETE' });
        if (res.ok) {
          showToast('Demande supprimée');
          loadAccessRequests();
        } else {
          var errData = await res.json();
          showToast(errData.error || 'Erreur lors de la suppression', 'error');
        }
      } catch (err) {
        showToast('Erreur de connexion', 'error');
      }
    }

    // ── Create Access Request ──
    async function createAccessRequest() {
      var phone = document.getElementById('newRequestPhone').value.trim().replace(/[+\\s-]/g, '');
      var name = document.getElementById('newRequestName').value.trim();
      if (!phone || phone.length < 6) {
        showToast('Veuillez entrer un numéro de téléphone valide', 'error');
        return;
      }
      try {
        var res = await apiFetch('/access-requests', {
          method: 'POST',
          body: JSON.stringify({ phoneNumber: phone, name: name || undefined }),
        });
        if (res.ok) {
          showToast('Demande créée pour ' + phone);
          document.getElementById('newRequestPhone').value = '';
          document.getElementById('newRequestName').value = '';
          loadAccessRequests();
        } else {
          var errData = await res.json();
          showToast(errData.error || 'Erreur lors de la creation', 'error');
        }
      } catch (err) {
        showToast('Erreur de connexion', 'error');
      }
    }

    // ── Detail Panel ──
    // A phone without an account has nothing for a soft reset to remove.
    function resetSectionHtml(phoneNumber, name, mode) {
      return '<div class="detail-reset-section">' +
        '<button class="btn btn-danger-outline btn-sm" data-act="openResetModal" data-phone="' + escapeHtml(phoneNumber) + '" data-name="' + escapeHtml(name) + '" data-mode="' + mode + '">' +
        'Réinitialiser l\\'utilisateur</button>' +
        '</div>';
    }

    // profileId is optional — a shared phone may hold several profiles; passing
    // one shows that person, otherwise the account's active profile is shown.
    async function openDetailPanel(phoneNumber, profileId) {
      var panel = document.getElementById('detailPanel');
      var overlay = document.getElementById('detailOverlay');
      var content = document.getElementById('detailPanelContent');
      var query = profileId ? ('?profileId=' + encodeURIComponent(profileId)) : '';

      content.innerHTML = '<div style="text-align:center;padding:3rem"><div class="spinner dark" style="width:24px;height:24px;margin:0 auto"></div></div>';
      panel.classList.add('open');
      overlay.classList.add('visible');

      try {
        var userRes = await apiFetch('/users/' + phoneNumber + query);

        if (userRes.status === 404) {
          // No User record — show phone-only view
          content.innerHTML =
            '<div class="detail-profile-card">' +
            '<div class="detail-profile-phone">' + escapeHtml(phoneNumber) + ' ' + getCountryBadge(phoneNumber) + '</div>' +
            '</div>' +
            '<div class="detail-no-user">Cet utilisateur n\\'a pas encore terminé l\\'onboarding.</div>' +
            resetSectionHtml(phoneNumber, phoneNumber, 'full');
          return;
        }

        var user = await userRes.json();

        // Load messages for the same profile
        var msgRes = await apiFetch('/users/' + phoneNumber + '/messages' + query);
        var msgData = await msgRes.json();

        // Profile switcher — only shown for shared phones with >1 profile.
        var switcherHtml = '';
        if (user.profiles && user.profiles.length > 1) {
          switcherHtml = '<div class="detail-section-title">Profils (téléphone partagé)</div><div class="detail-profile-switcher">' +
            user.profiles.map(function(p) {
              var isCurrent = p.id === user.profileId;
              var label = escapeHtml(p.displayName || 'Profil');
              var cls = 'crop-pill' + (isCurrent ? ' active' : '');
              if (isCurrent) {
                return '<span class="' + cls + '">' + label + (p.isActive ? ' ★' : '') + '</span>';
              }
              return '<button class="' + cls + '" data-act="switchDetailProfile" data-phone="' +
                escapeHtml(phoneNumber) + '" data-profile-id="' + escapeHtml(p.id) + '">' +
                label + (p.isActive ? ' ★' : '') + '</button>';
            }).join('') +
            '</div>';
        }

        var cropsHtml = '';
        if (user.crops && user.crops.length > 0) {
          cropsHtml = '<div class="detail-section-title">Cultures</div><div class="detail-crops">' +
            user.crops.map(function(c) { return '<span class="crop-pill">' + escapeHtml(c) + '</span>'; }).join('') +
            '</div>';
        }

        var messagesHtml = '';
        if (msgData.messages && msgData.messages.length > 0) {
          messagesHtml = '<div class="detail-section-title">Derniers messages</div><div class="detail-messages">' +
            msgData.messages.map(function(m) {
              var bubbleClass = m.role === 'user' ? 'user' : 'assistant';
              var truncated = m.content.length > 200 ? m.content.substring(0, 200) + '...' : m.content;
              return '<div class="chat-bubble ' + bubbleClass + '">' + escapeHtml(truncated) +
                '<div class="chat-bubble-time">' + relativeDate(m.createdAt) + '</div></div>';
            }).join('') +
            '</div>';
        }

        content.innerHTML =
          '<div class="detail-profile-card">' +
          '<div class="detail-profile-name">' + escapeHtml(user.displayName || '---') + '</div>' +
          '<div class="detail-profile-phone">' + escapeHtml(user.phoneNumber) + ' ' + getCountryBadge(user.phoneNumber) + '</div>' +
          '<dl class="detail-profile-meta">' +
          '<div><dt>Pays</dt><dd>' + escapeHtml(user.countryName || '---') + '</dd></div>' +
          '<div><dt>Région</dt><dd>' + escapeHtml(user.regionName || '---') + '</dd></div>' +
          '<div><dt>Rôle</dt><dd>' + getRoleLabel(user.role) + '</dd></div>' +
          '<div><dt>Statut</dt><dd>' + escapeHtml(user.onboardingState) + '</dd></div>' +
          '<div><dt>Messages</dt><dd>' + user.totalMessages + '</dd></div>' +
          '<div><dt>Dernière activité</dt><dd>' + relativeDate(user.lastActive) + '</dd></div>' +
          '</dl>' +
          '</div>' +
          switcherHtml +
          cropsHtml +
          messagesHtml +
          '<div class="detail-note-section">' +
          '<div class="detail-section-title">Note admin</div>' +
          '<input type="text" class="detail-note-input" id="detailNoteInput" placeholder="Ajouter une note..." value="" data-phone="' + escapeHtml(phoneNumber) + '">' +
          '<button class="btn btn-outline btn-sm" data-act="saveDetailNote" data-phone="' + escapeHtml(phoneNumber) + '">Enregistrer</button>' +
          '</div>' +
          resetSectionHtml(phoneNumber, user.displayName || phoneNumber, 'soft');

        // Load current note
        loadDetailNote(phoneNumber);

      } catch (err) {
        content.innerHTML = '<div class="detail-no-user">Erreur de chargement.</div>';
        console.error('Failed to load user detail:', err);
      }
    }

    async function loadDetailNote(phoneNumber) {
      try {
        var res = await apiFetch('/allowed-phones?search=' + phoneNumber + '&limit=1');
        var data = await res.json();
        if (data.phones && data.phones.length > 0) {
          var noteInput = document.getElementById('detailNoteInput');
          if (noteInput) noteInput.value = data.phones[0].note || '';
        }
      } catch (err) {
        // Silently fail
      }
    }

    async function saveDetailNote(phoneNumber) {
      var noteInput = document.getElementById('detailNoteInput');
      if (!noteInput) return;
      var note = noteInput.value.trim();

      try {
        var res = await apiFetch('/allowed-phones/' + phoneNumber, {
          method: 'PATCH',
          body: JSON.stringify({ note: note }),
        });
        if (res.ok) {
          showToast('Note mise à jour');
          loadPhones();
        } else {
          showToast('Erreur lors de la sauvegarde', 'error');
        }
      } catch (err) {
        showToast('Erreur de connexion', 'error');
      }
    }

    function closeDetailPanel() {
      document.getElementById('detailPanel').classList.remove('open');
      document.getElementById('detailOverlay').classList.remove('visible');
    }

    // ── Reset Modal ──
    var pendingResetPhone = null;

    function openResetModal(phoneNumber, displayLabel, mode) {
      pendingResetPhone = phoneNumber;
      document.getElementById('resetModalSubject').textContent = displayLabel + ' (' + phoneNumber + ')';
      document.querySelector('input[name="resetMode"][value="' + mode + '"]').checked = true;
      document.getElementById('resetModal').classList.add('visible');
    }

    function closeResetModal() {
      pendingResetPhone = null;
      document.getElementById('resetModal').classList.remove('visible');
    }

    async function confirmReset() {
      if (!pendingResetPhone) return;
      var mode = document.querySelector('input[name="resetMode"]:checked').value;
      var btn = document.getElementById('resetModalConfirmBtn');
      btn.innerHTML = '<span class="spinner"></span>';
      btn.disabled = true;

      try {
        var res = await apiFetch('/users/' + pendingResetPhone + '/reset', {
          method: 'POST',
          body: JSON.stringify({ mode: mode }),
        });
        if (res.ok) {
          var label = mode === 'soft' ? 'douce' : 'complète';
          showToast('Réinitialisation ' + label + ' effectuée pour ' + pendingResetPhone);
          closeResetModal();
          closeDetailPanel();
          loadPhones();
        } else {
          var errMsg = 'Erreur lors de la réinitialisation';
          try { var errData = await res.json(); errMsg = errData.error || errMsg; } catch (_e) { /* non-JSON response */ }
          showToast(errMsg, 'error');
        }
      } catch (err) {
        showToast('Erreur de connexion', 'error');
      } finally {
        btn.innerHTML = 'Réinitialiser';
        btn.disabled = false;
      }
    }

    document.getElementById('resetModal').addEventListener('click', function(e) {
      if (e.target === this) closeResetModal();
    });

    // ── Modal Accessibility: Escape key closes any open modal ──
    document.addEventListener('keydown', function(e) {
      if (e.key === 'Escape') {
        if (pendingResetPhone) closeResetModal();
        if (pendingDenyId) closeDenyModal();
      }
    });

    // ── Activity Logs (Story 9.10) ──
    var ACTION_LABELS = {
      phone_added: 'Numéro ajouté',
      phone_reactivated: 'Numéro réactivé',
      phone_deactivated: 'Numéro désactivé',
      phone_updated: 'Numéro modifié',
      request_approved: 'Demande approuvée',
      request_denied: 'Demande refusée',
      user_reset_soft: 'Réinit. douce',
      user_reset_full: 'Réinit. complète',
    };

    var ACTION_COLORS = {
      phone_added: 'var(--color-accent)',
      phone_reactivated: 'var(--color-accent)',
      phone_deactivated: '#d32f2f',
      phone_updated: '#1565c0',
      request_approved: 'var(--color-accent)',
      request_denied: '#d32f2f',
      user_reset_soft: '#f57c00',
      user_reset_full: '#d32f2f',
    };

    async function loadActivityLogs(resetPage) {
      if (resetPage !== false) activityOffset = 0;
      var action = document.getElementById('activityActionFilter').value;
      var startDate = document.getElementById('activityStartDate').value;
      var endDate = document.getElementById('activityEndDate').value;

      var params = 'limit=' + PAGE_SIZE + '&offset=' + activityOffset;
      if (action) params += '&action=' + action;
      if (startDate) params += '&startDate=' + startDate;
      if (endDate) params += '&endDate=' + endDate;

      try {
        var res = await apiFetch('/audit-logs?' + params);
        if (!res.ok) throw new Error('Failed to load');
        var data = await res.json();
        renderActivityTable(data.logs, data.total);
        updateActivityStats(data.total);
      } catch (err) {
        document.getElementById('activityTableBody').innerHTML =
          '<tr><td colspan="4"><div class="empty-state"><p>Erreur lors du chargement.</p></div></td></tr>';
      }
    }

    function renderActivityTable(logs, total) {
      var tbody = document.getElementById('activityTableBody');
      if (!logs || logs.length === 0) {
        tbody.innerHTML = '<tr><td colspan="4"><div class="empty-state"><p>Aucune activité trouvée.</p></div></td></tr>';
        document.getElementById('activityTableInfo').textContent = '0 résultats';
        document.getElementById('activityPagination').innerHTML = '';
        return;
      }

      tbody.innerHTML = logs.map(function(log, i) {
        var label = escapeHtml(ACTION_LABELS[log.action] || log.action);
        var color = ACTION_COLORS[log.action] || 'var(--color-text-secondary)';
        var meta = log.metadata || {};
        var details = [];
        if (meta.note) details.push(meta.note);
        if (meta.name) details.push(meta.name);
        if (meta.reason) details.push('Motif: ' + meta.reason);
        if (meta.displayName) details.push(meta.displayName);
        var date = new Date(log.createdAt);
        var dateStr = date.toLocaleDateString('fr-FR') + ' ' + date.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });

        return '<tr class="fade-in" style="--row-index:' + i + '">' +
          '<td><span class="action-badge" style="background:' + color + '">' + label + '</span></td>' +
          '<td style="font-family:monospace;font-size:0.85rem">' + escapeHtml(log.targetPhone || '—') + '</td>' +
          '<td style="color:var(--color-text-secondary);font-size:0.85rem">' + escapeHtml(details.join(' · ') || '—') + '</td>' +
          '<td style="white-space:nowrap;font-size:0.85rem">' + escapeHtml(dateStr) + '</td>' +
          '</tr>';
      }).join('');

      var from = activityOffset + 1;
      var to = Math.min(activityOffset + PAGE_SIZE, total);
      document.getElementById('activityTableInfo').textContent = from + '–' + to + ' sur ' + total;

      var totalPages = Math.ceil(total / PAGE_SIZE);
      var currentPage = Math.floor(activityOffset / PAGE_SIZE) + 1;
      var pag = document.getElementById('activityPagination');
      if (totalPages <= 1) { pag.innerHTML = ''; return; }
      var html = '';
      if (currentPage > 1) html += '<button class="page-btn" data-act="goToActivityPage" data-offset="' + ((currentPage - 2) * PAGE_SIZE) + '">←</button>';
      html += '<span class="page-info">' + currentPage + '/' + totalPages + '</span>';
      if (currentPage < totalPages) html += '<button class="page-btn" data-act="goToActivityPage" data-offset="' + (currentPage * PAGE_SIZE) + '">→</button>';
      pag.innerHTML = html;
    }

    async function updateActivityStats(mainTotal) {
      try {
        document.getElementById('statActivityTotal').textContent = mainTotal;
        var today = new Date().toISOString().slice(0, 10);
        var res = await apiFetch('/audit-logs?limit=1&startDate=' + today);
        if (res.ok) {
          var data = await res.json();
          document.getElementById('statActivityToday').textContent = data.total;
        }
      } catch { /* ignore */ }
    }

    // ── Auto-login if key exists ──
    (function init() {
      if (getApiKey()) {
        showDashboard();
        loadPhones();
        updateRequestStats();
      }
    })();`;
}
