# Agri'Gui AI

A WhatsApp assistant that gives smallholder farmers in Senegal, Guinea and Ivory Coast crop advice, disease identification from a photo, and market prices, in French.

## Status

- **Access is by approval.** An unknown number is sent to an access request that an admin approves (`src/services/access-request.ts`). The bot does not give advice to the general public.
- **MVP in an early pilot.** The code handles the full WhatsApp flow: onboarding, advice, photo diagnosis, prices, voice notes and supplier lookup. It is deployed as an early pilot with a handful of invited users.
- **No outcome numbers.** Nothing here measures whether the advice helped a farmer.
- **No accuracy evaluation yet.** Photo diagnosis and advice have safety rules and tests of the code, but no measured accuracy. A golden question set is planned in `docs/product/next-roadmap.md`.
- **Sample data.** The suppliers and prices in `prisma/seed.ts` are invented. Real prices have to be entered by hand through the admin API; there is no live price feed.

## How the AI part is kept safe

- A reply is replaced when it contains one of 15 banned active-ingredient names (`src/lib/prompt-safety.ts`). This is a plain word list: it does not catch trade names such as Gramoxone, spelling variants, or substances not on the list, and it also blocks a reply that warns against a listed product.
- The current user message is wrapped in tags that the system prompt tells the model to treat as data, not instructions. A village name and the summary of older messages go into the system prompt in tags of their own. Earlier turns in the history are not wrapped, the tags around a message are not escaped, and a suspected injection is logged, not blocked. Treat this as a first layer only.
- Photo diagnosis runs in two passes: identify first, then diagnose (`src/services/photo-analysis.ts`). If the first pass fails it falls back to a single pass.
- A reply that gives a dosage gets a note added: check the product label, or, when the dosage is stated without any caution, check with a local adviser first (`src/services/advisory.ts`). The dosage patterns are narrow and miss phrasings such as "1 litre par hectare".

This is a cleaned copy of a private repository, published with new history. Session notes and a self-hosting note were removed, and a personal email address was replaced with a work address. The documents under `docs/product/`, `docs/design/`, `docs/plans/` and `docs/testing/`, and `docs/MVP-STATUS.md`, `docs/guinea-prefecture-expansion.md` and `docs/onboarding-ux-improvements.md`, are planning records from earlier stages. They use the old working name "claude-lite" and older model names, and some describe finished work as planned.

## Known limits

- **Banned-substance list.** It misses trade names and spelling variants, and it replaces a reply that only warns against a listed product.
- **Dosage note.** The patterns that trigger it miss common phrasings.
- **Prompt injection.** Handling is a first layer only, as described above.
- **One secret, three uses.** `WHATSAPP_APP_SECRET` verifies webhooks, signs the extension-agent links and keys the phone hashes. Rotating it invalidates all three.
- **Marketplace limit.** The public marketplace pages allow 300 requests per 5 minutes across all callers. Someone with many addresses can use that up and make the pages refuse requests for a while.
- **Database wake-ups.** The public pages cache what they read, but they still query a little: a refresh every 6 hours, and up to 20 saved contact clicks a day. On a free host that sleeps, each start also runs the migration check. Repeated visits can therefore still use some of a free database allowance.
- **Unknown WhatsApp numbers.** Anyone can write to the bot. A number without access can use the database in 16 five-minute slots a day, and all such numbers together in 36. Someone can use up the shared slots on purpose; real applicants are then asked to come back the next day. Numbers with access are not affected.
- **Paid AI calls.** An approved number can send 30 messages per 5 minutes, and each one can cause a paid call (a photo makes two). The code has no daily cap, so set a spending limit with the AI providers.
- **Group chats.** A reply to a mention in a group is sent to the sender privately, not to the group (`src/services/group-chat.ts`).
- **Dependencies.** `npm audit` reports 11 advisories in December 2026 (7 without dev dependencies). Clearing them needs major upgrades of zod, Prisma and Vitest.

To report a security problem, see [`SECURITY.md`](SECURITY.md).

## Features

- **Agricultural Advisory** — AI-powered crop advice tailored to the user's country, region, crops and current season
- **Photo Disease Diagnosis** — Send a crop photo and receive disease/pest identification with treatment recommendations
- **Market Prices** — Check recorded crop prices by region with multi-market comparison. Prices are entered by hand; a price older than 30 days carries a warning
- **Supplier Lookup** — List input suppliers in the user's region (seeds, fertilizers, pesticides) with referral tracking
- **B2B Partner Integration** — Partner registration and referral reporting for input suppliers

## Tech Stack

| Component | Technology |
|-----------|------------|
| Runtime | Node.js + TypeScript |
| HTTP Framework | [Hono](https://hono.dev/) |
| Database | PostgreSQL + [Prisma](https://www.prisma.io/) ORM |
| AI | [Claude API](https://docs.anthropic.com/) for advice and photo analysis (model set per task in `src/lib/config.ts`); OpenAI API for voice-note transcription |
| WhatsApp | [Meta Cloud API](https://developers.facebook.com/docs/whatsapp/cloud-api/) |

## Quick Start

### Prerequisites

- Node.js 20+
- PostgreSQL 14+
- WhatsApp Business API access (Meta Developer Console)
- Claude API key (Anthropic)

### Setup

```bash
# Clone the repository
git clone <repository-url>
cd agrigui-ai

# Install dependencies
npm install

# Copy the environment file, then fill in every value.
# The server does not start while ADMIN_API_KEY or WHATSAPP_APP_SECRET is empty
cp .env.example .env

# Generate Prisma client
npx prisma generate

# Create the tables in an empty database
# (the migration history does not replay from empty; see docs/DEPLOYMENT.md)
npx prisma db push

# Load invented sample data (3 countries, 67 regions, 32 crops, 47 suppliers, 334 prices)
npx prisma db seed

# Start development server
npm run dev
```

## Environment Variables

| Variable | Description | Required |
|----------|-------------|----------|
| `DATABASE_URL` | PostgreSQL connection string | Yes |
| `WHATSAPP_TOKEN` | WhatsApp Cloud API access token | Yes |
| `WHATSAPP_VERIFY_TOKEN` | Webhook verification token (you choose this) | Yes |
| `WHATSAPP_PHONE_NUMBER_ID` | WhatsApp Business phone number ID | Yes |
| `WHATSAPP_APP_SECRET` | Meta app secret, used to verify webhook signatures | Yes |
| `OPENAI_API_KEY` | OpenAI API key, for voice-note transcription | No |
| `ADMIN_PHONE` | WhatsApp number that approves access requests. It needs access itself: add it with `POST /admin/allowed-phones` | No |
| `PUBLIC_APP_URL` | Base URL used in links the bot sends (defaults to the author's deployment; **set your own**, or the bot's links, including agent sign-in links, point there) | No |
| `CLAUDE_API_KEY` | Anthropic API key | Yes |
| `PORT` | Server port (default: 3000) | No |
| `ADMIN_API_KEY` | Key for the admin endpoints and `GET /health/db`. 32 ASCII characters or more | Yes |

**Before you run your own copy**, also replace the author's contact details: `CONTACT_EMAIL` and `BUSINESS_WHATSAPP_NUMBER` in `src/lib/constants.ts`, and the numbers written in `src/routes/contact.ts` and `src/routes/landing.ts`. Otherwise your users will write to the author's bot and address.

## Scripts

| Command | Description |
|---------|-------------|
| `npm run dev` | Start development server with hot reload |
| `npm run build` | Compile TypeScript to JavaScript |
| `npm start` | Run compiled production server |
| `npm test` | Run test suite (Vitest) |
| `npm run test:watch` | Run tests in watch mode |
| `npm run typecheck` | TypeScript type checking |
| `npm run lint` | Run ESLint |

## Project Structure

- `src/routes/`: WhatsApp webhook, admin and partner endpoints, landing and legal pages, health check.
- `src/services/`: conversation routing, onboarding, advice, photo diagnosis, prices, suppliers, alerts, voice transcription.
- `src/lib/`: configuration, country data, intent detection, safety checks, rate limiter.
- `prisma/`: schema (23 models), migrations and the sample-data seed.
- `tests/`: Vitest suite (1,245 passing, 10 skipped, December 2026).
- `docs/`: features, user guide in French, API reference, deployment guide, design notes.

## Documentation

- [Features Overview](docs/FEATURES.md) — What Agri'Gui AI does (for stakeholders)
- [User Guide](docs/USER-GUIDE.md) — How to use Agri'Gui AI (in French, for end users)
- [API Reference](docs/API.md) — Endpoint documentation (for developers)
- [Deployment Guide](docs/DEPLOYMENT.md) — Production deployment instructions
- [MVP Status](docs/MVP-STATUS.md) — Progress tracker and roadmap

## License

MIT for the code and documentation. See `LICENSE`.

The test photographs, the WhatsApp logo, and the Agri'Gui name and logo are not under MIT. See `NOTICE`. This project is not affiliated with or endorsed by Meta or WhatsApp.
