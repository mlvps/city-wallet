import { NextRequest } from "next/server";
import { supabaseAdmin } from "@/lib/supabase";

export const runtime = "nodejs";

export async function GET(req: NextRequest) {
  const id = req.nextUrl.searchParams.get("id");
  const city = req.nextUrl.searchParams.get("city");
  const sb = supabaseAdmin();

  if (id) {
    const { data, error } = await sb.from("merchants").select("*").eq("id", id).single();
    if (error || !data) return new Response("not found", { status: 404 });
    return Response.json(data);
  }

  if (city) {
    const { data, error } = await sb.from("merchants").select("*").eq("city_id", city);
    if (error) return new Response(error.message, { status: 500 });
    return Response.json(data ?? []);
  }

  return new Response("id or city required", { status: 400 });
}
