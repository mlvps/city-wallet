import { NextRequest } from "next/server";
import crypto from "node:crypto";
import { supabaseAdmin } from "@/lib/supabase";
import { buildCouponPass } from "@/lib/passkit";
import { signRedeemToken } from "@/lib/jwt";
import type { Merchant, Offer } from "@/lib/types";

export const runtime = "nodejs";
export const maxDuration = 30;

export async function GET(req: NextRequest) {
  const offerId = req.nextUrl.searchParams.get("offer_id");
  if (!offerId) return new Response("offer_id required", { status: 400 });

  const sb = supabaseAdmin();
  const { data: o, error } = await sb.from("offers").select("*").eq("id", offerId).single();
  if (error || !o) return new Response("offer not found", { status: 404 });

  const { data: m, error: mErr } = await sb.from("merchants").select("*").eq("id", o.merchant_id).single();
  if (mErr || !m) return new Response("merchant not found", { status: 404 });

  const merchant = m as unknown as Merchant;
  const offer: Offer = {
    ...(o.generated_payload as Offer),
    id: o.id,
    merchant_id: o.merchant_id,
    image_url: o.image_url,
    expires_at: o.expires_at
  };

  const token = await signRedeemToken({
    offer_id: offer.id,
    merchant_id: merchant.id,
    expires_at: offer.expires_at,
    nonce: crypto.randomUUID()
  });

  await sb.from("offers").update({ status: "accepted", accepted_at: new Date().toISOString() }).eq("id", offer.id);

  const buf = await buildCouponPass({ offer, merchant, signedToken: token });
  return new Response(new Uint8Array(buf), {
    status: 200,
    headers: {
      "Content-Type": "application/vnd.apple.pkpass",
      "Content-Disposition": `attachment; filename="citywallet-${offer.id}.pkpass"`
    }
  });
}
