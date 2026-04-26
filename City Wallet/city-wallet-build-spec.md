# City Wallet — Hackathon Build Spec

**Hackathon:** Hack-Nation 5th Global AI Hackathon (April 25–26, 2026)
**Challenge:** DSV-Gruppe — Generative City-Wallet
**Solo build, 20-hour window, hybrid stack.**
**Provider/API choices intentionally left open — to be decided with builder's own AI agent.**

---

## 1. Project Identity

**Name:** City Wallet

**One-line:** An AI layer that makes the corner shop as smart as Amazon.

**Long line:** Generative offers that exist only for *this* minute, *this* user, *this* merchant — auto-designed from the merchant's website, auto-delivered into Apple/Google Wallet, redeemed by walking up.

**Storytelling angle (founder-personal, not the generic Mia persona):**
> "I live in Austria. My phone has 4 coupon apps. None of them know it's raining. None know I'm walking. None know the bakery 80 meters from me just baked fresh croissants. The data exists. The connection doesn't. Inner-city retail in Europe is dying because corner shops have no algorithm — and Amazon has every algorithm. DSV asked: close that gap."

The DACH authenticity is the moat. No US team can fake "I get useless coupons walking through Linz."

---

## 2. Problem Statement (DSV's words, distilled)

Three structural failures, all required to address:

1. **Static offers** — coupon books / loyalty cards are valid for weeks. Drive zero spontaneous visits.
2. **No algorithmic power** — small merchants can't compete with Amazon's dynamic pricing + recommendation models.
3. **Context blindness** — even when a person and a perfectly relevant offer are 80m apart, no system connects the signals in real time.

DSV sits at the intersection of payment infrastructure (Payone), merchant portals (S-Markt & Mehrwert), and regional Sparkassen banking trust. The asset they want unlocked: **make the corner merchant respond to demand the way Amazon does.**

---

## 3. Mission & Non-Goals

### Mission
Build a working end-to-end MVP that:
- Detects a relevant local offer for a specific user in a specific moment
- Generates the offer dynamically (content + visual + price + timing)
- Delivers it through the OS-native wallet (zero-tap redemption ceiling)
- Closes the loop with a simulated checkout
- Serves both consumer and merchant explicitly

### Non-goals (cut these ruthlessly)
- Real payment processing
- Real merchant onboarding at scale
- Multi-user accounts / auth flows
- Push-to-multi-device / cross-device sync
- Backend that handles >50 RPS
- Anything not visible in the 2-minute demo

---

## 4. The Seven Differentiators (what makes this win)

The DSV challenge is a hackathon honeypot — many teams will ship "AI coupon app." These seven are what separate the winner from the field.

| # | Move | Why it wins |
|---|---|---|
| 1 | **Native Wallet Pass redemption** | Voucher drops directly into Apple/Google Wallet. Geofence triggers lock-screen pop when user walks near merchant. Zero taps to redemption. No competitor will ship this. |
| 2 | **URL → brand kit auto-scrape** | Merchant pastes their website URL. AI extracts logo, brand colors, tone, products. Voucher self-designs in the merchant's identity. Onboarding = 30 seconds. |
| 3 | **Live image generation per offer** | Each offer card has a freshly generated image (cozy cappuccino, warm soup, etc.) — not stock photography. Visibly generative. |
| 4 | **On-device intent computation** | Raw location and behavioral data never leave the phone. Only an abstract intent vector reaches the backend. Real GDPR claim, not a slide. |
| 5 | **Live context toggle in demo** | On stage: "rain starts" → offer regenerates instantly. Audible reaction from audience. The wow factor. |
| 6 | **Country-agnostic config** | Switch dropdown from Stuttgart → Linz → entire app re-localizes (currency, language, merchants). Brief explicitly demands this; most teams will fake on slide. |
| 7 | **Founder-personal Linz story in pitch** | DACH authenticity. Judges remember the human, not the demo. |

---

## 5. System Architecture

### Three-surface architecture

```
                     ┌───────────────────────┐
                     │  iOS Consumer App     │  (Swift / SwiftUI)
                     │  — sense              │
                     │  — offer card         │
                     │  — Wallet pass add    │
                     │  — geofence           │
                     │  — on-device intent   │
                     └──────────┬────────────┘
                                │ REST / streaming
                                ▼
                     ┌───────────────────────┐
                     │  Backend (server)     │  (provider-agnostic)
                     │  — context engine     │
                     │  — generative engine  │
                     │  — brand scraper      │
                     │  — wallet pass signer │
                     │  — redemption ledger  │
                     │  — config registry    │
                     └──────────┬────────────┘
                                │
                                ▼
                     ┌───────────────────────┐
                     │  Merchant Web Dashbd  │  (Next.js or equivalent)
                     │  — onboard (URL paste)│
                     │  — rule editor        │
                     │  — live offer feed    │
                     │  — redemption scanner │
                     │  — accept-rate stats  │
                     └───────────────────────┘
```

### Why hybrid (consumer iOS native + merchant web)

**Consumer must be native iOS** because the wow moments require platform capabilities the web cannot deliver:

| Capability | Native iOS | Web |
|---|---|---|
| Lock-screen wallet pass on geofence | Real, OS-handled | Impossible |
| Push notification on lock screen when context state hits | Reliable | Unreliable / blocked |
| On-device LLM for intent computation | Available, free | Heavy (GB-class download) |
| OS-level region monitoring (geofence even when app closed) | Yes | No |
| Native pass-add sheet | 2 lines of code | Download blob, friction |

**Merchant must be web** because:
- Merchants use desktops, not phones
- Demo benefits from a second screen showing dashboard live
- URL scraping runs server-side regardless
- React/Next ships forms + charts faster than SwiftUI

### Shared backend = single source of truth
- All generative calls funnel through it
- Config registry serves both consumer and merchant clients
- Wallet pass signing centralized (cert lives once, server-side)
- Redemption tokens issued + validated centrally

---

## 6. Module Breakdown

DSV requires three modules. Spec each in detail.

### Module 1 — Context Sensing Layer

**Purpose:** Aggregate real-time context signals into a single composite state JSON, used by the generative engine to decide which offer to generate.

**Inputs (minimum 2 visible to user, per challenge requirement):**
- Geo-location (consumer device, OS-native)
- Weather (current temp, condition, forecast 2h)
- Time of day + day of week
- Local event calendar (city festivals, sports — stub for hackathon, configurable)
- Transaction density per nearby merchant (simulated/stubbed Payone data)

**Composite state shape:**
```json
{
  "city": "stuttgart",
  "timestamp": "2026-04-25T11:47:00+02:00",
  "weather": { "temp_c": 11, "condition": "overcast", "rain_in_2h": false },
  "user_intent_vector": [0.23, -0.91, 0.44, ...],   // computed on-device
  "user_location_bucket": "schlossplatz_500m",       // coarse, never raw
  "nearby_merchants": [
    { "id": "cafe-mueller", "distance_m": 80, "quietness_score": 0.82 },
    { "id": "trattoria-luigi", "distance_m": 200, "quietness_score": 0.41 }
  ],
  "events_within_1km": []
}
```

**Critical:** raw GPS + raw user history never leave the device. The intent vector is computed on-device by an SLM. Coarse location bucket is server-acceptable.

**Configurability (per "country-agnostic" requirement):**
- Weather provider hot-swappable via config
- Event calendar provider hot-swappable
- Transaction density data shape defined by interface, source pluggable

### Module 2 — Generative Offer Engine

**Purpose:** Take a composite context state + a merchant's brand kit + their rules, produce a fully-generated offer card.

**Inputs:**
- Composite context state (Module 1)
- Brand kit (logo URL, dominant colors hex array, tone, product list)
- Merchant rule set (goal text, max discount %, push-items list)

**Output (generated, never templated):**
```json
{
  "headline": "Cold? Cappuccino's warm.",
  "subline": "Café Müller, 80m. Croissant + cappuccino 4.50€",
  "image_url": "<freshly generated image>",
  "image_prompt_used": "cozy cappuccino on wooden table, warm light, rain on window, photo-realistic",
  "discount_pct": 15,
  "expiry_minutes": 25,
  "cta_text": "Add to Wallet",
  "color_accent": "#A0522D",
  "tone_used": "warm-direct",
  "merchant_id": "cafe-mueller",
  "expires_at": "2026-04-25T12:12:00+02:00"
}
```

**Generation pipeline:**
1. Server receives request from consumer client
2. LLM call with structured prompt: context + brand kit + rule → JSON output (offer fields except image)
3. Image generation API called with the LLM-produced image_prompt
4. Both stream back to client; card components render progressively (headline → sub → image fade in)

**3-second comprehension constraint (DSV explicit req):**
- Headline ≤ 6 words
- Subline ≤ 12 words
- Single image, no carousel
- Single CTA
- Price visible in subline (not buried)

**Merchant rule interface:**
- Goal: free-text input ("fill quiet hours", "push pastries before 11am")
- Max discount: slider 0–30%
- Push items: chip selector populated from scraped product list
- Live preview pane: as merchant edits, sample offer regenerates in their brand

### Module 3 — Seamless Checkout & Redemption

**Purpose:** Frictionless redemption path from offer accept to merchant validation.

**Consumer flow:**
1. User taps "Add to Wallet" on offer card
2. iOS app fetches signed pass from backend
3. Native pass-add sheet presented (`PKAddPassesViewController`)
4. User adds → pass installed in Apple Wallet
5. CoreLocation region monitoring registered for merchant lat/lng (handled by app)
6. When user enters region, OS surfaces the pass on lock screen automatically (PassKit-handled)
7. User taps pass → QR code visible

**Merchant flow:**
1. Merchant opens `/scan` route
2. Web camera input via `getUserMedia`
3. QR decode → POST `/api/redeem` with signed token
4. Server validates token (signature, not expired, not previously redeemed)
5. Mark redemption row in DB
6. Animation on merchant screen: "+€2.50 cashback applied"
7. Live dashboard update via realtime channel

**Redemption token shape:**
- Signed JWT-equivalent
- Claims: `offer_id`, `merchant_id`, `expires_at`, `nonce`
- Single-use enforced server-side

**Wallet pass payload (vendor-agnostic — Apple Wallet structure shown, Google Wallet equivalent):**
```
type: storeCard or coupon
serialNumber: <offer_id>
relevantDate: <offer.expiresAt>
locations: [{ latitude: <merchant.lat>, longitude: <merchant.lng>, relevantText: "<3-sec hook>" }]
barcodes: [{ message: <signed_token>, format: QR }]
backgroundColor: <brand_kit.colors[0]>
foregroundColor: <derived from background>
logoText: <brand_kit.name>
primary fields: [{ label: "Discount", value: "<pct>%" }]
secondary fields: [{ label: "Valid until", value: <expiry> }]
auxiliary fields: [{ label: "Where", value: "<distance>m away" }]
```

**Merchant dashboard required surfaces:**
- Live offer feed (current offers being shown to nearby users — stubbed/simulated for demo)
- Today's accept rate %
- Redemption count
- Revenue today
- Quiet-hour fill chart (offers shown vs redeemed by hour)

---

## 7. Tech Stack — Categories Only (decide providers separately)

### iOS consumer (locked categories)
- Language: Swift
- UI: SwiftUI
- Min target: iOS 18.4+ (for on-device LLM availability)
- Frameworks (platform-native, no provider choice needed):
  - `CoreLocation` — geofence + region monitoring
  - `PassKit` — wallet pass add + render
  - `UserNotifications` — local + push notifications
  - `WeatherKit` *or* third-party weather API (decide)
  - On-device LLM framework (decide between platform-native vs third-party SLM)

### Merchant web (locked categories)
- Framework: React-based meta-framework with API routes (Next.js or equivalent)
- Styling: utility CSS (Tailwind or equivalent)
- Component library: headless or low-styled (shadcn or equivalent)
- QR scan: WebRTC `getUserMedia` + JS QR decoder library

### Backend (categories — provider TBD)
- Hosting: serverless function host
- Database: relational with realtime channel support
- Auth: token-based (JWT or platform-provided)
- LLM: text-generation API (decide which model family)
- Image gen: text-to-image API (decide between speed-tier and quality-tier)
- Headless browser: Playwright or equivalent (for brand scrape)
- Vision LLM: image-input-capable model (for brand-kit extraction from screenshots)
- Wallet pass signing: server-side library (`passkit-generator` or equivalent for Apple, Google Wallet REST API for Google)

### Required external accounts (no provider choice — these are the rails)
- Apple Developer Program (Pass Type ID cert, push notifications, WeatherKit if used)
- Google Cloud / Wallet API account (for Google Wallet passes)

---

## 8. Data Models

### `merchants`
```
id (uuid)
city_id (string, fk → cities.json)
name
url (origin website)
logo_url
brand_colors (jsonb: array of hex)
tone (enum: warm | playful | formal | minimalist | cozy)
products (jsonb: array of {name, price, category})
location (lat, lng)
rules (jsonb: {goal, max_discount_pct, push_items})
created_at
```

### `offers`
```
id (uuid)
merchant_id (fk)
context_snapshot (jsonb: full composite state at gen time)
generated_payload (jsonb: full output of generative engine)
image_url
status (enum: live | accepted | redeemed | expired)
expires_at
accepted_at (nullable)
redeemed_at (nullable)
```

### `redemptions`
```
id (uuid)
offer_id (fk)
merchant_id (fk)
token_nonce
redeemed_at
cashback_amount_cents
```

### `cities` (config, not DB — JSON files)
```
id (string: "stuttgart" | "linz" | ...)
display_name
locale (e.g. "de-DE", "de-AT")
currency (e.g. "EUR")
weather_coords (lat, lng)
language_strings (object: ui copy by key)
default_merchants (uuid[])
event_calendar_source (config block)
transaction_density_source (config block)
```

---

## 9. 20-Hour Build Plan

### Phase 1 — Scaffold both apps (hours 0–2)
- iOS: Xcode → SwiftUI app, target iOS 18.4
- Web: scaffold Next.js (or equivalent) project, push to host
- Database project + schema migration applied
- Apple Developer: enable Pass Type ID, Push Notifications, WeatherKit capabilities
- All clients can hit `/api/health` and get 200

### Phase 2 — Backend core (hours 2–5)
- Implement `/api/sense` returning composite state from query params
- Implement `/api/offer` calling LLM + image gen → return JSON + image URL
- Hardcode 4 merchants (café, bakery, trattoria, bookshop) with stubbed brand kits in DB
- Stub transaction density JSON per merchant (timeline by hour)
- Manual API tests pass

### Phase 3 — iOS consumer flow (hours 5–10)
- Single SwiftUI screen, no nav
- Request location authorization
- Fetch weather (platform-native or API)
- Call `/api/offer` with context → render offer card view
- Custom SwiftUI offer card: image (AsyncImage), headline, subline, accent color from response, CTA button
- Tap CTA → fetch `/api/wallet-pass?offer_id=<id>` → present `PKAddPassesViewController`
- Register region monitoring for the merchant's lat/lng
- On-device LLM: compute intent vector from recent location buffer (5 most recent samples)

### Phase 4 — Merchant onboarding (hours 10–13)
- `/onboard` page: input field for URL + submit
- POST `/api/brand-scrape` triggers headless browser screenshot of URL
- Vision LLM call → extract brand kit JSON
- Save to `merchants.brand_colors`, `logo_url`, `tone`, `products`
- Render brand kit preview to merchant
- `/rules` page: goal text input + discount slider + product chip selector
- Live preview: as merchant edits, sample offer regenerates via `/api/offer` with their brand
- Save rules

### Phase 5 — Wallet pass generation (hours 13–15)
- Backend `/api/wallet-pass`:
  - Build pass payload from offer + merchant + brand kit
  - Sign with Pass Type ID cert
  - Return `.pkpass` blob
- Google Wallet equivalent: build save-to-Wallet JWT, return signed link
- Test: pass adds to real Wallet on real iPhone, geofence relevance fires on lock screen

### Phase 6 — Redemption (hours 15–17)
- Merchant `/scan` page: QR camera input
- POST `/api/redeem` → validate token signature + nonce uniqueness + expiry → mark redeemed
- Animation on success
- Realtime channel pushes redemption event to dashboard
- `/dashboard` shows: today's accept rate, redemptions count, revenue today, quiet-hour fill chart

### Phase 7 — Country-agnostic config (hours 17–18)
- Create `cities/stuttgart.json` and `cities/linz.json`
- Both clients read `/api/config?city=<x>` → cache per session
- City switcher dropdown in both apps → triggers re-render
- Verify: language strings swap, currency swaps, merchant list swaps, weather coords swap

### Phase 8 — Polish + pitch + Devpost (hours 18–20)
- Pre-record geofence-trigger demo video (in case stage demo flakes)
- Demo script rehearsed 3 times
- Devpost write-up complete
- 3-slide deck (problem / arch+GDPR / country-agnostic)
- Backup video on laptop, ready to play

---

## 10. Demo Flow (2 minutes)

**Setup:** iPhone screen-mirrored to laptop via QuickTime. Laptop has merchant dashboard open in second window.

1. **(5s)** "It's Tuesday 11:47 in Stuttgart. 11°C, overcast. I'm walking through the old town."
2. **(10s)** Open City Wallet iOS app. Offer card streams in: generated cozy cappuccino image, "Cold? Café Müller 80m. Cappuccino + croissant 4.50€."
3. **(8s)** Tap **Add to Apple Wallet** → native sheet → confirm → pass opens in Wallet.
4. **(15s)** *(Pre-recorded clip plays)* Phone walking past café → lock screen lights up → pass appears → tap → QR code → merchant scans.
5. **(7s)** Cut to laptop second screen: merchant dashboard live updates "+1 redemption, accept rate 14% today."
6. **(20s)** Switch tab → merchant onboarding → paste `cafemueller.de` → 20s timelapse: brand kit auto-extracts, logo+colors+tone+products, voucher template renders in their identity.
7. **(15s)** Toggle "rain starts" on demo control → app card regenerates: "Hot soup + window seat, Trattoria 200m, 6€."
8. **(15s)** Toggle city dropdown Stuttgart → **Linz** → both apps re-localize live, EUR/de-AT, Austrian merchants.
9. **(5s)** Land: "Same backend. Same iOS app. Two cities. Zero rewrite. Country-agnostic by design — ready for any Sparkasse market tomorrow."

Total: ~100s. Leaves 20s buffer for transitions / dropped lines.

---

## 11. Pitch Script (Why → How → What, 2 min)

### WHY — 25s — founder-personal
> "I live in Austria. My phone has 4 coupon apps. None of them know it's raining. None know I'm walking. None know the bakery 80 meters from me just baked fresh croissants. The data exists. The connection doesn't. Inner-city retail in Europe is dying because corner shops have no algorithm — and Amazon has every algorithm. DSV asked: close that gap. So I did."

### HOW — 35s — three layers, GDPR baked in
> "Three layers. **Sense** — weather, location, transaction density. **Generate** — an AI composes a card for *this minute, this user, this merchant*. Custom copy, custom image, custom price — all generated, never templated. **Redeem** — the voucher drops directly into Apple Wallet. Walk near the café and your lock screen pops the offer automatically. GDPR: only an intent vector leaves the phone — a small language model runs on-device. Merchants onboard in 30 seconds — paste your URL, the AI extracts your brand identity, and your vouchers self-design."

### WHAT — 60s — live demo, narrated
(See section 10 for the demo flow. Narrate sparingly — let the screen carry the weight.)

---

## 12. Devpost Writeup (template — fill provider names later)

**Title:** City Wallet — The AI layer that makes the corner shop as smart as Amazon

**Tagline:** Generative offers that exist for this minute, this user, this merchant — delivered straight to your wallet.

**Inspiration:**
I'm Austrian. Every coupon app on my phone is broken — useless 10% off coupons for restaurants I'll never visit, valid for a month, ignored. Meanwhile the bakery 80m from me has fresh croissants going stale. The data exists; the connection doesn't. Local European retail is structurally collapsing under Amazon's algorithmic pricing — but the savings banks (Sparkassen) sit on payment infrastructure, merchant relationships, and regional trust no marketplace can replicate. DSV asked: build the missing AI layer. So I did.

**What it does:**
City Wallet senses real-time context (weather + location + transaction density), generates a hyperpersonalized offer using a brand kit auto-extracted from the merchant's website, drops the voucher directly into Apple/Google Wallet, and triggers it on the lock screen via geofence when the user walks near the merchant.

**How I built it:**
[fill: iOS native consumer + web merchant dashboard + serverless backend. Specific provider stack TBD.]

**Challenges:**
Solo build in 20 hours. Apple Wallet cert + signing flow. Streaming offer cards with live image gen. Country-agnostic configuration without rewriting code.

**What I'm proud of:**
Wallet-pass redemption (zero taps from offer to use), URL-to-brand-scrape onboarding (30 seconds for a merchant to go live in their own brand), and a demo where you can toggle "it starts raining" and watch the offer regenerate live.

**What I learned:**
[fill]

**What's next:**
Real Payone transaction density integration. Small-language-model fine-tune on Sparkasse merchant data. Pilot with one Austrian Sparkasse.

---

## 13. Privacy / GDPR Architecture

This is a required deliverable per the challenge brief. Ours is real, not theatre.

```
┌─────────────────────────────────────────────────┐
│  iOS Device (consumer)                          │
│                                                 │
│  Raw GPS history    ──┐                         │
│  Behavior buffer     ─┤                         │
│  Past offer reactions┘                          │
│         │                                       │
│         ▼                                       │
│  ┌──────────────────────────┐                   │
│  │ On-device SLM            │                   │
│  │ → produces intent vector │                   │
│  │   (16-dim float array)   │                   │
│  └──────────┬───────────────┘                   │
│             │                                   │
└─────────────┼───────────────────────────────────┘
              │ HTTPS — only this leaves the phone
              │ ┌───────────────────────────────┐
              └▶│ Backend                       │
                │ • intent_vector (no raw data) │
                │ • coarse location bucket      │
                │ • current weather             │
                │ → selects merchant + offer    │
                └───────────────────────────────┘
```

**Visible badge in app:** "🔒 On-device intent — your location never leaves your phone."

**Slide for pitch:** the diagram above.

---

## 14. Country-Agnostic Configuration

Per the challenge brief, the prototype must demonstrate localizability. Most teams will fake on slide. Ours is real.

### What's configurable (no code change required)
- Labor market currency / locale → `cities/<id>.json`
- Language strings → `cities/<id>.json` `language_strings` block
- Weather provider source → backend env config
- Event calendar source → backend env config
- Transaction density source shape → interface contract, source pluggable
- Default merchant list → DB rows scoped by `city_id`

### Demo proof
- Build `cities/stuttgart.json` (de-DE, EUR, German cafes, OpenWeather Stuttgart coords)
- Build `cities/linz.json` (de-AT, EUR, Austrian merchants, Linz coords)
- City switcher dropdown in both consumer + merchant apps
- Toggle live → both apps re-render w/ new copy, currency, merchants, weather

### Reconfiguring for a third city = adding one JSON file + 4 DB rows

---

## 15. Risk Register

| Risk | Probability | Impact | Mitigation |
|---|---|---|---|
| Apple Pass Type ID cert blocks build | Med | High | Generate cert in first hour. Have third-party signing service as fallback. |
| iOS 18.4 on-device LLM not available on dev phone | Low | Med | Fallback to client-side embedding similarity using a small bundled model. |
| Geofence won't fire in demo room | High | Low | Pre-record geofence demo clip, narrate as "captured walking past Café Müller this morning." |
| Live demo network failure | Med | High | Backup recorded video on laptop, ready to play. |
| Image gen latency feels slow on stage | Med | Med | Pre-generate 3 hero images for demo merchants, swap them in seamlessly. Cache aggressively. |
| Brand scrape produces ugly results on real-world sites | High | Med | Pre-pick 3 demo merchants. Hardcode their brand kits as fallback. Show one live URL paste during demo, but have the result deterministic. |
| Solo + 2 codebases = scope blowup | High | High | iOS = single screen, no nav. Web = 4 routes max. Cut anything not in demo path. Use AI coding assistant aggressively. |
| Merchant dashboard looks ugly | Med | Med | Use a polished component library. Lean on shadcn/Radix-style primitives. Don't roll your own. |
| Pitch runs over 2 min | Med | High | Rehearse 3 times with timer. Cut 5s of any section if needed. Land within 1:50. |

---

## 16. Decision Points (decide with your AI agent)

### Provider/API choices to make
1. **LLM for offer generation** — text-only, structured output capable, fast latency
2. **Image generation API** — speed tier (sub-3s) preferred over quality tier
3. **Vision LLM for brand scraping** — image-input + structured-output capable
4. **Headless browser tool** — for screenshot-grabbing merchant URLs
5. **Backend host** — serverless functions + edge geo capability
6. **Database** — relational with realtime channels + auth
7. **iOS on-device LLM** — platform-native vs third-party SLM
8. **Weather data source** — platform-native (e.g. WeatherKit) vs third-party API
9. **Wallet pass signing library** — server-side `.pkpass` builder
10. **Google Wallet integration** — REST API setup for save-to-Wallet links

### Architecture decisions to make
- iOS bundle ID + team
- Push notification cert vs APNs auth key
- Rate limiting on backend (probably skip for hackathon)
- Whether to ship Google Wallet or only Apple Wallet (Apple-only is fine for solo demo on iPhone)

### Out-of-scope decisions (defer post-hackathon)
- Real merchant onboarding flow + KYC
- Real payment settlement (currently simulated cashback)
- Multi-tenant merchant accounts
- Sparkasse integration (this is the post-hackathon ask DSV cares about)

---

## 17. Hackathon-Strategy Embedded Reminders

(Drawn from synthesis of three hackathon-winning sources in builder's vault.)

- **Visual interactive demo wins.** The rain-toggle moment + lock-screen pass = the wow factors. Don't skip them for "more features."
- **Polish demo, not code.** Last 2 hours = demo prep, not new functionality. Code commits stop at hour 18.
- **Devpost matters.** Judges preview written submissions before the floor walk. Write it Saturday night, not Sunday morning.
- **Don't miss the deadline.** Submitting imperfect beats submitting late.
- **2-minute pitch limit.** Hard. Practice with a timer. Cut anything that drags.
- **Emotional pull wins.** Lead with the founder-Linz story, not the architecture diagram.
- **Buzzword tech is neutralized at AI hackathons.** Differentiation = application + demo + pitch, not stack.
- **Lockbox method.** Show this is a real startup direction, not just hackathon swag — Devpost mentions Sparkasse pilot ambition.

---

## 18. Done = Demo-Ready Checklist

Before submitting:

- [ ] iOS app installs on physical iPhone, opens, displays offer card
- [ ] Tap "Add to Wallet" works, pass installed, visible in Wallet
- [ ] Lock-screen geofence pop verified at one merchant location
- [ ] Merchant URL paste produces brand kit in <30s
- [ ] Merchant rule form saves, sample offer regenerates live
- [ ] QR scan from merchant view validates redemption
- [ ] Merchant dashboard shows accept rate, redemption count, revenue
- [ ] City switcher swaps language + currency + merchants
- [ ] Pre-recorded backup video on laptop
- [ ] Devpost writeup submitted
- [ ] 3-slide deck ready
- [ ] Pitch rehearsed 3x, lands at 1:50
- [ ] All sensitive keys removed from code, in env vars
- [ ] Repo pushed, deploy URLs live, iOS app TestFlight or local install
- [ ] Backup phone charged
- [ ] Backup laptop charged

---

**End of spec.** Hand to AI agent for provider decisions and code generation.
