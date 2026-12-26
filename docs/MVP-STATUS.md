# Agri'Gui AI — MVP Status

> Historical snapshot from the first MVP (early 2026). The counts, model names and file lists below are out of date. See the README for the current state.

> Snapshot from March 2026, kept as a record. The test count and scope have changed since; see the README for the current status.

**Status:** Feature-complete (v1.1)
**Date:** March 4, 2026
**Tests:** 412 passing (20 test files)
**Phases:** 10/10 complete + v1.1 additions

---

## Story Completion

All 21 MVP user stories are implemented across 8 user activities.

| Activity | Stories | Status |
|----------|---------|--------|
| **1. Discover & Connect** | 1.1 QR Code Discovery | Done |
| | 1.2 Direct Link Sharing | Done |
| | 1.3 Radio-Driven Discovery | Done |
| **2. Onboard & Set Up** | 2.1 Welcome Message + Domain Selection | Done |
| | 2.2 Location Collection | Done |
| | 2.3 Crop Selection | Done |
| **3. Ask for Advice** | 3.1 General Farming Question | Done |
| | 3.2 Planting Advice | Done |
| | 3.3 Pest/Disease Advice (Text) | Done |
| | 3.4 Fertilizer/Input Advice | Done |
| **4. Identify Crop Issues** | 4.1 Crop Disease Photo Identification | Done |
| | 4.2 Photo + Context Enhancement | Done |
| | 4.3 Multiple Photo Comparison | Done |
| **5. Check Market Prices** | 5.1 Current Market Price Check | Done |
| | 5.2 Multi-Market Price Comparison | Done |
| **6. Get Connected to Services** | 6.1 Nearest Input Supplier | Done |
| | 6.2 Supplier Stock Availability (B2B) | Done |
| **7. Come Back and Continue** | 7.1 Simple Re-Engagement | Done |
| | 7.2 Conversation Reset | Done |
| **8. B2B Partner Management** | 8.1 B2B Partner Onboarding | Done |
| | 8.2 B2B Referral Tracking | Done |

**Total: 21/21 stories complete**

---

## Implementation Phases

| Phase | Feature | Key Files |
|-------|---------|-----------|
| 1 | Project scaffolding, Hono app, health check | `src/index.ts`, `src/routes/health.ts` |
| 2 | Prisma schema, database models, seed data | `prisma/schema.prisma`, `prisma/seed.ts` |
| 3 | WhatsApp webhook (verify + receive) | `src/routes/webhook.ts`, `src/services/whatsapp.ts` |
| 4 | User onboarding (3-step flow) | `src/services/onboarding.ts` |
| 5 | Agricultural advisory (Claude Haiku) | `src/services/advisory.ts`, `src/services/claude.ts` |
| 6 | Photo disease diagnosis (Claude vision) | `src/services/photo-analysis.ts` |
| 7 | Market price lookup + comparison | `src/services/market-price.ts`, `src/lib/intent.ts` |
| 8 | Supplier lookup + referral tracking | `src/services/supplier.ts` |
| 9 | Conversation reset | `src/services/conversation.ts` |
| 10 | B2B admin endpoints | `src/routes/admin.ts` |

---

## Technical Summary

| Metric | Value |
|--------|-------|
| Test files | 16 |
| Tests passing | 234 |
| Database models | 10 (User, Region, Crop, RegionCrop, UserCrop, Conversation, Message, MarketPrice, Supplier, Partner, Referral) |
| Seed data: regions | 14 |
| Seed data: crops | 21 |
| Seed data: suppliers | 23 |
| AI model (text) | claude-haiku-4-5-20251001 |
| AI model (vision) | claude-haiku-4-5-20251001 |
| Conversation context | Last 5 messages |
| Response word limit | 300 words |
| AI timeout (text) | 10 seconds |
| AI timeout (photo) | 15 seconds |

---

## v1.1 Planned Features (Months 3-4)

| # | Feature | Description |
|---|---------|-------------|
| 1.4 | Group Chat Introduction | Add Agri'Gui AI to WhatsApp groups |
| 1.5 | Extension Agent Referral | Personalized referral links for extension agents |
| 2.4 | Returning User Recognition | Profile-aware re-engagement greeting |
| 2.5 | Multi-User Same Phone | Up to 3 profiles per phone number |
| 3.5 | Contextual Follow-Up | Improved multi-turn conversation context |
| 3.6 | Seasonal Crop Calendar Reminder | Weekly proactive reminders during growing season |
| 4.4 | Disease Outbreak Alert | Regional disease alerts when patterns are detected |
| 4.5 | Connect to Extension Agent | ANCAR agent referral for serious cases |
| 5.3 | Price Alert Subscription | Target price notifications |
| 5.4 | Price Trend Summary | 4-week price trend analysis |
| 6.3 | AgriConnect Marketplace Link | Deep link to buyer marketplace |
| 6.4 | Credit/Microfinance Info | Agricultural credit information |
| 7.3 | Seasonal Summary | End-of-season advice summary |
| 7.4 | Feedback Loop | Post-treatment follow-up and feedback |
| 8.3 | B2B Dashboard | Web dashboard for partner analytics |

## v2.0 Planned Features (Months 5-8)

| Feature | Description |
|---------|-------------|
| Voice Note (French) | Send voice notes in French, receive text responses |
| Voice Note (Wolof) | Wolof voice input/output with translation |
| Wolof Text Support | Text-based Wolof interactions |
| Premium Tier | Mobile money billing for premium features |
| Health Domain | Expand beyond agriculture to health advice |
| Data Insights Reports | Advanced B2B analytics |

---

## Not Yet Production-Ready

The following items are required before production deployment:

| Item | Current State | Production Need |
|------|--------------|-----------------|
| Market price data | Seeded reference data from Feb 2026 | Live data feed from market sources |
| WhatsApp Business | Development API | Registered WhatsApp Business Account |
| Hosting | Local development server | Cloud hosting (Railway, Render, Fly.io) |
| Domain & SSL | None | Production domain with HTTPS |
| Monitoring | Console logging only | Error tracking (Sentry), uptime monitoring |
| Rate limiting | In memory: per phone, per address, admin key failures | Shared store if it runs on several instances |
| Backup | None | Automated database backups |
