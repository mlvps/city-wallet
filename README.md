# City Wallet

**Hyperlocal AI that drops moment-perfect offers straight into your Apple Wallet, and lets any local shop launch a campaign in 30 seconds by pasting their website URL.**

Built solo for the DSV-Gruppe Generative City-Wallet challenge at Hack-Nation 2026.

---

> Live merchant dashboard: **[citywallet-ai.vercel.app](https://citywallet-ai.vercel.app/)**
> iOS app: TestFlight on request
> Technical deep dive: [TECHNICAL.md](./TECHNICAL.md)

---

## The story

European inner-city retail is dying. Local cafés have no algorithm. Amazon has every algorithm. My parents collect paper voucher stickers that they forget in a drawer. The bakery 80 meters from them has fresh croissants going stale right now. The data exists. The connection does not.

City Wallet is the missing layer. It reads the moment. It generates the card. It drops it into your wallet. Walk past the shop, your lock screen pops the offer.

For merchants, the hardest part of digital marketing was always onboarding. So we removed it. Paste your URL. The AI reads your site, learns your tone, finds your menu (yes, even the PDF), and builds your campaigns.

---

## What it does

**For consumers (iOS):** senses location, weather, time, and merchant transaction density. Generates a card live for this moment. Saves to Apple Wallet with one drag. Lock-screen pop fires when you walk past the merchant. Raw location never leaves the phone.

**For merchants (web):** paste your website URL. 30 seconds later, your brand kit is extracted (logo, three colors, tone, full menu including PDFs). Type one sentence describing your goal. Drag one slider for max discount. Pick the products you want to push. The AI handles the creative.

**For the system:** every voucher is generated, never templated. Every metric on the live dashboard traces to a real database column. Every redemption is single-use, race-safe at the Postgres level.

---

## What makes it different

1. **The wallet is the UI.** Warm leather pocket, stacked voucher cards, Linz map. Editorial design language. Anti-AI-slop on purpose.
2. **Native Apple Wallet pass with geofence.** Real Apple cert chain, PKCS-7 signed. Lock screen pop is OS-handled, not faked.
3. **URL to brand kit in 30 seconds, including PDF menus.** Two-level crawl, multimodal Gemini extraction with strict response schema.
4. **Live image generation per offer.** Fresh 1024 by 1024 hero per card via Nano Banana 2, brand-color hinted, three-tier fallback so cards always render.
5. **On-device intent vector.** Apple Foundation Models on iOS 18.4 produce the 16-dimensional vector. GDPR is architectural, not aspirational.
6. **Honest realtime dashboard.** Supabase logical replication. Zero fake numbers. The dashboard tells the truth even when the truth is zero.
7. **Country-agnostic by configuration.** Add a city with one JSON file plus four database rows. Stuttgart and Linz already share the codebase.

---

## Architecture at a glance

```
┌────────────────────┐     ┌──────────────────────┐     ┌────────────────────┐
│  iOS Consumer App  │     │  Serverless Backend  │     │  Merchant Web App  │
│  Swift / SwiftUI   │ <-> │  Next.js API routes  │ <-> │  Next.js + shadcn  │
│  iOS 18.4+         │     │  Vercel Node runtime │     │  Tailwind 4        │
└────────────────────┘     └──────────┬───────────┘     └────────────────────┘
                                      │
                                      ▼
                        ┌────────────────────────────┐
                        │  Supabase                  │
                        │  Postgres + Realtime + RLS │
                        └────────────────────────────┘
```

iOS handles CoreLocation, PassKit, WeatherKit, on-device intent. Web handles merchant onboarding, rules, dashboard, QR scan. Backend handles context sensing, offer generation, brand scrape, pass signing, redemption.

Full architecture, data model, security model, and design decisions live in [TECHNICAL.md](./TECHNICAL.md).

---

## Stack

| Layer | Choice |
|---|---|
| iOS | Swift, SwiftUI, iOS 18.4 |
| Web | Next.js 16 (App Router), Tailwind 4, Fraunces |
| Database | Supabase Postgres 16 with realtime |
| Offer text | OpenAI gpt-4o-mini, strict json_schema |
| Brand extraction | Gemini 2.5 Flash, multimodal (HTML + PDF) |
| Image generation | Nano Banana 2 with Gemini fallback and SVG fallback |
| Wallet pass | passkit-generator with full Apple cert chain |
| Redemption | jose JWT (HS256), Postgres UNIQUE nonce |
| Hosting | Vercel Node runtime |

---

## Built by

Melvin Morina, solo, in the hackathon window, between Linz and Vienna.

For DSV-Gruppe, the German Savings Banks Financial Group, and the corner shops they serve.
