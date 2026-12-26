# Agri'Gui AI — User Story Map

**Version:** 1.7 — April 20, 2026
**Scope:** Agriculture MVP, West Africa (Senegal, Guinea, Ivory Coast), French, WhatsApp
**Methodology:** Jeff Patton's User Story Mapping — organized by user activities (backbone), user tasks (walking skeleton), and detailed stories by release

---

## How to Read This Map

The map is organized top-to-bottom by priority and left-to-right by user journey sequence.

- **Backbone (Activities):** The high-level things users do — these are the columns
- **Walking Skeleton (Tasks):** The essential tasks under each activity — these form the first row under each activity
- **Stories by Release:** Detailed user stories stacked below, grouped into MVP, v1.1, and v2.0 releases
- **Acceptance Criteria:** Testable conditions for each story

---

## Story Map Overview

```
BACKBONE (User Activities — left to right across the journey)
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

DISCOVER     ONBOARD      ASK FOR       IDENTIFY      CHECK         GET          COME         B2B          ACCESS       WEATHER      ADVANCED
& CONNECT    & SET UP     ADVICE        CROP ISSUES   MARKET        CONNECTED    BACK         PARTNER      CONTROL      & CLIMATE    TOOLS
                                        (PHOTO)       PRICES        TO SERVICES               MGMT         & ADMIN                   (v2.0)

   │            │            │              │             │             │           │            │            │            │
   ▼            ▼            ▼              ▼             ▼             ▼           ▼            ▼            ▼            ▼

WALKING SKELETON (minimum tasks to complete each activity)
──────────────────────────────────────────────────────────

Find the      First        Send a        Send crop     Ask for       Get input    Return       Register     Manage       Check        Premium
WhatsApp      message &    farming       photo &       today's       supplier     with a       partner &    phone        weather      tier &
number        choose       question &    get           price for     location     follow-up    track        allowlist    forecast     new domains
              agriculture  get answer    diagnosis     a crop                     question     referrals    & requests


STORIES BY RELEASE (stacked below, MVP first)
──────────────────────────────────────────────
```

---

## Activity 1: Discover & Connect

*The user finds out about Agri'Gui AI and initiates first contact on WhatsApp.*

### Walking Skeleton Task
A user adds the Agri'Gui AI WhatsApp number and sends a first message.

### MVP Stories

**Story 1.1 — QR Code Discovery** ✅ *Implemented*
> As a **farmer visiting a mobile money agent**, I want to **scan a QR code on a poster** so I can **instantly open a WhatsApp chat with Agri'Gui AI without typing a number.**

Acceptance Criteria:
- QR code resolves to a wa.me link with a pre-filled greeting message
- Scanning the code opens WhatsApp directly on Android
- The pre-filled message triggers the onboarding flow automatically
- Works on WhatsApp and WhatsApp Business app

**Story 1.2 — Direct Link Sharing** ✅ *Implemented*
> As a **farmer who heard about Agri'Gui AI from a friend**, I want to **tap a shared WhatsApp link** so I can **start a conversation without searching for the number.**

Acceptance Criteria:
- wa.me link is short and shareable (e.g., wa.me/221XXXXXXXX)
- Tapping the link opens a new WhatsApp conversation
- Link works when forwarded within WhatsApp groups
- Pre-filled greeting triggers onboarding

**Story 1.3 — Radio-Driven Discovery** ✅ *Implemented*
> As a **farmer who heard about Agri'Gui AI on the radio**, I want to **save the phone number announced on air and text it** so I can **try the service the presenter demonstrated.**

Acceptance Criteria:
- Phone number is easy to remember and announce verbally
- First message from a new number (any text) triggers onboarding
- No specific format or keyword required to start

**Story 1.6 — Landing Page** ✅ *Implemented*
> As a **potential user visiting the website**, I want to **see a professional landing page explaining Agri'Gui AI** so I can **understand the service and find the WhatsApp link to get started.**

Acceptance Criteria:
- Landing page accessible at the root URL (`/`)
- Explains the service value proposition in French
- Includes a prominent WhatsApp link/button to start a conversation
- Responsive design optimized for mobile (most users visit from smartphones)
- Matches brand identity (green palette, DM Serif Display + Libre Franklin fonts)

---

### v1.1 Stories

**Story 1.4 — Group Chat Introduction** ✅ *Implemented*
> As a **cooperative leader**, I want to **add Agri'Gui AI to my farmer WhatsApp group** so **all members can see it working and try it themselves.**

Acceptance Criteria:
- Agri'Gui AI can be added to group chats
- In group chats, Agri'Gui AI only responds when mentioned by name or tagged
- Group responses include a CTA to start a private conversation for personalized advice
- Agri'Gui AI does not flood the group with unsolicited messages

**Story 1.5 — Extension Agent Referral** ✅ *Implemented 2026-06-19*
> As an **extension agent (Aminata)**, I want to **share a personalized referral link with farmers I visit** so I can **track how many farmers I've connected to the tool.**

Acceptance Criteria:
- Each extension agent gets a unique referral link
- System tracks sign-ups per referral source
- Agent can see their referral count (simple monthly summary message)

---

## Activity 2: Onboard & Set Up

*The user receives their first message from Agri'Gui AI and selects their domain of interest.*

### Walking Skeleton Task
User receives a welcome message and taps the Agriculture button to enter the farming advice flow.

### MVP Stories

**Story 2.1 — Welcome Message with Domain Selection** ✅ *Implemented*
> As a **new user**, I want to **receive a clear welcome message with interactive buttons** so I can **quickly choose "Agriculture" without typing anything.**

Acceptance Criteria:
- Welcome message is sent within 3 seconds of receiving user's first message
- Message is in French
- Interactive buttons are displayed: [🌾 Agriculture] and one placeholder for future domains
- Tapping Agriculture sets the user's domain context for subsequent messages
- Message is concise — under 200 words

**Story 2.0 — Country Detection** ✅ *Implemented*
> As a **new user**, I want **Agri'Gui AI to automatically detect my country from my phone number** so I **receive advice relevant to my country without extra steps.**

Acceptance Criteria:
- System auto-detects country from phone prefix: +221→Senegal, +224→Guinea, +225→Ivory Coast
- If detected, country is set automatically and user skips country selection
- If prefix is unrecognized, system shows a country selection prompt with 3 buttons (Senegal, Guinée, Côte d'Ivoire)
- Country selection determines regions, crops, currency, extension service, and seasonal calendar
- Country can be updated later by the user

**Story 2.2 — Location Collection** ✅ *Implemented*
> As a **farmer starting to use Agri'Gui AI**, I want to **share my location or type my region name** so **the advice I receive is specific to my area.**

Acceptance Criteria:
- After domain selection (and country detection), Agri'Gui AI asks for location
- User can share WhatsApp location pin OR type a region/city name
- System maps the input to the correct country's regions (14 for Senegal, 33 prefectures for Guinea, 20 for Ivory Coast)
- Regions are grouped into zones for the initial selection step (within WhatsApp 10-row limit)
- Location is stored against the phone number for future interactions
- If user skips location, system provides general country-wide advice with a note that localized advice is available
- Location can be updated later by the user

**Story 2.3 — Crop Selection** ✅ *Implemented*
> As a **farmer**, I want to **tell Agri'Gui AI what crops I grow** so **its advice is relevant to my specific situation.**

Acceptance Criteria:
- After location, system asks what main crops the user grows
- Presents common crops for the user's region as interactive buttons (e.g., for Casamance: [🌾 Riz] [🥜 Arachide] [🥭 Anacarde] [🫑 Maraîchage])
- User can select multiple crops or type additional ones
- Crop selection stored in user profile
- Onboarding completes in under 3 messages total (welcome → location → crops → ready)

**Story 2.6 — Demo Mode** ✅ *Implemented*
> As a **user without an approved phone number**, I want to **try 3 demo messages before requesting full access** so I can **experience the service and decide if it's useful for me.**

Acceptance Criteria:
- Unauthorized users can send up to 3 advisory messages before being asked to request access
- Demo messages use the same Claude advisory flow as approved users
- After 3 messages, user is prompted to complete the access request flow
- Demo usage is tracked per phone number to prevent abuse
- Demo responses include a subtle note that the user is in demo mode

---

### v1.1 Stories

**Story 2.4 — Returning User Recognition** ✅ *Implemented*
> As a **returning user**, I want **Agri'Gui AI to remember my region and crops** so I **don't have to repeat my setup every time.**

Acceptance Criteria:
- Returning users (same phone number) skip onboarding
- System greets returning users with a shorter message acknowledging their profile
- User can update profile at any time by saying "changer mon profil" or similar

**Story 2.5 — Multi-User Same Phone** ✅ *Implemented 2026-06-18*
> As a **family sharing one phone**, I want to **switch between users** so **my wife's crop questions don't mix with my market price queries.**

*Identity split from `User` into `PhoneAccount` + `Profile` (PR #18). Phased rollout A→B1→B2→B3; design + runbook in `docs/design/profile-shared-phone-split.md`. `/switch` and "ajouter un profil" intents live.*

Acceptance Criteria:
- User can type "changer d'utilisateur" or tap a button to switch profiles
- System asks for a first name to distinguish profiles
- Each profile has its own location, crops, and conversation context
- Maximum 3 profiles per phone number

---

## Activity 3: Ask for Advice (Text-Based)

*The user sends a farming question in French and receives actionable advice.*

### Walking Skeleton Task
User types a farming question, Agri'Gui AI responds with specific, localized, actionable advice.

### MVP Stories

**Story 3.1 — General Farming Question** ✅ *Implemented*
> As a **farmer (Moussa)**, I want to **type a farming question in French and receive expert advice** so I can **make better decisions about my crops.**

Acceptance Criteria:
- System accepts any free-text farming question in French
- Response is generated by Claude Haiku with agriculture-specific system prompt
- System prompt includes context for the user's country (Senegal, Guinea, or Ivory Coast — regions, crops, seasons, extension service, currency)
- Response time under 10 seconds (message sent to response delivered)
- Response is actionable — includes specific quantities, timing, or steps
- Response length is appropriate for WhatsApp (under 300 words unless topic requires more)
- Response ends with a follow-up option (interactive buttons or suggested next question)

**Story 3.2 — Planting Advice** ✅ *Implemented*
> As a **farmer preparing for the rainy season**, I want to **ask when and how to plant my crops this year** so I can **optimize my planting schedule for current conditions.**

Acceptance Criteria:
- System uses the user's stored location and crop profile to personalize advice
- Advice references the current season and approximate planting windows for the user's region
- Includes spacing, depth, and seed rate recommendations specific to the crop
- Mentions any relevant weather considerations (if weather API is available, include forecast)
- If the question is about a crop not in the user's profile, system still answers but asks if they want to add it

**Story 3.3 — Pest and Disease Advice (Text Description)** ✅ *Implemented*
> As a **farmer who notices a problem with crops**, I want to **describe symptoms in text and get a probable diagnosis** so I can **begin treatment quickly.**

Acceptance Criteria:
- System handles symptom descriptions in conversational French (e.g., "les feuilles de mon riz sont jaunes avec des taches")
- Response provides 1-2 most likely causes based on described symptoms, crop type, and region
- For each possible cause, provides a treatment recommendation with specific product names and dosages
- Includes a confidence qualifier (e.g., "il est probable que..." or "cela ressemble à...")
- If the description is ambiguous, asks one clarifying question (maximum one — don't interrogate the farmer)
- Always suggests sending a photo for more accurate identification

**Story 3.4 — Fertilizer and Input Advice** ✅ *Implemented*
> As a **farmer**, I want to **ask what fertilizer or inputs I need for my crop** so I can **buy the right products and apply them correctly.**

Acceptance Criteria:
- Response includes specific fertilizer formulations (e.g., "NPK 15-15-15" not just "fertilizer")
- Includes application rate per hectare
- Includes timing (at planting, at tillering, etc.)
- If user's farm size is known, calculates total quantity needed
- Mentions cost estimation if price data is available

**Story 3.7 — Voice Note Question (French)** ✅ *Implemented 2026-03-05*
> As a **farmer who prefers speaking to typing**, I want to **send a voice note in French and receive a text response** so I can **ask questions more naturally.**

Acceptance Criteria:
- System receives WhatsApp voice note
- Voice note transcribed using ASR (Whisper or SeamlessM4T)
- Transcription passed to Claude Haiku as text query
- Response returned as text (voice response not yet supported)
- Transcription accuracy over 85% for Senegalese French accents

---

### v1.1 Stories

**Story 3.5 — Contextual Follow-Up** ✅ *Implemented*
> As a **farmer having a multi-turn conversation**, I want **Agri'Gui AI to remember what I just asked** so I can **ask follow-up questions without repeating context.**

Acceptance Criteria:
- System maintains last 5 messages of conversation context
- Follow-up questions (e.g., "et pour l'arachide?" after a rice question) are understood in context
- Context resets after 24 hours of inactivity to keep costs manageable
- If context is ambiguous, system asks for clarification rather than guessing

**Story 3.6 — Seasonal Crop Calendar Reminder** ✅ *Implemented*
> As a **farmer**, I want to **receive a weekly planting/treatment reminder based on my crops and the calendar** so I **don't miss critical windows.**

Acceptance Criteria:
- System sends one proactive message per week during active growing season
- Message is relevant to user's crops, region, and the current point in the agricultural calendar
- User can opt out by replying "stop rappels"
- Messages are sent during appropriate hours (8am-6pm local time)
- Complies with WhatsApp Business messaging policies for business-initiated messages

**Story 3.9 — Post-Harvest Storage Advice**
> As a **farmer who just harvested**, I want to **ask how to properly store, dry, or preserve my crops** so I can **reduce post-harvest losses and sell at better prices later.**

Acceptance Criteria:
- System recognizes post-harvest queries (e.g., "comment conserver mes arachides", "sécher le riz", "stocker les oignons")
- Response includes specific storage methods appropriate for the crop and the user's climate zone
- Advice covers drying techniques, storage containers, moisture control, and pest prevention during storage
- Mentions expected shelf life for each storage method
- Warns about common post-harvest mistakes (e.g., storing at too-high moisture content, improper sack storage)
- If applicable, recommends local storage solutions (e.g., triple-bagging for cowpeas, improved granaries for cereals)
- Includes a cost estimate for storage materials when data is available

---

### v2.0 Stories

**Story 3.8 — Voice Note in Local Language**
> As a **farmer who speaks Wolof primarily**, I want to **send a voice note in Wolof and receive a response in both Wolof (voice) and French (text)** so I can **use the tool in my most comfortable language.**

Acceptance Criteria:
- System detects Wolof from voice note
- ASR transcribes Wolof voice to text
- Translation layer converts Wolof text to French
- Claude Haiku processes in French
- Response translated back to Wolof and synthesized as voice note
- French text version also sent alongside voice note
- End-to-end response time under 15 seconds

---

## Activity 4: Identify Crop Issues (Photo-Based)

*The user sends a photo of a crop problem and receives a visual diagnosis.*

### Walking Skeleton Task
User sends a photo of sick/damaged crops, Agri'Gui AI analyzes the image and returns a diagnosis with treatment plan.

### MVP Stories

**Story 4.1 — Crop Disease Photo Identification** ✅ *Implemented*
> As a **farmer (Moussa) standing in a field with a sick crop**, I want to **send a photo of the affected leaves/stems and receive a diagnosis within seconds** so I can **start treatment today instead of waiting weeks for an extension agent.**

Acceptance Criteria:
- System accepts photos sent as WhatsApp images
- Claude Haiku vision analyzes the photo with an agriculture-specific system prompt
- Response identifies the most likely disease/pest/deficiency (1-2 possibilities)
- For each possibility, provides a treatment recommendation with specific products and dosages
- Includes confidence level ("je suis assez confiant que..." vs. "il est difficile de déterminer avec certitude...")
- If photo quality is too low, asks user to take a closer/clearer photo with specific guidance (e.g., "prenez la photo plus près de la feuille affectée, avec de la lumière naturelle")
- Response time under 10 seconds
- Response includes a disclaimer: "Pour une identification certaine, consultez un agent agricole"

**Story 4.2 — Photo with Context Enhancement** ✅ *Implemented*
> As a **farmer**, I want to **send a photo AND a text description together** so **the diagnosis is more accurate.**

Acceptance Criteria:
- System processes both the photo and any accompanying text caption
- Combined analysis (visual + text context) improves diagnostic accuracy
- If user sends photo without text, system uses stored crop and location profile for context
- If crop in photo doesn't match stored profile, system asks "est-ce que c'est du riz ou une autre culture?"

**Story 4.3 — Multiple Photo Comparison** ✅ *Implemented*
> As a **farmer monitoring a problem over time**, I want to **send multiple photos and ask if the problem is getting worse** so I can **decide whether my treatment is working.**

Acceptance Criteria:
- System can process 2-3 photos in a single message or consecutive messages
- Provides comparative analysis ("les symptômes semblent progresser/s'améliorer")
- If treatment was previously recommended, references it in the follow-up assessment
- Suggests next steps based on progression (continue treatment, switch treatment, or escalate)

---

### v1.1 Stories

**Story 4.4 — Disease Outbreak Alert**
> As a **farmer in a region where several users have reported the same disease**, I want to **receive an alert about the outbreak** so I can **take preventive measures before it reaches my field.**

Acceptance Criteria:
- System detects when 5+ users in the same region report similar symptoms within 7 days
- Sends a proactive alert to other agricultural users in that region
- Alert includes the disease name, symptoms to watch for, and preventive measures
- Alert clearly states it is based on reports from other farmers, not confirmed by an expert
- Respects WhatsApp messaging policies

**Story 4.5 — Connect to Extension Agent After Diagnosis** ✅ *Implemented*
> As a **farmer who received a diagnosis they're unsure about**, I want to **be connected to the nearest extension agent** so I can **get human confirmation for serious cases.**

Acceptance Criteria:
- After any diagnosis with low confidence, system offers to connect to an extension agent
- System provides the name and phone number of the nearest agent from the country's extension service (ANCAR for Senegal, DNA for Guinea, ANADER for Ivory Coast) if available
- If extension agent database is not available, provides the regional extension office number for the user's country
- Tracks how often escalation is triggered (metric for system quality improvement)

---

## Activity 5: Check Market Prices

*The user checks current crop prices in their region or nearby markets.*

### Walking Skeleton Task
User asks for the price of a crop, Agri'Gui AI returns the current price in the relevant market.

### MVP Stories

**Story 5.1 — Current Market Price Check** ✅ *Implemented*
> As a **farmer (Fatou) ready to sell**, I want to **ask "quel est le prix de la tomate aujourd'hui?" and get the current price in my nearest market** so I can **decide whether to sell now or wait.**

Acceptance Criteria:
- System recognizes price queries for major crops
- Returns the most recent available price for the user's nearest market
- Price is displayed in the user's country currency per kg (CFA for SN/CI, GNF for GN)
- Includes the market name and the date of the price data
- If no real-time data is available, provides the most recent known price with the date and a caveat
- Response includes comparative context where possible (e.g., "c'est en hausse de 10% par rapport à la semaine dernière")

**Story 5.2 — Multi-Market Price Comparison** ✅ *Implemented*
> As a **farmer deciding where to sell**, I want to **compare prices across 2-3 nearby markets** so I can **choose the most profitable destination.**

Acceptance Criteria:
- User can ask "comparez les prix du riz à Kaolack et Thiès"
- System returns a side-by-side comparison in a readable format
- Includes transport cost consideration if distance data is available
- Presents a recommendation: "le prix est meilleur à Thiès, mais Kaolack est plus proche"

---

### v1.1 Stories

**Story 5.3 — Price Alert Subscription** ✅ *Implemented*
> As a **farmer**, I want to **subscribe to price alerts for my crops** so I **know when prices hit a level worth selling at.**

Acceptance Criteria:
- User can set a target price (e.g., "préviens-moi quand le riz dépasse 350 CFA/kg")
- System checks prices daily and sends an alert when the target is reached
- Maximum 3 active price alerts per user
- User can cancel alerts at any time

**Story 5.4 — Price Trend Summary** ✅ *Implemented 2026-06-19*
> As a **cooperative leader (Fatou)**, I want to **see a 4-week price trend for key crops** so I can **advise my group on when to sell.**

Acceptance Criteria:
- System provides a text-based summary of price trends over the past 4 weeks
- Includes direction (rising/falling/stable), percentage change, and a simple recommendation
- Formatted for easy forwarding to a WhatsApp group

---

## Activity 6: Get Connected to Services

*The user is connected to input suppliers, buyers, or other agricultural services.*

### Walking Skeleton Task
After receiving advice, user taps a button to find the nearest input supplier.

### MVP Stories

**Story 6.1 — Nearest Input Supplier** ✅ *Implemented*
> As a **farmer who was just told to buy urea**, I want to **find the nearest shop that sells it** so I **can go buy it today.**

Acceptance Criteria:
- After any advice that recommends a specific input, system offers a "point de vente proche" button
- Tapping the button triggers a location request (if location not already stored)
- Returns the name, distance, and direction to the nearest known input supplier
- If supplier data is unavailable for the area, provides the nearest market town where inputs are typically available
- Database of input suppliers seeded manually for MVP (20-30 locations covering major agricultural zones)

**Story 6.2 — Input Supplier Product Availability (B2B Integration)** ✅ *Implemented*
> As a **farmer**, I want to **know if the recommended product is in stock at the nearest supplier** so I **don't make a wasted trip.**

Acceptance Criteria:
- For B2B partner suppliers (Ibrahima's network), real-time or weekly stock data is available
- System indicates "en stock" or "stock limité" or "rupture de stock"
- If out of stock, suggests the next nearest supplier or an alternative product
- Interaction is logged as a referral for the B2B partner

---

### v1.1 Stories

**Story 6.3 — AgriConnect Marketplace Link** ✅
> As a **farmer ready to sell**, I want to **see available buyers for my crop on AgriConnect** so I **can get a fair price instead of waiting for a middleman.**

Acceptance Criteria:
- After a fresh price check (≤ 30 days), system offers a "Voir les acheteurs" WhatsApp button linking to the AgriConnect marketplace page on our domain
- Marketplace page at `/marketplace?crop=X&region=Y` renders active buyers with price, contact button, and context (crop + region pre-filled)
- Empty-state page shown when no verified buyers exist for the region yet — avoids misleading farmers with fake contacts
- Farmer taps "Contacter" → redirected to WhatsApp (`wa.me/<buyer-e164>`) with a prefilled French introduction (no price, to avoid staleness)
- Contact clicks tracked in `AuditLog` (`marketplace.contact_click`) and `BuyerContact`, up to 20 a day; page views go to the server log only, so that public traffic does not keep the database awake — provides monetization signal for future buyer-side fees / listing fees
- No seed buyer data at launch: empty state ships first, real buyer onboarding is a follow-up initiative

**Story 6.4 — Credit and Microfinance Information** ✅ *Implemented*
> As a **farmer who needs to buy inputs but can't afford them upfront**, I want to **learn about available credit options** so I **can finance my inputs and repay after harvest.**

Acceptance Criteria:
- System provides general information about agricultural credit options in the user's region
- Mentions specific microfinance institutions operating in the area if data is available
- Includes a clear disclaimer: "Agri'Gui AI ne fournit pas de crédit et ne garantit pas l'approbation"
- Does not collect or transmit financial information

**Story 6.5 — Agricultural Insurance Information** ✅ *Implemented 2026-06-19*
> As a **farmer vulnerable to climate risks**, I want to **learn about index-based crop insurance options available in my country** so I can **protect my investment against drought, floods, or other losses.**

Acceptance Criteria:
- User can ask about insurance (e.g., "assurance récolte", "comment protéger mes cultures contre la sécheresse")
- System provides country-specific information about available index-based insurance programs (e.g., CNAAS for Senegal, programs in Guinea and Ivory Coast)
- Response explains how index-based insurance works in simple, farmer-friendly language
- Includes estimated premium ranges when data is available
- Provides contact information or enrollment steps for the relevant insurance provider
- Includes a clear disclaimer: "Agri'Gui AI fournit des informations générales et ne vend pas d'assurance"
- If no insurance program is known for the user's region, the system says so honestly rather than providing inaccurate information

---

## Activity 7: Come Back and Continue

*The user returns to Agri'Gui AI for ongoing assistance throughout the growing season.*

### Walking Skeleton Task
User returns days or weeks later and picks up where they left off.

### MVP Stories

**Story 7.1 — Simple Re-Engagement** ✅ *Implemented*
> As a **returning farmer**, I want to **just send a new question without any preamble** so I **can get help quickly without navigating menus again.**

Acceptance Criteria:
- Any message from a known user (completed onboarding) goes directly to the advisory flow
- No re-onboarding, no menu navigation required
- User's stored profile (region, crops) is applied automatically
- If more than 30 days since last interaction, a brief "bon retour" message is sent but does not block the response

**Story 7.2 — Conversation Reset** ✅ *Implemented*
> As a **user who wants to ask about a completely different topic**, I want to **easily switch context** so Agri'Gui AI **doesn't keep referring to my last conversation.**

Acceptance Criteria:
- User can type "nouveau sujet" or "autre question" to clear conversation context
- Alternatively, interactive button "🔄 Nouvelle question" is available after every response
- Stored profile (region, crops) persists even when conversation context resets

**Story 7.5 — Help Command** ✅ *Implemented*
> As a **user who is unsure what Agri'Gui AI can do**, I want to **type "aide" and receive a clear guide of available features and commands** so I can **discover all the ways the tool can help me.**

Acceptance Criteria:
- Typing "aide", "help", or "menu" triggers the help response
- Response lists all available features in a numbered, scannable format: farming advice, photo diagnosis, market prices, supplier lookup, profile management
- Each feature includes a short example of how to use it (e.g., "Envoyez une photo de vos feuilles malades pour un diagnostic")
- Lists available commands: "nouveau sujet", "changer mon profil", "prix du [culture]", "aide", "stop rappels"
- Response is concise (under 250 words) and formatted for WhatsApp readability
- Help is accessible at any point in the conversation, regardless of current state
- Help response does not reset conversation context

---

### v1.1 Stories

**Story 7.3 — Seasonal Summary**
> As a **farmer at the end of a growing season**, I want to **receive a summary of all the advice Agri'Gui AI gave me this season and what I should do differently next time** so I can **improve year over year.**

Acceptance Criteria:
- At the end of the main growing season (based on region and crops), system sends a summary
- Summary includes top issues identified, treatments recommended, and market prices achieved
- Includes 2-3 specific recommendations for the next season
- Formatted concisely (under 500 words)

**Story 7.4 — Feedback Loop** ✅ *Implemented*
> As a **farmer who followed Agri'Gui AI's advice**, I want to **report whether it worked** so **the system can improve.**

Acceptance Criteria:
- After a diagnosis + treatment recommendation, system follows up 7-14 days later
- Asks a simple question: "le traitement a fonctionné?" with [✅ Oui] [❌ Non] [🤷 Pas sûr] buttons
- Feedback stored for quality monitoring and prompt improvement
- Negative feedback triggers an offer to escalate to an extension agent

**Story 7.6 — User Data Deletion** ✅ *Implemented*
> As a **user who wants to stop using the service**, I want to **type "supprimer mon compte" and have all my personal data deleted** so I **maintain control over my information.**

Acceptance Criteria:
- Typing "supprimer mon compte" or "effacer mes données" triggers the deletion flow
- System sends a confirmation message with two buttons: [Oui, supprimer] and [Non, annuler]
- Upon confirmation, all user data is deleted: User record, UserCrop, Conversation, Message, and DiagnosisEvent
- AllowedPhone record is retained but marked as inactive so the number can be re-onboarded if the user returns
- System sends a final farewell message confirming data has been deleted
- Deletion is irreversible once confirmed — user is informed of this before confirming
- If user returns after deletion, they start fresh with onboarding

**Story 7.7 — Notification Preferences** ✅ *Implemented 2026-06-19*
> As a **farmer receiving proactive alerts**, I want to **manage my notification frequency, quiet hours, and topic preferences** so I **only receive messages that are useful to me at appropriate times.**

Acceptance Criteria:
- User can type "mes notifications" or "preferences" to access notification settings
- System presents current settings and options via interactive buttons
- Configurable settings: alert frequency (daily / weekly / off), quiet hours (e.g., no messages before 7h or after 20h), topic opt-in/out (weather, price alerts, calendar reminders, outbreak alerts)
- Changes are confirmed with a summary message (e.g., "Alertes prix: activées, Rappels calendrier: désactivés, Heures calmes: 20h-7h")
- Default settings for new users: all topics enabled, quiet hours 20h-7h
- Quiet hours are respected by all proactive messages (calendar reminders, price alerts, outbreak alerts)
- User can type "stop" to disable all proactive notifications at once

---

## Activity 8: B2B Partner Management (Ibrahima's Journey)

*The B2B client configures, monitors, and pays for their branded presence in Agri'Gui AI.*

### MVP Stories

**Story 8.1 — B2B Partner Onboarding** ✅ *Implemented*
> As an **input supplier (Ibrahima)**, I want to **register my company and product catalog with Agri'Gui AI** so **my products appear in relevant recommendations.**

Acceptance Criteria:
- Manual onboarding process (not self-serve in MVP)
- Partner provides: company name, product catalog, stockist locations, coverage region
- Products are integrated into the system prompt for relevant regions
- Partner receives a test phone number to verify how their products appear in recommendations
- Agreement on referral tracking methodology

**Story 8.2 — B2B Referral Tracking** ✅ *Implemented*
> As an **input supplier**, I want to **see a monthly report of how many farmers were directed to my stockists** so I can **measure the ROI of my investment.**

Acceptance Criteria:
- System logs every referral (when a user taps "point de vente proche" and a partner stockist is shown)
- Monthly report sent via email or WhatsApp to partner contact
- Report includes: total referrals, referrals by region, top products recommended, estimated conversion rate
- Data is anonymized — no individual farmer data shared with partner

---

### v1.1 Stories

**Story 8.3 — B2B Dashboard**
> As an **input supplier**, I want **a simple web dashboard showing real-time referral data and regional crop issue trends** so I can **plan my stock and field agent deployment.**

Acceptance Criteria:
- Simple web dashboard (accessible from mobile browser)
- Shows referral count (daily/weekly/monthly), breakdown by region and product
- Shows anonymized and aggregated crop issue trends in partner's coverage area
- Login protected by password

**Story 8.4 — Extension Agent Dashboard**
> As an **extension agent (Aminata)**, I want to **see a simple view of the farmers I referred, their crops, and the most common issues in my zone** so I can **plan my field visits more effectively and follow up on problem areas.**

Acceptance Criteria:
- Extension agents with the `agent` role can access a dedicated view at `/admin/agent`
- Dashboard shows: total referred farmers, list of referred farmers (name/phone, region, crops), and top 5 crop issues reported in the agent's zone over the past 30 days
- Data is scoped to the agent's referral link — agents only see farmers they referred
- Common issues are aggregated from DiagnosisEvent data and anonymized (no individual farmer names on issue reports)
- Agent can tap a farmer to see their last interaction date and onboarding status
- Dashboard is mobile-optimized (agents typically use smartphones in the field)
- Login uses the agent's phone number and a simple PIN code
- Data refreshes on each page load (no real-time updates needed)

---

## Activity 9: Access Control & Administration

*The admin controls which phone numbers can use the bot and manages access via a web dashboard.*

### MVP Stories

**Story 9.1 — Phone Number Authorization** ✅ *Implemented*
> As an **admin**, I want to **control which phone numbers can use the bot** so **only approved customers consume AI resources.**

Acceptance Criteria:
- Database-backed allowlist (`AllowedPhone` table) stores authorized phone numbers
- Webhook checks authorization before creating user records or calling Claude API
- Admin can add, list, and deactivate phone numbers via API endpoints
- Phone numbers are normalized (stripped of `+` and spaces) to prevent mismatches
- Previously deactivated numbers can be reactivated

**Story 9.2 — Admin Dashboard** ✅ *Implemented*
> As an **admin**, I want to **manage authorized numbers via a web dashboard** so I **don't need to use curl commands.**

Acceptance Criteria:
- Web dashboard accessible at `/admin/dashboard`
- Login screen with API key authentication (stored in sessionStorage)
- Table view showing all authorized numbers with phone, note, status, and date
- Add number form with phone number and optional note
- Toggle active/deactivate per number
- Filter by status (all/active/inactive)
- Responsive design matching site branding (DM Serif Display + Libre Franklin, green palette)

**Story 9.3 — Unauthorized User Rejection** ✅ *Implemented*
> As an **unauthorized user**, I want to **receive a polite message explaining the service is restricted** so I **know how to request access.**

Acceptance Criteria:
- Unauthorized users receive a French rejection message via WhatsApp
- No User record is created and no Claude API call is made
- The rejection message explains the service is reserved for authorized users
- Message includes guidance on how to request access

**Story 9.14 — Graceful API Failure** ✅ *Implemented*
> As a **user sending a message when a backend service is down**, I want to **receive a friendly error message instead of silence** so I **know the system received my message and will try again later.**

Acceptance Criteria:
- When the Claude API is unreachable or returns a 5xx error, the user receives a French message: "Désolé, notre service rencontre un problème temporaire. Veuillez réessayer dans quelques minutes."
- When the WhatsApp API fails to send a response, the system retries up to 2 times with exponential backoff before giving up
- If all retries fail, the error is logged with the original message content so it can be replayed later
- Timeout threshold: if Claude API does not respond within 30 seconds, the user receives the temporary error message
- System does not crash or leave the user in a broken conversation state after an API failure
- After a failure, the user's next message is processed normally without requiring any special action
- Error rate is tracked and an alert is triggered if failures exceed 10% of requests over a 5-minute window

**Story 9.15 — Access Request Onboarding Flow** ✅ *Implemented*
> As an **unauthorized user**, I want to **complete a guided access request via WhatsApp** so **an admin can review my profile and approve my access.**

Acceptance Criteria:
- Unauthorized user's first message triggers a multi-step access request flow via WhatsApp
- Flow collects: name, country, region, crops, and role (farmer/supplier/agent)
- Each step uses interactive buttons or free-text input as appropriate
- Completed request is stored in the `AccessRequest` table with state `PENDING`
- User receives a confirmation message that their request is under review
- Admin can see the request in the dashboard and approve or deny it
- On approval, user receives a WhatsApp notification and can begin onboarding
- On denial, user receives a WhatsApp message with optional reason
- Duplicate requests from the same phone number are prevented

---

### v1.1 Stories

**Story 9.4 — Dashboard Search & Country Filters** ✅ *Implemented*
> As an **admin managing farmers across 3 countries**, I want to **search phone numbers by text and filter by country** so I can **quickly find specific users or see country-level breakdowns.**

Acceptance Criteria:
- Text search input above the phone table filters by phone number or note
- Country filter buttons (🇸🇳 SN / 🇬🇳 GN / 🇨🇮 CI / Tous) auto-detect country from phone prefix
- Country flag badges displayed next to each phone number in the table
- Search is instant (client-side filtering on loaded data)
- Filters combine (e.g., country=GN + status=active)

**Story 9.5 — Dashboard User Detail View** ✅ *Implemented*
> As an **admin**, I want to **click a phone number to see the user's full profile** so I can **understand their onboarding state, crops, region, and message activity.**

Acceptance Criteria:
- Clicking a phone number row expands or navigates to a detail view
- Shows: onboarding state, country, region, crops, role, last active date, total messages
- Shows conversation excerpt (last 5 messages)
- Admin can edit the user's note from this view
- Works on mobile (bottom sheet or full-page view)

**Story 9.6 — Access Request Denial Reason** ✅ *Implemented*
> As an **admin denying an access request**, I want to **provide a reason for denial** so the **user receives a meaningful explanation and I maintain an audit trail.**

Acceptance Criteria:
- Clicking "Refuser" opens a modal/prompt for an optional denial reason
- Reason stored in `AccessRequest.adminNote`
- Denial reason sent to the user in the WhatsApp rejection message
- Reason visible in the detail row of the request table

**Story 9.7 — Dashboard Animated Stats & Visual Polish** ✅ *Implemented*
> As an **admin**, I want **stat cards with count-up animations, color accents, and staggered load reveals** so the **dashboard feels polished and professional.**

Acceptance Criteria:
- Stat card numbers animate from 0 to value on load (count-up effect)
- Each stat card has a color-coded left border (green=active, amber=pending, grey=inactive)
- Table rows stagger fade-in when data loads
- Relative dates shown in table ("il y a 2 jours") with full date on hover tooltip

**Story 9.8 — Remember Admin Session** ✅ *Implemented*
> As an **admin**, I want a **"Se souvenir de moi" checkbox on the login screen** so I **don't have to re-enter my API key every time I close the browser.**

Acceptance Criteria:
- Checkbox on login form: "Se souvenir de moi"
- If checked, API key stored in `localStorage` (persists across sessions)
- If unchecked, API key stored in `sessionStorage` (current behavior)
- Session expiry notification toast if API returns 401 mid-session

**Story 9.16 — Access Request CRUD** ✅ *Implemented*
> As an **admin**, I want to **create, edit, and delete access requests from the dashboard** so I can **manage requests manually when needed.**

Acceptance Criteria:
- Admin can create a new access request by entering a phone number and optional name
- Phone number is validated (9-15 digits, no duplicates for non-terminal requests)
- Admin can edit request fields: name, region, crops, role, country, admin note
- Admin can delete a request with a confirmation dialog
- Approve sends a WhatsApp notification to the user
- Deny opens a modal for an optional reason, sent via WhatsApp to the user
- Double-click protection prevents duplicate approvals
- All actions update the table and stats in real-time

---

### v2.0 Stories

**Story 9.9 — Dashboard Analytics & Data Visualization**
> As an **admin**, I want to **see user growth charts, onboarding completion rates, and users-by-country breakdowns** so I can **track adoption and make data-driven decisions.**

Acceptance Criteria:
- Users-by-country pie or donut chart (inline SVG, no external lib)
- New users per week bar chart (last 8 weeks)
- Onboarding completion rate metric (users ACTIVE / users total)
- Messages per day trend line (last 30 days)
- All charts render in the dashboard without external dependencies

**Story 9.10 — Activity Log & Audit Trail** ✅ *Implemented*
> As an **admin**, I want to **see a chronological log of admin actions** so I can **track what was done, by whom, and when.**

Acceptance Criteria:
- New "Activité" tab in the dashboard
- Logs: phone added/deactivated/reactivated, request approved/denied, with timestamps
- Log entries show action type, target phone number, and admin note
- Filterable by action type and date range
- Last 100 actions displayed with pagination

**Story 9.11 — CSV Export**
> As an **admin**, I want to **export the phone list and access requests as CSV files** so I can **analyze data in Excel or share reports.**

Acceptance Criteria:
- "Exporter CSV" button on both phone and access request tables
- Export respects current filters (e.g., only active phones, only pending requests)
- CSV includes all visible columns plus full date timestamps
- Download triggers immediately (client-side generation)

**Story 9.12 — Mobile-Optimized Card Layout**
> As an **admin using a phone**, I want **tables to render as stacked cards on small screens** so I can **manage users comfortably from my mobile.**

Acceptance Criteria:
- Below 640px, phone table rows render as cards with phone, status badge, note, and action buttons
- Access request cards show name, phone, status, and approve/deny buttons
- Swipe left on a card reveals deactivate action
- Floating "+" button for adding a phone replaces the inline form on mobile

**Story 9.13 — Admin User Reset / Re-onboarding** ✅ *Implemented*
> As an **admin**, I want to **reset a user back to onboarding or fully delete their data from the dashboard** so I can **support testing, re-configuration, and users who need a fresh start.**

Acceptance Criteria:
- "Réinitialiser" button visible in the user detail panel on the admin dashboard
- Clicking the button opens a confirmation modal with a destructive-action warning explaining what will be deleted
- Modal offers two reset modes: **soft reset** (delete User, UserCrop, Conversation, Message, and DiagnosisEvent records but keep AllowedPhone entry so the number remains authorized) and **full reset** (also remove AllowedPhone and AccessRequest records, requiring re-authorization)
- Soft reset sets the user back to the beginning of the onboarding flow (NEW state) on their next message
- Full reset means the phone number is no longer authorized and must be re-added before the user can interact
- Cascading deletion correctly removes all dependent records: User, UserCrop, Conversation, Message, and DiagnosisEvent
- Success toast notification displayed after reset completes (e.g., "Utilisateur +224 6XX réinitialisé avec succès")
- Audit trail entry logged for every reset action, recording: admin identifier, target phone number, reset mode chosen, and timestamp
- Audit trail entries are visible in the Activity Log (Story 9.10)

`Priority: Should Have` · `Complexity: Medium` · `Persona: Admin`

---

## Activity 10: Weather & Climate

*The user checks weather forecasts and receives severe weather alerts relevant to farming decisions.*

### Walking Skeleton Task
User asks for the weather forecast and receives a 3-5 day outlook with agricultural implications for their region.

### v1.1 Stories

**Story 10.1 — Weather Forecast** ✅ *Implemented*
> As a **farmer planning field work for the week**, I want to **ask for the weather forecast in my region** so I can **decide when to plant, spray, or harvest based on expected rainfall and temperature.**

Acceptance Criteria:
- User can ask about weather (e.g., "quel temps fait-il cette semaine?", "meteo", "va-t-il pleuvoir?")
- System returns a 3-5 day forecast for the user's stored region
- Forecast includes: rainfall probability, temperature range, and wind conditions
- Each day's forecast includes an agricultural implication (e.g., "bon jour pour semer", "evitez de pulveriser — pluie attendue", "conditions de sechage favorables")
- Forecast data sourced from a weather API (Open-Meteo or similar free service)
- If weather API is unavailable, system responds honestly: "les données météo ne sont pas disponibles actuellement"
- Response formatted as a concise, scannable list (one line per day)

**Story 10.2 — Severe Weather Alert** ✅ *Implemented*
> As a **farmer in a region threatened by extreme weather**, I want to **receive a proactive alert about floods, drought, locust swarms, or extreme heat** so I can **take protective measures before damage occurs.**

Acceptance Criteria:
- System monitors weather data for severe conditions affecting active users' regions
- Alerts are sent proactively via WhatsApp when thresholds are exceeded (e.g., >80mm rainfall in 24h, >42C heat, drought index triggers)
- Alert message includes: the threat type, expected timing, affected area, and specific protective actions the farmer should take
- Protective actions are crop-specific when the user's profile includes crop data (e.g., "protégez vos plants de tomates en couvrant les planches" vs. generic advice)
- Alerts respect the user's notification preferences and quiet hours (Story 7.7)
- Each severe weather event triggers at most one alert per user (no duplicate messages)
- Complies with WhatsApp Business messaging policies for business-initiated messages
- Locust swarm alerts are integrated with FAO DLIS data when available for the Sahel region

---

## Activity 11: Advanced Farming Tools (v2.0)

*Advanced features for experienced users, cooperatives, and new domains.*

### v2.0 Stories

**Story 11.1 — Premium Tier with Mobile Money Billing**
> As a **power user who relies on Agri'Gui AI daily**, I want to **upgrade to a premium tier with unlimited queries and priority support, paid via Orange Money or Wave** so I can **access more features without worrying about usage limits.**

Acceptance Criteria:
- Free tier limits: 10 advisory queries per day, 3 photo analyses per day
- Premium tier: unlimited queries, priority response queue, extended conversation history (30 days), premium badge in admin dashboard
- Monthly subscription price: 1 000 CFA/month (Senegal/Ivory Coast), 10 000 GNF/month (Guinea)
- Payment via Mobile Money (Orange Money, Wave, MTN Mobile Money) through a payment gateway integration
- User types "premium" or taps a button to start the subscription flow
- System sends a payment link or USSD prompt via WhatsApp
- Subscription status stored in user profile and checked before applying limits
- Users can cancel anytime by typing "annuler abonnement"
- Grace period of 3 days after payment failure before downgrading to free tier
- Revenue tracked per country for financial reporting

**Story 11.2 — Health Domain Launch**
> As a **rural community member with limited access to healthcare**, I want to **ask basic health questions and receive triage guidance** so I can **know when to seek medical attention and where to find the nearest health facility.**

Acceptance Criteria:
- New domain option on welcome screen: [Santé] alongside [Agriculture]
- Health advisory powered by Claude with a health-specific system prompt emphasizing safety and triage
- System provides general health information only — never diagnoses or prescribes medication
- Every response includes a prominent disclaimer: "Ceci n'est pas un avis médical. Consultez un professionnel de santé."
- For any potentially serious symptoms (chest pain, high fever in children, bleeding), system immediately recommends seeking emergency care and provides the nearest health facility contact
- Health facility database seeded for major towns (hospital name, phone, distance)
- Health domain is clearly separated from agriculture in conversation context
- Complies with local health information regulations

**Story 11.3 — Wolof Text Support**
> As a **farmer who reads and writes in Wolof**, I want to **type my questions in Wolof and receive responses in Wolof** so I can **use the tool more comfortably without needing French literacy.**

Acceptance Criteria:
- System detects Wolof text input (based on common Wolof words and patterns)
- Wolof text is translated to French internally for Claude processing
- Response is translated from French back to Wolof before sending
- Translation quality is validated by native Wolof speakers before launch
- User can switch between French and Wolof at any time by typing "wolof" or "français"
- Language preference stored in user profile
- Wolof responses use standard Latin-script Wolof orthography
- Fallback: if translation confidence is low, response is sent in both Wolof and French

**Story 11.4 — Data Insights Reports (B2B)**
> As a **B2B client (input supplier, NGO, or government agency)**, I want to **receive monthly data insights reports showing crop disease trends, input demand patterns, and regional agricultural health indicators** so I can **make informed decisions about resource allocation and product distribution.**

Acceptance Criteria:
- Monthly PDF or structured WhatsApp report generated automatically
- Report includes: top 10 crop diseases by region, input product demand trends, seasonal activity patterns, and farmer adoption metrics
- All data is anonymized and aggregated — no individual farmer data is identifiable
- Reports are segmented by country and region
- B2B clients can request custom report parameters (specific crops, regions, time periods)
- Report delivery via email (PDF attachment) or WhatsApp (structured text summary with link to full report)
- Minimum 50 data points per region required before including in reports (to prevent re-identification)
- Pricing: included in B2B partnership tier or available as a standalone data subscription

**Story 11.5 — Farm Journal and Yield Tracking**
> As a **farmer who wants to improve season over season**, I want to **log my harvests, inputs used, costs, and outcomes** so I can **track what works and make better decisions next year.**

Acceptance Criteria:
- User can type "journal" or "noter ma récolte" to enter the farm journal flow
- System prompts for: crop harvested, quantity (kg), area (hectares or local unit), inputs used, total cost, and any notes
- Data is stored per crop per season in the user's profile
- User can type "mon historique" to see a summary of past seasons
- Summary includes: yield per hectare, input cost per hectare, and comparison with previous season if available
- System provides a simple recommendation based on trends (e.g., "votre rendement en riz a augmenté de 15% cette saison — continuez avec la même variété")
- Data can be shared with extension agents if the user grants permission
- Export available as a text summary the user can forward via WhatsApp

**Story 11.6 — Livestock Health Advice**
> As a **farmer who raises livestock alongside crops**, I want to **ask about animal health, feeding, and veterinary issues** so I can **keep my animals healthy without waiting for a veterinarian.**

Acceptance Criteria:
- System recognizes livestock queries (e.g., "ma chevre ne mange plus", "vaccination poulets", "alimentation vache laitiere")
- Claude processes livestock questions with a veterinary-aware system prompt
- Covers common livestock in West Africa: cattle, goats, sheep, poultry, pigs
- Response includes: probable cause, recommended treatment or management change, and when to seek a veterinarian
- Photo analysis supported for visible symptoms (skin diseases, injuries, body condition)
- Always includes a disclaimer: "Pour les cas graves, consultez un vétérinaire"
- Provides nearest veterinary service contact when available in the database
- Livestock questions do not interfere with the user's crop advisory context

**Story 11.7 — Cooperative Member Management**
> As a **cooperative leader managing a group of farmers**, I want to **add and remove members, share advice with the group, and see aggregated data for my cooperative** so I can **coordinate our collective farming activities more effectively.**

Acceptance Criteria:
- Cooperative leader registers as role `cooperative_leader` during onboarding or via profile update
- Leader can add members by phone number (members must have existing Agri'Gui AI accounts)
- Maximum 50 members per cooperative in v2.0
- Leader can send a message to all members via Agri'Gui AI (e.g., "envoyer au groupe: reunion demain a 10h au marche")
- Leader sees an aggregated view: total members, crops grown across the cooperative, common issues reported
- Members can opt out of cooperative messages at any time
- Leader can remove members from the cooperative
- Cooperative data is used to generate group-level insights (e.g., "60% de vos membres cultivent du riz cette saison")
- Does not replace WhatsApp groups — serves as a structured data layer on top

---

## Release Plan Summary

### MVP (Weeks 1-10) — Validate Core Value

| # | Story | Persona | Priority | Status |
|---|-------|---------|----------|--------|
| 1.1 | QR Code Discovery | Moussa | Must Have | ✅ |
| 1.2 | Direct Link Sharing | Moussa, Fatou | Must Have | ✅ |
| 1.3 | Radio-Driven Discovery | Moussa | Must Have | ✅ |
| 1.6 | Landing Page | All | Must Have | ✅ |
| 2.0 | Country Detection | All | Must Have | ✅ |
| 2.1 | Welcome Message + Domain Selection | All | Must Have | ✅ |
| 2.2 | Location Collection | All | Must Have | ✅ |
| 2.3 | Crop Selection | Moussa, Fatou | Must Have | ✅ |
| 2.6 | Demo Mode | All | Should Have | ✅ |
| 3.1 | General Farming Question | Moussa, Fatou | Must Have | ✅ |
| 3.2 | Planting Advice | Moussa | Must Have | ✅ |
| 3.3 | Pest/Disease Advice (Text) | Moussa, Fatou | Must Have | ✅ |
| 3.4 | Fertilizer/Input Advice | Moussa | Must Have | ✅ |
| 3.7 | Voice Note Question (French) | Moussa | Must Have | ✅ |
| 4.1 | Photo Disease Identification | Moussa, Aminata | Must Have | ✅ |
| 4.2 | Photo + Context Enhancement | Moussa | Should Have | ✅ |
| 4.3 | Multiple Photo Comparison | Aminata | Nice to Have | ✅ |
| 5.1 | Current Market Price Check | Fatou, Moussa | Must Have | ✅ |
| 5.2 | Multi-Market Comparison | Fatou | Should Have | ✅ |
| 6.1 | Nearest Input Supplier | Moussa | Must Have | ✅ |
| 6.2 | Supplier Stock Availability (B2B) | Moussa, Ibrahima | Should Have | ✅ |
| 7.1 | Simple Re-Engagement | All | Must Have | ✅ |
| 7.2 | Conversation Reset | All | Must Have | ✅ |
| 7.5 | Help Command | All | Must Have | ✅ |
| 8.1 | B2B Partner Onboarding | Ibrahima | Must Have | ✅ |
| 8.2 | B2B Referral Tracking | Ibrahima | Must Have | ✅ |
| 9.1 | Phone Number Authorization | Admin | Must Have | ✅ |
| 9.2 | Admin Dashboard | Admin | Must Have | ✅ |
| 9.3 | Unauthorized User Rejection | Unauthorized user | Must Have | ✅ |
| 9.14 | Graceful API Failure | All | Must Have | ✅ |
| 9.15 | Access Request Onboarding Flow | Unauthorized user | Must Have | ✅ |

**MVP Totals: 31 stories — 24 Must Have, 5 Should Have, 2 Nice to Have (31 ✅)**

---

### v1.1 (Months 3-4) — Retention + Revenue Growth

| # | Story | Persona | Priority | Status |
|---|-------|---------|----------|--------|
| 1.4 | Group Chat Introduction | Fatou | Must Have | ✅ |
| 1.5 | Extension Agent Referral | Aminata | Should Have | ✅ |
| 2.4 | Returning User Recognition | All | Must Have | ✅ |
| 2.5 | Multi-User Same Phone | Moussa | Should Have | ✅ |
| 3.5 | Contextual Follow-Up | All | Must Have | ✅ |
| 3.6 | Seasonal Crop Calendar Reminder | Moussa, Fatou | Must Have | ✅ |
| 3.9 | Post-Harvest Storage Advice | Moussa, Fatou | Should Have | |
| 4.4 | Disease Outbreak Alert | All farmers | Should Have | |
| 4.5 | Connect to Extension Agent | Moussa, Aminata | Must Have | ✅ |
| 5.3 | Price Alert Subscription | Fatou | Must Have | ✅ |
| 5.4 | Price Trend Summary | Fatou | Should Have | ✅ |
| 6.3 | AgriConnect Marketplace Link | Fatou, Moussa | Must Have | ✅ |
| 6.4 | Credit/Microfinance Info | Moussa | Should Have | ✅ |
| 6.5 | Agricultural Insurance Info | Moussa | Nice to Have | ✅ |
| 7.3 | Seasonal Summary | All farmers | Nice to Have | |
| 7.4 | Feedback Loop | All farmers | Must Have | ✅ |
| 7.6 | User Data Deletion | All | Must Have | ✅ |
| 7.7 | Notification Preferences | All | Should Have | ✅ |
| 8.3 | B2B Dashboard | Ibrahima | Should Have | |
| 8.4 | Extension Agent Dashboard | Aminata | Should Have | |
| 9.4 | Dashboard Search & Country Filters | Admin | Must Have | ✅ |
| 9.5 | Dashboard User Detail View | Admin | Should Have | ✅ |
| 9.6 | Access Request Denial Reason | Admin | Must Have | ✅ |
| 9.7 | Dashboard Animated Stats & Visual Polish | Admin | Nice to Have | ✅ |
| 9.8 | Remember Admin Session | Admin | Should Have | ✅ |
| 9.16 | Access Request CRUD | Admin | Should Have | ✅ |
| 10.1 | Weather Forecast | Moussa, Fatou | Must Have | ✅ |
| 10.2 | Severe Weather Alert | All farmers | Should Have | ✅ |

**v1.1 Totals: 28 stories — 23 ✅ shipped, 5 remaining (all Should/Nice to Have): 3.9, 4.4, 7.3, 8.3, 8.4**

---

### v2.0 (Months 5-8) — Scale + New Capabilities

| # | Story | Persona | Priority | Status |
|---|-------|---------|----------|--------|
| 3.8 | Voice Note in Local Language (Wolof) | Moussa | Must Have | |
| 9.9 | Dashboard Analytics & Data Visualization | Admin | Must Have | |
| 9.10 | Activity Log & Audit Trail | Admin | Should Have | ✅ |
| 9.11 | CSV Export | Admin | Should Have | |
| 9.12 | Mobile-Optimized Card Layout | Admin | Nice to Have | |
| 9.13 | Admin User Reset / Re-onboarding | Admin | Should Have | ✅ |
| 11.1 | Premium Tier + Mobile Money Billing | All | Must Have | |
| 11.2 | Health Domain Launch | New persona | Must Have | |
| 11.3 | Wolof Text Support | Moussa | Should Have | |
| 11.4 | Data Insights Reports (B2B) | Ibrahima + new clients | Should Have | |
| 11.5 | Farm Journal and Yield Tracking | Moussa, Fatou | Should Have | |
| 11.6 | Livestock Health Advice | Moussa | Should Have | |
| 11.7 | Cooperative Member Management | Fatou | Should Have | |

**v2.0 Totals: 13 stories — 2 ✅ shipped (9.10, 9.13), 11 remaining (3.8, 9.9, 9.11, 9.12, 11.1–11.7)**

---

## Dependency Map

```
Stories with technical dependencies:

5.1 Market Price Check ──depends on──▶ Market price data source integration
6.1 Nearest Input Supplier ──depends on──▶ Supplier location database (manual seed)
6.2 Stock Availability ──depends on──▶ B2B partner API or data sharing agreement
4.1 Photo Identification ──depends on──▶ Claude Haiku vision + agriculture system prompt
3.6 Crop Calendar Reminders ──depends on──▶ WhatsApp Business API template message approval
5.3 Price Alerts ──depends on──▶ Daily price data feed + WhatsApp template messages
6.3 AgriConnect Link ──depends on──▶ AgriConnect deep-link API
3.7 Voice Note (French) ──depends on──▶ ASR pipeline (Whisper integration)
3.8 Voice Note (Wolof) ──depends on──▶ ASR + Translation + TTS pipeline
10.1 Weather Forecast ──depends on──▶ Weather API integration (Open-Meteo or similar)
10.2 Severe Weather Alert ──depends on──▶ Weather API + WhatsApp template messages + FAO DLIS (locust)
6.5 Agricultural Insurance ──depends on──▶ Insurance provider data (CNAAS for Senegal)
11.1 Premium Tier ──depends on──▶ Mobile Money payment gateway (Orange Money, Wave, MTN)
11.2 Health Domain ──depends on──▶ Health-specific system prompt + health facility database
11.3 Wolof Text ──depends on──▶ Wolof-French translation model
11.5 Farm Journal ──depends on──▶ Prisma schema extension (harvest/input log tables)
11.6 Livestock Health ──depends on──▶ Veterinary system prompt + vet service database
11.7 Cooperative Management ──depends on──▶ Prisma schema extension (cooperative/member tables)
8.4 Extension Agent Dashboard ──depends on──▶ Agent referral tracking (Story 1.5) + DiagnosisEvent data
7.5 Help Command ──depends on──▶ None (self-contained)
9.14 Graceful API Failure ──depends on──▶ None (infrastructure hardening)
9.15 Access Request Flow ──depends on──▶ 9.1 Phone Number Authorization
9.16 Access Request CRUD ──depends on──▶ 9.15 Access Request Flow + 9.2 Admin Dashboard
```

---

## Key Metrics by Activity

| Activity | Primary Metric | Target (MVP) |
|----------|---------------|-------------|
| Discover & Connect | New users/week | 100+ by week 8 |
| Onboard & Set Up | Onboarding completion rate | >70% |
| Ask for Advice | Queries/user/week | 3-5 |
| Identify Crop Issues | Photo queries/week | 20% of all queries |
| Check Market Prices | Price checks/week | 30% of all queries |
| Get Connected to Services | Referral click-through rate | >15% of recommendations |
| Come Back | Week-over-week retention | >40% |
| B2B Partner | Referrals/partner/month | 200+ by month 3 |
| Weather & Climate | Forecast queries/week | 10% of all queries |
| Advanced Tools (v2.0) | Premium conversion rate | >5% of active users |

---

*These user stories are designed to be broken into implementation tasks during sprint planning. Each story should be estimated independently and can be further decomposed as needed.*
