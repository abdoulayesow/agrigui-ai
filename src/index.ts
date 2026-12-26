import { Hono } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { secureHeaders, NONCE } from 'hono/secure-headers';
import { health } from './routes/health.js';
import { landing } from './routes/landing.js';
import { legal } from './routes/legal.js';
import { webhook } from './routes/webhook.js';
import { admin } from './routes/admin.js';
import { adminUi } from './routes/admin/index.js';
import { agentUi } from './routes/agent/index.js';
import { partner } from './routes/partner.js';
import { contact } from './routes/contact.js';
import { marketplace } from './routes/marketplace.js';
import { startScheduler } from './services/scheduler.js';
import { pathForLog } from './lib/format.js';

const app = new Hono();

// Cap request body size before any handler buffers/HMACs it. The webhook reads
// and HMACs the full raw body before validating the signature, so without this
// an unauthenticated client could exhaust memory with a large POST. 1 MB is far
// above any legitimate WhatsApp webhook or partner payload.
app.use(
  '*',
  bodyLimit({
    maxSize: 1024 * 1024,
    onError: (c) => c.text('Payload too large', 413),
  }),
);

// Security headers, including a strict nonce-based CSP. Inline scripts carry the
// per-request nonce (c.get('secureHeadersNonce')); there are no inline event
// handlers, so script-src needs no 'unsafe-inline'. Styles still allow inline
// (CSS is not a script-execution vector) plus Google Fonts.
app.use(
  '*',
  secureHeaders({
    contentSecurityPolicy: {
      defaultSrc: ['\'self\''],
      scriptSrc: ['\'self\'', NONCE],
      styleSrc: ['\'self\'', '\'unsafe-inline\'', 'https://fonts.googleapis.com'],
      fontSrc: ['\'self\'', 'https://fonts.gstatic.com', 'data:'],
      imgSrc: ['\'self\'', 'data:'],
      connectSrc: ['\'self\''],
      objectSrc: ['\'none\''],
      baseUri: ['\'self\''],
      formAction: ['\'self\''],
      frameAncestors: ['\'none\''],
    },
    xFrameOptions: 'DENY',
    xContentTypeOptions: 'nosniff',
    referrerPolicy: 'strict-origin-when-cross-origin',
  }),
);

// Request logging middleware — visibility into what hits the server
app.use('*', async (c, next) => {
  const start = Date.now();
  await next();
  const ms = Date.now() - start;
  // Suppress successful health check logs — Render pings every 5s and floods logs
  if ((c.req.path === '/' || c.req.path === '/health' || c.req.path === '/privacy' || c.req.path === '/terms' || c.req.path === '/contact' || c.req.path === '/admin/dashboard') && c.res.status === 200) return;
  console.warn(`${c.req.method} ${pathForLog(c.req.path)} ${c.res.status} ${ms}ms`);
});

app.route('/', health);
app.route('/', landing);
app.route('/', legal);
app.route('/', contact);
app.route('/webhook', webhook);
app.route('/admin', adminUi);
app.route('/admin', admin);
app.route('/agent', agentUi); // extension-agent dashboard — its own cookie/magic-link auth, no ADMIN_API_KEY gate
app.route('/partner', partner);
app.route('/marketplace', marketplace);

startScheduler();

export { app };
