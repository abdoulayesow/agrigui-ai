# Code Review Fix Roadmap — Agri'Gui AI

**Created:** 2026-03-12
**Context:** Pre-testing code review found 28 issues (8 Critical, 20 Important) across 5 review areas
**Goal:** Address all issues in 5 phased commits before functional testing begins

## Status in December 2026

This is a planning record from March 2026. The tables below keep the original wording and line numbers, which no longer match the code. Each item was checked against the current code for the public release:

| Status | Items | Where to look |
|--------|-------|---------------|
| Fixed | C2 | `src/services/whatsapp.ts` (`isAllowedMediaUrl`) |
| Fixed | C3 | `src/services/advisory.ts` (merges consecutive same-role messages) |
| Fixed | C4, I11 | `src/services/photo-analysis.ts` |
| Fixed | C5 | `src/services/voice-transcription.ts` (`MAX_AUDIO_BYTES`, empty-transcript guard) |
| Fixed | C6, I20 | `src/services/conversation.ts` (exhaustive `default` branch; user message stored before the greeting) |
| Fixed | C7, C8, I15 | `src/lib/country-config/ivory-coast.ts`, `guinea.ts` (33 centroids) |
| Fixed | I2 | `src/routes/webhook.ts` (`userLocks`) |
| Fixed | I3 | `src/services/scheduler.ts` (`isFollowUpRunning`) |
| Fixed | I4 | `src/services/calendar-reminder.ts` (`lastReminderSentAt`) |
| Fixed | I5 | `src/services/price-alert.ts` (one price query per crop and region pair) |
| Fixed | I7, I8 | `src/services/onboarding.ts`, `src/lib/text.ts` (`normalizeApostrophes`) |
| Fixed | I9, I17 | `src/types/conversation.ts` |
| Fixed | I12 | `src/services/claude.ts` (retries on 5xx and 429) |
| Fixed | I13 | `src/services/feedback.ts` (one `handleFeedbackReply`) |
| Fixed | I14 | `src/routes/admin.ts` (returns the region name) |
| Fixed | I16 | `src/services/market-price.ts` (`getStalenessWarning`) |
| Fixed | I18 | `src/services/advisory.ts` (`countryCode` in the context type) |
| Fixed | I19 | `prisma/schema.prisma` (`enum AlertDirection`) |
| Changed differently | I10 | `src/lib/error-handler.ts` checks the error name `AbortError` and the word "aborted" in the message, not the two names listed below |
| Partly fixed | I6 | `src/routes/admin.ts` pre-fetches regions and crops into maps, but still inserts prices one by one |
| Open | C1 | `src/services/group-chat.ts` still replies to the sender, not to the group |
| Open | I1 | `src/routes/webhook.ts` still compares the signature length before the constant-time comparison. The expected length is public (a SHA-256 in hexadecimal), so this leaks nothing useful |

Security limits found later are listed under "Known limits" in the README.

---

## Phase 1: Types, Schema, and Static Data Corrections

**Complexity:** S | **Issues:** 6 | **Commit:** `fix: correct types, schema, and static data`

| ID | Summary | File | Fix |
|----|---------|------|-----|
| C7 | 3 orphaned Ivory Coast centroid keys (Mankono, Grand-Bassam, Issia) not in `regions` | `ivory-coast.ts:74,78,80` | Replace with actual region names (Dimbokro, Touba, Bongouanou) |
| C8 | Guinea `regionCrops` has `fraise` and `maraîchage` — not valid crops | `guinea.ts:40` | Replace with valid crops from `CROP_CATEGORIES` (e.g., `agrumes`, `laitue`) |
| I9 | `LANGUAGE_SET` is dead/unreachable onboarding state | `onboarding.ts:43-44`, `conversation.ts` | Remove from `OnboardingState` union and switch case |
| I17 | `system` in `MessageRole` risks Claude API rejection | `conversation.ts:19` | Remove `'system'` from `MessageRole` union |
| I18 | `UserContext` missing `countryCode` field used at call sites | `conversation.ts:21-32` | Add `countryCode?: CountryCode` to interface |
| I19 | `PriceAlert.direction` is unconstrained String | `schema.prisma:264` | Change to Prisma enum `AlertDirection { above below }` |

**Verify:** `npm run typecheck && npx prisma validate && npm test`

---

## Phase 2: Security and Input Validation Hardening

**Complexity:** M | **Issues:** 6 | **Commit:** `fix: harden security and input validation`

| ID | Summary | File | Fix |
|----|---------|------|-----|
| C1 | Group reply sent to sender DM instead of group | `services/group-chat.ts:21` | Change `sendMessage(message.from, ...)` to `sendMessage(groupId, ...)` |
| C2 | Media download URL not validated — token leaked to any URL | `whatsapp.ts:48-50` | Validate URL domain against Meta CDN allowlist before forwarding token |
| C5 | Voice: new OpenAI client/call, no size limit, no empty guard | `voice-transcription.ts:5-24` | Singleton client, size check (10MB), empty transcript guard |
| I1 | HMAC Buffer encoding implicit; length check leaks timing | `webhook.ts:34-37` | Use explicit encoding; always call `timingSafeEqual` regardless of length |
| I8 | Country text input doesn't normalize curly apostrophes | `onboarding.ts:122-125` | Normalize `\u2018`/`\u2019` to ASCII `'` before lookup |
| I10 | AbortError name mismatch — timeout message never shown | `error-handler.ts:20-22` | Also check `err.name === 'APIUserAbortError'` and `err.code === 'ABORT_ERR'` |

**Verify:** `npm run typecheck && npm run lint && npm test` + manual test HMAC, group reply, voice edge cases

---

## Phase 3: Claude API Robustness and Message Integrity

**Complexity:** M | **Issues:** 5 | **Commit:** `fix: improve Claude API robustness and message integrity`

**Depends on:** Phase 1 (MessageRole type change, PriceAlert enum)

| ID | Summary | File | Fix |
|----|---------|------|-----|
| C3 | Consecutive same-role messages crash Claude API | `advisory.ts:75-98` | Merge consecutive same-role messages in `buildMessages` before API call |
| C6 | `responseText` uninitialized if price alert type widens | `conversation.ts:562-589` | Add `default` branch with fallback message; use exhaustive check |
| I12 | Claude retry only covers timeouts, not 5xx/429 | `claude.ts:79-84` | Extend retry to `status >= 500` and `status === 429` with backoff |
| I13 | Duplicated feedback handlers with divergent logic | `feedback.ts:44,75` | Consolidate into single `recordFeedback()` with query filter param |
| I20 | Greeting stored before user message — wrong history order | `conversation.ts:371-382` | Store user message first, then send/store greeting |

**Verify:** `npm test` — unit test `buildMessages` with consecutive roles, test retry with mocked errors

---

## Phase 4: Photo Analysis, Comparison, and Data Quality

**Complexity:** S | **Issues:** 6 | **Commit:** `fix: correct photo analysis, comparison, and data quality issues`

**Independent:** Can run in parallel with Phase 3

| ID | Summary | File | Fix |
|----|---------|------|-----|
| C4 | Multi-photo off-by-one: blocks at MAX-1 instead of MAX | `photo-analysis.ts:225-227` | Change `>= MAX_COMPARISON_PHOTOS - 1` to `>= MAX_COMPARISON_PHOTOS` |
| I7 | `handleCropsSet` advances to ACTIVE with null region | `onboarding.ts:290` | Guard: if `!user.regionId`, redirect to `LOCATION_SET` |
| I11 | Multi-photo comparison guard counts all blocks, not images | `photo-analysis.ts:244-247` | Filter `contentBlocks` by `type === 'image'` and require >= 2 |
| I14 | Referral report returns CUID instead of region name | `admin.ts:115` | Include region relation in query, return `supplier.region.name` |
| I15 | Guinea: only 8/33 prefecture centroids — GPS misassigns | `guinea.ts:62-71` | Add centroids for remaining 25 prefectures |
| I16 | Comparison response missing staleness warning | `market-price.ts:114` | Check `recordedAt` age, append warning if > 30 days |

**Verify:** `npm test` — test multi-photo with exactly 3 photos, GPS for Guinea prefectures

---

## Phase 5: Concurrency Guards and N+1 Query Optimization

**Complexity:** L | **Issues:** 5 | **Commit:** `perf: add concurrency guards and eliminate N+1 queries`

**Depends on:** All prior phases should be stable

| ID | Summary | File | Fix |
|----|---------|------|-----|
| I2 | No per-user lock — duplicate conversations on concurrent messages | `webhook.ts`, `conversation.ts` | In-memory per-user lock (Map of phoneNumber → Promise chain) |
| I3 | No concurrency guard on 30-min follow-up cron | `scheduler.ts:7,23` | Module-level `isRunning` flag + optimistic `followUpSentAt` marking |
| I4 | No idempotency on weekly reminders — restart re-sends | `calendar-reminder.ts:74` | Add `lastReminderSentAt` column to User, skip if sent within 6 days |
| I5 | N+1 queries in price alert check | `price-alert.ts:109` | Batch-fetch latest prices per crop+region pair in single query |
| I6 | N+1 in batch price update — 150 serial DB calls | `admin.ts:208` | Pre-fetch regions/crops into Maps, use `createMany()` for inserts |

**Verify:** `npm test` + load test concurrent messages, cron overlap scenarios

---

## Execution Plan

```
Phase 1 (S) ──► Phase 3 (M) ──► Phase 5 (L)
                    │
Phase 2 (M) ───────┤
                    │
Phase 4 (S) ───────┘
```

- **Phases 1 & 2** have no interdependencies — can be done in parallel
- **Phase 3** depends on Phase 1 (type changes)
- **Phase 4** is fully independent
- **Phase 5** comes last — most invasive, benefits from stability
- Each phase must pass `npm run typecheck && npm run lint && npm test`

## Totals

| Phase | Critical | Important | Total |
|-------|----------|-----------|-------|
| 1     | 2        | 4         | 6     |
| 2     | 3        | 3         | 6     |
| 3     | 2        | 3         | 5     |
| 4     | 1        | 5         | 6     |
| 5     | 0        | 5         | 5     |
| **Sum** | **8**  | **20**    | **28** |
