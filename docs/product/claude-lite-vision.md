# Agri'Gui AI — Personas, Empathy Maps & Product Vision

**Version:** 1.1 — February 28, 2026
**Scope:** Agriculture MVP, West Africa (Senegal, Guinea, Ivory Coast), French, WhatsApp

---

## Product Vision

### Vision Statement

**For** smallholder farmers and agricultural value chain actors in West Africa (Senegal, Guinea, Ivory Coast) **who** lack access to timely, affordable, and localized farming expertise, **Agri'Gui AI is** a WhatsApp-based AI agricultural advisor **that** delivers instant, personalized crop guidance, disease identification, and market intelligence from any smartphone on any connection. **Unlike** traditional extension services that reach farmers once or twice a season, or generic AI chatbots that don't understand West African agriculture, **Agri'Gui AI** meets farmers where they already communicate daily, speaks to their specific country, region, crops, and conditions, and connects them directly to the inputs and buyers they need.

### Product Principles

1. **Advice must be actionable, not academic.** Every response should end with something the farmer can do today — not a Wikipedia summary of agronomy.
2. **The farmer's time is sacred.** Responses must be fast, concise, and require minimal back-and-forth. A farmer standing in a field with a sick crop needs an answer in under 10 seconds, not a conversation tree.
3. **Wrong advice is worse than no advice.** When Agri'Gui AI isn't confident, it says so. When the situation is beyond its scope, it refers to a human extension agent. Silence is better than a confident wrong answer.
4. **The phone is shared, the context is personal.** Design for the reality that multiple family members may use the same device and the same WhatsApp number. Don't assume continuity between sessions.
5. **Revenue follows value, not the other way around.** Monetize by connecting farmers to services they actually need (inputs, buyers, credit), not by gating basic survival information behind a paywall.

### Success Vision (12 Months)

A groundnut farmer in Kaolack opens WhatsApp, sends a photo of spots on her leaves, and within 8 seconds receives a diagnosis (early leaf spot), a treatment plan (mancozeb application schedule), a link to the nearest input supplier with stock, and the current market price for groundnuts in her region. She follows the advice, saves 30% of her yield that would have been lost, and sells through AgriConnect at a fair price. She tells her cooperative. Next week, 40 women in her group are using Agri'Gui AI. The input supplier is paying us a referral fee for every farmer we send their way.

Meanwhile, a banana farmer in Kindia, Guinea sends a message from his +224 number. Agri'Gui AI auto-detects his country, shows Guinea's 4 agricultural zones, and provides advice referencing the DNA extension service and GNF pricing. A cocoa farmer in San-Pedro, Ivory Coast does the same — she sees Ivory Coast's regions, ANADER referrals, and CFA pricing. Same flywheel, three countries.

That's the flywheel.

---

## Persona 1: Moussa — The Smallholder Farmer

### Demographics

| Attribute | Detail |
|-----------|--------|
| Name | Moussa Diallo |
| Age | 42 |
| Location | Sédhiou, Casamance region, southern Senegal |
| Education | Primary school (6 years) — literate in French, fluent in Mandinka and Wolof |
| Household | Wife, 5 children (ages 4-16), elderly mother |
| Farm size | 3 hectares |
| Crops | Rice (main), groundnuts, cashew trees, small vegetable garden |
| Phone | Samsung Galaxy A03 (2022), bought secondhand for 35,000 CFA |
| Connectivity | 3G in town center, drops to 2G on the farm, no WiFi |
| Monthly income | ~120,000 CFA (~$195 USD), seasonal — peaks at harvest |
| WhatsApp usage | Daily — farmer cooperative group (47 members), family group, buys/sells in local trade groups |

### Context

Moussa farms the same land his father farmed. He's good at what he does but relies on generational knowledge and whatever the government extension agent tells him during biannual visits. Last season he lost roughly a third of his rice to blast disease because he misidentified it as a nutrient deficiency and applied the wrong treatment. By the time the extension agent visited, it was too late.

He's heard about "AI" on the radio but thinks of it as something for rich countries. He doesn't know what Claude or Anthropic is. He does know that his nephew in Dakar seems to find answers to everything on his phone.

### Empathy Map

**What does Moussa THINK?**

- "I know my land better than anyone, but the diseases are changing — things I've never seen before are showing up"
- "The extension agent comes twice a year if we're lucky. By the time he arrives, the damage is done"
- "I can't afford to experiment. One bad season and my kids don't eat properly for months"
- "The young people all want to leave for Dakar. If farming paid better, they'd stay"
- "I don't trust things I don't understand — if this AI thing gives me bad advice, who is responsible?"

**What does Moussa SEE?**

- Other farmers in his cooperative struggling with the same problems and sharing unverified advice in WhatsApp groups
- Input suppliers in town but no reliable guidance on what to buy and when
- His children doing homework on a phone and finding answers instantly
- Radio programs about modern farming techniques he can't access
- Middlemen buying his harvest at low prices because he doesn't know the real market rate

**What does Moussa HEAR?**

- His cooperative leader talking about new farming techniques from an NGO workshop
- Radio Casamance discussing crop prices and weather forecasts
- Other farmers complaining about fake or diluted pesticides
- His wife worrying about whether they'll have enough to last until next harvest
- His nephew saying "you can ask your phone anything now"

**What does Moussa SAY and DO?**

- Sends photos of crop problems to his WhatsApp cooperative group, hoping someone recognizes it
- Asks the input shop owner for advice (who has a conflict of interest — they want to sell product)
- Walks to the extension agent's office in town (45-minute walk) only to find the agent isn't there
- Follows the same planting calendar his father used, even as weather patterns shift
- Sells his harvest to the first buyer who shows up because he doesn't know the price elsewhere

**What are Moussa's PAINS?**

- Crop diseases he can't identify until it's too late
- No reliable source of farming advice between extension agent visits
- Fertilizer and pesticide costs rising every year with no guidance on optimal application rates
- Price information is asymmetric — buyers know the market, he doesn't
- Weather is becoming unpredictable — traditional planting calendars are less reliable

**What are Moussa's GAINS?**

- A reliable "second opinion" he can access from the field, right when he notices a problem
- Knowing the fair market price before a buyer shows up at his farm
- Reducing input costs by applying the right product at the right dose at the right time
- Feeling confident in his decisions instead of guessing
- Being seen by his cooperative as knowledgeable and resourceful

### Moussa's Key Jobs-to-Be-Done

1. **When** I see something wrong with my crops, **I want to** identify the problem quickly, **so I can** treat it before I lose significant yield.
2. **When** it's time to sell my harvest, **I want to** know the current market price in my region, **so I can** negotiate fairly with buyers and not get cheated.
3. **When** I'm deciding what inputs to buy, **I want to** get specific recommendations for my crops and soil, **so I can** spend my limited money on what will actually make a difference.
4. **When** the planting season approaches, **I want to** know the optimal timing for my region this year, **so I can** adjust for changing weather patterns instead of guessing.

---

## Persona 2: Fatou — The Market Gardener and Women's Group Leader

### Demographics

| Attribute | Detail |
|-----------|--------|
| Name | Fatou Sow |
| Age | 35 |
| Location | Thiès region, periurban Senegal (30km from Dakar) |
| Education | Secondary school (10 years) — strong French literacy, native Wolof |
| Household | Husband (truck driver, away frequently), 3 children (ages 2, 7, 11), mother-in-law |
| Farm type | 0.5 hectare irrigated garden + shared plots in women's cooperative |
| Crops | Tomatoes, onions, peppers, okra, lettuce — high-value vegetable crops for Dakar market |
| Phone | Tecno Spark 10, relatively new, good condition |
| Connectivity | Stable 4G in her area |
| Monthly income | ~200,000-350,000 CFA (~$325-570 USD), varies with market prices |
| WhatsApp usage | Heavy — runs her tontine group (32 women), school parents group, several market trading groups |

### Context

Fatou is entrepreneurial and ambitious. She leads a women's gardening cooperative of 32 members and manages a rotating savings group (tontine). She sells vegetables at the Thiès market and sometimes sends bulk orders to Dakar through a middleman. Her biggest frustrations are post-harvest losses (tomatoes rotting before she can sell them), inconsistent market prices, and the fact that she knows she could earn more if she had better information about what to plant and when to sell.

She's digitally confident — she uses mobile money daily, manages group finances on WhatsApp, and has tried searching Google for farming advice but found it too generic (articles about industrial farming in Europe or East Africa, nothing specific to Senegalese market gardening).

### Empathy Map

**What does Fatou THINK?**

- "If I knew next week's price today, I could time my harvest better and earn 30% more"
- "I'm the one everyone in the group comes to for advice — I need to actually have good answers"
- "The men get invited to the agricultural training workshops, not us. I have to find my own information"
- "My garden is too small for the government to care about, but it feeds my family and 32 others depend on me"
- "I waste money on pesticides because I spray everything instead of knowing exactly what the problem is"

**What does Fatou SEE?**

- Tomatoes rotting in her storage area because she couldn't sell fast enough
- Other women in her cooperative following her lead on what to plant
- Her 11-year-old daughter helping with homework using WhatsApp
- Prices at the Thiès market fluctuating wildly from one week to the next
- NGO programs that promise help but come with endless paperwork and meetings

**What does Fatou HEAR?**

- Buyers at the market telling her the price is low today (whether it's true or not)
- Radio programs advertising agricultural inputs she's not sure she needs
- Women in her group asking her questions she doesn't know the answer to
- Her husband saying she should expand the garden but she's afraid of the risk
- Stories of cooperatives in Casamance that got connected to export markets

**What does Fatou SAY and DO?**

- Organizes planting schedules for the entire cooperative based on intuition and experience
- Checks prices at the market in person (which costs her half a day of travel)
- Shares tips in the WhatsApp group, sometimes accurate, sometimes outdated
- Saves money in the tontine for agricultural inputs each season
- Negotiates hard with middlemen but often doesn't have price data to support her position

**What are Fatou's PAINS?**

- Post-harvest losses from poor timing and no cold storage options
- No reliable market price information until she physically goes to the market
- Pest and disease management by trial and error — expensive and often ineffective
- The weight of being the "expert" for 32 women when she doesn't always know the answers
- No record-keeping system — she tracks everything in her head or scattered WhatsApp messages

**What are Fatou's GAINS?**

- Real-time market prices so she can decide when and where to sell
- A tool that makes her cooperative more productive and earns her respect as a leader
- Specific pest/disease identification to reduce wasted input spending
- Planting recommendations optimized for the Dakar periurban market demand
- A reliable resource she can share with her group to lift everyone's yield

### Fatou's Key Jobs-to-Be-Done

1. **When** I'm deciding what to plant this season, **I want to** know which crops are in high demand and command good prices, **so I can** maximize my revenue from a small plot.
2. **When** a member of my group asks me about a plant problem, **I want to** get a quick, reliable identification, **so I can** advise her correctly and maintain my credibility as a leader.
3. **When** I'm ready to sell, **I want to** know today's price at Thiès and Dakar markets, **so I can** negotiate from a position of knowledge instead of accepting whatever the buyer says.
4. **When** I'm planning for my cooperative, **I want to** coordinate planting schedules to stagger harvests, **so we** don't all flood the market with the same crop at the same time and crash the price.

---

## Persona 3: Ibrahima — The Agribusiness Input Supplier (B2B Customer)

### Demographics

| Attribute | Detail |
|-----------|--------|
| Name | Ibrahima Ndiaye |
| Age | 48 |
| Location | Kaolack, Senegal — heart of the groundnut basin |
| Role | Regional sales manager for an agricultural inputs distributor |
| Coverage | 6 departments in the Kaolack and Kaffrine regions |
| Team | 4 field agents covering ~3,000 farmers |
| Products | Fertilizers (NPK, urea), pesticides, certified seeds |
| Phone | Samsung Galaxy A54, company-provided |
| Pain point | Each field agent can visit ~15 farmers per day. Total direct reach: ~60 farmers/day across the region |

### Context

Ibrahima manages a team that's trying to cover a huge territory. His company's products are good, but most farmers either don't know about them, use them incorrectly (wrong dosage, wrong timing), or buy cheaper counterfeit alternatives. He knows that if farmers used his products correctly, they'd see better results and buy more. But his 4 field agents can't physically reach enough farmers to make a dent.

He's also under pressure from HQ to demonstrate ROI on his extension activities. He tracks nothing digitally — his agents report by phone calls and handwritten notes.

### Empathy Map

**What does Ibrahima THINK?**

- "I have 4 agents for 3,000 farmers. The math doesn't work"
- "Farmers who use our products correctly come back. The problem is getting them to use it correctly in the first place"
- "My competitor is not another input company — it's the farmer doing nothing or using a counterfeit product"
- "If I could reach 10x more farmers with product education, my sales numbers would speak for themselves"
- "HQ wants metrics. I have anecdotes"

**What does Ibrahima SEE?**

- Farmers misapplying fertilizer (wrong timing, wrong dosage) and blaming the product
- Counterfeit inputs flooding local markets
- WhatsApp groups where farmers share advice, sometimes recommending competitor products
- His field agents spending more time on the road than actually with farmers

**What does Ibrahima HEAR?**

- HQ asking for better reach metrics and ROI on field operations
- Farmers saying "it's too expensive" when they don't understand the yield impact
- His agents saying they need motorbikes and more staff (he can't afford either)
- Radio ads from competitors that he can't match in budget

**What are Ibrahima's PAINS?**

- Can't scale farmer outreach without hiring more agents
- No way to track whether his advice is being followed or what the results are
- Farmers misusing products leads to poor results leads to brand damage
- No digital presence in the farmer communities where purchasing decisions are influenced

**What are Ibrahima's GAINS?**

- A channel that reaches thousands of farmers with correct product usage advice
- Data on which farmers need what products, when, and where
- Brand presence in farmer WhatsApp communities
- Trackable referrals — farmer gets advice, walks to his nearest stockist, he knows it came from the tool
- Better per-agent ROI that he can report to headquarters

### Ibrahima's Key Jobs-to-Be-Done

1. **When** a farmer has a crop problem, **I want** my company's product to be the recommended solution, **so that** the farmer buys from my stockist network.
2. **When** planning my quarterly field strategy, **I want** data on where disease outbreaks are happening, **so I can** deploy my agents and stock to the right places.
3. **When** reporting to HQ, **I want** trackable metrics on farmer engagement, **so I can** justify my extension budget and request expansion.

---

## Persona 4: Aminata — The Agricultural Extension Agent (Power User / Evangelist)

### Demographics

| Attribute | Detail |
|-----------|--------|
| Name | Aminata Ba |
| Age | 29 |
| Location | Based in Tambacounda, eastern Senegal |
| Education | Bachelor's degree in agronomy from Université de Thiès |
| Role | Government extension agent (ANCAR — Agence Nationale de Conseil Agricole et Rural) |
| Coverage area | 3 rural communities, ~1,200 registered farmers |
| Phone | Xiaomi Redmi Note 12, personal phone used for work |
| Monthly salary | ~250,000 CFA (~$405 USD) |

### Context

Aminata is passionate about her work but stretched impossibly thin. She's responsible for advising 1,200 farmers across three communities connected by bad roads. She can realistically visit each farmer once or twice a year. She graduated with modern agronomy knowledge but has no diagnostic tools — she identifies diseases by eye, and when she's unsure, she takes photos and sends them to a former professor on WhatsApp.

She's the ideal Agri'Gui AI power user. If the tool works well, she'll use it as a force multiplier for her own work and recommend it to every farmer she visits. She's also the ideal quality check — she'll spot bad agricultural advice immediately.

### Empathy Map

**What does Aminata THINK?**

- "I'm supposed to serve 1,200 farmers with one motorbike and zero budget for diagnostic tools"
- "I studied modern integrated pest management, but in the field I'm diagnosing by eye like my predecessors"
- "If farmers had access to basic information between my visits, half my emergency calls would disappear"
- "I know the answer to most farmer questions, but I can't be in 3 places at once"
- "My phone is my most important work tool, and the government doesn't even reimburse my data plan"

**What does Aminata SEE?**

- Farmers waiting weeks for her visit while crops deteriorate
- WhatsApp groups full of agricultural misinformation she doesn't have time to correct
- Her former classmates leaving extension work for better-paying NGO jobs
- Farmers who follow her advice getting significantly better results than those who don't

**What does Aminata HEAR?**

- Farmers calling her personal phone at all hours with urgent crop problems
- Her supervisor pushing for more farmer visits per quarter with no additional resources
- NGOs offering short-term projects that don't address the systemic lack of extension coverage
- Colleagues saying the job is impossible and they're thinking of leaving

**What are Aminata's PAINS?**

- Physically cannot reach all her farmers frequently enough to make a difference
- No diagnostic tools beyond her own knowledge and eyesight
- Answering the same basic questions hundreds of times per season
- Professional isolation — limited peer network for second opinions on difficult cases

**What are Aminata's GAINS?**

- A tool she can recommend to farmers that handles the routine questions, freeing her for complex cases
- Photo-based disease identification that augments her own expertise
- A way to "be present" in all three communities simultaneously through technology
- Data on what problems farmers are facing across her area, helping her prioritize field visits
- Professional credibility from introducing farmers to a useful tool

### Aminata's Key Jobs-to-Be-Done

1. **When** a farmer calls me with a crop problem I can't visit immediately, **I want to** direct them to a reliable resource, **so they** get help now instead of waiting days for my visit.
2. **When** I'm unsure about a diagnosis in the field, **I want** a second opinion from a photo-based tool, **so I can** give the farmer confident advice on the spot.
3. **When** planning my field visits, **I want to** know which areas have the most reported problems, **so I can** prioritize my limited time where it matters most.

---

## Persona Interaction Map

These four personas form a connected ecosystem, not isolated user types.

```
                    ┌──────────────────┐
                    │   IBRAHIMA       │
                    │   (B2B Client)   │
                    │   Pays for reach │
                    └───────┬──────────┘
                            │ Funds + product recommendations
                            ▼
┌──────────────┐    ┌──────────────────┐    ┌──────────────┐
│   AMINATA    │───▶│   CLAUDE LITE    │◀───│   FATOU      │
│  (Extension  │    │   (The Product)  │    │  (Market     │
│   Agent)     │    └──────────────────┘    │   Gardener)  │
│  Validates   │            │               │  Group leader │
│  + evangelizes│           │               │  + multiplier │
└──────────────┘            ▼               └──────────────┘
                    ┌──────────────────┐
                    │   MOUSSA         │
                    │   (Smallholder)  │
                    │   Core end user  │
                    └──────────────────┘
```

- **Moussa** is the primary end user — the farmer with the most to gain and least access to information
- **Fatou** is the multiplier — she influences 32 other women farmers and will spread the tool if it works
- **Aminata** is the validator and evangelist — her endorsement gives Agri'Gui AI credibility with farmers
- **Ibrahima** is the paying customer — his company funds the product through B2B deals and referral fees

All four need Agri'Gui AI to succeed. But they experience it differently, value different features, and arrive through different channels.

---

*Next document: User Story Mapping*
