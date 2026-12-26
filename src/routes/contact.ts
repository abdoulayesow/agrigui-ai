import { Hono } from 'hono';
import {
  WHATSAPP_URL,
  headBoilerplate,
  CSS_RESET,
  CSS_VARIABLES,
  navHtml,
  footerHtml,
  NAV_CSS_LIGHT,
  FOOTER_CSS_LIGHT,
} from '../lib/html-shell.js';
import { CONTACT_EMAIL } from '../lib/constants.js';

const contact = new Hono();

const NAV_LINKS = [
  { href: '/#fonctionnalites', label: 'Services' },
  { href: '/#comment-ca-marche', label: 'Comment' },
  { href: '/#couverture', label: 'Couverture' },
];

contact.get('/contact', (c) => {
  return c.html(`<!DOCTYPE html>
<html lang="fr">
<head>
  ${headBoilerplate('Contact')}
  <style>
    ${CSS_RESET}
    ${CSS_VARIABLES}

    body {
      font-family: var(--font-body);
      font-weight: 400;
      line-height: 1.7;
      color: var(--text-dark);
      background: var(--surface-light);
      -webkit-text-size-adjust: 100%;
      -webkit-font-smoothing: antialiased;
    }

    ${NAV_CSS_LIGHT}

    .container {
      max-width: 680px;
      margin: 0 auto;
      padding: 6.5rem 1.25rem 3rem;
    }
    .page-title {
      font-family: var(--font-display);
      font-size: clamp(1.8rem, 4vw, 2.4rem);
      font-weight: 700;
      color: var(--green);
      margin-bottom: 0.5rem;
    }
    .page-subtitle {
      font-size: 0.9rem;
      color: var(--text-muted);
      margin-bottom: 2.5rem;
      padding-bottom: 2rem;
      border-bottom: 1px solid var(--color-border);
    }

    .contact-card {
      background: #fff;
      border: 1px solid var(--color-border);
      border-radius: var(--radius-lg);
      padding: 2.5rem;
      box-shadow: var(--shadow-sm);
    }
    .contact-item {
      display: flex;
      align-items: flex-start;
      gap: 1rem;
      padding: 1.25rem 0;
      border-bottom: 1px solid var(--color-border);
    }
    .contact-item:last-child {
      border-bottom: none;
      padding-bottom: 0;
    }
    .contact-item:first-child {
      padding-top: 0;
    }
    .contact-icon {
      width: 44px;
      height: 44px;
      background: rgba(45, 106, 79, 0.08);
      border-radius: var(--radius);
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 1.25rem;
      flex-shrink: 0;
    }
    .contact-info {
      flex: 1;
    }
    .contact-label {
      font-size: 0.75rem;
      font-weight: 600;
      letter-spacing: 0.08em;
      text-transform: uppercase;
      color: var(--text-muted);
      margin-bottom: 0.25rem;
    }
    .contact-value {
      font-size: 0.95rem;
      color: var(--text-dark);
    }
    .contact-value a {
      color: var(--green);
      text-decoration: none;
      transition: color 0.2s;
    }
    .contact-value a:hover {
      color: var(--green-light);
    }

    ${FOOTER_CSS_LIGHT}

    @media (max-width: 640px) {
      .container { padding: 5.5rem 1rem 2rem; }
      .contact-card { padding: 1.5rem; }
      .nav-links { gap: 1rem; }
      .nav-links a { font-size: 0.8rem; }
      footer.footer-light { padding: 1.5rem 1.25rem 2rem; }
    }
  </style>
</head>
<body>

  ${navHtml(NAV_LINKS)}

  <div class="container">
    <h1 class="page-title">Contact</h1>
    <p class="page-subtitle">Agri'Gui AI — Votre conseiller agricole intelligent</p>

    <div class="contact-card">
      <div class="contact-item">
        <div class="contact-icon">&#x1F4E7;</div>
        <div class="contact-info">
          <div class="contact-label">Email professionnel</div>
          <div class="contact-value">
            <a href="mailto:${CONTACT_EMAIL}">${CONTACT_EMAIL}</a>
          </div>
        </div>
      </div>
      <div class="contact-item">
        <div class="contact-icon">&#x1F4F1;</div>
        <div class="contact-info">
          <div class="contact-label">WhatsApp</div>
          <div class="contact-value">
            <a href="${WHATSAPP_URL}" target="_blank" rel="noopener">+224 623 09 86 76</a>
          </div>
        </div>
      </div>
    </div>
  </div>

  ${footerHtml('light')}

</body>
</html>`);
});

export { contact };
