# Data Model Improvements — User-Standpoint Review

**Date:** 2026-06-16
**Author:** Session review (data model → user journeys)
**Status:** Proposal — no code changes made yet

## Purpose

Review of `prisma/schema.prisma` against the four personas (Moussa, Fatou,
Ibrahima, Aminata) and the 21 user stories, to surface **model-level** changes
that improve the farmer's experience or unblock roadmap stories. Findings are
ranked by user impact. Each includes a concrete schema change and a
migration approach that respects this project's Neon/Prisma constraints.

### Migration ground rules (apply to every change below)

- **Additive-only where possible.** New nullable columns and new tables don't
  break existing rows and replay safely. Avoid `NOT NULL` without a default on
  populated tables.
- **Migrations are immutable** (`_prisma_migrations` checksum = SHA-256 of the
  SQL). Never edit an applied migration; always add a new one.
- **Run against the direct URL:** `DATABASE_URL="$DATABASE_URL_UNPOOLED" npx
  prisma migrate deploy` (pooled URL hits the 10s advisory-lock timeout).
- **Prod history drifts** — check `migrate status` before deploying
  (resolve already-present objects as applied, then deploy genuinely-new ones).
- Enum-conversion of an existing `String` column is **not** additive — it needs
  a backfill step (see #7). Sequence it as its own migration.

---

## 🔴 High impact

### 1. Phone-as-identity cannot represent a shared phone (Story 2.5)

**Problem.** `User.phoneNumber @unique` makes one phone = exactly one user. The
vision states Moussa shares his phone with family, and CLAUDE.md says "design
for this reality." Today two family members collapse into one `User`: one
region, one crop list, one conversation history. Advice for the rice plot bleeds
into the wife's market-garden questions. Story 2.5 is unbuilt because the *model*
has no seam for it.

**Proposed model.** Split identity (the phone/WhatsApp account) from the
*profile* (a person using it). Conversation, crops, diagnoses, alerts move to the
profile; the account holds the phone and an "active profile" pointer.

```prisma
model PhoneAccount {
  id              String    @id @default(cuid())
  phoneNumber     String    @unique
  countryId       String    @default("SN")
  country         Country   @relation(fields: [countryId], references: [id])
  activeProfileId String?   @unique
  activeProfile   Profile?  @relation("ActiveProfile", fields: [activeProfileId], references: [id])
  profiles        Profile[] @relation("AccountProfiles")
  createdAt       DateTime  @default(now())
  updatedAt       DateTime  @updatedAt
}

model Profile {
  id               String          @id @default(cuid())
  accountId        String
  account          PhoneAccount    @relation("AccountProfiles", fields: [accountId], references: [id])
  displayName      String?
  role             UserRole        @default(farmer)
  onboardingState  OnboardingState @default(NEW)
  regionId         String?
  // userCrops, conversations, diagnosisEvents, priceAlerts move here
  // ...opt-out / reminder fields move here (per-person preferences)
}
```

**Migration approach.** This is the largest change and is **not** purely
additive — it re-homes foreign keys. Recommended phased rollout:

1. **Migration A (additive):** create `PhoneAccount` and `Profile` tables; add a
   nullable `profileId` to `Conversation`, `UserCrop`, `DiagnosisEvent`,
   `PriceAlert`.
2. **Backfill script:** for each existing `User`, create one `PhoneAccount` +
   one `Profile`, copy fields, and set the new `profileId` FKs. Make that
   profile the active one. (Run via a one-off script, not in the migration, so
   it can use the unpooled URL and be re-run idempotently.)
3. **Migration B:** flip the new FKs to `NOT NULL`, drop the old `userId`
   columns once code reads from `profileId`.

**Lower-risk alternative (defer the split).** If a full split is too much for
now, add only an `activeProfileLabel String?` + a tiny `Profile` table keyed by
the existing `User`, and let the user `/switch` between named profiles that each
carry their own crops. Keeps `User` as the account, adds the seam without
re-homing every FK. Recommend this as the v1.1 step and the full split as v2.0.

---

### 2. Region is the only geographic unit — too coarse for the core value props

**Problem (verified).** Weather (region-centroid lat/lon), market price
(`cropId+regionId`), and supplier proximity all key off `Region` only. Guinea
"regions" are prefectures, but Senegal's Tambacounda spans ~60k km²; Aminata
covers "3 communities" inside one region. The farmer gets region-centroid
weather and region-average prices that may not match his village.

**Proposed model (additive).** Add an optional finer locality. Two options:

- **Light (recommended first):** a free-text `subLocation String?` on the
  profile/user, shown back to the model for advisory context and used to label
  prices/weather ("près de votre zone").
- **Structured:** a `Locality` table (name, `regionId`, optional `lat`/`lon`)
  with `User.localityId String?`. Lets weather pick a nearer centroid and
  suppliers sort by true distance.

```prisma
model Locality {
  id        String   @id @default(cuid())
  name      String
  regionId  String
  region    Region   @relation(fields: [regionId], references: [id])
  lat       Float?
  lon       Float?
  @@unique([name, regionId])
  @@index([regionId])
}
```

**Migration approach.** Fully additive — new table + new nullable FK column.
No backfill required; populate `Locality` opportunistically as users provide it
(or seed major communes per region). Safe to deploy alone.

---

### 3. Access-request data is collected, then discarded — users onboard twice

**Problem (verified).** Approving an `AccessRequest` only creates an
`AllowedPhone` (`access-request.ts:509-549`). The collected `name`,
`regionName`, `crops`, `role` are never mapped to a `User`. The approved user's
first message creates a blank `User` at `onboardingState: NEW`
(`conversation.ts:31-49`) → full onboarding again. For a low-literacy user on
2G, re-answering region/crops after waiting for approval is a real drop-off
risk.

**This is primarily a logic fix, not a schema change.** The fields already exist
on `AccessRequest`. On approval (or first message after approval):

1. Create the `User`/`Profile` seeded from the `AccessRequest`.
2. Fuzzy-match `regionName` → `Region` (within `countryId`) and the `crops`
   string → `Crop` rows (reuse the onboarding parser).
3. Land the user at `ACTIVE`, or at a single "confirmez votre profil" button
   step if any match was low-confidence.

**Optional schema touch.** Add `AccessRequest.linkedUserId String?` (nullable)
to record the carried-over user and make the flow idempotent/auditable. Additive.

---

## 🟡 Medium impact

### 4. `DiagnosisEvent` has no structured crop/region (blocks Story 4.4)

**Problem (verified).** `DiagnosisEvent` stores only `diagnosisText` (free text)
+ `sourceType` + `conversationId` — no `cropId`/`regionId`. Story 4.4 (Disease
Outbreak Alert) needs to cluster the same disease in the same region; today that
requires NLP-parsing free text. It also weakens follow-up personalization.

**Proposed model (additive).**

```prisma
model DiagnosisEvent {
  // ...existing...
  cropId   String?
  crop     Crop?   @relation(fields: [cropId], references: [id])
  regionId String?
  region   Region? @relation(fields: [regionId], references: [id])
  @@index([cropId, regionId, createdAt])
}
```

**Migration approach.** Additive nullable FKs + index. Populate at diagnosis
creation time (`feedback.ts` / the diagnosis path) using the user's region and
the crop in context. Backfill of old rows is optional and best-effort.

---

### 5. Notification opt-outs don't scale (Story 7.7)

**Problem (verified).** Two booleans — `remindersOptOut`, `weatherAlertsOptOut`
— each driven by a bespoke string match ("stop rappels" / "stop alertes
météo"). Every new channel (price alerts, disease follow-up, outbreak, seasonal
summary) adds another column + another magic string. Story 7.7 wants granular
control.

**Proposed model.** Replace the boolean sprawl with one row per
(user, notification type):

```prisma
enum NotificationType {
  CALENDAR_REMINDER
  WEATHER_ALERT
  PRICE_ALERT
  DIAGNOSIS_FOLLOWUP
  OUTBREAK_ALERT
  SEASONAL_SUMMARY
}

model NotificationPreference {
  id        String           @id @default(cuid())
  userId    String
  user      User             @relation(fields: [userId], references: [id])
  type      NotificationType
  optedOut  Boolean          @default(false)
  updatedAt DateTime         @updatedAt
  @@unique([userId, type])
}
```

**Migration approach.** Additive (new enum + table). Backfill: for each user
with `remindersOptOut=true` insert a `CALENDAR_REMINDER` opted-out row; same for
`weatherAlertsOptOut` → `WEATHER_ALERT`. Keep the old booleans during a
transition release (dual-read), then drop them in a later migration once all
read paths use the new table. Absence of a row = opted in (default).

---

### 6. Marketplace buyer contacts aren't tracked like supplier referrals

**Problem.** `Referral` links only `User → Supplier`. The Story 6.3 marketplace
(`MarketplaceBuyer`) hands out `wa.me` links with no record of who contacted
whom — so there's no farmer follow-up ("avez-vous vendu?") and no B2B value
story for buyers, unlike the supplier side.

**Proposed model (additive).**

```prisma
model BuyerContact {
  id        String           @id @default(cuid())
  userId    String
  user      User             @relation(fields: [userId], references: [id])
  buyerId   String
  buyer     MarketplaceBuyer @relation(fields: [buyerId], references: [id])
  cropId    String?
  crop      Crop?            @relation(fields: [cropId], references: [id])
  createdAt DateTime         @default(now())
  @@index([userId])
  @@index([buyerId])
}
```

**Migration approach.** Fully additive — mirrors `Referral`. Record a row when
the marketplace link is generated. Safe to deploy alone.

---

## 🟢 Low impact (consistency / polish)

### 7. String columns that should be enums

`DiagnosisEvent.sourceType` ("photo"/"text") and `DiagnosisEvent.feedbackResult`
("oui"/"non"/"pas_sur") are loose strings in an otherwise enum-disciplined
schema.

**Migration approach (non-additive — sequence carefully).** For each: (a) add a
new enum + nullable enum column; (b) backfill from the string column; (c) switch
code to the enum column; (d) drop the string column in a later migration. Low
priority — bundle opportunistically, not on its own deploy.

### 8. `PriceAlert` is single-shot

`alertSentAt` is one timestamp; once fired the alert can't re-trigger on a later
crossing. Consider clearing/resetting it (or tracking last-fired separately with
a cooldown, mirroring `lastReminderSentAt`) so a farmer keeps getting alerts on
repeated threshold crossings. Logic + possibly a rename; no structural change.

### 9. `UserCrop` has no area/priority

Fine today; Story 11.5 (Farm Journal & Yield Tracking) will want `areaHa` /
`isPrimary`. Note for v2.0, additive when needed.

---

## Recommended sequencing

| Phase | Items | Risk | Notes |
|-------|-------|------|-------|
| **Now (v1.1, additive deploys)** | #3 (logic), #2 light `subLocation`, #4 FKs, #6 `BuyerContact` | Low | Each ships independently; no backfill blockers |
| **Next** | #5 NotificationPreference (dual-read → drop booleans), #2 structured `Locality` | Medium | Phased; keep old fields one release |
| **Later (v2.0)** | #1 Profile split, #7 enums, #8 alert re-fire, #9 journal fields | Higher | #1 needs the phased re-home + backfill plan above |

The items that change a farmer's experience most are **#1, #2, #3**. **#1**
should be done deliberately (phased migrations + backfill); **#2** and **#3** are
quick wins that can land this week.
```