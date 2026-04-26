import { NextRequest } from "next/server";
import { z } from "zod";
import { generateOfferImage } from "@/lib/gemini";
import { generateOfferTextOpenAI } from "@/lib/openai";
import { supabaseAdmin } from "@/lib/supabase";
import type { Merchant, Offer } from "@/lib/types";

function fallbackOfferText(m: Merchant, ctx: { weather?: { condition?: string; temp_c?: number }; timestamp?: string }) {
  const product = m.products[0];
  const productName = product?.name ?? "Today's pick";
  const priceEur = product ? `€${(product.price_cents / 100).toFixed(2)}` : "€5.00";

  // Determine current "daypart" — drives headline copy fit. Both demo cities
  // are CEST in summer (UTC+2); the lambda runs in UTC, so shift.
  const baseMs = ctx.timestamp ? new Date(ctx.timestamp).getTime() : Date.now();
  const hour = new Date(baseMs + 2 * 60 * 60 * 1000).getUTCHours();
  const daypart =
    hour < 6  ? "lateNight" :
    hour < 11 ? "morning"   :
    hour < 14 ? "lunch"     :
    hour < 17 ? "afternoon" :
    hour < 22 ? "evening"   : "lateNight";

  // Per-merchant variety: weighted hash so common UUID prefixes don't
  // collapse different merchants into the same modulo bucket.
  const seed = m.id + m.name;
  const hash = [...seed].reduce((a, c, i) => (a * 31 + c.charCodeAt(0) * (i + 1)) >>> 0, 7);

  const variants: Record<string, string[]> = {
    morning: [
      `Morning. ${productName} ready.`,
      `Wake up with ${productName}.`,
      `Fresh ${productName}, opening hour.`,
      `Start slow. ${productName}.`
    ],
    lunch: [
      `Lunch run? ${productName}.`,
      `Quick ${productName} fix.`,
      `Midday ${productName}, still hot.`,
      `${productName} between meetings.`
    ],
    afternoon: [
      `Afternoon ${productName} pause.`,
      `Three o'clock ${productName}.`,
      `${productName}, slow afternoon.`,
      `Pick-me-up: ${productName}.`
    ],
    evening: [
      `Evening ${productName} stop.`,
      `Wind down with ${productName}.`,
      `${productName} after work.`,
      `Tonight: ${productName}.`
    ],
    lateNight: [
      `Late ${productName} run.`,
      `Still open. ${productName}.`,
      `Night ${productName} fix.`,
      `Closing soon. ${productName}.`
    ]
  };
  const list = variants[daypart] ?? variants.afternoon;
  const headline = list[hash % list.length].slice(0, 48);

  // Discounts: spread 5–max, deterministic per merchant
  const max = m.rules?.max_discount_pct ?? 20;
  const discount = 5 + (hash % Math.max(1, max - 4));

  return {
    headline,
    subline: product ? `${productName} at ${m.name} for ${priceEur}` : `Today only at ${m.name}`,
    image_prompt: `${productName}, warm light, lifestyle`,
    discount_pct: discount,
    expiry_minutes: 20 + (hash % 40),
    cta_text: "Add to Wallet",
    color_accent: m.brand_colors?.[0] ?? "#A0522D",
    tone_used: m.tone || "warm"
  };
}

function brandGradientSVG(colors: string[], headline: string): Buffer {
  const c = colors.length >= 2 ? colors : ["#A0522D", "#F5E6D3", "#2B1810"];
  const safe = headline.replace(/[<>&]/g, "");
  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024">
  <defs>
    <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="${c[0]}"/>
      <stop offset="60%" stop-color="${c[1] ?? c[0]}"/>
      <stop offset="100%" stop-color="${c[2] ?? c[1] ?? c[0]}"/>
    </linearGradient>
    <radialGradient id="vignette" cx="50%" cy="40%" r="70%">
      <stop offset="0%" stop-color="rgba(255,255,255,0.18)"/>
      <stop offset="100%" stop-color="rgba(0,0,0,0.25)"/>
    </radialGradient>
  </defs>
  <rect width="1024" height="1024" fill="url(#g)"/>
  <rect width="1024" height="1024" fill="url(#vignette)"/>
  <text x="80" y="900" font-family="-apple-system, system-ui, sans-serif" font-size="56" font-weight="700" fill="rgba(255,255,255,0.92)">${safe}</text>
</svg>`;
  return Buffer.from(svg, "utf8");
}

export const runtime = "nodejs";
export const maxDuration = 60;

const Body = z.object({
  context: z.any(),
  merchant_id: z.string().regex(/^[0-9a-f-]{36}$/i),
  fast: z.boolean().optional(),
  preview: z.boolean().optional()
});

export async function POST(req: NextRequest) {
  const body = Body.parse(await req.json());
  const sb = supabaseAdmin();

  const { data: m, error } = await sb
    .from("merchants").select("*").eq("id", body.merchant_id).single();
  if (error || !m) return new Response("merchant not found", { status: 404 });
  const merchant = m as unknown as Merchant;

  const ctx = body.context;
  let text;
  try {
    text = await generateOfferTextOpenAI({ context: ctx, merchant });
  } catch (e) {
    console.error("LLM failed, using deterministic fallback", e);
    text = fallbackOfferText(merchant, ctx);
  }

  const expiresAt = new Date(Date.now() + text.expiry_minutes * 60_000).toISOString();

  // Preview mode: text-only, no DB insert + no image upload + no live-feed pollution.
  if (body.preview) {
    return Response.json({
      ...text,
      id: `preview-${Date.now()}`,
      merchant_id: merchant.id,
      image_url: null,
      expires_at: expiresAt
    });
  }

  const { data: inserted, error: insErr } = await sb
    .from("offers")
    .insert({
      merchant_id: merchant.id,
      context_snapshot: ctx,
      generated_payload: text,
      status: "live",
      cashback_cents: Math.round((merchant.products[0]?.price_cents ?? 500) * (text.discount_pct / 100)),
      expires_at: expiresAt
    })
    .select("id").single();
  if (insErr || !inserted) return new Response("insert failed", { status: 500 });
  const offerId = inserted.id as string;

  // Generate image (skipped for fast=true to preserve Gemini quota for
  // text generation; cards render fine with the brand-gradient SVG).
  let imageUrl: string | null = null;
  let imgBuf: Buffer | null = null;
  if (body.fast) {
    imgBuf = brandGradientSVG(merchant.brand_colors, text.headline);
  } else {
    try {
      imgBuf = await generateOfferImage({
        base_prompt: text.image_prompt,
        brand_colors: merchant.brand_colors,
        weather: ctx.weather
      });
    } catch (e) {
      console.error("image gen failed, using brand-gradient fallback", e);
      imgBuf = brandGradientSVG(merchant.brand_colors, text.headline);
    }
  }

  if (imgBuf) {
    const isSvg = imgBuf[0] === 0x3c; // '<'
    const ext = isSvg ? "svg" : "png";
    const filename = `${offerId}.${ext}`;
    const up = await sb.storage.from("offer-images").upload(filename, imgBuf, {
      contentType: ext === "svg" ? "image/svg+xml" : "image/png",
      upsert: true
    });
    if (!up.error) {
      const { data: pub } = sb.storage.from("offer-images").getPublicUrl(filename);
      imageUrl = pub.publicUrl;
      await sb.from("offers").update({ image_url: imageUrl }).eq("id", offerId);
    }
  }

  const offer: Offer = {
    ...text,
    id: offerId,
    merchant_id: merchant.id,
    image_url: imageUrl,
    expires_at: expiresAt
  };
  return Response.json(offer);
}
