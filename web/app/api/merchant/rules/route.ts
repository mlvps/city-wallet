import { NextRequest } from "next/server";
import { z } from "zod";
import { supabaseAdmin } from "@/lib/supabase";

export const runtime = "nodejs";

const Body = z.object({
  merchant_id: z.string().regex(/^[0-9a-f-]{36}$/i),
  rules: z.object({
    goal: z.string(),
    max_discount_pct: z.number().min(0).max(50),
    push_items: z.array(z.string())
  })
});

export async function POST(req: NextRequest) {
  const { merchant_id, rules } = Body.parse(await req.json());
  const sb = supabaseAdmin();
  const { error } = await sb.from("merchants").update({ rules }).eq("id", merchant_id);
  if (error) return new Response(error.message, { status: 500 });
  return Response.json({ ok: true });
}
