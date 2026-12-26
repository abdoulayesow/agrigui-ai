// Extension-agent dashboard client JS. Auth is cookie-based (set by the page
// handler from the magic-link token), so the fetch carries no secret — the token
// never lives in a URL the JS can read. All interactivity uses delegated
// data-act listeners (strict CSP, no inline handlers); free text is escaped
// before it touches the DOM.

import { CLIENT_ESCAPE_HTML } from '../shared/client-js.js';

export function agentJs(): string {
  return `
    var FARMERS_PAGE = 10;
    var shownFarmers = FARMERS_PAGE;
    var data = null;
${CLIENT_ESCAPE_HTML}

    function frDate(iso) {
      if (!iso) return '—';
      try {
        return new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' });
      } catch (e) { return '—'; }
    }

    var STATE_LABELS = {
      NEW: 'Nouveau', COUNTRY_SET: 'Onboarding', LANGUAGE_SET: 'Onboarding',
      LOCATION_SET: 'Onboarding', CROPS_SET: 'Onboarding', ACTIVE: 'Actif'
    };

    async function load() {
      try {
        var res = await fetch('/agent/api/dashboard', { headers: { 'Accept': 'application/json' } });
        if (res.status === 401) { renderError(); return; }
        if (!res.ok) throw new Error('HTTP ' + res.status);
        data = await res.json();
        render();
      } catch (e) {
        renderError('Une erreur est survenue. Réessayez plus tard.');
      }
    }

    function renderError(msg) {
      document.getElementById('content').innerHTML =
        '<div class="error"><div class="big">🔒</div>' +
        '<p>' + escapeHtml(msg || 'Lien invalide ou expiré.') + '</p>' +
        '<p class="muted">Tapez « mon tableau de bord » sur WhatsApp pour obtenir un nouveau lien.</p></div>';
    }

    function render() {
      var html = '';

      // Hero
      html += '<div class="card hero">';
      html += '<h1>Bonjour ' + escapeHtml(data.agentName || 'Agent') + '</h1>';
      html += '<div class="sub">Votre tableau de bord agent</div>';
      var s = data.totalReferred === 1 ? '' : 's';
      html += '<div class="stat">' + data.totalReferred + '</div>';
      html += '<div class="stat-label">agriculteur' + s + ' parrainé' + s + '</div>';
      html += '<div class="link-row">';
      html += '<input id="refLink" type="text" readonly value="' + escapeHtml(data.referralLink) + '">';
      html += '<button class="btn" data-act="copyLink">Copier</button>';
      html += '</div></div>';

      // Farmers
      html += '<div class="card">';
      html += '<div class="section-title">Agriculteurs parrainés</div>';
      if (!data.farmers.length) {
        html += '<div class="empty">Aucun agriculteur parrainé pour le moment.<br>Partagez votre lien pour commencer.</div>';
      } else {
        html += '<div id="farmerList">' + renderFarmers() + '</div>';
        if (data.farmers.length > shownFarmers) {
          html += '<button class="show-more" data-act="showMore">Voir plus (' + (data.farmers.length - shownFarmers) + ')</button>';
        }
        if (data.totalReferred > data.farmers.length) {
          html += '<div class="muted cap-note">Liste limitée aux ' + data.farmers.length +
            ' agriculteurs les plus récents (sur ' + data.totalReferred + ' au total).</div>';
        }
      }
      html += '</div>';

      // Top crops
      html += '<div class="card">';
      html += '<div class="section-title">Cultures les plus signalées (30 jours)</div>';
      if (data.topCrops === null) {
        html += '<div class="muted">Données insuffisantes pour afficher des tendances.</div>';
      } else if (!data.topCrops.length) {
        html += '<div class="muted">Aucun diagnostic enregistré récemment.</div>';
      } else {
        var max = data.topCrops[0].count || 1;
        data.topCrops.forEach(function (t) {
          var pct = Math.round((t.count / max) * 100);
          html += '<div class="crop-bar">';
          html += '<span class="label">' + escapeHtml(t.crop) + '</span>';
          html += '<span class="track"><span class="fill" style="width:' + pct + '%"></span></span>';
          html += '<span class="count">' + t.count + '</span>';
          html += '</div>';
        });
      }
      html += '</div>';

      document.getElementById('content').innerHTML = html;
    }

    function renderFarmers() {
      return data.farmers.slice(0, shownFarmers).map(function (f) {
        var stateLabel = STATE_LABELS[f.onboardingState] || f.onboardingState;
        var isActive = f.onboardingState === 'ACTIVE';
        var parts = [];
        if (f.region) parts.push(escapeHtml(f.region));
        parts.push('•••• ' + escapeHtml(f.phoneLast4));
        var html = '<div class="farmer">';
        html += '<span class="name">' + escapeHtml(f.displayName || 'Agriculteur') +
          ' <span class="badge' + (isActive ? ' active' : '') + '">' + escapeHtml(stateLabel) + '</span></span>';
        html += '<span class="meta">' + parts.join(' · ') + '</span>';
        if (f.crops && f.crops.length) {
          html += '<span class="crops">' + f.crops.map(escapeHtml).join(', ') + '</span>';
        }
        html += '<span class="meta">Parrainé le ' + frDate(f.referredAt) +
          ' · Dernière activité : ' + frDate(f.lastActiveAt) + '</span>';
        html += '</div>';
        return html;
      }).join('');
    }

    var ACTIONS = {
      copyLink: function () {
        var input = document.getElementById('refLink');
        if (!input) return;
        input.select();
        if (navigator.clipboard) {
          navigator.clipboard.writeText(input.value).catch(function () {});
        } else {
          try { document.execCommand('copy'); } catch (e) {}
        }
      },
      showMore: function () {
        shownFarmers += FARMERS_PAGE;
        render();
      }
    };
    document.addEventListener('click', function (e) {
      var el = e.target.closest('[data-act]');
      if (!el) return;
      var fn = ACTIONS[el.dataset.act];
      if (fn) fn(el);
    });

    load();
  `;
}
