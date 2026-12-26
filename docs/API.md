# Agri'Gui AI — API Reference

Base URL: `http://localhost:3000` (development).

This page lists every HTTP route the server mounts in `src/index.ts`. Request and response shapes are given for the routes a partner or operator is most likely to call. For the others, the Zod schemas next to each handler in `src/routes/` are the reference.

## Authentication

| Kind | How it works | Code |
|------|--------------|------|
| None | Public pages and the liveness check | |
| Meta signature | `POST /webhook` must carry `X-Hub-Signature-256`, an HMAC of the body with `WHATSAPP_APP_SECRET` | `src/routes/webhook.ts` |
| Meta verify token | `GET /webhook` compares `hub.verify_token` with `WHATSAPP_VERIFY_TOKEN` | `src/routes/webhook.ts` |
| Admin key | `x-api-key` header equal to `ADMIN_API_KEY`. Compared in constant time. Ten wrong keys from one address in 5 minutes return `429` until the window passes | `src/lib/admin-auth.ts` |
| Partner key | `x-api-key` header holding the key returned once by `POST /admin/partners`. Only its SHA-256 hash is stored | `src/services/partner-auth.ts` |
| Agent link | A signed link sent over WhatsApp, moved into an HttpOnly cookie on first visit | `src/routes/agent/index.ts` |

```bash
curl -H "x-api-key: $ADMIN_API_KEY" http://localhost:3000/admin/metrics
```

## All routes

### Public

| Method | Path | Auth | What it does |
|--------|------|------|--------------|
| GET | `/` | None | Landing page (French) |
| GET | `/privacy` | None | Privacy policy (French) |
| GET | `/terms` | None | Terms of use (French) |
| GET | `/contact` | None | Contact page (French) |
| GET | `/health` | None | Liveness check. Does not touch the database |
| GET | `/health/db` | Admin key | Runs `SELECT 1`. Each call wakes the database, so it is not public |
| GET | `/marketplace` | None, rate-limited | Lists buyers for a crop and region. Query: `crop`, `region`, `country` (2 letters, default `SN`). `400` if one is missing or too long |
| GET | `/marketplace/contact/:buyerId` | None, rate-limited | Redirects to the buyer's WhatsApp chat, and saves the click up to a daily limit. Query: `crop`, `region`. `404` for an unknown buyer |

The marketplace routes are limited per client address and across all addresses. Over the limit they return `429`. Buyers are cached for 6 hours. See [the deployment guide](DEPLOYMENT.md) for the proxy header this relies on and for removing a buyer at once.

### WhatsApp webhook

| Method | Path | Auth | What it does |
|--------|------|------|--------------|
| GET | `/webhook` | Meta verify token | Returns `hub.challenge` when `hub.mode` is `subscribe` and the token matches; otherwise `403` |
| POST | `/webhook` | Meta signature | Receives messages. `403` when the signature is missing or wrong. Otherwise `200 {"status":"ok"}` at once, and the messages are processed afterwards. A number without access has a daily limit; see [the deployment guide](DEPLOYMENT.md) |

### Admin (`x-api-key: ADMIN_API_KEY` on every route)

| Method | Path | What it does |
|--------|------|--------------|
| POST | `/admin/partners` | Register a supplier as a partner. Returns the partner's API key once |
| GET | `/admin/referrals/:supplierId` | Referral report for a supplier. Query: `from`, `to` (dates) |
| POST | `/admin/market-prices` | Record one market price |
| PUT | `/admin/market-prices` | Record several market prices in one call |
| GET | `/admin/market-prices` | List recorded prices, with optional filters such as `countryCode` |
| GET | `/admin/feedback-stats` | Counts of diagnosis feedback |
| GET | `/admin/metrics` | Usage metrics |
| POST | `/admin/allowed-phones` | Allow a phone number to use the bot |
| GET | `/admin/allowed-phones` | List allowed phones, with optional filters such as `active` |
| PATCH | `/admin/allowed-phones/:phoneNumber` | Change the note on an allowed phone |
| DELETE | `/admin/allowed-phones/:phoneNumber` | Remove a phone from the allow-list |
| GET | `/admin/access-requests` | List access requests. Query: `state` |
| POST | `/admin/access-requests` | Create an access request by hand |
| PATCH | `/admin/access-requests/:id` | Edit an access request |
| POST | `/admin/access-requests/:id/approve` | Approve a request |
| POST | `/admin/access-requests/:id/deny` | Deny a request |
| DELETE | `/admin/access-requests/:id` | Delete a request |
| GET | `/admin/users/:phoneNumber` | Profile and activity for one phone |
| GET | `/admin/users/:phoneNumber/messages` | Messages for one phone |
| POST | `/admin/users/:phoneNumber/reset` | Erase a person's data. Body: `{"mode": "soft"}` (profiles and messages) or `{"mode": "full"}` (also access requests and access). `full` works without an account. `404` when there is nothing to erase |
| GET | `/admin/audit-logs` | List admin actions. Query: `action` |

`GET /admin/dashboard` serves the admin web page without a key. The page holds no data; it asks for the key and sends it with each call above.

### Partner

| Method | Path | Auth | What it does |
|--------|------|------|--------------|
| PATCH | `/partner/suppliers/:id/stock` | Partner key | Set the supplier's stock status. Body: `{"stockStatus": "IN_STOCK"}`, `"LOW_STOCK"` or `"OUT_OF_STOCK"` |

### Extension agent

| Method | Path | Auth | What it does |
|--------|------|------|--------------|
| GET | `/agent` | Agent link | Dashboard page. A valid `token` query value is moved into a cookie, then the page redirects to a clean URL |
| GET | `/agent/api/dashboard` | Agent cookie | The agent's own dashboard data, including the farmers they referred |

## Selected routes in detail

### `GET /health`

```json
{
  "status": "ok",
  "timestamp": "2026-12-25T12:00:00.000Z",
  "service": "agrigui-ai",
  "commit": "unknown"
}
```

`commit` is the first seven characters of `RENDER_GIT_COMMIT` when the host sets it.

### `GET /health/db`

`200 {"status":"ok","db":"reachable","timestamp":"..."}` when the query succeeds, `503` with `"db":"unreachable"` when it fails, `401` without the admin key.

### `POST /admin/partners`

Request:

```json
{ "supplierId": "clxxxxxxxxxxxxxx" }
```

Response `201`:

```json
{
  "id": "clxxxxxxxxxxxxxx",
  "supplierId": "clxxxxxxxxxxxxxx",
  "apiKey": "64 hexadecimal characters, shown only here",
  "isActive": true,
  "createdAt": "2026-12-25T12:00:00.000Z"
}
```

| Status | Body | When |
|--------|------|------|
| `400` | `{ "error": "Invalid request", "details": [...] }` | The body fails validation |
| `401` | `{ "error": "Unauthorized" }` | Missing or wrong admin key |
| `404` | `{ "error": "Supplier not found" }` | No supplier has that id |
| `409` | `{ "error": "Partner already registered for this supplier" }` | The supplier is already a partner |

### `GET /admin/referrals/:supplierId`

Example: `GET /admin/referrals/clxxxx?from=2026-02-01&to=2026-02-28`

```json
{
  "supplierId": "clxxxxxxxxxxxxxx",
  "supplierName": "Saloum Intrants",
  "region": "Kaolack",
  "isPartner": true,
  "totalReferrals": 42,
  "uniqueUsers": 18,
  "cropBreakdown": { "arachide": 15, "mil": 12, "non spécifié": 15 },
  "period": { "from": "2026-02-01T00:00:00.000Z", "to": "2026-02-28T00:00:00.000Z" }
}
```

The figures above only show the shape of the response; they are not real data. `400` for an invalid date, `401` without the admin key, `404` for an unknown supplier.

## Error format

```json
{ "error": "Human-readable error message" }
```

Validation errors add a `details` array holding the Zod issues.

## Database models

Defined in `prisma/schema.prisma` (23 models):

| Model | What it holds |
|-------|---------------|
| `Country`, `Region`, `Crop`, `RegionCrop` | Reference data for the three countries |
| `PhoneAccount` | One row per phone number |
| `Profile` | One person on a phone: name, region, role, onboarding state. A phone can hold several |
| `UserCrop` | Crops a profile has chosen |
| `Conversation`, `Message` | Conversation state and history |
| `DiagnosisEvent` | A photo diagnosis and the feedback on it |
| `MarketPrice`, `PriceAlert` | Recorded prices and the alerts people set on them |
| `Supplier`, `Partner`, `Referral` | Input suppliers, partner keys and supplier referrals |
| `MarketplaceBuyer`, `BuyerOffering`, `BuyerContact` | Crop buyers, what they buy, and contact clicks |
| `AgentReferral` | Farmers referred by an extension agent |
| `AllowedPhone`, `AccessRequest` | The allow-list and the requests to join it |
| `AuditLog` | Admin actions, erasures and saved marketplace clicks |
| `FailedMessage` | Replies that could not be sent |
