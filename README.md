# City Wallet

Hack-Nation 5th Global AI Hackathon — DSV-Gruppe "Generative City-Wallet" challenge.

> **Spec:** [City Wallet/city-wallet-build-spec.md](City Wallet/city-wallet-build-spec.md)
> **Build plan:** `~/.claude/plans/hey-i-am-at-fluttering-stonebraker.md`

## Architecture

- **Web (`web/`)** — Next.js 16, Tailwind 4, shadcn/ui, deployed to Vercel. Hosts merchant onboarding, rules editor, live dashboard, QR scanner, and ALL `/api/*` routes used by both surfaces.
- **iOS (`ios/`)** — SwiftUI, iOS 18.4+. Single screen: senses context, shows generative offer card, adds Apple Wallet pass with embedded redemption QR, registers geofence on merchant location.
- **Backend** — Supabase (Postgres + realtime + storage) + Gemini (`gemini-3.1-pro-preview` for text/vision, Nano Banana 2 / `gemini-3.1-flash-image` for images) + `passkit-generator` for `.pkpass` signing.

## Setup (do this in order)

### 1. Supabase project
1. Create project at supabase.com → name "city-wallet".
2. Project Settings → API → copy `URL`, `anon key`, `service_role key`.
3. SQL Editor → paste + run [supabase/migrations/0001_init.sql](supabase/migrations/0001_init.sql).
4. SQL Editor → paste + run [supabase/seed.sql](supabase/seed.sql) (8 demo merchants).
5. Database → Replication → enable realtime on `offers` and `redemptions` tables.
6. Storage → New bucket `offer-images`, public, no RLS.

### 2. Gemini API key
- https://aistudio.google.com → Get API key → save as `GEMINI_API_KEY`.

### 3. Apple Pass Type ID + cert
1. Apple Developer → Identifiers → "+" → Pass Type IDs → create `pass.com.melvinmorina.citywallet`.
2. Generate signing cert: download `.cer`, double-click into Keychain, export private key + cert as `pass.p12` (set passphrase).
3. Convert to PEM (passkit-generator works with both p12 and pem; PEM is simpler):
   ```bash
   openssl pkcs12 -in pass.p12 -clcerts -nokeys -out pass.pem -passin pass:YOUR_PASSPHRASE
   openssl pkcs12 -in pass.p12 -nocerts -out pass.key -passin pass:YOUR_PASSPHRASE -passout pass:YOUR_PASSPHRASE
   ```
4. Download Apple WWDR G4 cert from https://www.apple.com/certificateauthority/ (`AppleWWDRCAG4.cer`), convert:
   ```bash
   openssl x509 -inform DER -in AppleWWDRCAG4.cer -out wwdr.pem
   ```
5. Place all three (`pass.pem`, `pass.key`, `wwdr.pem`) in `web/certs/`. **Do NOT commit.**

### 4. Web env
```bash
cd web
cp ../.env.local.example .env.local
# fill in all values
```

### 5. Run web locally
```bash
cd web
npm run dev
# http://localhost:3000
```

Smoke test:
```bash
curl http://localhost:3000/api/health
# {"ok":true,"ts":"..."}
```

### 6. iOS scaffold (Xcode — manual, ~5 min)
1. Xcode → File → New → Project → iOS App → name "CityWallet", SwiftUI, Swift, iOS 18.4 deployment.
2. Bundle ID: `com.melvinmorina.citywallet`.
3. Drag everything in `ios/CityWallet/` (CityWalletApp.swift, ContentView.swift, Models/, Services/, Views/) into the Xcode project ("Copy items if needed" OFF — reference in place).
4. Signing & Capabilities:
   - Add capability: **Wallet**
   - Add capability: **WeatherKit**
   - Add capability: **Background Modes** → tick "Location updates"
5. Info.plist add keys:
   - `NSLocationWhenInUseUsageDescription`: "City Wallet uses your location to show offers near you."
   - `NSLocationAlwaysAndWhenInUseUsageDescription`: "Lock-screen offers near merchants you've saved."
   - `BACKEND_URL`: your Vercel URL (or local tunnel URL like ngrok).
6. Build to physical iPhone (Wallet does not work in simulator).

### 7. Deploy to Vercel
```bash
cd web
npx vercel
# add env vars in Vercel dashboard (all from .env.local + cert paths)
# upload certs: use Vercel CLI `vercel env add` for cert *contents* (base64) or commit a private deploy script
```

> **Cert deployment trick on Vercel:** since `web/certs/` is gitignored, base64-encode each PEM and add as env vars (`PASS_CERT_PEM`, `PASS_KEY_PEM`, `WWDR_PEM`), then have `lib/passkit.ts` decode at runtime. The current `lib/passkit.ts` reads from disk — adapt before deploy.

## API contracts

| Method | Path | Purpose |
|---|---|---|
| GET  | `/api/health` | health |
| GET  | `/api/config?city=<id>` | city JSON |
| POST | `/api/sense` | composite context |
| POST | `/api/offer` | generate offer text + image |
| POST | `/api/brand-scrape` | URL → brand kit |
| GET  | `/api/wallet-pass?offer_id=<id>` | signed `.pkpass` blob |
| POST | `/api/redeem` | validate QR token |
| GET  | `/api/merchant?id=...` or `?city=...` | fetch merchant(s) |
| POST | `/api/merchant/rules` | save rules |

## Demo flow (2 min)

See spec §10. Phone screen-mirrored to laptop via QuickTime; second window shows merchant dashboard.

## Risk register

See plan file under `~/.claude/plans/hey-i-am-at-fluttering-stonebraker.md` § Risk-Driven Cuts.

---

Built solo at Hack-Nation 5th Global AI Hackathon, 2026-04-25/26.
