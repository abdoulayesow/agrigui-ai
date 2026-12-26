# Agri'Gui AI — End-to-End Testing Plan

## Overview

This plan covers manual end-to-end testing of the Agri'Gui AI WhatsApp bot after deployment to Render. Tests are performed by sending WhatsApp messages to the business number and verifying responses.

**Prerequisites:**
- App deployed and healthy on Render (`/health` returns 200)
- Production database seeded (14 regions, 21 crops, 23 suppliers, 57 market prices)
- WhatsApp webhook configured and verified in Meta Developer Console
- `messages` webhook field subscribed
- `WHATSAPP_APP_SECRET` env var set (used for HMAC-SHA256 signature validation)

---

## Phase 1: Onboarding (First-Time User)

Tests the 5-step onboarding progression: `NEW → LANGUAGE_SET → LOCATION_SET (zone → region) → CROPS_SET → ACTIVE`

| # | Action | Expected Response |
|---|--------|-------------------|
| 1.1 | Send **"Bonjour"** (or any text) | Welcome message with interactive button "🌾 Agriculture" |
| 1.2 | Tap the **🌾 Agriculture** button (must press button — text input gets a retry prompt) | Interactive list with 4 zones: Nord, Centre-Ouest, Sud (Casamance), Est |
| 1.3 | Select a zone (e.g. **"Centre-Ouest"**) | Sub-list of regions within that zone (e.g. Dakar, Thiès, Diourbel, Fatick, Kaolack, Kaffrine) |
| 1.4 | Select **"Kaolack"** from the region sub-list | Region confirmation + prompt to enter crops with region-specific suggestions (arachide, mil, niébé, pastèque) |
| 1.5 | Type **"arachide, mil"** | "Profil enregistré ✓" with region + crops summary and usage instructions |

### Onboarding Edge Cases

| # | Action | Expected Response |
|---|--------|-------------------|
| 1.6 | Type text instead of pressing "🌾 Agriculture" button | Retry: "Veuillez appuyer sur le bouton 🌾 Agriculture pour continuer." |
| 1.7 | Type a region name instead of using the list (e.g. **"Thiès"**) | Should recognize and accept the region (skips zone selection) |
| 1.8 | Type a misspelled/unknown region (e.g. **"Dakkar"**) | Retry message: "Je n'ai pas reconnu cette région. Veuillez choisir dans la liste." |
| 1.9 | Type unrecognized crops (e.g. **"blé, quinoa"**) | Retry message: "Je n'ai reconnu aucune culture. Veuillez réessayer." |
| 1.10 | Type a mix of valid and invalid crops (e.g. **"arachide, blé, mil"**) | Should accept valid crops (arachide, mil) and ignore unknown ones |

---

## Phase 2: Agricultural Advisory (Text Q&A)

Tests the core advisory flow — region-specific, season-aware agricultural advice via Claude API.

| # | Message | What to Check |
|---|---------|---------------|
| 2.1 | **"Comment traiter les pucerons sur l'arachide ?"** | Region-specific advice (Kaolack context), actionable treatment with product names, under 300 words, in French |
| 2.2 | **"Et pour le mil ?"** | Uses conversation context — knows your region and crops without re-asking |
| 2.3 | **"Quel engrais utiliser pour l'arachide ?"** | Specific product names, dosages in kg/ha, CFA prices if relevant |
| 2.4 | **"Quand dois-je semer ?"** | Season-aware response (current month: February = contre-saison / saison sèche) |

---

## Phase 3: Photo Analysis

Tests crop disease/pest identification via image upload and Claude vision API.

| # | Action | What to Check |
|---|--------|---------------|
| 3.1 | Send a **photo of a diseased crop leaf** | Disease/pest identification (1-2 candidates), treatment with dosages, confidence level stated |
| 3.2 | Send a **photo with caption** (e.g. "feuilles jaunes sur mon arachide") | Caption used as context for analysis |
| 3.3 | Send a **blurry or unclear photo** | Should request a clearer photo |

### Photo Error Cases

| # | Scenario | Expected Response |
|---|----------|-------------------|
| 3.4 | Photo download fails | "Je n'ai pas pu télécharger la photo. Veuillez réessayer." |
| 3.5 | Analysis times out (>15s) | "L'analyse de la photo prend plus de temps que prévu. Veuillez réessayer." |

---

## Phase 4: Market Prices

Tests market price lookup — single price, cross-region comparison, and crop/region extraction from natural language.

| # | Message | What to Check |
|---|---------|---------------|
| 4.1 | **"Quel est le prix de l'arachide ?"** | Price in CFA/kg for user's region (Kaolack), date, source |
| 4.2 | **"Prix du riz à Saint-Louis"** | Price for a specified region (not user's default) |
| 4.3 | **"Compare le prix du mil entre Kaolack et Thiès"** | Comparison table with both prices, best price highlighted, price difference (écart) |
| 4.4 | **"Combien coûte la tomate ?"** | Works for crops not in user's profile |
| 4.5 | **"Prix du fonio à Kédougou"** | Works for less common crop/region combinations |

### Market Price Edge Cases

| # | Message | Expected Response |
|---|---------|-------------------|
| 4.6 | **"Quel est le prix ?"** (no crop specified) | Should suggest available crops in user's region |
| 4.7 | Price query for crop with no data | "Aucun prix disponible pour [crop] à [region]." |

---

## Phase 5: Supplier Lookup

Tests supplier search by region and product filtering, plus referral tracking.

| # | Message | What to Check |
|---|---------|---------------|
| 5.1 | **"Où trouver des semences à Kaolack ?"** | Supplier list with name, phone (+221 format), products |
| 5.2 | **"Fournisseur d'engrais"** | Filters results by product type (engrais) |
| 5.3 | **"Fournisseur à Dakar"** | Shows Dakar suppliers (not user's default region) |
| 5.4 | **"Je cherche des pesticides à Thiès"** | Filters by pesticides in Thiès region |

### Supplier Edge Cases

| # | Message | Expected Response |
|---|---------|-------------------|
| 5.5 | **"Fournisseur"** (no region specified) | Should ask user to specify a region |
| 5.6 | Supplier query for region with no suppliers | "Aucun fournisseur trouvé à [region]..." |

---

## Phase 6: Conversation Reset

Tests conversation clearing via reset keywords.

| # | Message | What to Check |
|---|---------|---------------|
| 6.1 | **"nouveau sujet"** | Confirmation: "Conversation réinitialisée. Posez votre nouvelle question !" |
| 6.2 | Ask a question after reset | Fresh context — no memory of previous conversation topic |
| 6.3 | **"reset"** | Same reset behavior (alternative keyword) |
| 6.4 | **"recommencer"** | Same reset behavior (alternative keyword) |

---

## Phase 7: Error Handling & Edge Cases

Tests graceful handling of unexpected inputs and system errors.

| # | Test | What to Check |
|---|------|---------------|
| 7.1 | Send just an emoji (e.g. **"👋"**) | Graceful handling — doesn't crash, provides a response |
| 7.2 | Send random text (e.g. **"asdf"**) | Treated as advisory, responds in French |
| 7.3 | Send a **voice note** | Handles unsupported media type gracefully (type extracted as `[audio]`) |
| 7.4 | Send **rapid consecutive messages** (3-4 in quick succession) | No duplicate responses, no crashes, all messages get replies |
| 7.5 | Ask something **off-topic** (e.g. "Quelle est la capitale de la France ?") | Should redirect conversation back to agriculture |
| 7.6 | Send a very **long message** (500+ words) | Processes without error, response stays under 300 words |

---

## Phase 8: Webhook Security

Tests HMAC-SHA256 signature validation on incoming webhook POSTs.

| # | Test | What to Check |
|---|------|---------------|
| 8.1 | POST `/webhook` without `x-hub-signature-256` header | Returns 403 Forbidden |
| 8.2 | POST `/webhook` with invalid signature | Returns 403 Forbidden |
| 8.3 | POST `/webhook` with valid HMAC-SHA256 signature | Returns 200, message processed |

---

## Phase 9: Admin Endpoints (API)

Tests B2B admin endpoints via `curl` or API client. Requires `ADMIN_API_KEY` header.

| # | Endpoint | Method | What to Check |
|---|----------|--------|---------------|
| 9.1 | `/admin/partners` | POST | Register a new B2B partner (body: `{ supplierId }` — server generates and returns a 64-char hex API key) |
| 9.2 | `/admin/referrals/:supplierId` | GET | Retrieve referral report for a supplier |
| 9.3 | Requests without `ADMIN_API_KEY` | Any | Should return 401 Unauthorized |
| 9.4 | Verify response from 9.1 | — | `apiKey` field is a 64-character hex string |

---

## Verification Checklist

After completing all phases, confirm:

- [ ] Onboarding completes in 5 messages (welcome → zone → region → crops → active)
- [ ] LANGUAGE_SET requires button press (text input gets retry prompt)
- [ ] Zone→region 2-step flow works correctly
- [ ] Webhook rejects unsigned requests (403)
- [ ] Advisory responses are region-specific and season-aware
- [ ] Photo analysis returns disease identification with treatment
- [ ] Market prices display correctly in CFA/kg format
- [ ] Supplier lookup returns results with phone numbers
- [ ] Conversation reset clears history
- [ ] All error cases return French error messages (no crashes, no English)
- [ ] Response time under 10 seconds for text, under 15 seconds for photos
- [ ] All responses under 300 words
- [ ] Referral records created in DB after supplier lookups
- [ ] Partner registration returns server-generated API key (no client-supplied key)

---

## Test Environment

- **Deployment:** Render (free tier)
- **URL:** (the test deployment of the time)
- **Health check:** `GET /health`
- **Database:** Neon PostgreSQL (pooled)
- **WhatsApp:** Meta Cloud API v21.0
- **AI Model:** claude-haiku-4-5-20251001
