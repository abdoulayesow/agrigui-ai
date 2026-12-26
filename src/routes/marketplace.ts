import { Hono } from 'hono';
import { z } from 'zod';
import { escapeHtml, headBoilerplate, CSS_RESET, CSS_VARIABLES } from '../lib/html-shell.js';
import { findActiveBuyer, listBuyers, logMarketplaceView, logMarketplaceContactClick, type BuyerListing } from '../services/marketplace.js';
import { checkRateLimit, isRateLimitReached } from '../lib/rate-limiter.js';
import { clientIp, reportTrustedHeaderOnce } from '../lib/client-ip.js';
import { MARKETPLACE_GLOBAL_MAX_REQUESTS } from '../lib/constants.js';

const marketplace = new Hono();

const GLOBAL_RATE_LIMIT_KEY = 'marketplace:all';

// These routes are public and unauthenticated. Rate-limit before any work: across
// all addresses, and per client address. Both limits are tested before either
// is spent: a request refused by one must not use up the other's allowance.
function isRateLimited(ip: string): boolean {
  const addressKey = `ip:${ip}`;
  if (
    isRateLimitReached(GLOBAL_RATE_LIMIT_KEY, MARKETPLACE_GLOBAL_MAX_REQUESTS) ||
    isRateLimitReached(addressKey)
  ) {
    return true;
  }
  checkRateLimit(GLOBAL_RATE_LIMIT_KEY, MARKETPLACE_GLOBAL_MAX_REQUESTS);
  checkRateLimit(addressKey);
  return false;
}

marketplace.use('*', async (c, next) => {
  reportTrustedHeaderOnce(c);
  if (isRateLimited(clientIp(c))) {
    return c.text('Trop de requêtes. Veuillez réessayer dans un instant.', 429);
  }
  return next();
});

const cropSchema = z.string().max(80);
const regionSchema = z.string().max(80);

const listQuerySchema = z.object({
  crop: cropSchema.min(1),
  region: regionSchema.min(1),
  country: z.string().length(2).optional().default('SN'),
});

const contactQuerySchema = z.object({
  crop: cropSchema.default(''),
  region: regionSchema.default(''),
});

marketplace.get('/', async (c) => {
  const parsed = listQuerySchema.safeParse(c.req.query());
  if (!parsed.success) {
    return c.html(renderError('Paramètres manquants ou invalides.'), 400);
  }
  const { crop, region, country } = parsed.data;

  const buyers = await listBuyers(crop, region, country);

  logMarketplaceView(crop, region, country);

  return c.html(renderPage({ crop, region, buyers }));
});

marketplace.get('/contact/:buyerId', async (c) => {
  const parsed = contactQuerySchema.safeParse(c.req.query());
  if (!parsed.success) {
    return c.html(renderError('Paramètres invalides.'), 400);
  }
  const { crop, region } = parsed.data;

  const buyer = await findActiveBuyer(c.req.param('buyerId'));
  if (!buyer) return c.text('Acheteur introuvable', 404);

  // Engagement logging is best-effort and must never block or fail the response.
  void logMarketplaceContactClick(clientIp(c), buyer.id, crop, region).catch((err) =>
    console.error('[marketplace] contact log failed', err),
  );

  const prefill = buildPrefill(crop, region);
  const waUrl = `https://wa.me/${buyer.whatsappE164}?text=${encodeURIComponent(prefill)}`;
  return c.redirect(waUrl, 302);
});

export { marketplace };

// --- Helpers ---

function buildPrefill(crop: string, region: string): string {
  return `Bonjour, je suis agriculteur à ${region} et j'ai du ${crop} à vendre. (Contact via Agri'Gui AI)`;
}

interface PageData {
  crop: string;
  region: string;
  buyers: BuyerListing[];
}

function renderPage(data: PageData): string {
  const { crop, region, buyers } = data;
  const title = `Acheteurs — ${capitalize(crop)}, ${region}`;
  return `<!DOCTYPE html>
<html lang="fr">
<head>
  ${headBoilerplate(title, { themeColor: '#F5F0E8' })}
  <style>
    ${CSS_RESET}
    ${CSS_VARIABLES}
    ${pageCss()}
  </style>
</head>
<body>
  ${renderHeader()}
  ${renderHero(crop, region, buyers.length)}
  ${buyers.length === 0 ? renderEmpty(region) : renderBuyers(buyers, crop, region)}
  ${renderFooter()}
</body>
</html>`;
}

function renderError(message: string): string {
  return `<!DOCTYPE html>
<html lang="fr"><head>${headBoilerplate('Marketplace — Erreur')}<style>${CSS_RESET}${CSS_VARIABLES}body{font-family:var(--font-body);background:var(--surface-light);color:var(--text-dark);padding:3rem 1.5rem;text-align:center}h1{font-size:1.4rem;margin-bottom:0.75rem}p{color:var(--text-muted)}a{color:var(--green);text-decoration:none;font-weight:600}</style></head>
<body><h1>Lien invalide</h1><p>${escapeHtml(message)}</p><p><a href="/">Retour à l'accueil →</a></p></body></html>`;
}

function renderHeader(): string {
  return `<header class="topbar">
    <a href="/" class="brand">
      <span class="emoji" aria-hidden="true">🌾</span>
      <span>Agri'Gui</span>
      <span class="tag">Marketplace</span>
    </a>
    <nav><a href="/">Accueil</a></nav>
  </header>`;
}

function renderHero(crop: string, region: string, count: number): string {
  const countLabel = count === 0 ? 'Aucun acheteur pour l\'instant' : count === 1 ? '1 acheteur actif' : `${count} acheteurs actifs`;
  return `<section class="hero">
    <div>
      <h1>Acheteurs pour <span class="accent">${escapeHtml(capitalize(crop))}</span>
        <span class="sub">${escapeHtml(region)} · ${countLabel}</span>
      </h1>
    </div>
  </section>`;
}

function renderEmpty(region: string): string {
  return `<section class="empty">
    <div class="empty-card">
      <div class="empty-icon" aria-hidden="true">🌱</div>
      <h2>Nous construisons notre réseau d'acheteurs dans votre région.</h2>
      <p>Aucun acheteur vérifié pour cette culture à ${escapeHtml(region)} pour l'instant. Nous ajoutons de nouveaux partenaires chaque semaine — continuez à utiliser Agri'Gui&nbsp;AI pour recevoir vos prix et conseils.</p>
      <p class="empty-sub">Vous êtes un acheteur intéressé&nbsp;? <a href="/contact">Écrivez-nous</a>.</p>
    </div>
  </section>`;
}

function renderBuyers(buyers: BuyerListing[], crop: string, region: string): string {
  const items = buyers.map((buyer, idx) => renderBuyerCard(buyer, idx + 1, crop, region)).join('\n');
  return `<section class="list">${items}</section>`;
}

function renderBuyerCard(buyer: BuyerListing, position: number, crop: string, region: string): string {
  const offering = buyer.offerings[0];
  const contactHref = `/marketplace/contact/${buyer.id}?crop=${encodeURIComponent(crop)}&region=${encodeURIComponent(region)}`;
  const kindLabel = buyerKindLabel(buyer.kind);
  const metaParts: string[] = [];
  if (buyer.volumeMinKg) metaParts.push(`Volume min&nbsp;: ${buyer.volumeMinKg}&nbsp;kg`);
  if (buyer.paymentTerms) metaParts.push(`Paiement&nbsp;: ${escapeHtml(buyer.paymentTerms)}`);
  const meta = metaParts.map((p) => `<span><span class="dot">·</span> ${p}</span>`).join('');

  return `<article class="buyer">
    <div class="buyer-idx"><span class="num">${String(position).padStart(2, '0')}</span></div>
    <div class="buyer-body">
      <h3>${escapeHtml(buyer.name)}</h3>
      <div class="kind">${kindLabel} · ${escapeHtml(buyer.region.name)}</div>
      ${buyer.note ? `<p class="note">« ${escapeHtml(buyer.note)} »</p>` : ''}
      ${meta ? `<div class="meta">${meta}</div>` : ''}
    </div>
    <div class="buyer-price">
      <span class="top">Prix proposé</span>
      <div class="amt">${offering.pricePerKg}</div>
      <div class="unit">par kg</div>
      <a class="cta" href="${contactHref}">Contacter →</a>
    </div>
  </article>`;
}

function renderFooter(): string {
  return `<footer class="mk-footer">
    <p>Prix indicatifs · Aucun frais pour l'agriculteur. <a href="/contact">Signaler un acheteur</a></p>
  </footer>`;
}

function buyerKindLabel(kind: string): string {
  switch (kind) {
  case 'wholesaler': return 'Grossiste';
  case 'processor': return 'Transformateur';
  case 'exporter': return 'Exportateur';
  case 'cooperative': return 'Coopérative';
  case 'market': return 'Marché';
  default: return kind;
  }
}

function capitalize(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

function pageCss(): string {
  return `
    body {
      font-family: var(--font-body);
      background: var(--surface-warm);
      color: var(--text-body);
      font-size: 15px;
      line-height: 1.55;
      -webkit-font-smoothing: antialiased;
    }
    a { color: inherit; text-decoration: none; }
    .topbar {
      max-width: 1100px;
      margin: 0 auto;
      padding: 20px 24px 18px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      border-bottom: 1px solid var(--color-border);
    }
    .brand {
      display: inline-flex;
      align-items: baseline;
      gap: 10px;
      font-weight: 700;
      font-size: 18px;
      color: var(--text-dark);
      letter-spacing: -0.02em;
    }
    .brand .emoji { font-size: 20px; }
    .brand .tag {
      font-size: 10px;
      letter-spacing: 0.22em;
      text-transform: uppercase;
      color: var(--green);
      font-weight: 600;
      padding: 3px 10px;
      background: rgba(45,106,79,0.08);
      border-radius: 100px;
    }
    .topbar nav a {
      font-size: 13px;
      color: var(--text-muted);
      font-weight: 500;
    }
    .topbar nav a:hover { color: var(--green); }
    .hero {
      max-width: 1100px;
      margin: 0 auto;
      padding: 44px 24px 32px;
      border-bottom: 1px solid var(--color-border);
    }
    .hero h1 {
      font-weight: 800;
      font-size: clamp(32px, 6vw, 56px);
      line-height: 1.05;
      letter-spacing: -0.035em;
      color: var(--text-dark);
    }
    .hero .accent { color: var(--green); }
    .hero .sub {
      display: block;
      margin-top: 10px;
      font-weight: 500;
      font-size: clamp(16px, 2.4vw, 22px);
      color: var(--text-muted);
      letter-spacing: -0.01em;
    }
    .empty {
      max-width: 780px;
      margin: 0 auto;
      padding: 48px 24px;
    }
    .empty-card {
      background: white;
      border: 1px solid var(--color-border);
      border-radius: var(--radius-lg);
      padding: 40px 32px;
      text-align: center;
      box-shadow: var(--shadow-sm);
    }
    .empty-icon {
      font-size: 42px;
      margin-bottom: 14px;
    }
    .empty-card h2 {
      font-size: 1.35rem;
      font-weight: 700;
      color: var(--text-dark);
      margin-bottom: 10px;
      letter-spacing: -0.015em;
    }
    .empty-card p {
      color: var(--text-body);
      max-width: 48ch;
      margin: 0 auto;
    }
    .empty-card .empty-sub {
      margin-top: 18px;
      font-size: 0.88rem;
      color: var(--text-muted);
    }
    .empty-card .empty-sub a {
      color: var(--green);
      font-weight: 600;
    }
    .list {
      max-width: 1100px;
      margin: 0 auto;
      padding: 28px 24px 48px;
    }
    .buyer {
      display: grid;
      grid-template-columns: 70px 1fr 200px;
      gap: 28px;
      padding: 28px 0;
      border-bottom: 1px solid var(--color-border);
      align-items: start;
    }
    .buyer:first-child { padding-top: 4px; }
    .buyer-idx .num {
      display: block;
      font-size: 36px;
      font-weight: 800;
      color: var(--text-dark);
      letter-spacing: -0.04em;
      line-height: 1;
      font-variant-numeric: tabular-nums;
    }
    .buyer-body h3 {
      font-weight: 700;
      font-size: 22px;
      line-height: 1.2;
      letter-spacing: -0.02em;
      color: var(--text-dark);
      margin-bottom: 4px;
    }
    .buyer-body .kind {
      display: inline-block;
      font-size: 11px;
      letter-spacing: 0.14em;
      text-transform: uppercase;
      color: var(--text-muted);
      font-weight: 600;
      margin-bottom: 14px;
    }
    .buyer-body .note {
      font-size: 15px;
      line-height: 1.55;
      color: var(--text-body);
      max-width: 52ch;
      margin-bottom: 14px;
      padding-left: 14px;
      border-left: 2px solid var(--gold);
      font-style: italic;
    }
    .buyer-body .meta {
      display: flex;
      flex-wrap: wrap;
      gap: 6px 18px;
      font-size: 13px;
      color: var(--text-muted);
      font-weight: 500;
    }
    .buyer-body .meta .dot { color: var(--green); font-weight: 700; }
    .buyer-price { text-align: right; }
    .buyer-price .top {
      display: inline-block;
      font-size: 10px;
      letter-spacing: 0.2em;
      text-transform: uppercase;
      color: var(--text-muted);
      font-weight: 600;
      margin-bottom: 6px;
    }
    .buyer-price .amt {
      font-size: 32px;
      font-weight: 800;
      color: var(--green);
      letter-spacing: -0.03em;
      line-height: 1;
      font-variant-numeric: tabular-nums;
    }
    .buyer-price .unit {
      font-size: 12px;
      color: var(--text-muted);
      letter-spacing: 0.06em;
      margin-bottom: 16px;
      font-weight: 500;
    }
    .buyer-price .cta {
      display: inline-block;
      padding: 11px 18px;
      background: var(--text-dark);
      color: white;
      font-size: 13px;
      font-weight: 600;
      border-radius: 100px;
      transition: background var(--transition-fast);
    }
    .buyer-price .cta:hover { background: var(--green); }
    .mk-footer {
      max-width: 1100px;
      margin: 0 auto;
      padding: 20px 24px 36px;
      border-top: 1px solid var(--color-border);
      text-align: center;
      font-size: 12px;
      color: var(--text-muted);
    }
    .mk-footer a { color: var(--green); font-weight: 600; }
    @media (max-width: 720px) {
      .buyer {
        grid-template-columns: 1fr;
        gap: 12px;
        padding: 22px 0;
      }
      .buyer-idx .num { font-size: 26px; }
      .buyer-price { text-align: left; }
      .buyer-price .amt { font-size: 26px; }
    }
  `;
}
