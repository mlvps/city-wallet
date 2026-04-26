import { NextRequest } from "next/server";
import { z } from "zod";
import { verifyRedeemToken } from "@/lib/jwt";
import { supabaseAdmin } from "@/lib/supabase";

export const runtime = "nodejs";

const Body = z.object({ token: z.string() });

export async function POST(req: NextRequest) {
  const { token } = Body.parse(await req.json());

  let claims;
  try {
    claims = await verifyRedeemToken(token);
  } catch {
    return Response.json({ ok: false, error: "invalid signature" }, { status: 401 });
  }

  if (new Date(claims.expires_at).getTime() < Date.now()) {
    return Response.json({ ok: false, error: "expired" }, { status: 410 });
  }

  const sb = supabaseAdmin();

  // Pull offer for cashback amount
  const { data: o } = await sb.from("offers").select("cashback_cents, status").eq("id", claims.offer_id).single();
  if (!o) return Response.json({ ok: false, error: "offer not found" }, { status: 404 });
  if (o.status === "redeemed") return Response.json({ ok: false, error: "already redeemed" }, { status: 409 });

  // Insert with unique nonce — race-safe single-use
  const { error: insErr } = await sb.from("redemptions").insert({
    offer_id: claims.offer_id,
    merchant_id: claims.merchant_id,
    token_nonce: claims.nonce,
    cashback_cents: o.cashback_cents
  });
  if (insErr) {
    if (insErr.code === "23505") {
      return Response.json({ ok: false, error: "already redeemed" }, { status: 409 });
    }
    return Response.json({ ok: false, error: insErr.message }, { status: 500 });
  }

  await sb.from("offers").update({
    status: "redeemed",
    redeemed_at: new Date().toISOString()
  }).eq("id", claims.offer_id);

  return Response.json({
    ok: true,
    merchant_id: claims.merchant_id,
    cashback_cents: o.cashback_cents
  });
}
