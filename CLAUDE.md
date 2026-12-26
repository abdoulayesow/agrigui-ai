# Claude Code Context — Agri'Gui AI

## Project Overview

**Agri'Gui AI** is a WhatsApp-based AI agricultural advisor for smallholder farmers in **Senegal, Guinea and Ivory Coast**. It gives crop guidance, photo-based disease diagnosis, voice-note Q&A, market prices and alerts, in French.

- **Farmers use WhatsApp only.** The phone number is the identity; there is no login.
- **Web surfaces** (Hono server-rendered HTML): landing page, legal pages, `/contact`, `/marketplace` (AgriConnect), the extension-agent dashboard `/agent` (magic-link/cookie auth), and the admin dashboard `/admin/dashboard` (`ADMIN_API_KEY`).
- **Users:** smallholder farmers, market gardeners, extension agents, input suppliers. Phones are often shared by a family (see *PhoneAccount → Profile*).

**Product docs:**
- `docs/product/claude-lite-vision.md` (personas)
- `docs/product/claude-lite-user-stories.md` (story map)
- `docs/product/next-roadmap.md` (what's next and why)
- `docs/MVP-STATUS.md`

## Tech Stack

- **Runtime:** Node.js (`.nvmrc`) + TypeScript (strict, ESM, `moduleResolution: NodeNext`)
- **HTTP:** Hono on `@hono/node-server`
- **DB:** PostgreSQL on **Neon** (free tier), via Prisma 6 (`prisma.config.ts` loads `.env`)
- **WhatsApp:** Meta Cloud API
- **AI:**
  - Claude via `@anthropic-ai/sdk`. Model ids come from config (`CLAUDE_MODEL_ADVISORY` / `_IDENTIFY` / `_DIAGNOSE`, default `claude-sonnet-5-5`).
  - `callClaude` sets the thinking mode per model to keep latency down (`between_tools` on Sonnet 5.5, which rejects `disabled`).
  - A policy refusal throws `ClaudeRefusalError`. It does not count toward the circuit breaker, and the user gets a French decline message.
  - Voice notes: OpenAI `gpt-4o-mini-transcribe` (`OPENAI_TRANSCRIBE_MODEL`).
- **Validation:** Zod
- **Tests:** Vitest
- **Hosting:** Render, web service `agrigui-ai`, free plan. A merge to `main` auto-deploys.

## Project Map

- `src/main.ts` starts the Node server. `src/index.ts` is the Hono app (CSP, body limit, route mounts).
- `src/routes/` has the HTTP routes: `admin/` and `agent/` hold the dashboard UIs; `admin.ts` is the admin JSON API.
- `src/services/` holds the business logic. `conversation.ts` is the routing hub; `user-data.ts` is GDPR export/erasure.
- `src/lib/` holds shared helpers (see the table under Coding Conventions). Per-country data is in `src/lib/country-config/`.
- `prisma/migrations/` is immutable.
- `tests/` mirrors `src/`; `tests/integration/` is opt-in.

## Domain Essentials

| Country | Code | Currency | Phone prefix | Regions | Extension service |
|---|---|---|---|---|---|
| Senegal | SN | XOF (CFA) | +221 | 14 | ANCAR |
| Guinea | GN | GNF | +224 | 33 prefectures | DNA |
| Ivory Coast | CI | XOF (CFA) | +225 | 20 | ANADER |

**Country.** Detected from the phone prefix (`detectCountryFromPhone`). For an unknown prefix, the user picks the country during onboarding (`COUNTRY_SET` step). Regions, region crops, seasonal calendars, currency and phone format are in **`src/lib/country-config/{senegal,guinea,ivory-coast}.ts`**. Read them through the registry in `src/lib/country-config.ts` (`getCountryRegions`, `getRegionCrops`, `getCurrentSeasonForCountry`, …).

**Prices** are shown per kg, formatted with `formatCurrency` / `formatCurrencyPerKg(amount, countryCode)`.

**PhoneAccount → Profile.** A `PhoneAccount` is one WhatsApp line. It has several `Profile`s (family members on one shared phone) and an `activeProfileId`.
- All per-person state lives on `Profile`: region, crops, onboarding, conversations, alerts, preferences.
- Users switch with `/switch` or "ajouter un profil".
- Never leak one profile's data to another.
- Design: `docs/design/profile-shared-phone-split.md`.

**Enums** (`prisma/schema.prisma`):
- `OnboardingState`: `NEW → [COUNTRY_SET →] LANGUAGE_SET → LOCATION_SET → CROPS_SET → ACTIVE`
- `ConversationState`: `idle | onboarding | advisory | photo_analysis | market_price | supplier_lookup`
- `UserRole`: `farmer | supplier | agent | admin`

**Access.** Only allow-listed phones (`AllowedPhone`) get the advisor. Unknown numbers go through the WhatsApp access-request flow (`AccessRequest`), which an admin approves from the dashboard or with WhatsApp buttons.
- `mayUseDatabase()` gives unknown numbers a daily limit before any query runs. Call `clearActiveNumberCache()` after changing who has access.
- A phone can lose access and keep its account, so every scheduled message goes through `keepAuthorizedPhones()`.

**Language.**
- All user-facing text is French: replies, prompts, errors.
- French voice notes are supported.
- Wolof voice (Story 3.8) is planned for v2.
- Code and comments are in English.

## Commands

```bash
npm run dev          # tsx watch src/main.ts
npm run build        # tsc → dist/
npm run typecheck    # tsc --noEmit
npm run lint         # eslint src/ tests/
npm test             # vitest run (~7s; integration suite skipped unless RUN_INTEGRATION=1)

npx prisma generate                    # after any schema change
# `prisma migrate dev` fails here (P3006): it replays the history from empty, see below
npx prisma studio
npx prisma db seed                     # empty database only; SEED_RESET=1 deletes existing rows first, users included
```

## Coding Conventions

ESLint enforces single quotes, semicolons, 2-space indent, no `any`, `console.warn`/`console.error` only, and unused args prefixed with `_`. Beyond lint:

- **Imports use `.js` extensions:** `import { prisma } from '../lib/prisma.js'`.
- **Naming:**
  - Files: kebab-case.
  - Functions and variables: camelCase.
  - Types: PascalCase.
  - Constants: `UPPER_SNAKE_CASE`.
  - Prisma models: PascalCase singular.
- **Exported functions** declare explicit return types.
- **Import order:** external packages, then relative imports, then `import type`.
- **Reuse the existing helpers** instead of re-implementing them:

  | Need | Helper |
  |---|---|
  | Call Claude | `callClaude({ model: getConfig().CLAUDE_MODEL_ADVISORY, systemPrompt, messages })` in `src/services/claude.ts` (circuit breaker, timeout, thinking defaults). Never hard-code model ids. |
  | Send WhatsApp | `sendMessage(to, payload)` in `src/services/whatsapp.ts` |
  | Format WhatsApp text | `formatForWhatsApp` in `src/lib/whatsapp-format.ts` |
  | Money | `formatCurrency` / `formatCurrencyPerKg(amount, countryCode)` in `src/lib/format.ts` |
  | Phones | `redactPhoneNumber` (logs), `hashPhoneForStorage` (storage), `normalizePhone` (comparison) in `src/lib/format.ts` |
  | User free text | `sanitizeUserText` in `src/lib/text.ts`, at ingestion |
  | LLM prompt safety | `wrapUserInput`, `wrapPlantIdentification`, `containsInjectionPattern`, `checkResponseSafety` in `src/lib/prompt-safety.ts` |
  | Retries and errors | `withRetry` in `src/lib/retry.ts`, `handleServiceError` in `src/lib/error-handler.ts` |
  | Config | `getConfig()`: Zod-validated env in `src/lib/config.ts`. New env vars also go in `.env.example`. |
- **WhatsApp replies:**
  - Up to 300 words.
  - At most 3 reply buttons.
  - List messages have at most 10 rows.
  - Target under 10 s from message received to reply.
- **Commits** follow Conventional Commits: `feat:`, `fix:`, `refactor:`, `docs:`, `chore:`.
- **Branches:** `feat/…`, `fix/…`, `chore/…`, `refactor/…`. Open PRs against `main`.

## Security & PII Invariants

This app's identity is the user's phone number and it handles PII for vulnerable users — treat these as hard rules, enforced by the test suite and reviews:

- **Phone numbers are PII.** Never log a raw phone number (ESLint `no-restricted-syntax` flags one passed straight into `console.*`). Use `redactPhoneNumber()` for logs, `pathForLog()` for URL paths (admin paths hold phone numbers, and anyone can put a line break in a path), and `hashPhoneForStorage()` (full HMAC-SHA256, no cleartext digits) for any value persisted to `AuditLog` / `FailedMessage`. `hashPhoneForStorage` requires `WHATSAPP_APP_SECRET` and throws without it — no default key.
- **Webhook is untrusted input.** Every inbound `POST /webhook` must pass the `X-Hub-Signature-256` HMAC check (timing-safe) against `WHATSAPP_APP_SECRET` before processing. The GET verify flow checks `WHATSAPP_VERIFY_TOKEN`.
- **Privileged WhatsApp actions are admin-gated.** Admin-only button actions (e.g. access-request approve/deny) must verify the sender equals `ADMIN_PHONE` (compare via `normalizePhone()`), not just that the button id is well-formed.
- **Server-rendered HTML must escape in the right context.** `headBoilerplate()` escapes the title and description it is given; escape any other request value with `escapeHtml` from `src/lib/html-shell.ts`. The dashboard's `escapeHtml` escapes `& < > " '` (quotes included — values land in `title="..."` attributes). The admin UI runs under a **strict nonce-based CSP with no inline event handlers** — use `data-*` attributes + delegated listeners (see `src/routes/admin/js/dashboard-js.ts`), and nonce inline `<script>` via `c.get('secureHeadersNonce')`. Never add `onclick=`/`onchange=` etc.
- **Free-text from users is sanitized at ingestion** with `sanitizeUserText()` (strips control/zero-width/bidi chars, caps length) before storage.
- **LLM prompts isolate untrusted content.** Wrap user text in `<user_message>` (`wrapUserInput`) and model-derived identification in `<plant_identification>` (`wrapPlantIdentification`), and any user value placed in a system prompt in `<user_data>` (`wrapUserData`); the system prompt states those tags are data, never instructions. Run `containsInjectionPattern()` on image-derived identification and discard on a hit.
- **A listed banned substance is blocked, not annotated.** A banned/restricted pesticide on the `BANNED_SUBSTANCES` word list in a model response returns `BANNED_SUBSTANCE_BLOCK` (the response is replaced, not delivered with a warning).
- **GDPR erasure is complete.** The user-initiated deletion flow does a full erasure (Profile + PhoneAccount + AccessRequest + AllowedPhone + FailedMessage) and never writes cleartext PII (e.g. `displayName`) into audit metadata.

## Database Operations (Neon/Prisma)

- **Compute budget.** Neon's free plan gives 100 CU-hours a month per project, about 400 hours at the smallest size, and the database stays awake for five minutes after each query. The follow-up job alone uses about 120 hours. Anything a stranger can trigger (health checks, public pages, messages from unknown numbers) must **not** touch the DB without a cache or a limit. `/health` is DB-free by design; `/health/db` is the deep check and requires the admin key. Audit new polled/public routes against this before merging.
- **Migrations are immutable.** Never edit, delete or rename a migration `.sql` once it is on `main`: prod's `_prisma_migrations` stores its SHA-256. Create a new migration instead. The CI job `migrations-immutable` enforces this on PRs.
- **Prod migrates on deploy.** The `agrigui-ai` startCommand runs `PRISMA_SCHEMA_DISABLE_ADVISORY_LOCK=1 npx prisma migrate deploy` over the pooled URL. That service is standalone; `render.yaml` only mirrors it.
- **Never write to a production database without explicit permission.** If a migration fails with `... already exists`, the history has drifted: compare the schema with the history before resolving anything.
- **The migration history can't be replayed on an empty DB** (duplicate column in `20260310170000`). CI checks the schema from empty with `prisma migrate diff` instead.

## Testing Conventions

- **Vitest**, mocked Prisma: `vi.mock('../../src/lib/prisma.js', () => ({ prisma: { model: { method: vi.fn() } } }))`. Mock `config` via `resetConfigCache()` + a `TEST_ENV` object.
- A test description that promises behavior must **assert** it (e.g. `expect(prisma.$queryRaw).not.toHaveBeenCalled()` for a no-DB rule).
- The integration smoke test (`tests/integration/smoke.test.ts`) is **opt-in**: it runs only with `RUN_INTEGRATION=1` (plus `DATABASE_URL` + `CLAUDE_API_KEY`). A plain `npm test` skips it, so it never silently hits the real Claude API / prod DB. Run it deliberately with `RUN_INTEGRATION=1 npx vitest run tests/integration/smoke.test.ts`.


## Claude Code Tooling

- Project agents live in `.claude/agents/`.
- Hooks and permission rules are in `.claude/settings.json`. Before Claude's own commits, the hooks run typecheck, lint and tests (CI runs the same gates for every author). Edits to committed migrations are blocked. Claude asks before any `prisma migrate deploy/resolve/reset` or `db push/execute/seed`.
- **Never print secret values.** The Read tool is denied on `.env*` files, but Bash is not, so check a variable with `[ -n "$VAR" ]`.

## Session Continuity

Session summaries are not part of this public copy. When resuming, start from `docs/product/next-roadmap.md`.

## Important Notes

- When Agri'Gui AI isn't confident, it says so. Wrong advice is worse than no advice.
- Advice must be actionable, region-specific and season-aware.
- B2B partners (input suppliers) are a revenue source, so track referrals.
- The admin dashboard is at `/admin/dashboard`.
- **Webhook URL:** `https://agrigui.improve-so.app/webhook`
