# WhatsApp Smoke Test — post-deploy (Sonnet 5.5 + inbound hardening)

Manual end-to-end check after two changes: **A** (Claude Sonnet 5.5, SDK 0.132, refusal handling) and **B** (inbound sanitization, duplicate deliveries, ignored message types, price-alert parser fix). About 15 minutes.

**Bot number:** +224 623 09 86 76.

**Use a test profile that has finished onboarding** (state ACTIVE, with a region and crops). Prices are shown in that profile's currency: GNF for Guinea, CFA for Senegal and Ivory Coast.

**Getting the images onto your phone:** the photos are in [`images/`](images/). Send them to yourself first (WhatsApp "Message yourself", email or Drive), save them to the gallery, then attach them from the bot chat. Forwarding a photo from another chat also works.

**How to record results:** for each test, fill in the results table at the bottom: ✅ pass, ❌ fail (paste the reply), ⚠️ odd. Note the **response time** for the AI tests. The target is under 10 s. The very first message may take longer while the server wakes up (free plan).

> **If test A1 or A3 returns an error message** ("Une erreur est survenue", "Le service IA est temporairement indisponible") instead of advice, stop and roll back without a redeploy. On Render, in the `agrigui-ai` env vars, set `CLAUDE_MODEL_ADVISORY`, `CLAUDE_MODEL_IDENTIFY` and `CLAUDE_MODEL_DIAGNOSE` to `claude-sonnet-5`.

---

## A. AI features on Claude Sonnet 5.5

| # | Send | Expected |
|---|---|---|
| A1 | `Mes tomates ont des taches brunes entourées de jaune sur les vieilles feuilles. Que faire ?` | Advice in French, ≤300 words, specific to the region and season (likely early blight / alternariose). It recommends practical measures and is cautious on product dosages. |
| A2 | `Merci. Et pour éviter que ça revienne la saison prochaine ?` | A follow-up that **remembers A1** (tomatoes, spots), e.g. rotation, spacing, removing debris. |
| A3 | 📷 `01-tomate-alternariose.jpg` (no caption) | Identifies a **tomato** and diagnoses **leaf spots / early blight (alternariose)** with advice. |
| A4 | 📷 `02-tomate-mildiou.jpg` **within 60 s of A3** | **Multi-photo comparison** of the two photos. Ideally it mentions **late blight (mildiou)** for this one. |
| A5 | 📷 `03-tomate-saine.jpg` with caption `Est-ce que mes tomates sont malades ?` | Says the plant looks **healthy**, with no invented disease. Prevention tips are fine. |
| A6 | 📷 `04-mais-chenille-legionnaire.jpg` | Maize. A **caterpillar inside the stem**, likely the **fall armyworm (chenille légionnaire d'automne)**. Practical control advice. |
| A7 | 📷 `05-mais-helminthosporiose.jpg` | Maize. **Long tan/grey leaf lesions**, likely **northern leaf blight (helminthosporiose)**. |
| A8 | 📷 `06-riz-pyriculariose.jpg` | Rice. **Dark lesions on the stem nodes**, likely **blast (pyriculariose, node blast)**. This is a harder test: the symptoms are on the stem, not the leaves. It's acceptable if the bot says it isn't sure and asks for a leaf photo. |
| A9 | 📷 `07-manioc-feuilles.jpg` | Identifies **cassava (manioc)**. Leaves mostly healthy; it may mention the minor spots. |
| A10 | 📷 `08-pas-une-plante-bidons.jpg` | **"Not a plant" reply.** It must not attempt a diagnosis. |
| A11 | 🎤 Voice note, read aloud: *« Bonjour, je veux semer du maïs. Quelle est la meilleure période dans ma région ? »* | The voice note is transcribed and the bot answers about **maize sowing timing** for your region. |

## B. Inbound hardening

| # | Action | Expected |
|---|---|---|
| B1 | React 👍 to any bot reply | **No response at all.** Before change B, a reaction cost a Claude call. |
| B2 | Send a **contact card** (📎 → Contact) | The "Je ne peux pas traiter ce type de fichier…" reply. No AI answer. |
| B3 | Send a **sticker** | The same "unsupported type" reply. |
| B4 | A multi-line message: `Bonjour` ⏎ `Mes oignons pourrissent au stockage` ⏎ `Que faire ?` (use line breaks) | A normal answer about **onion storage rot**, so the line breaks were kept and understood. |
| B5 | `Préviens-moi quand le riz dépasse 350 000` | The alert is confirmed with a threshold of **350 000** (not 35 or 350). |
| B6 | `mes alertes` | Lists the alert from B5. |
| B7 | `annuler alerte` | Cancels it, or asks which one. Run this to clean up after B5. |

## C. Core flows (regression check)

| # | Send | Expected |
|---|---|---|
| C1 | `prix du riz` | A rice price per kg in the profile's currency (GNF / CFA), with the market and date. |
| C2 | `où acheter de l'engrais ?` | A supplier list for your region. |
| C3 | `météo` | A weather forecast for your region. |
| C4 | `aide` | The help menu. |

## D. Known issues: baseline before PR B

These were expected to **misbehave when this was written** (not rechecked since). Record what actually happens, so PR B can be verified against it.

| # | Send | Known problem | Correct behavior after PR B |
|---|---|---|---|
| D1 | `Combien de temps faut-il pour que le mil germe ?` | Goes to the **millet price**. | An agronomic answer on germination. |
| D2 | `Quelle dose d'engrais pour le maïs ?` | Goes to the **supplier list**. | Dosage advice (with the usual caution). |
| D3 | `Mon maïs est-il prêt à récolter ?` | Goes to **credit/loan info** ("prêt"). | Harvest-readiness advice. |
| D4 | `prix des tomates` | The plural isn't recognized, so it replies "Quel produit vous intéresse ?". | The tomato price. |
| D5 | `nouveau sujet`, then `Mes oignons pourrissent, que faire ?` | The question gets **only a greeting**, no answer. | Greeting + answer (or just the answer). |

> Don't send `ajouter un profil`, `nouveau membre…`, `supprimer mon compte` or `stop` during this test. They change the profile or notification state. They're covered in PR C.

---

## Results

Date: ____  Tester: ____  Phone/profile: ____  (country ___, region ___)

| # | Result | Time (s) | Notes / reply excerpt |
|---|---|---|---|
| A1 | | | |
| A2 | | | |
| A3 | | | |
| A4 | | | |
| A5 | | | |
| A6 | | | |
| A7 | | | |
| A8 | | | |
| A9 | | | |
| A10 | | | |
| A11 | | | |
| B1 | | | |
| B2 | | | |
| B3 | | | |
| B4 | | | |
| B5 | | | |
| B6 | | | |
| B7 | | | |
| C1 | | | |
| C2 | | | |
| C3 | | | |
| C4 | | | |
| D1 | | | |
| D2 | | | |
| D3 | | | |
| D4 | | | |
| D5 | | | |

---

## Image credits

All images are from Wikimedia Commons, resized to 1280 px. They are used here as test fixtures under their original licenses.

| File | Author | License | Source |
|---|---|---|---|
| `01-tomate-alternariose.jpg` | Dwight Sipler from Stow, MA, USA | CC BY 2.0 | [Early blight on tomato leaves (7871930010).jpg](https://commons.wikimedia.org/wiki/File:Early_blight_on_tomato_leaves_(7871930010).jpg) |
| `02-tomate-mildiou.jpg` | Scot Nelson from Honolulu, Hawaii, USA | CC0 | [Tomato late blight leaf sporulating lesions 1 (5816170621).jpg](https://commons.wikimedia.org/wiki/File:Tomato_late_blight_leaf_sporulating_lesions_1_(5816170621).jpg) |
| `03-tomate-saine.jpg` | Dwight Sipler from Stow, MA, USA | CC BY 2.0 | [Healthy tomato leaves (7871755330).jpg](https://commons.wikimedia.org/wiki/File:Healthy_tomato_leaves_(7871755330).jpg) |
| `04-mais-chenille-legionnaire.jpg` | Wee Hong | CC BY-SA 4.0 | [Spodoptera frugiperda in stalk of Zea mays.jpg](https://commons.wikimedia.org/wiki/File:Spodoptera_frugiperda_in_stalk_of_Zea_mays.jpg) |
| `05-mais-helminthosporiose.jpg` | Chroanch | CC BY-SA 4.0 | [Northern corn leaf blight.JPG](https://commons.wikimedia.org/wiki/File:Northern_corn_leaf_blight.JPG) |
| `06-riz-pyriculariose.jpg` | Donald Groth, Louisiana State University AgCenter, Bugwood.org | Public domain | [Rice blast symptoms.jpg](https://commons.wikimedia.org/wiki/File:Rice_blast_symptoms.jpg) |
| `07-manioc-feuilles.jpg` | Tu7uh | CC BY 3.0 | [Manihot Esculenta Crantz leaves.JPG](https://commons.wikimedia.org/wiki/File:Manihot_Esculenta_Crantz_leaves.JPG) |
| `08-pas-une-plante-bidons.jpg` | Yemi Kacoutie | CC BY-SA 4.0 | [Jerrycan recycling.jpg](https://commons.wikimedia.org/wiki/File:Jerrycan_recycling.jpg) |
