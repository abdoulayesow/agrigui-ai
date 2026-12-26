# Agri'Gui AI — Next Roadmap (industry-informed)

**Date:** 2026-06-17
**Author:** PM synthesis — internal review (personas + 21 stories + data-model roadmap) cross-checked against an industry-standards research pass (sources at the end).
**Status:** Planning. Captures *what to build next and why*, grounded in evidence from the leading smallholder-advisory programs.

> How to read this: each item carries **persona/story**, **effort (S/M/L)**, and an **industry tag** — *table-stakes* (expected; absence is a gap), *differentiator* (where the field competes now), or *compliance/reliability*. Citations point to the research brief at the bottom.

---

## 1. What the industry evidence says (the lens)

**Already table-stakes — and we have them:** weather forecasts, market prices, pest/disease info, low-bandwidth delivery, photo-based diagnosis, and safety guardrails (our banned-pesticide hard-block + prompt-injection isolation already match the "wrong advice is worse than none" consensus). [R1, R2]

**Where the field actually competes (differentiators):**
1. **Personalization + event-triggered push** (crop/region/season-specific, weather/pest-triggered) — this, not generic broadcast, is what produced measurable impact: PxD's RCT showed customized advice cut severe crop loss ~25% and returned **$12–19 income per $1 spent**. [R1]
2. **Voice in/out for low-literacy users** — the single most-cited inclusion lever. Viamo's voice GenAI hit a 93% valid-answer rate and **+300% engagement**; IVR out-engages SMS; text-in-official-language-only systematically excludes low-literacy users and women. [R2, R3]
3. **Source-grounded answers (RAG) with clean refusal** — provenance is the #1 retention driver; farmers want to know advice comes from "the Ministry / trusted sources." Farmer.Chat deliberately *doesn't answer* ~25% of queries rather than hallucinate. [R1, R2]
4. **Human-in-the-loop escalation** — every leading product *augments* extension agents, not replaces them, and keeps a human for low-confidence/high-stakes cases. [R2]
5. **Multimodal + guided capture** — multi-leaf photo capture is the biggest accuracy lever in disease ID: single-leaf accuracy as low as 21%, rising to **73–93% with six leaves**. [R2]
6. **Engagement is concentrated** — ~35% of users (lead farmers/agents) drive ~80% of queries; cultivating power-users is the cheapest growth lever. [R1]

**Compliance / sustainability realities:**
- WhatsApp bans are driven by **block/report rate** (as few as 5–10 reports can trigger review; quality rating is a rolling 7-day window). Proactive sends need **explicit opt-in, one-tap opt-out, Utility-template categorization, and pacing**. [R3]
- **Phone-sharing is the norm**, and carries a **gender/privacy** dimension — women often use a male relative's device; a service must not leak one user's PII to another on the same handset. (Direct validation of our profile/shared-phone work.) [R3]
- **Standalone advisory is hard to fund** (GiveWell rates PxD's mobile advice below its bar in isolation; modest ~1.6–4% yield gains). The sustainable model is **bundling**: advisory + input marketplace + buyer/offtake linkage + B2B referral revenue, with grants as runway — *not* farmer subscriptions. [R1, R3]
- **Marketplaces fail on trust, payments, and logistics, not matching** — and an empty marketplace has no pull; **seed the buyer side first**. [R3]

---

## 2. Prioritized roadmap

### 🔴 NOW — live fix + high-value quick wins

| Item | Why | Effort | Tag |
|------|-----|--------|-----|
| **Fix the 53s cold start** (external uptime ping to the DB-free `/health`; the existing `localhost` self-ping can't prevent Render spin-down) | Active SLA breach — first message after idle waits ~50s vs. the <10s target; worst possible first impression for a 2G user. Doesn't burn the Neon budget (`/health` is DB-free). | S | reliability |
| **Story 3.9 — Post-harvest storage advice** | Fatou's #1 pain (spoilage); direct income lever. Prompt + intent only, no infra. | S | table-stakes |
| **Story 5.4 — Price trend summary** (forwardable "rising 12%, consider waiting") | Turns Fatou (32-woman cooperative) into a distribution channel; leverages the power-user/word-of-mouth effect [R1]. Aggregation on existing price data. | S | differentiator |
| **Clickable suggested follow-up questions** after each answer | Drove ~45% of Farmer.Chat interactions; lowers the articulation barrier for low-literacy users [R1, R2]. Near-free WhatsApp buttons. | S–M | differentiator |
| **Guided multi-photo capture** in disease diagnosis ("envoyez 3–6 feuilles, dessus et dessous") | Largest single accuracy lever: 21% → 73–93% [R2]. Builds on the existing two-pass photo flow. | S–M | table-stakes (credibility) |
| **Notification preferences + WhatsApp compliance** (Story 7.7 + data-model #5 `NotificationPreference`): per-channel opt-in/opt-out, quiet hours, Utility-template categorization, pacing, and **track block/report rate** | Ban-risk mitigation as proactive channels multiply [R3]; foundation that gates 10.2/4.4. | M | compliance |

### 🟡 NEXT — high-leverage builds

| Item | Why | Effort | Tag |
|------|-----|--------|-----|
| **Profile / shared-phone split — Phase B** (Story 2.5: `resolveActiveProfile`, `/switch`, add-profile, GDPR cascade) | Industry confirms phone-sharing is the norm *and* carries gender/privacy risk — so add the explicit requirement: **context-scoped advice, no PII leak across profiles on the same handset** [R3]. Phase A is paid for; cheapest to do now while the base is small; **do before the hosting move**. | L | differentiator |
| **Story 3.7 — French voice-note input** (ASR → advisory), with back-translation through French | The most-cited low-literacy/gender-gap lever; Viamo +300% engagement, 93% valid answers [R2, R3]. Industry says **elevate this above richer text features.** | M–L | differentiator |
| **Confidence-gated human escalation** to extension agents (DNA/ANCAR/ANADER) for low-confidence/high-stakes cases (reuse access-request/admin plumbing) | AI augments, not replaces, agents; converts skeptics and prevents harmful action on uncertain IDs [R2]. | M | differentiator |
| **Story 10.2 — Severe weather alerts** + **Story 4.4 — Disease outbreak alerts** (both unblocked: weather API live; structured `DiagnosisEvent` region/crop shipped) | Personalized, event-triggered push is what drove PxD's impact/ROI [R1]; 4.4 is the network-effect feature. **Sequence after 7.7** so they respect preferences/quiet-hours. | M each | differentiator |
| **Feedback loop + answer-quality eval**: thumbs-up/down on advice + a "golden Q&A set" with LLM-as-judge regression testing | "Completeness/relevance" is the top driver of recommendation; RAG alone isn't a safety mechanism [R2]. Closes the loop on our "say so when unsure" principle. | M | table-stakes |

### 🟢 LATER — strategic / heavier lifts

| Item | Why | Effort | Tag |
|------|-----|--------|-----|
| **Source-grounded RAG** over vetted West-Africa content (FAO, CABI PlantwisePlus, ANCAR/ANADER/DNA) with **in-message citation + clean refusal when content is missing** | Provenance is the #1 trust/retention driver and almost no francophone-WA WhatsApp competitor does it well [R1, R2]. Needs a content pipeline → larger lift. | L | differentiator |
| **Marketplace: seed buyers first**, lead with price transparency + guaranteed-offtake listings; formalize **B2B referral/commission tracking** (suppliers + buyers) as the revenue spine | Empty marketplace has no pull; trust/payments/logistics are the real barriers; bundling is what sustains the business [R1, R3]. | L (ops-heavy) | sustainability |
| **Activate the extension agent (Aminata)**: Story 1.5 agent-referral link (S) → 8.4 agent dashboard | Engagement is concentrated in lead farmers/agents (~80% of queries) — the cheapest growth/credibility lever, currently under-prioritized [R1]. | S → M | differentiator |
| **Impact-funnel KPIs** (PxD-style): answer/completion → knowledge → practice adoption → (self-reported) advice-acted-upon → retention cohorts, **segmented by gender**; add NPS | What leading programs measure; turns the admin dashboard from ops-monitoring into impact-tracking [R1, R3]. | M | table-stakes |
| **Story 3.8 — Wolof voice** (ASR + translation + TTS) | Deepens the voice/local-language differentiator beyond French. | L | differentiator |
| **Move to self-hosting** — and **migration-history repair** first | Cost play; do **last**, only if the cold-start ping is insufficient / Render hours run short. Repair the non-replayable history before any move. | L | cost |

---

## 3. The three highest-leverage bets

1. **Voice-note input (3.7)** — the industry's clearest, most-repeated lever for *our exact users* (low-literacy, francophone, 2G). It widens the funnel more than any text feature.
2. **Source-grounded RAG with citations** — the top trust/retention differentiator, and a defensible moat vs. generic WhatsApp bots in the region.
3. **Profile/shared-phone Phase B** — already half-built, validated by the phone-sharing + gender-privacy evidence, and cheapest to land now.

Everything in **NOW** ships first because it's either a live bug (cold start) or S-effort, high-value, no-dependency wins.

---

## 4. KPIs to stand up alongside this

Block/report rate (ban-risk leading indicator), message/voice completion, active users + cohort retention, advice-acted-upon (self-report), answer-quality score vs. golden set, and NPS — **segmented by gender** (women report higher NPS and are the inclusion priority). [R1, R3]

---

## 5. Roadmap corrections flagged

- **Admin dashboard is over-invested** vs. farmer-facing v1.1 — hold further admin polish until 3.9/4.4/7.7/10.2/5.4 ship.
- **Marketplace (6.3)** launched empty; the real value is gated on **buyer onboarding**, which isn't a tracked story — add it.
- **Stale checkboxes** in `claude-lite-user-stories.md`: 1.4 and 6.3 are ✅ in their bodies but unchecked in the release table — reconcile.

---

## Sources

**R1 — Competitive landscape & impact evidence**
- PxD / J-PAL impact (customized advice → −25% severe crop loss, $12–19 per $1): [precisiondev.org](https://precisiondev.org/customized-digital-advice-can-help-farmers-reduce-crop-loss-and-manage-weather-shocks-a-summary-or-as-much-as-we-can-summarize/), [J-PAL](https://www.povertyactionlab.org/case-study/phone-based-technology-agricultural-information-delivery)
- Digital Green Farmer.Chat (RAG, voice, follow-ups, power-users, ~25% deliberate non-answer): [arXiv 2409.08916](https://arxiv.org/html/2409.08916v1), [digitalgreen.org](https://digitalgreen.org/farmer-chat/)
- Disease-AI accuracy / multi-leaf capture (Nuru): [Frontiers in Plant Science](https://www.frontiersin.org/journals/plant-science/articles/10.3389/fpls.2020.590889/full)
- Weather impact (Ignitia): [Atlas of the Future](https://atlasofthefuture.org/project/ignitia/)
- Francophone WA / extension: [FAO Senegal–ANCAR/ASDIA](https://www.fao.org/fao-stories/article/en/c/1644871/), [FAO ANADER e-extension (CI)](https://sti-portal.fao.org/innovations/anaders-e-extension-system-cote-divoire), [WCA landscape (PMC)](https://pmc.ncbi.nlm.nih.gov/articles/PMC12674564/)
- Monetization / bundling: [Briter](https://www.briter.co/insights/articles/how-are-african-agtechs-monetising-climate-resilience-for-smallholder-farmers), [GSMA/Apollo](https://www.gsma.com/solutions-and-impact/connectivity-for-good/mobile-for-development/programme/agritech/ai-driven-smallholder-farmer-lending-in-africa-insights-from-apollo-agriculture/)

**R2 — AI advisory & photo-diagnosis best practices**
- Farmer.Chat RAG/refusal/readability/voice/follow-ups: [arXiv 2409.08916](https://arxiv.org/html/2409.08916v1)
- Multi-leaf capture accuracy (21% → 73–93%): [Frontiers in Plant Science](https://www.frontiersin.org/journals/plant-science/articles/10.3389/fpls.2020.590889/full)
- Plantix failure modes: [FAO e-Agriculture](https://www.fao.org/e-agriculture/news/plantix-lets-farmers-recognize-plant-diseases-pests-and-nutrient-diffidences-just-sending)
- CABI PlantwisePlus human-in-the-loop: [cabi.org](https://www.cabi.org/projects/plantwiseplus/), [chatbot pilot](https://blog.plantwise.org/2025/01/06/piloting-a-cabi-crop-health-advisory-chatbot/)
- Voice GenAI (Viamo AVA): [viamo.io](https://viamo.io/ask-viamo-anything-ai/); Senegal speech corpus: [Kallaama](https://arxiv.org/pdf/2404.01991)
- Responsible AI: [FAO Digital Ag & AI](https://www.fao.org/innovation/digital-agriculture-and-ai-innovation/en), [CGIAR](https://www.cgiar.org/news-events/news/how-ai-is-transforming-extension-services-for-precision-smallholder-farming)

**R3 — Engagement, UX, compliance & business model**
- Voice > SMS / UX for low-literacy: [Frontiers SFS](https://www.frontiersin.org/journals/sustainable-food-systems/articles/10.3389/fsufs.2025.1462328/full), [GSMA mAgri toolkit](https://www.gsma.com/mobilefordevelopment/agritech/magri-design-toolkit/), [AIEP technical learnings](https://arxiv.org/html/2601.11537v1)
- WhatsApp policy (24h window, Utility templates, opt-in/out, ban triggers): [Meta template guidelines](https://developers.facebook.com/docs/whatsapp/updates-to-pricing/new-template-guidelines/), [Enchant 24-hr rule](https://www.enchant.com/whatsapp-business-platform-24-hour-rule), [sheetwa ban triggers](https://sheetwa.com/blogs/why-whatsapp-numbers-get-banned-how-to-avoid/), [businesschat.io policy](https://www.businesschat.io/post/whatsapp-business-platform-policy)
- Phone-sharing & gender: [GSMA LMIC mobile internet](https://www.gsma.com/somic/understanding-mobile-internet-use-in-low-and-middle-income-countries/), [GSMA Mobile Gender Gap 2025](https://www.pta.gov.pk/assets/media/2025-05-20-The-Mobile-Gender-Gap-Report-2025.pdf)
- Marketplaces: [MDPI e-commerce & smallholders](https://www.mdpi.com/2071-1050/16/15/6496), [World Bank West Africa platforms](https://www.worldbank.org/en/results/2025/03/04/afw-from-fields-to-markets-the-role-of-digital-platforms-in-west-africa-agricultural-success)
- Sustainability / KPIs: [GiveWell PxD](https://www.givewell.org/international/technical/programs/precision-agriculture-for-development), [One Acre Fund methodology](https://oneacrefund.org/our-impact/how-we-measure-impact/methodology), [AIEP](https://arxiv.org/html/2601.11537v1)

> Note: GSMA's *AgriTech UX Design Guidebook* and the Farmerline case study returned 403 to automated fetch; accessible GSMA pages were cited instead. Worth a manual read for exact message-length/menu-depth UX specifics.
