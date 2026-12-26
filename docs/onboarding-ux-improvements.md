# Onboarding UX Improvements

Identified via frontend-design UX review (2026-03-05). All items target `src/services/onboarding.ts` unless noted.

## Context

The WhatsApp conversation is the UI. The onboarding flow currently takes **5 exchanges / 10 messages** before a new user can ask their first question. Target audience: French-speaking smallholder farmers in West Africa, often with limited smartphone literacy, on shared family phones.

Current flow (Guinea user):
```
User first message
  → Bot: Welcome + [Agriculture] button       (LANGUAGE_SET)
  → User taps button
  → Bot: Zone list (5 zones)                  (LOCATION_SET)
  → User picks zone
  → Bot: Prefecture sub-list (bare names)
  → User picks prefecture
  → Bot: Crop prompt (free-text entry)        (CROPS_SET)
  → User types crops
  → Bot: Confirmation → ACTIVE
```

---

## Improvement 1 — Remove the Agriculture Button Step

**File:** `src/services/onboarding.ts`
**Severity:** High
**Effort:** Low

The `LANGUAGE_SET` state presents a single `[🌾 Agriculture]` button with no other choices. This is pure friction — every user must tap a button that makes no real decision.

The welcome message compounds it with `"Choisissez votre domaine pour commencer"` — implying options that don't exist.

**Change:** In `sendWelcome()`, replace the interactive button message with a plain text message, and immediately call `sendLocationPrompt(user)` instead of setting state to `LANGUAGE_SET`. Remove `handleLanguageSet()` or leave it as a no-op fallback.

If future domains (livestock, fishing) are added, this step can be reintroduced then.

**Before:**
```
Bot: "Choisissez votre domaine pour commencer" + [Agriculture button]
User: taps button
Bot: Zone list
```

**After:**
```
Bot: Welcome text + Zone list (combined or immediate follow-up)
```

---

## Improvement 2 — Add Crop Descriptions to Region Sub-List

**File:** `src/services/onboarding.ts` — `sendRegionSubList()`
**Severity:** Medium
**Effort:** Low

After a user selects a zone, the prefecture sub-list renders bare names with no description:
```typescript
rows: regions.map((r) => ({ id: r, title: r }))
```

The data already exists in `config.regionCrops`. Add the top 2 crops as the row description:

```typescript
rows: regions.map((r) => ({
  id: r,
  title: r,
  description: (config.regionCrops[r] ?? []).slice(0, 2).join(', '),
}))
```

Result in the list: `Fria — riz, banane`

This also helps users self-correct if they're unsure of their prefecture's exact name.

**Note:** `sendRegionSubList()` currently does not receive `config` — it will need `getCountryConfig(countryCode)` added at the top of the function.

---

## Improvement 3 — Report Silently-Dropped Crops

**File:** `src/services/onboarding.ts` — `handleCropsSet()`
**Severity:** High
**Effort:** Low

Current behavior:
- 0 crops recognized → error + retry (user is informed)
- 1+ crops recognized, some unrecognized → unrecognized crops silently dropped

A user typing `"riz, maniok, banane"` gets profile `[riz, banane]` with no indication `maniok` was dropped.

**Change:** After matching, collect unrecognized items and include them in the confirmation message.

```typescript
// In parseCropsFromText — return skipped items alongside matches
// Or in handleCropsSet, compute skipped = inputItems - matchedCrops

const skippedText = skipped.length > 0
  ? `\n\n⚠️ Non reconnu : ${skipped.join(', ')}. Tapez *modifier mes cultures* pour corriger.`
  : '';

const confirmationText = `...${skippedText}`;
```

---

## Improvement 4 — Numbered Crop Selection from Region List

**File:** `src/services/onboarding.ts` — `sendCropPrompt()` + `handleCropsSet()`
**Severity:** Medium
**Effort:** Medium

Free-text comma-separated input is a literacy barrier. The region's crops are already listed above the prompt — making them numbered and tappable dramatically lowers the failure surface.

**Change to `sendCropPrompt()`:**
```
Vos cultures à Fria :

1 — Riz
2 — Banane
3 — Manioc
4 — Palmier à huile

Tapez les numéros de vos cultures (ex : 1, 3)
Ou tapez d'autres noms directement.
```

**Change to `handleCropsSet()`:** Before the existing text-matching logic, check if the input is numeric (e.g., `"1, 3"`). If so, map the numbers back to the region's crop list (requires the region name to be available at this stage — store it or re-derive from `user.region`).

**Implementation note:** The region's ordered crop list must be consistent between `sendCropPrompt()` and `handleCropsSet()`. Consider storing the displayed list in a short-lived cache or deriving it deterministically from `getRegionCrops()`.

---

## Improvement 5 — Personalize Greeting with Display Name

**File:** `src/services/onboarding.ts` — `sendWelcome()`
**Severity:** Low
**Effort:** Low (5 lines)

`user.displayName` is already in `UserWithRelations` but unused in the welcome message.

```typescript
const greeting = user.displayName
  ? `Bonjour ${user.displayName} !`
  : `Bienvenue !`;

const welcomeText = `${greeting} 🌾\n\nJe suis votre assistant agricole pour ${config.nameFr}...`;
```

Especially useful on shared family phones — the named greeting confirms the bot is responding to the right person.

---

## Improvement 6 — Post-Onboarding Command Guide

**File:** `src/services/onboarding.ts` — `sendOnboardingConfirmation()`
**Severity:** Medium
**Effort:** Low

The confirmation ends with one command hint (`"tapez 'prix'"`). Users never discover `/region`, `mon profil`, `fournisseur`, or photo analysis unless they stumble on them.

**Change:** Expand the command list at the end of `sendOnboardingConfirmation()`:

```typescript
const text = `Profil enregistré ✓

📍 Région : ${region}
🌾 Cultures : ${cropList}

Vous pouvez maintenant :
• Poser une question agricole
• Envoyer une photo de plante malade
• Taper *prix* pour les cours du marché
• Taper *fournisseur* pour trouver des intrants
• Taper *mon profil* pour voir ou modifier votre profil`;
```

---

## Improvement 7 — Mali Prefecture Display Alias

**File:** `src/lib/country-config/guinea.ts` + `src/services/onboarding.ts` — `sendRegionSubList()`
**Severity:** Low
**Effort:** Low (edge case)

Guinea has a prefecture named **Mali**, which is also the name of a neighboring country. In the sub-list UI it appears as a bare `Mali` row, which can confuse users.

**Option A:** Add a display alias in the zone description config (no DB change needed):
```typescript
// in sendRegionSubList, for GN:
title: r === 'Mali' && countryCode === 'GN' ? 'Mali (préfecture)' : r,
```

**Option B:** Add a `displayName` field to the `CountryConfig.regionCrops` structure (larger change, more future-proof).

Option A is the pragmatic quick fix.

---

## Implementation Order (Recommended)

1. **Improvement 3** — Silent crop drop feedback (high impact, zero risk)
2. **Improvement 6** — Post-onboarding command guide (high impact, zero risk)
3. **Improvement 5** — Personalized greeting (zero risk, 5 lines)
4. **Improvement 2** — Region sub-list crop descriptions (low risk)
5. **Improvement 7** — Mali display alias (low risk, edge case)
6. **Improvement 1** — Remove Agriculture button step (requires state machine change, test carefully)
7. **Improvement 4** — Numbered crop selection (largest change, most user impact)
