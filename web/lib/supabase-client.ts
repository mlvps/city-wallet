"use client";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

let _c: SupabaseClient | null = null;

export function supabaseAnon(): SupabaseClient {
  if (_c) return _c;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) throw new Error("Missing public Supabase env");
  _c = createClient(url, key, { realtime: { params: { eventsPerSecond: 10 } } });
  return _c;
}
