import { readFile } from "node:fs/promises";
import path from "node:path";
import { PKPass } from "passkit-generator";
import type { Merchant, Offer } from "./types";

// 1x1 transparent PNG as ultra-fallback for pass assets if real ones missing.
const TINY_PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABAQMAAAAl21bKAAAAA1BMVEX///+nxBvIAAAAAXRSTlMAQObYZgAAAApJREFUeJxjYAAAAAIAAUivpHEAAAAASUVORK5CYII=",
  "base64"
);

async function loadCert(envKey: string, fallback: string): Promise<Buffer> {
  // Vercel deploy: PEMs supplied as base64 env vars (PASS_PEM_B64, PASS_KEY_B64, WWDR_PEM_B64).
  const b64Key = `${envKey.replace(/_PATH$/, "")}_B64`;
  const b64 = process.env[b64Key];
  if (b64) return Buffer.from(b64, "base64");
  const p = process.env[envKey] ?? fallback;
  return await readFile(path.resolve(process.cwd(), p));
}

function hexToRgb(hex: string): string {
  const h = hex.replace("#", "");
  const r = parseInt(h.slice(0, 2), 16);
  const g = parseInt(h.slice(2, 4), 16);
  const b = parseInt(h.slice(4, 6), 16);
  return `rgb(${r}, ${g}, ${b})`;
}

// Pick a foreground hex with high contrast against the bg.
function contrastFg(bgHex: string): string {
  const h = bgHex.replace("#", "");
  const r = parseInt(h.slice(0, 2), 16);
  const g = parseInt(h.slice(2, 4), 16);
  const b = parseInt(h.slice(4, 6), 16);
  const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return lum > 0.55 ? "rgb(20, 20, 20)" : "rgb(255, 255, 255)";
}

async function loadAsset(filename: string): Promise<Buffer> {
  try {
    return await readFile(path.resolve(process.cwd(), "passes/coupon.pass", filename));
  } catch {
    return TINY_PNG;
  }
}

export async function buildCouponPass(args: {
  offer: Offer;
  merchant: Merchant;
  signedToken: string;
}): Promise<Buffer> {
  const { offer, merchant, signedToken } = args;

  const teamId = process.env.APPLE_TEAM_ID!;
  const passTypeId = process.env.PASS_TYPE_ID!;
  const passphrase = process.env.PASS_CERT_PASSPHRASE || undefined;

  const signerCert = await loadCert("PASS_CERT_PATH", "./certs/pass.pem");
  const signerKey  = await loadCert("PASS_KEY_PATH", "./certs/pass.key");
  const wwdr       = await loadCert("WWDR_CERT_PATH", "./certs/wwdr.pem");

  const bg = merchant.brand_colors[0] ?? "#A0522D";

  const passJson = {
    formatVersion: 1,
    passTypeIdentifier: passTypeId,
    teamIdentifier: teamId,
    organizationName: merchant.name,
    description: `${merchant.name} — City Wallet Offer`,
    serialNumber: offer.id,
    relevantDate: offer.expires_at,
    backgroundColor: hexToRgb(bg),
    foregroundColor: contrastFg(bg),
    labelColor: contrastFg(bg),
    logoText: merchant.name,
    locations: merchant.lat != null && merchant.lng != null
      ? [{
          latitude: merchant.lat,
          longitude: merchant.lng,
          relevantText: offer.headline
        }]
      : [],
    barcodes: [{
      message: signedToken,
      format: "PKBarcodeFormatQR",
      messageEncoding: "iso-8859-1"
    }],
    coupon: {
      primaryFields: [
        { key: "discount", label: "Discount", value: `${offer.discount_pct}%` }
      ],
      secondaryFields: [
        { key: "headline", label: "Offer", value: offer.headline }
      ],
      auxiliaryFields: [
        { key: "valid", label: "Valid until", value: new Date(offer.expires_at).toLocaleTimeString("de-DE", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Vienna" }) }
      ],
      backFields: [
        { key: "details", label: "Details", value: offer.subline },
        { key: "merchant", label: "Merchant", value: merchant.name }
      ]
    }
  };

  const pass = new PKPass(
    {
      "pass.json": Buffer.from(JSON.stringify(passJson)),
      "icon.png":   await loadAsset("icon.png"),
      "icon@2x.png": await loadAsset("icon@2x.png"),
      "logo.png":   await loadAsset("logo.png"),
      "logo@2x.png": await loadAsset("logo@2x.png")
    },
    {
      signerCert,
      signerKey,
      wwdr,
      ...(passphrase ? { signerKeyPassphrase: passphrase } : {})
    }
  );

  return Buffer.from(pass.getAsBuffer());
}
