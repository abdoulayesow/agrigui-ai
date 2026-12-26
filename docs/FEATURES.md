# Agri'Gui AI — Features Overview

Agri'Gui AI is a WhatsApp-based AI agricultural advisor built for smallholder farmers in Senegal, Guinea and Ivory Coast. Farmers interact entirely through WhatsApp — there is no web app or mobile app to install. They send text messages, photos, or tap interactive buttons, and receive personalized agricultural guidance in French.

---

## Core Features

### 1. Access and onboarding

Access is by approval. A number that is not on the allow-list is taken through a short access request (name, region, crops, role), and an administrator approves or denies it (`src/services/access-request.ts`). When the request already holds a known region and crops and is approved with the WhatsApp button, the profile is ready at once. Otherwise the user is asked for what is missing:

1. **Region** — Pick a zone, then a region from a list, or type a region name (a village can follow a comma)
2. **Crops** — Type crops separated by commas (the system suggests common crops for the region)

After onboarding, the user's profile (region + crops) is stored and applied to every future interaction. Returning users skip onboarding entirely.

**Example interaction:**
> **Agri'Gui AI:** Pour des conseils adaptés à votre zone, choisissez votre zone géographique.
> *[list of zones, then the regions in the chosen zone]*
>
> **User:** *selects Kaolack*
>
> **Agri'Gui AI:** Région enregistrée : Kaolack. Quelles cultures cultivez-vous ? Cultures courantes à Kaolack : arachide, mil, niébé, pastèque. Tapez vos cultures séparées par des virgules.
>
> **User:** arachide, mil
>
> **Agri'Gui AI:** Profil enregistré. Vous pouvez maintenant me poser vos questions agricoles !

---

### 2. Agricultural Advisory

Users type farming questions in French and receive expert advice from Claude AI, personalized to their region, crops, and the current agricultural season.

The system maintains conversation context (last 5 messages) so users can ask follow-up questions naturally.

**Example interaction:**
> **User:** Comment traiter les pucerons sur mes plants de tomate ?
>
> **Agri'Gui AI:** *Provides specific treatment recommendations with product names, dosages, and application timing tailored to the user's region and season.*

**How it works:** Each question is processed by Claude (Sonnet by default, set in `src/lib/config.ts`) with a system prompt that includes the user's region, crops, current season (e.g., "Contre-saison — Cultures irriguées, maraîchage"), and context for the user's country.

---

### 3. Photo Disease Diagnosis

Users send a photo of a sick or damaged crop and receive a diagnosis with treatment recommendations.

**Example interaction:**
> **User:** *sends a photo of yellowing rice leaves with caption "feuilles jaunes sur mon riz"*
>
> **Agri'Gui AI:** *Identifies the most likely disease/deficiency (1-2 possibilities), provides treatment with specific products and dosages, and indicates confidence level. Suggests consulting an ANCAR agent for serious cases.*

**How it works:** The photo is analyzed in two passes by Claude's vision capability: the first identifies the plant, the second diagnoses it with a phytosanitary prompt. The system uses the user's profile and seasonal context to improve accuracy. Blurry or low-quality photos trigger a request for a clearer image with guidance.

---

### 4. Market Prices

Users check recorded crop prices in their region. Prices are entered by hand through the admin API; there is no live feed, and a price older than 30 days is shown with a warning. Supports single-region lookup and multi-market comparison.

**Example interactions:**

Single price check:
> **User:** prix du riz
>
> **Agri'Gui AI:** Riz — Saint-Louis
> Prix : 375 CFA/kg
> Date : 15 février 2026
> Source : Données de référence

Multi-market comparison:
> **User:** comparez les prix de la tomate Dakar vs Thiès
>
> **Agri'Gui AI:** Comparaison des prix — Tomate
>
> Dakar : 350 CFA/kg
> Thiès : 300 CFA/kg
>
> Meilleur prix : Thiès (300 CFA/kg)
> Écart : 50 CFA/kg

**How it works:** The system detects price wording (prix, coûte, tarif, "combien le kilo") and crop/region names in the message. Prices are stored per crop per region in the database.

---

### 5. Supplier Lookup

Users find input suppliers (seeds, fertilizers, pesticides) near them.

**Example interaction:**
> **User:** fournisseur engrais Kaolack
>
> **Agri'Gui AI:** Fournisseurs d'intrants — Kaolack
>
> 1. Saloum Intrants
>    Tel : +221 00 123 45 06
>    Produits : semences arachide, engrais, pesticides
>
> 2. Agro-Services Kaolack
>    Tel : +221 00 123 45 07
>    Produits : semences mil, engrais NPK, fongicides
>
> Contactez-les directement par WhatsApp ou téléphone.

**How it works:** The system detects buying words (fournisseur, acheter, où trouver, boutique, vendeur, "je cherche de l'engrais"); a product name alone is treated as a farming question. It filters by region and product type. Each supplier lookup is tracked as a referral for B2B analytics.

---

### 6. Conversation Reset

Users can clear conversation context and start fresh without losing their profile.

**Trigger keywords:** "nouveau sujet", "nouvelle question", "autre question", "réinitialiser", "recommencer", "reset"

> **User:** nouveau sujet
>
> **Agri'Gui AI:** Conversation réinitialisée. Posez votre nouvelle question !

---

## B2B Capabilities

Agri'Gui AI includes admin endpoints for B2B partner (input supplier) management:

- **Partner Registration** — Register an input supplier as a B2B partner via API
- **Referral Reports** — Query referral data by supplier with date filtering, including total referrals, unique users, and crop breakdown

These endpoints are protected by API key authentication (`x-api-key` header).

---

## Coverage

### Regions

Senegal (14 regions), Ivory Coast (20 regions) and Guinea (33 prefectures) are configured in `src/lib/country-config/`. The Senegal regions are: Dakar, Diourbel, Fatick, Kaffrine, Kaolack, Kedougou, Kolda, Louga, Matam, Saint-Louis, Sedhiou, Tambacounda, Thies, Ziguinchor.

### Crops

The seed loads 32 crops. The original 21, across 6 categories, were: cereals (riz, mil, mais, sorgho, fonio), oilseeds (arachide, palmier a huile), legumes (niebe), vegetables (tomate, oignon, piment, gombo, laitue, chou, patate douce), fruits (anacarde, mangue, pasteque), and cash crops (coton, canne a sucre, gomme arabique).

### Language

- **Current:** French (all interactions)
- **Planned (v2.0):** Wolof support (voice + text)

---

## Seed Data

`prisma/seed.ts` loads sample data for development. The suppliers and prices are invented.

- **3 countries, 67 regions** — Senegal (14), Ivory Coast (20), Guinea (33)
- **32 crops** — Mapped to regions with seasonal relevance
- **47 input suppliers** — Invented names and phone numbers
- **334 market prices** — Invented, for each crop in each region where it is grown
