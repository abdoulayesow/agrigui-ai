# Agri'Gui AI — Deployment Guide

## Prerequisites

- **Node.js** 20 or later (`.nvmrc` pins 22)
- **PostgreSQL** 14 or later
- **WhatsApp Business Account** registered via [Meta Developer Console](https://developers.facebook.com/)
- **Claude API key** from [Anthropic](https://console.anthropic.com/)
- A publicly accessible HTTPS URL for the webhook

---

## Environment Variables

Create a `.env` file (or configure via your hosting provider) with all required variables:

| Variable | Description | Example |
|----------|-------------|---------|
| `DATABASE_URL` | PostgreSQL connection string | `postgresql://user:pass@host:5432/agrigui` |
| `WHATSAPP_TOKEN` | WhatsApp Cloud API access token | From Meta Developer Console |
| `WHATSAPP_VERIFY_TOKEN` | Webhook verification token (you choose this) | Any random string |
| `WHATSAPP_PHONE_NUMBER_ID` | Phone number ID for sending messages | From Meta Developer Console |
| `WHATSAPP_APP_SECRET` | App secret, used to verify webhook signatures | From Meta Developer Console |
| `CLAUDE_API_KEY` | Anthropic API key | `sk-ant-...` |
| `PORT` | Server port (default: 3000) | `3000` |
| `ADMIN_API_KEY` | API key for admin endpoints and `GET /health/db` | A random ASCII string of 32 characters or more, for example from `openssl rand -hex 32`. It is sent in an HTTP header |
| `PUBLIC_APP_URL` | The public address of **your** deployment, used in the links the bot sends, including agent sign-in links. If unset, they point to the author's site | `https://your-domain.example` |
| `ADMIN_PHONE` | Optional. WhatsApp number that approves access requests, digits only with country code. It needs access itself: add it with `POST /admin/allowed-phones` | `221XXXXXXXXX` |
| `OPENAI_API_KEY` | Optional. OpenAI key for voice-note transcription | From the OpenAI dashboard |

The server fails to start if a variable above `PORT`, or `ADMIN_API_KEY`, is missing. If `PUBLIC_APP_URL` is unset the server starts, but links point to the author's site; if it is set, it must be a full `https://` address without a trailing slash, or the server may not start. Replace the author's contact details in the code too: the [README](../README.md) lists where they are. If `ADMIN_API_KEY` is shorter than 32 characters the server still starts and logs a warning at each start.

---

## Build and Deploy

### 1. Install dependencies

```bash
npm install
```

### 2. Build TypeScript

```bash
npm run build
```

This compiles TypeScript to JavaScript in the `dist/` directory.

### 3. Run database migrations

```bash
npx prisma migrate deploy
```

This applies all pending migrations to an existing database. Use `migrate deploy` (not `migrate dev`) in production.

#### New, empty database

These steps are only for a database that holds nothing yet. The migration history does not replay on an empty database (one migration adds a column that already exists). Do this once instead, from your own machine, with `DATABASE_URL` pointing at the new database:

```bash
# Create the tables
npx prisma db push

# Record every migration as applied, so that `migrate deploy` works from now on
for m in $(ls prisma/migrations | grep '^2'); do npx prisma migrate resolve --applied "$m"; done

# Load the countries, regions and crops. The app cannot register a user without them
SEED_REFERENCE_ONLY=1 npx prisma db seed
```

Without the second command, `migrate deploy` stops with error P3005 and the server does not start. Repairing the history is listed in `docs/product/next-roadmap.md`.

### 4. Generate Prisma client

```bash
npx prisma generate
```

### 5. Seed the database

For development, load the reference data and the invented samples:

```bash
npx prisma db seed
```

This creates:
- 3 countries and 67 regions
- 32 crops with region associations
- 334 invented market prices
- 47 invented input suppliers

On an empty database the seed just runs. On a database that already holds data it stops, because it would first delete the existing rows, users included. To do that on purpose in development, run `SEED_RESET=1 npx prisma db seed`. It never runs when `NODE_ENV` is `production`. `SEED_REFERENCE_ONLY=1` is different: it deletes nothing and only adds missing countries, regions and crops, so you can run it again at any time.

### 6. Start the server

```bash
npm start
```

The server runs on the configured `PORT` (default 3000).

---

## WhatsApp Business API Setup

### 1. Create a Meta App

1. Go to [Meta Developer Console](https://developers.facebook.com/)
2. Create a new app, select "Business" type
3. Add the "WhatsApp" product to your app

### 2. Get API Credentials

From the WhatsApp > API Setup page:

- **Temporary Access Token** — Copy this as `WHATSAPP_TOKEN` (for testing; use a permanent System User token for production)
- **Phone Number ID** — Copy this as `WHATSAPP_PHONE_NUMBER_ID`

### 3. Configure Webhook

1. In WhatsApp > Configuration, click "Edit" under Webhook
2. **Callback URL:** `https://your-domain.com/webhook`
3. **Verify Token:** The same value you set as `WHATSAPP_VERIFY_TOKEN`
4. Click "Verify and Save"
5. Subscribe to the `messages` webhook field

### 4. Register a Phone Number

For production, register a real phone number through the Meta Business Suite. The test number provided by Meta works for development.

---

## Hosting Options

Agri'Gui AI is a standard Node.js HTTP server. Any platform that supports Node.js works.

### Railway

```bash
# Install Railway CLI
npm install -g @railway/cli

# Login and deploy
railway login
railway init
railway up
```

Set environment variables in the Railway dashboard. Railway provides PostgreSQL as an add-on.

### Render (Recommended)

Agri'Gui AI includes a `render.yaml` blueprint for one-click deployment to Render.

#### Option A: Blueprint Deployment

Prepare the database first if it is empty (see [New, empty database](#new-empty-database)).

1. Go to [Render Dashboard](https://dashboard.render.com/) and click **New > Blueprint Instance**
2. Connect your repository — Render detects `render.yaml` automatically
3. Set all secret environment variables in the dashboard when prompted:
   - `DATABASE_URL` — Neon pooled connection string (`postgres://...@ep-xxx.region.aws.neon.tech/agrigui?sslmode=require`)
   - `DATABASE_URL_UNPOOLED` — Neon direct connection string (listed in `render.yaml`; the schema does not use it, migrations run over `DATABASE_URL`)
   - `WHATSAPP_TOKEN` — WhatsApp Cloud API access token
   - `WHATSAPP_VERIFY_TOKEN` — Your chosen webhook verification token
   - `WHATSAPP_PHONE_NUMBER_ID` — From Meta Developer Console
   - `WHATSAPP_APP_SECRET` — From Meta Developer Console
   - `CLAUDE_API_KEY` — Anthropic API key
   - `ADMIN_API_KEY` — Random ASCII string of 32 characters or more for admin endpoints
   - `PUBLIC_APP_URL` — The full `https://` address of your deployment. It cannot be blank; correct it in the dashboard if Render gives you another address
   - Render does not ask for `ADMIN_PHONE` and `OPENAI_API_KEY`: add them by hand if you want them
4. Click **Apply** — Render builds and deploys automatically

#### Option B: Manual Setup

1. Create a new **Web Service** connected to your repository
2. **Runtime:** Node
3. **Build command:** `npm install --include=dev && npx prisma generate && npm run build`
4. **Start command:** `npx prisma migrate deploy && npm start`. Prepare an empty database first (see [New, empty database](#new-empty-database))
5. **Health check path:** `/health`
6. Set all environment variables listed above in the service **Environment** tab
7. `render.yaml` uses the free plan, which sleeps when idle. A paid plan avoids cold starts

#### How It Works

- **Build step:** Installs dependencies, generates Prisma client from schema, compiles TypeScript to `dist/`
- **Start step:** Runs pending database migrations, then starts the Hono server on port 3000
- **Health check:** Render pings `GET /health` to verify the service is running
- **Secrets:** All sensitive env vars are marked `sync: false` in `render.yaml` — they must be set manually in the dashboard, never committed to code

#### After Deployment

1. Copy your Render service URL (e.g., `https://<your-service>.onrender.com`)
2. Configure the WhatsApp webhook callback URL to `https://<your-service>.onrender.com/webhook`
3. Optional, for a demo database only. This deletes every existing row and loads invented data:
   ```bash
   SEED_RESET=1 npx prisma db seed
   ```
   Run it from your own machine: the seed refuses to run where `NODE_ENV` is `production`

### Fly.io

```bash
# Install Fly CLI and deploy
fly launch
fly secrets set DATABASE_URL="..." WHATSAPP_TOKEN="..." # etc.
fly deploy
```

Create a PostgreSQL database with `fly postgres create`.

---

## Post-Deployment Verification

### 1. Health check

```bash
curl https://your-domain.com/health
```

Expected response:
```json
{
  "status": "ok",
  "timestamp": "...",
  "service": "agrigui-ai",
  "commit": "..."
}
```

### 2. Webhook verification

Meta verifies the webhook automatically when you configure it. If it fails, check:
- The URL is publicly accessible over HTTPS
- The `WHATSAPP_VERIFY_TOKEN` matches what you entered in Meta's console
- The server is running and responding on the correct port

### 3. Send a test message

Send a WhatsApp message to the registered number. A number that is not on the allow-list gets the access-request questions, and an approved one gets the onboarding welcome message.

### 4. Admin endpoint

```bash
curl -H "x-api-key: your-admin-api-key" https://your-domain.com/admin/referrals/any-id
```

Should return `404` (supplier not found) rather than `401` — confirming authentication works.

---

## Production Considerations

### Database

- **Connection pooling:** Use a connection pooler (PgBouncer, Supabase pooler) for production PostgreSQL. Prisma supports this via the `directUrl` field in `schema.prisma` for migrations while using a pooled `DATABASE_URL` for queries.
- **Backups:** Configure automated daily backups. Most managed PostgreSQL providers include this.

### Monitoring

- **Error tracking:** Integrate Sentry or a similar service. The codebase uses `console.error` for error logging — redirect these to your tracking service.
- **Uptime monitoring:** Set up a health check monitor on `/health` (e.g., UptimeRobot, Better Uptime).
- **Token usage:** Monitor Claude API token consumption via the Anthropic dashboard. The app logs input/output token counts to stderr.

### Security

- Keep `ADMIN_API_KEY` and `CLAUDE_API_KEY` in secure secret management (not in code or version control).
- The `.env.example` file contains placeholder values only — never commit real credentials. `ADMIN_API_KEY` and `WHATSAPP_APP_SECRET` are empty there, so the server refuses to start until you set them.
- Admin endpoints are protected by API key; webhook POSTs are checked against the `X-Hub-Signature-256` signature using `WHATSAPP_APP_SECRET`.
- `GET /health/db` also needs the admin key, because each call wakes the database. Point uptime monitors at `/health` only.
- Public marketplace pages are rate-limited per client address, read from the `CF-Connecting-IP` header, and across all addresses. That header can only be trusted behind Cloudflare, which sits in front of services hosted on Render. Without it the service falls back to the last `X-Forwarded-For` entry. The first marketplace request after each start logs one `[client-ip]` line saying which of the two is in use; check it after a deploy. If you host elsewhere, change `TRUSTED_CLIENT_IP_HEADER` in `src/lib/client-ip.ts` to a header your proxy overwrites.
- Anyone can write to the bot. A number without access can use the database in 16 five-minute slots a day, and all such numbers together in 36 (`src/lib/constants.ts`); after that it gets a short reply, at most every 5 minutes, that asks it to come back the next day. Numbers with access are never limited this way. Before a day where many people sign up, add their numbers with `POST /admin/allowed-phones`, up to 100 per call. Do not add them with SQL: the server would not know them for up to 6 hours.
- To erase a person who asks by email, including someone whose request was refused or whose access was withdrawn, call `POST /admin/users/<number>/reset` with `{"mode": "full"}`. It works without an account, and returns `404` when nothing is stored.
- Advice, photos and voice notes from approved numbers are paid API calls, limited only to 30 messages per 5 minutes per number. A photo makes two calls. Set a monthly spending limit in the Anthropic and OpenAI consoles.
- An address that sends 10 wrong admin keys in 5 minutes gets `429`, even with the right key, until the window passes. This also needs the `CF-Connecting-IP` header; without it there is no such limit.
- Public routes cache what they read from the database for 6 hours (`PUBLIC_CACHE_TTL_MS` in `src/lib/constants.ts`): the active buyers and the partner key hashes. The exceptions are a known partner key, which is checked every time, and at most 20 saved contact clicks a day (3 per address, so people behind one mobile network address are undercounted).
- **To remove a buyer at once** (fraud, wrong number), deactivate them in the database **and restart the service**. Otherwise they stay visible for up to 6 hours, or longer while the database cannot be reached. A partner registered through the admin API works at once, and a deactivated partner is refused at once.

### Performance

- Claude calls time out after 30 seconds (`src/lib/constants.ts`).
- WhatsApp webhook returns `200` immediately and processes messages asynchronously to avoid Meta retries.
- Conversation context is limited to the last 5 messages to control API costs.

---

## Known Limitations

| Limitation | Impact | Resolution Path |
|------------|--------|-----------------|
| Market prices are seeded or entered by hand through the admin API | Seed prices are invented; real prices are only as fresh as the last manual entry | Integrate a live market data source |
| Rate limiting is in memory, per phone number and per marketplace client address (`src/lib/rate-limiter.ts`) | Limits, the daily one for unknown numbers included, reset on restart and are not shared between processes | Move the counters to a shared store |
| Single-process server | No horizontal scaling | Add a message queue (Redis/SQS) for webhook processing |
| Console-based logging | No structured log aggregation | Integrate a logging service (Datadog, Logtail) |
| No automated price updates | Prices go stale over time | Schedule a price data ingestion job |
