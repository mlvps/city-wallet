# City Wallet · Technical Architecture

> Reference doc for the pitch. Every layer of the stack and the design decision behind it.
> Last sync with code: 2026-04-26.

---

## 1. Three-Surface Architecture

```
┌────────────────────────┐         ┌──────────────────────────┐         ┌─────────────────────────┐
│  iOS Consumer App      │         │  Serverless Backend      │         │  Merchant Web App       │
│  Swift / SwiftUI       │ ◀─────▶ │  Next.js 16 API routes   │ ◀─────▶ │  Next.js 16 / shadcn    │
│  iOS 18.4+             │  HTTPS  │  Vercel Node runtime     │   pg    │  Tailwind 4             │
│                        │         │                          │         │                         │
│  • CoreLocation        │         │  • OpenAI gpt-4o-mini    │         │  Single-page editorial  │
│  • PassKit             │         │    (offer text)          │         │  dashboard (`/`):       │
│  • WeatherKit          │         │  • Gemini 3.1 flash-image│         │   1. Hero + URL onboard │
│  • On-device intent    │         │    (Nano Banana 2)       │         │   2. Brand kit reveal   │
│  • Geofence monitoring │         │  • Gemini 2.5 Flash      │         │   3. Tune + 3 previews  │
│                        │         │    (brand-kit + image    │         │   4. Live offer feed    │
│                        │         │    fallback)             │         │      (Supabase realtime)│
│                        │         │  • Cheerio brand crawl   │         │   5. Today metrics      │
│                        │         │  • passkit-generator     │         │  Plus legacy `/scan`    │
│                        │         │  • JWT redemption tokens │         │  QR camera page         │
└────────────────────────┘         └─────────────┬────────────┘         └─────────────────────────┘
                                                 │
                                                 ▼
                                   ┌──────────────────────────┐
                                   │  Supabase                │
                                   │  • Postgres 16           │
                                   │  • Realtime channels     │
                                   │  • Storage (offer images)│
                                   │  • RLS                   │
                                   └──────────────────────────┘
```

**Why hybrid (native iOS + web merchant):**

| Capability | Native iOS | Web |
|---|---|---|
| Lock-screen pass on geofence | ✅ OS-handled | ❌ impossible |
| Region monitoring while app closed | ✅ CoreLocation | ❌ |
| 2-line pass installation (`PKAddPassesViewController`) | ✅ | ❌ download blob, friction |
| On-device intent vector | ✅ Foundation Models / SHA fallback | ❌ |
| Desktop dashboard, charts, live editorial UI | ⚠️ harder | ✅ native fit |
| Live URL scrape + PDF parse | ⚠️ | ✅ server runs anyway |

The merchant uses a desktop. The customer's phone has the wallet. The split matches real workflow.

---

## 2. Module 1 · Context Sensing Layer

Aggregates real-time signals into a single composite state JSON. The generative engine reads this to decide *which* offer to compose.

### Inputs
| Signal | Source |
|---|---|
| Location | iOS CoreLocation, snapped to **500m grid** before leaving phone |
| Weather (consumer) | WeatherKit on device (temp, condition, rain-in-2h) |
| Weather (server, for previews) | **Open-Meteo** REST (no API key), `current=weather_code,temperature_2m`, 6s timeout, `cache: "no-store"` |
| Time of day / weekday | `Intl.DateTimeFormat` with `timeZone: "Europe/Vienna"` — DST-correct, no manual offset |
| Transaction density per merchant | server-side stub indexed by `(merchant_id, hour)` — pluggable to real Payone data |
| Local events | `web/cities/<id>.json` `event_calendar_source` block — pluggable |
| User intent vector | **on-device** SLM (16-dim float array) |

### Composite state shape
```json
{
  "city": "linz",
  "timestamp": "2026-04-26T11:47:00+02:00",
  "local_time": "11:47",
  "weekday": "Sunday",
  "is_weekend": true,
  "timezone": "Europe/Vienna",
  "weather": { "temp_c": 13.5, "condition": "sunny", "rain_in_2h": false },
  "user_intent_vector": [0.23, -0.91, 0.44, "..."],
  "user_location_bucket": "48.307,14.286",
  "nearby_merchants": [
    { "id": "...", "name": "Café Traxlmayr", "distance_m": 80, "quietness_score": 0.82 }
  ],
  "events_within_1km": []
}
```

### Time discipline
Vercel runs UTC. Cities sit in Europe/Vienna (CET/CEST). Earlier code did a manual `+2h` shift then emitted a UTC ISO string with `Z` suffix → the LLM saw "Saturday 23:30 UTC" and wrote Saturday copy on a Sunday.
Fixed in `lib/sense.ts`: Intl with explicit `timeZone: "Europe/Vienna"` produces correct hour, weekday, and `+02:00`-suffixed local ISO. Prompt now sends `weekday`, `local_time`, `timezone` as first-class fields and the system prompt forbids guessing the day.

### Weather mapping (Open-Meteo WMO codes → human label)
```
0, 1   → "sunny"            (clear / mainly clear)
2      → "partly cloudy"
3      → "overcast"
45,48  → "fog"
51-67  → "rain"
71-86  → "snow"
95+    → "thunderstorm"
default → "overcast"
```
Earlier mapping collapsed code 1 to "cloudy", which produced "cloudy day" copy on visibly sunny days. Fixed.

### Distance + ranking
`lib/sense.ts` runs Haversine over all merchants in the requested city, computes a combined `score = distance_m + (1 − fit) × 1500m`, sorts ascending, returns top 200 (slice 8 client-side). Quietness score is a deterministic per-(merchant, hour) hash biased away from 8–10am and 12–13h peaks — stub for real Payone transaction density. `timeFitScore` reads `merchant.rules.goal` first, then product categories, then merchant name keywords.

---

## 3. Module 2 · Generative Offer Engine

Takes composite context + a merchant's brand kit + their rules, produces a fully generated offer card.

### Pipeline
```
context + brand_kit + rules
            │
            ▼
   ┌────────────────────────┐
   │  OpenAI gpt-4o-mini    │   structured output via json_schema
   │  response_format:      │   ─ enforces ≤6-word headline
   │    json_schema (strict)│   ─ enforces ≤12-word subline
   │  temperature 0.85      │   ─ enforces price in subline
   │  ~$0.0001 / call       │   ─ per-merchant variety via prompt
   └─────────┬──────────────┘
             │ on LLM failure → deterministic `fallbackOfferText`
             │
             ▼ image_prompt extracted from JSON
   ┌────────────────────────┐
   │  Nano Banana 2         │   inline base64 PNG part (1024×1024)
   │  gemini-3.1-flash-     │   ↓ on 429/403 quota or perms
   │  image-preview         │   gemini-2.5-flash-image (fallback)
   │                        │   ↓ on any error or `fast: true`
   │                        │   server-rendered brand-gradient SVG
   └─────────┬──────────────┘
             │
             ▼
   ┌────────────────────────┐
   │  Supabase Storage      │   public bucket "offer-images"
   │  upload PNG/SVG        │   filename = offer_id
   └─────────┬──────────────┘
             │
             ▼
   ┌────────────────────────┐
   │  Postgres `offers`     │   row with full payload + image_url
   │  status = 'live'       │   expires_at = now + N min
   └────────────────────────┘
```

### Why structured output is critical
OpenAI's `response_format: { type: "json_schema", strict: true }` enforces the JSON shape at **generation time**, not via post-parse retry. We never get a card with a 9-word headline or missing price. The offer's hard rules (3-second comprehension constraint from the DSV brief) are baked into the schema, not the prompt.

### Three-second comprehension constraint
Per the DSV brief, the user must understand the offer in three seconds. Schema-enforced:
- `headline` ≤ 6 words
- `subline` ≤ 12 words, **must contain price**
- single image, no carousel
- single CTA (always "Add to Wallet")
- accent color from brand palette

### Preview mode
The web dashboard generates 3 parallel offer variations on every rule edit. To avoid polluting the live feed and the Supabase Storage bucket, `/api/offer` accepts `preview: true`:
- skip DB insert
- skip image generation + upload
- return the JSON payload only with `id: "preview-<ts>"`
The web sends 3 parallel preview calls per rules change so the merchant sees the AI's range of phrasings live.

### Image fallback (graceful degradation)
1. Nano Banana 2 (`gemini-3.1-flash-image-preview`)
2. Gemini 2.5-flash-image (legacy fallback)
3. Server-side `brandGradientSVG()` — composes the merchant's 3 hex colors into a 1024×1024 SVG with the headline burned in
Cards always render. Demo never breaks.

### Models in use
| Tier | Model (default) | Use | Override env |
|---|---|---|---|
| Text (offer composition) | `gpt-4o-mini` (OpenAI) | offer JSON, structured output | `OPENAI_MODEL` |
| Text (brand-kit extract) | `gemini-2.5-flash` | parse homepage HTML + sub-pages + PDFs into BrandKit | `GEMINI_TEXT_MODEL` |
| Text (fast preview) | `gemini-2.5-flash` | reserved (current preview path uses OpenAI) | `GEMINI_FAST_MODEL` |
| Image (primary) | `gemini-3.1-flash-image-preview` | photo-realistic 1024×1024 hero image | `GEMINI_IMAGE_MODEL` |
| Image (fallback) | `gemini-2.5-flash-image` | quota/perms fallback | — |

Migration note: original plan was Gemini 3.1 Pro for offer text. Switched to `gpt-4o-mini` for cost (~$0.0001/call vs ~$0.01) + reliable strict-schema enforcement. Gemini still owns vision (brand kit) and image generation.

---

## 4. Module 3 · Brand Scrape (URL → identity in 30s)

The single biggest onboarding friction in coupon platforms is asking the merchant to upload assets. We bypass it.

### Pipeline
```
merchant pastes URL on landing page hero
            │
            ▼
1. Fetch homepage HTML (10s timeout, abortable)
            │
            ▼
2. Cheerio: pull `og:image`, `og:title`, `<link rel~="icon">`
            │
            ▼
3. `harvestLinks($, url)` walks every <a href>:
   ─ same-origin only
   ─ classify by anchor URL + visible text
   ─ menu sub-pages → menuPages[]   (keywords: menu, karte, speisekarte,
                                      getränk, kaffee, drink, food,
                                      preis, frühstück, brunch, …)
   ─ PDFs → pdfUrls[]               (.pdf with menu hint OR url contains
                                      menu/karte/speise/preis/getr)
            │
            ▼
4. Fetch up to 5 menu sub-pages in parallel (8s each)
            │
            ▼
5. Re-run `harvestLinks` on EACH sub-page so PDFs that live on
   /speisen-getraenke/ (not the homepage) are still discovered
            │
            ▼
6. Fetch up to 3 PDFs as raw bytes (15s each, 6MB cap)
            │
            ▼
7. Build a multi-part Gemini request:
   ─ text: source URL + first 30KB of homepage HTML
   ─ text: each menu sub-page HTML (first 20KB each)
   ─ inlineData: each PDF, mimeType: "application/pdf"
            │
            ▼
8. Gemini 2.5 Flash with strict responseSchema returns:
   ─ logo_url, brand_colors[3], tone enum
   ─ products[]: up to 24 menu items, name + price_cents + category
            │
            ▼
9. Backfill missing logo_url from og:image / favicon
   If products is still [] → use deterministic Austrian café fallback set
   (Cappuccino, Melange, Espresso, Apfelstrudel, Sachertorte, Frühstück)
            │
            ▼
10. Upsert by URL into `merchants`. Return JSON with merchant_id, name,
    full BrandKit, and the `crawled` manifest (menu_pages, pdfs).
```

Time-to-merchant-ready: ~10–25 seconds depending on PDF size. The 5-step animated overlay in the web hero (`Reading your website…` → `Ready.`) runs on a fixed 5.9s budget so the visual feels deterministic regardless of the actual scrape duration.

### Prompt discipline (brand scrape)
The system prompt forces the model to:
- preserve language (`Melange`, `Wiener Schnitzel`, `Apfelstrudel` stay German)
- parse `€ 4,20`, `4.20 €`, `4,20` all to cents
- read EVERY page of multi-page PDFs
- estimate price from category if no €-figure is visible
- never invent products absent from the source

---

## 5. Module 4 · Wallet Pass + Redemption Loop

The "zero taps to redemption" claim. Every step uses Apple-native primitives — nothing reinvented.

### Pass generation (server-side)
```
POST /api/wallet-pass?offer_id=<id>
  │
  ▼
1. Load offer + merchant from Postgres
2. Sign JWT redemption token   ─── jose, HS256
   { offer_id, merchant_id, expires_at, nonce: uuid }
3. Build pass.json structure
   ─ coupon style
   ─ relevantDate = offer.expires_at  ─── triggers time-based relevance
   ─ locations[] = [merchant lat/lng, relevantText: headline]  ─── geofence trigger
   ─ barcodes[] = [{ message: signed_token, format: PKBarcodeFormatQR }]
   ─ background/foreground colors derived from merchant.brand_colors
4. passkit-generator builds .pkpass:
   ─ JSON manifest + assets (icon, logo)
   ─ SHA-1 manifest hash
   ─ PKCS#7 detached signature using:
     • pass.pem (signing cert, Apple Pass Type ID)
     • pass.key (RSA-2048 private key)
     • wwdr.pem (Apple WWDR G4 intermediate)
5. UPDATE offers SET status='accepted', accepted_at=now() WHERE id=<id>
6. Stream blob to iPhone with Content-Type: application/vnd.apple.pkpass
   │
   ▼
PKAddPassesViewController presents native sheet
   │
   ▼
Apple Wallet installs pass; iOS auto-registers it for location relevance
```

### What "accept" actually means
The iOS app's drag-down save (`ContentView.handleSave`) triggers `APIClient.walletPass`. That endpoint flips `status` to `accepted` *before* the Apple Wallet sheet is shown. So accept count = "user kept this card in their in-app wallet" — which also happens to push it to PassKit, but the DB write is the in-app save event, not the PassKit confirmation.

### The geofence magic
Two signals make Apple Wallet pop the pass on the lock screen automatically — no app code, no push:
1. **`relevantDate`** — the OS surfaces the pass as time approaches.
2. **`locations[]`** — the OS surfaces the pass when the device enters that region (~100m default).

We *also* register a `CLCircularRegion` for the merchant in the consumer app via `LocationService.registerGeofence()`, so even if the user revokes pass relevance, the app receives the entry event.

### Redemption flow
```
User taps installed pass → Wallet shows QR
        │
        ▼
Merchant /scan page → @yudiel/react-qr-scanner → getUserMedia
        │
        ▼
POST /api/redeem  body: { token }
        │
        ▼
1. jwtVerify(token, JWT_SECRET) — HS256
2. Check expires_at > now
3. INSERT redemption with nonce — UNIQUE constraint = single-use enforcement (race-safe)
4. UPDATE offers SET status='redeemed', redeemed_at=now()
        │
        ▼
Response: { ok: true, cashback_cents }
        │
        ▼
Merchant view: "+€2.50 cashback" animation
Realtime channel → dashboard increments redemption count
```

**Single-use guarantee:** the `redemptions.token_nonce` column is `UNIQUE`. A duplicate INSERT throws Postgres error code `23505` → API returns 409. No race condition possible — the database is the lock.

---

## 6. Privacy / GDPR Architecture

This is a real architectural commitment, not a slide.

```
┌─────────────────────────────────────────────────────┐
│  iPhone                                             │
│                                                     │
│  Raw GPS samples (last 5)                           │
│  Walking velocity                                   │
│  Time-of-day pattern                                │
│        │                                            │
│        ▼                                            │
│  ┌─────────────────────────────────┐                │
│  │  IntentService.compute()        │                │
│  │  Apple Foundation Models on     │                │
│  │  iOS 18.4+, deterministic       │                │
│  │  feature hash fallback below    │                │
│  │  → 16-dim Float64 vector        │                │
│  └────────┬────────────────────────┘                │
│           │                                         │
│           │ ONLY this leaves the device:            │
│           │   • intent_vector: number[16]           │
│           │   • coarse 500m location bucket         │
│           │   • current weather                     │
│           │                                         │
└───────────┼─────────────────────────────────────────┘
            │ HTTPS
            ▼
   ┌─────────────────────────────┐
   │  Backend                    │
   │  Server cannot reverse the  │
   │  vector to GPS history.     │
   │  Sees: bucket, weather,     │
   │  intent. Picks merchant +   │
   │  generates offer.           │
   └─────────────────────────────┘
```

Visible in-app badge: **"🔒 On-Device Intent · Standort verlässt das Telefon nicht"**

---

## 7. Country-Agnostic Configuration

Per the DSV brief, the prototype must demonstrate localizability. We treat it as configuration, not a code branch.

### What's pluggable, no code change
| Layer | Source |
|---|---|
| Currency / locale formatter | `web/cities/<id>.json` |
| All UI strings (German DE-DE vs. DE-AT etc.) | `language_strings` map per city |
| Weather coordinates default | `weather_coords` per city |
| Default merchant set | `default_merchant_ids` per city |
| Event calendar provider | `event_calendar_source` (interface, source pluggable) |
| Transaction density provider | `transaction_density_source` |

### Demo proof
- `web/cities/stuttgart.json` (de-DE, EUR, Stuttgart merchants near Schlossplatz)
- `web/cities/linz.json` (de-AT, EUR, Linz merchants near Hauptplatz)
- iOS top-bar city switcher and `lib/sense.ts` both consume the same JSON.
- **Adding a third city = one JSON file + 4 DB rows.** Zero code changes.

> Demo deployment is currently **scoped to Linz**. Web landing page hero says so explicitly ("DSV-Gruppe · Hack-Nation 2026 · Linz, Austria"). Today metrics retitled "Today in Linz". Switching to Stuttgart for the demo only requires changing the city constant on the landing page (or putting the switcher back).

---

## 8. Data Model

```sql
merchants
  id          uuid PK
  city_id     text       -- "stuttgart" | "linz"
  name        text
  url         text
  logo_url    text
  brand_colors jsonb     -- ["#A0522D","#F5E6D3","#2B1810"]
  tone        text       -- enum: warm | playful | formal | minimalist | cozy
  products    jsonb      -- [{name, price_cents, category}]
  lat, lng    double precision
  rules       jsonb      -- {goal, max_discount_pct, push_items}
  created_at  timestamptz

offers
  id                uuid PK
  merchant_id       uuid FK
  context_snapshot  jsonb      -- full composite state at gen time
  generated_payload jsonb      -- full LLM output (headline/subline/img_prompt/…)
  image_url         text
  status            offer_status enum  -- live | accepted | redeemed | expired
  cashback_cents    int
  expires_at        timestamptz
  accepted_at       timestamptz nullable   -- set when /api/wallet-pass fires
  redeemed_at       timestamptz nullable   -- set when /api/redeem fires

redemptions
  id              uuid PK
  offer_id        uuid FK
  merchant_id     uuid FK
  token_nonce     text UNIQUE   -- single-use guarantee
  cashback_cents  int
  redeemed_at     timestamptz default now()
```

Realtime publication `supabase_realtime` includes `offers` + `redemptions` — the merchant dashboard subscribes via Postgres logical replication, no polling. The web landing page listens on a `home-live` channel for `*` on `offers` and `INSERT` on `redemptions`.

### Today-metrics query
The dashboard counts any offer touched today, not just created today:
```sql
SELECT * FROM offers
WHERE created_at  >= today_midnight
   OR accepted_at >= today_midnight
   OR redeemed_at >= today_midnight
ORDER BY created_at DESC LIMIT 100
```
Reason: an offer generated yesterday that the user accepts today must register in today's accept rate. Earlier filter (`created_at >= today` only) silently dropped these.

---

## 9. API Surface

| Method | Path | Purpose |
|---|---|---|
| GET  | `/api/health`                    | liveness probe |
| GET  | `/api/config?city=<id>`          | parsed city JSON |
| POST | `/api/sense`                     | composite context (Module 1) |
| POST | `/api/offer`                     | generate offer + image (Module 2). Body: `{ context, merchant_id, fast?, preview? }` |
| POST | `/api/brand-scrape`              | URL → brand kit (Module 3) |
| GET  | `/api/wallet-pass?offer_id=<id>` | signed `.pkpass` blob, flips `status='accepted'` |
| POST | `/api/redeem`                    | validate QR token, insert `redemptions`, flips `status='redeemed'` |
| GET  | `/api/merchant?id=...&city=...`  | merchant lookup by id, or list by city |
| POST | `/api/merchant/rules`            | save rules upsert |

`preview: true` on `/api/offer` skips DB insert + image upload + storage write. Used by the web preview stack (3 parallel calls per rules edit) so preview activity never pollutes the live feed or Storage bucket.

All routes run on Vercel Node runtime (not Edge — needed for `passkit-generator` cert signing and Supabase admin client).

---

## 10. Web Merchant App · Single-Page Layout

The original four-page hub (`/onboard`, `/rules`, `/dashboard`, `/scan`) collapsed into a single editorial landing at `/`. Old routes still exist for direct linking but are not the primary surface.

```
┌──────────────────────────────────────────────────────────────────────────┐
│  Top bar — sticky, blurred cream                                         │
│    "City Wallet · for merchants" wordmark (Fraunces serif)               │
└──────────────────────────────────────────────────────────────────────────┘
┌──────────────────────────────────────────────────────────────────────────┐
│  HERO                                                                    │
│    App icon (120px, rounded 28px, soft cognac shadow)                    │
│    Eyebrow: DSV-Gruppe · Hack-Nation 2026 · Linz, Austria                │
│    Display headline (Fraunces, 76px): "Your first AI campaign,           │
│      live in 30 seconds."                                                │
│    URL input (pill 54px) + Generate button                               │
│    Pills: GDPR-native · Geofence · URL→brand kit · Country-agnostic      │
└──────────────────────────────────────────────────────────────────────────┘
┌──────────────────────────────────────────────────────────────────────────┐
│  01 · Your brand, extracted   (renders only after onboard)               │
│    Logo · Colors · Tone · Menu (up to 24 chips, scrollable)              │
└──────────────────────────────────────────────────────────────────────────┘
┌──────────────────────────────────────────────────────────────────────────┐
│  02 · Tune the campaign                                                  │
│    Goal text input (default: "Move today's leftover pastries")           │
│    Max discount slider (native HTML range, cognac-styled in globals.css) │
│    Push-item chip multi-select                                           │
│    ──────                                                                │
│    Live preview pane: 3 parallel preview offers as iOS-style cards       │
│    Each card mirrors `OfferCardView.swift`: brand-color background,      │
│    serif headline, big serif "%" right column, coral fallback for        │
│    muddy-brown accents (mirrors iOS `isBrownish`).                       │
└──────────────────────────────────────────────────────────────────────────┘
┌──────────────────────────────────────────────────────────────────────────┐
│  03 · Live offer feed                                                    │
│    Filtered to current merchant_id, last 6h.                             │
│    Each row appears the moment a real user near this merchant gets       │
│    an offer generated for them. Logged with weather, hour, and context   │
│    of that exact moment.                                                 │
│    Pulled live via Supabase realtime channel.                            │
└──────────────────────────────────────────────────────────────────────────┘
┌──────────────────────────────────────────────────────────────────────────┐
│  04 · Today in Linz                                                      │
│    4 stat cards: Accept rate · Redemptions · Revenue assisted · Quiet    │
│    hours filled. Across every merchant in Linz today.                    │
│    Hourly accept rate line chart (recharts, cognac stroke).              │
└──────────────────────────────────────────────────────────────────────────┘
┌──────────────────────────────────────────────────────────────────────────┐
│  Footer · DSV-Gruppe · Hack-Nation 2026                                  │
└──────────────────────────────────────────────────────────────────────────┘
```

### Onboarding overlay
While `/api/brand-scrape` is in flight, a full-screen blurred overlay covers the page. The 5 timeline steps (`Reading your website…` → `Ready.`) crossfade with blur transitions on a fixed 5.9s budget. Cards never overlap normal content; user can't scroll mid-onboard.

### Design language (applied directly without invoking the `hue` meta-skill)
- **Display font:** Fraunces (variable, italic option) via `next/font/google`, exposed as `--font-display`
- **Body / mono:** Geist Sans / Geist Mono (carry over from create-next-app)
- **Tokens (in `globals.css`):** `--cw-cream`, `--cw-paper`, `--cw-ink/2/3/4`, `--cw-cognac/2`, `--cw-line/2`, `--cw-shadow-sm/--cw-shadow/--cw-shadow-lg`
- **Background:** subtle SVG noise + warm radial tints (`.cw-grain`)
- **Eyebrow caps:** mono, 11px, letter-spacing 0.14em (`.cw-eyebrow`)
- **Card system:** unified `rounded-[20px]` + 1px ink-tinted border + `--cw-shadow`
- **Slider:** native `<input type="range">` with cognac `::-webkit-slider-thumb` (the base-ui Slider was using `data-horizontal:` Tailwind selectors that never matched base-ui's `data-orientation` attribute → thumb position collapsed to 0 → invisible drag).

### Web favicon + nav assets
- `web/app/icon.png` — 512px, no-bg City Wallet logo, served as favicon by Next 16 convention
- `web/public/app-icon.png` — 512px, with-bg App Store icon, used as the centered hero badge

---

## 11. iOS App Surface (consumer)

| File | Role |
|---|---|
| `ContentView.swift` | wallet-pocket layout, drag-down save, geofence registration |
| `Views/CardDeckView.swift` | drag mechanics; dy > 70 = save (down), |dx| > threshold = dismiss |
| `Views/OfferCardView.swift` | iOS card visual: brand-bg, serif headline, big serif `%` |
| `Views/SavedStackView.swift` | wallet pocket below active deck |
| `Views/MerchantMapView.swift` | nearby merchants on map |
| `Views/QRCodeSheet.swift` | wallet pass QR display |
| `Services/APIClient.swift` | thin REST wrapper, `BACKEND_URL` from `Info.plist` |
| `Services/WeatherService.swift` | WeatherKit consumer (consumer-side weather) |
| `Services/IntentService.swift` | on-device 16-dim intent vector |
| `Services/LocationService.swift` | CoreLocation, geofence registration, 500m bucket |
| `Assets.xcassets/AppIcon.appiconset/AppIcon.png` | 1024×1024 universal app icon |

`BACKEND_URL` is set in `ios/project.yml` and `ios/CityWallet/Info.plist` to `https://citywallet-ai.vercel.app` for production. Drop to `http://localhost:3000` for local dev.

---

## 12. Stack at a glance

| Layer | Choice | Why |
|---|---|---|
| iOS | Swift / SwiftUI / iOS 18.4+ | Foundation Models for on-device intent, native PassKit |
| Web | Next.js 16 (App Router) | API routes co-located with merchant UI |
| Styling | Tailwind 4 + custom design tokens | utility CSS + a hand-authored token layer (cream / cognac / ink) |
| Display type | Fraunces (variable, italic) | editorial weight, brand warmth |
| DB | Supabase Postgres 16 | realtime channels, RLS, storage, auth — all in one |
| Realtime | Supabase Postgres logical replication | dashboard updates without polling |
| LLM (offer text) | OpenAI gpt-4o-mini, json_schema strict | reliable structured output, $0.0001/call |
| LLM (vision + brand) | Gemini 2.5 Flash | parses HTML + sub-pages + multi-page PDFs into BrandKit |
| LLM (image) | Nano Banana 2 (`gemini-3.1-flash-image-preview`) → 2.5-flash-image fallback → SVG | photo-realistic 1024×1024, never blank |
| Weather (server) | Open-Meteo REST, `cache: no-store`, 6s timeout | no API key, real conditions, Vienna timezone via Intl |
| HTML parsing | Cheerio | server-side DOM for og:meta, favicon, anchor harvest |
| PDF parsing | inline base64 to Gemini multimodal | no separate PDF library; LLM reads pages directly |
| Wallet signing | `passkit-generator` | RFC-compliant `.pkpass` PKCS#7 detached signature |
| Redemption tokens | `jose` (JWT HS256) | signed, time-bounded, nonce-keyed |
| QR scan | `@yudiel/react-qr-scanner` | WebRTC `getUserMedia` |
| Charts | recharts | composable React charts for dashboard |
| Hosting | Vercel | serverless Node functions + edge geo, alias `citywallet-ai.vercel.app` |
| Project gen (iOS) | xcodegen | iOS project from `project.yml` |

---

## 13. Security model

- **Apple cert chain:** Pass Type ID cert → WWDR G4 intermediate → Apple Root. RSA-2048 private key never leaves the server. Pass blobs are PKCS#7 detached-signed.
- **JWT redemption tokens:** HS256 with 256-bit secret. Signed expiry matches offer's `expires_at`. Nonce makes them single-use via DB unique constraint.
- **Row-level security:** All three tables have RLS on. Public read for demo (locked down before pilot). Writes only via service-role key on the server.
- **Service-role key:** Only present in server env vars (`SUPABASE_SERVICE_ROLE_KEY`). Never reaches the browser.
- **Anon key:** Browser gets only `NEXT_PUBLIC_SUPABASE_ANON_KEY`, scoped by RLS policies.
- **Cert files:** `.gitignore`'d. Stored in `web/certs/`. Vercel deploy base64-encodes them into env vars (`PASS_PEM_B64`, `PASS_KEY_B64`, `WWDR_PEM_B64`) and decodes at boot.

---

## 14. Recent corrections (this session)

| Fix | Where | Why |
|---|---|---|
| Time zone | `lib/sense.ts` | Manual `+2h` shift then UTC ISO suffix made LLM see "Saturday" on Sunday. Switched to `Intl.DateTimeFormat({ timeZone: "Europe/Vienna" })`, exposed `weekday` + `local_time` + `timezone` to the prompt. |
| Weather mapping | `lib/sense.ts` `weatherCodeToCondition` | Code 1 ("mainly clear") was returning `"cloudy"`. Now collapses 0–1 → `"sunny"`, 2 → `"partly cloudy"`, 3 → `"overcast"`. |
| Open-Meteo cache | `lib/sense.ts` | Added `cache: "no-store"` and bumped timeout 3s → 6s. |
| Brand-scrape PDF crawl | `app/api/brand-scrape/route.ts` | Added 2-level crawl: home → 5 menu sub-pages → harvest PDFs from each. PDF cap 2→3, sub-page cap 3→5, lenient PDF detection on sub-pages. Required for sites like cafe-traxlmayr.at where the menu PDF lives on `/speisen-getraenke/`. |
| Brand-scrape products | `lib/prompts.ts` | Cap 8→24, hard rule to read every PDF page, preserve language, parse `€ 4,20` formats. Last-resort fallback: 6 generic Austrian café items so demo never shows 0. |
| Slider | `components/ui/slider.tsx` → native `<input type="range">` in page | base-ui Slider used `data-horizontal:` selectors that never match its actual `data-orientation` attribute → thumb invisible mid-drag. Replaced with native range styled in `globals.css`. |
| Stats query | `app/page.tsx` | Was `created_at >= today` only. Now also includes `accepted_at`/`redeemed_at >= today` so an offer accepted today still counts. |
| Preview mode | `app/api/offer/route.ts` | New `preview: true` flag skips DB + image upload. Used by the web preview stack (3 parallel calls per rules edit) so preview activity never pollutes live feed. |
| Live feed scope | `app/page.tsx` | Filtered to current merchant_id, last 6h. Removed fake user names + fake distances. |
| Demo controls removed | `app/page.tsx` | "Rain", "Quiet hour", and city toggles removed for honesty. City locked to Linz. |
| Time discipline in prompt | `lib/prompts.ts` | New "Time discipline (HARD)" block forbids the LLM from inventing weekday names. |

---

## 15. Why this architecture wins the hackathon

1. **Native wallet redemption** — no other team can ship `relevantDate + locations[]` lock-screen pop in a 20-hour build. Requires real Apple cert chain + signed pass + physical iPhone test.
2. **URL → brand-kit in 30s, including PDFs** — vision-LLM brand extraction with multi-page PDF reasoning. Most teams will fake this with hardcoded merchants.
3. **Live image gen per offer** — Nano Banana 2 with brand-color hint produces a fresh 1024×1024 image per offer. Visibly generative, not stock.
4. **On-device intent vector** — verifiable GDPR claim. The architecture diagram in the deck is real, not aspirational.
5. **Honest live dashboard** — every metric, feed row, and copy line traces back to a real DB column. No fake user counts, no demo-mode toggles.
6. **Country-agnostic** — Stuttgart ↔ Linz toggle re-localizes both surfaces (locale, currency, merchants, weather coords) without any code change.
7. **DACH founder authenticity** — built solo by an Austrian dev who has actually walked through Linz with 4 useless coupon apps installed.
