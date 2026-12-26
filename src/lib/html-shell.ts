// Shared design system — tokens, head boilerplate, nav/footer generators

import { BUSINESS_WHATSAPP_NUMBER } from './constants.js';

export const WHATSAPP_URL = `https://wa.me/${BUSINESS_WHATSAPP_NUMBER}?text=Bonjour`;

export const CSS_RESET = '*, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }';

export const CSS_VARIABLES = `:root {
  /* Colors */
  --green: #2d6a4f;
  --green-light: #40916c;
  --green-glow: rgba(45, 106, 79, 0.4);
  --gold: #D4A853;
  --gold-soft: rgba(212, 168, 83, 0.15);
  --charcoal: #1A1A1A;
  --surface-light: #FAFAF8;
  --surface-warm: #F5F0E8;

  /* Text */
  --text-dark: #1A1A1A;
  --text-body: #4A4A46;
  --text-muted: #8A8A84;
  --text-on-dark: #E8E8E4;

  /* Fonts */
  --font-display: 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
  --font-body: 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;

  /* Radii */
  --radius-sm: 8px;
  --radius: 12px;
  --radius-lg: 16px;
  --radius-pill: 100px;

  /* Shadows */
  --shadow-xs: 0 1px 2px rgba(0,0,0,0.03);
  --shadow-sm: 0 1px 4px rgba(0,0,0,0.04), 0 1px 2px rgba(0,0,0,0.04);
  --shadow-md: 0 4px 20px rgba(0,0,0,0.05), 0 2px 6px rgba(0,0,0,0.03);
  --shadow-lg: 0 8px 40px rgba(0,0,0,0.07), 0 2px 8px rgba(0,0,0,0.04);

  /* Transitions */
  --transition-fast: 0.15s ease;
  --transition: 0.25s cubic-bezier(0.4, 0, 0.2, 1);
  --transition-slow: 0.4s cubic-bezier(0.4, 0, 0.2, 1);

  /* Border */
  --color-border: #e0dfda;

  /* Functional */
  --color-danger: #bf3b30;
  --color-danger-subtle: #fef0ef;
  --color-warning: #c67f17;
  --color-warning-subtle: #fdf6e3;
}`;

// Escapes text for HTML element content and quoted attribute values.
export function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

interface HeadOptions {
  description?: string;
  themeColor?: string;
  extraStyles?: string;
}

// Takes plain text and escapes it here: a title can hold values from the URL.
export function headBoilerplate(title: string, options: HeadOptions = {}): string {
  const description = options.description || 'Conseils agricoles personnalis\u00e9s via WhatsApp pour les agriculteurs d\'Afrique de l\'Ouest.';
  const themeColor = options.themeColor || '#FAFAF8';
  return `<meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${escapeHtml(title)} — Agri'Gui AI</title>
  <link rel="icon" href="data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'><text y='.9em' font-size='90'>🌾</text></svg>">
  <meta name="description" content="${escapeHtml(description)}">
  <meta name="theme-color" content="${escapeHtml(themeColor)}">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@300;400;500;600;700;800&display=swap" rel="stylesheet">`;
}

interface NavOptions {
  brand?: string;
}

export function navHtml(links: Array<{ href: string; label: string }>, options: NavOptions = {}): string {
  const brand = options.brand || 'Agri\'Gui AI';
  const linkItems = links.map((l) => `<a href="${l.href}">${l.label}</a>`).join('\n        ');
  return `<nav>
    <div class="nav-inner">
      <a href="/" class="nav-brand">
        <span>🌾</span> ${brand}
      </a>
      <div class="nav-links">
        ${linkItems}
      </div>
    </div>
  </nav>`;
}

export function footerHtml(variant: 'dark' | 'light'): string {
  const isDark = variant === 'dark';
  return `<footer${isDark ? '' : ' class="footer-light"'}>
    <div class="footer-inner">
      <div class="footer-brand">🌾 Agri'Gui AI</div>
      <div class="footer-links">
        <a href="/privacy">Confidentialit\u00e9</a>
        <a href="/terms">Conditions</a>
        <a href="/contact">Contact</a>
        <a href="/admin/dashboard">Admin</a>
      </div>
      <div class="footer-copy">
        &copy; 2026 Agri'Gui AI — Conseiller agricole intelligent pour l'Afrique de l'Ouest<br>
        Con\u00e7u par Abdoulaye Sow / <a href="https://improve-so.app" target="_blank" rel="noopener">Improve So</a>
      </div>
    </div>
  </footer>`;
}

export const NAV_CSS_LIGHT = `nav {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  z-index: 100;
  background: rgba(250, 250, 248, 0.92);
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
  border-bottom: 1px solid var(--color-border);
}
.nav-inner {
  max-width: 1080px;
  margin: 0 auto;
  padding: 0.875rem 1.5rem;
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.nav-brand {
  font-family: var(--font-display);
  font-size: 1.25rem;
  font-weight: 600;
  color: var(--text-dark);
  text-decoration: none;
  display: flex;
  align-items: center;
  gap: 0.5rem;
}
.nav-brand span { font-size: 1.4rem; }
.nav-links { display: flex; gap: 2rem; align-items: center; }
.nav-links a {
  font-size: 0.85rem;
  font-weight: 500;
  color: var(--text-body);
  text-decoration: none;
  letter-spacing: 0.02em;
  transition: color 0.2s;
}
.nav-links a:hover { color: var(--green); }`;

export const FOOTER_CSS_LIGHT = `footer.footer-light {
  max-width: 1080px;
  margin: 0 auto;
  padding: 2rem 1.5rem 3rem;
  border-top: 1px solid var(--color-border);
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: center;
  gap: 1rem;
}
.footer-brand {
  font-family: var(--font-display);
  font-size: 1rem;
  font-weight: 600;
  color: var(--text-dark);
}
.footer-links {
  display: flex;
  gap: 1.5rem;
}
.footer-links a {
  font-size: 0.8rem;
  color: var(--text-muted);
  text-decoration: none;
  transition: color 0.2s;
}
.footer-links a:hover { color: var(--green); }
.footer-copy {
  width: 100%;
  font-size: 0.75rem;
  color: var(--text-muted);
  margin-top: 0.5rem;
}
.footer-copy a {
  color: var(--text-muted);
  text-decoration: none;
}
.footer-copy a:hover { color: var(--green); }`;

export const FOOTER_CSS_DARK = `footer {
  background: var(--charcoal);
  border-top: 1px solid rgba(255, 255, 255, 0.06);
  padding: 2rem;
}
.footer-inner {
  max-width: 1200px;
  margin: 0 auto;
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: center;
  gap: 1rem;
}
.footer-brand {
  font-family: var(--font-display);
  font-size: 1rem;
  font-weight: 600;
  color: rgba(255, 255, 255, 0.6);
}
.footer-links {
  display: flex;
  gap: 1.5rem;
}
.footer-links a {
  font-size: 0.8rem;
  color: rgba(255, 255, 255, 0.4);
  text-decoration: none;
  transition: color 0.2s;
}
.footer-links a:hover { color: var(--gold); }
.footer-copy {
  width: 100%;
  font-size: 0.75rem;
  color: rgba(255, 255, 255, 0.3);
  margin-top: 0.5rem;
}
.footer-copy a {
  color: rgba(255, 255, 255, 0.4);
  text-decoration: none;
}
.footer-copy a:hover { color: var(--gold); }`;
