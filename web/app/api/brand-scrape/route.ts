import { NextRequest } from "next/server";
import { z } from "zod";
import * as cheerio from "cheerio";
import { extractBrandKit } from "@/lib/gemini";
import { supabaseAdmin } from "@/lib/supabase";
import type { BrandKit } from "@/lib/types";

export const runtime = "nodejs";
export const maxDuration = 60;

const Body = z.object({
  url: z.string().url(),
  city_id: z.string().default("stuttgart"),
  name: z.string().optional()
});

const MENU_HINTS = [
  "menu", "menü", "menu-card", "karte", "speisekarte", "getränk", "getraenk",
  "drinks", "getränke", "getraenke", "kaffee", "coffee", "essen", "food",
  "frühstück", "fruehstueck", "breakfast", "lunch", "mittag", "abend", "preis",
  "price", "preisliste", "tagesangebot", "specials"
];

function looksLikeMenu(text: string): boolean {
  const t = text.toLowerCase();
  return MENU_HINTS.some((h) => t.includes(h));
}

async function fetchSafe(url: string, init?: RequestInit, timeoutMs = 8000): Promise<Response | null> {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), timeoutMs);
  try {
    const r = await fetch(url, { ...init, signal: ctl.signal });
    return r.ok ? r : null;
  } catch {
    return null;
  } finally {
    clearTimeout(t);
  }
}

const FALLBACK_PRODUCTS = [
  { name: "Cappuccino", price_cents: 380, category: "coffee" },
  { name: "Melange", price_cents: 390, category: "coffee" },
  { name: "Espresso", price_cents: 280, category: "coffee" },
  { name: "Apfelstrudel", price_cents: 480, category: "pastry" },
  { name: "Sachertorte", price_cents: 520, category: "pastry" },
  { name: "Frühstück", price_cents: 1290, category: "breakfast" }
];

export async function POST(req: NextRequest) {
  const { url, city_id, name } = Body.parse(await req.json());

  const baseRes = await fetchSafe(url, {
    headers: { "User-Agent": "Mozilla/5.0 CityWalletBot/1.0" }
  }, 10_000);
  if (!baseRes) return new Response("fetch failed", { status: 502 });
  const html = await baseRes.text();

  const $ = cheerio.load(html);
  const ogImage = $('meta[property="og:image"]').attr("content");
  const ogTitle = $('meta[property="og:title"]').attr("content") ?? $("title").text();
  const favicon = $('link[rel~="icon"]').attr("href");

  // 2-level crawl: homepage → menu sub-pages → PDFs found inside sub-pages.
  const baseUrl = new URL(url);
  const seen = new Set<string>();
  const menuPages: string[] = [];
  const pdfUrls: string[] = [];

  function harvestLinks($doc: cheerio.CheerioAPI, sourceUrl: string) {
    $doc("a[href]").each((_, el) => {
      const raw = $doc(el).attr("href") || "";
      const text = $doc(el).text() || "";
      let abs: string;
      try {
        abs = new URL(raw, sourceUrl).toString().split("#")[0];
      } catch {
        return;
      }
      if (seen.has(abs)) return;
      if (new URL(abs).origin !== baseUrl.origin) return;

      const isPdf = /\.pdf(\?|$)/i.test(abs);
      const looksMenu = looksLikeMenu(raw) || looksLikeMenu(text);
      if (isPdf) {
        // Be lenient: any PDF on a menu sub-page is likely the menu.
        if (looksMenu || /menu|karte|speise|preis|getr|drink|food|kaffee/i.test(abs) || sourceUrl !== url) {
          pdfUrls.push(abs);
          seen.add(abs);
        }
      } else if (looksMenu) {
        menuPages.push(abs);
        seen.add(abs);
      }
    });
  }

  harvestLinks($, url);

  // Fetch menu sub-pages in parallel, then harvest PDFs from each.
  const subHtmls = await Promise.all(
    menuPages.slice(0, 5).map(async (u) => {
      const r = await fetchSafe(u, { headers: { "User-Agent": "Mozilla/5.0 CityWalletBot/1.0" } }, 8000);
      if (!r) return null;
      const txt = await r.text();
      try {
        const $sub = cheerio.load(txt);
        harvestLinks($sub, u);
      } catch {
        // ignore parse errors on sub-pages
      }
      return { url: u, html: txt };
    })
  );

  // Fetch up to 3 PDFs as base64 inline data.
  const pdfBuffers = await Promise.all(
    pdfUrls.slice(0, 3).map(async (u) => {
      const r = await fetchSafe(u, { headers: { "User-Agent": "Mozilla/5.0 CityWalletBot/1.0" } }, 15_000);
      if (!r) return null;
      const buf = Buffer.from(await r.arrayBuffer());
      if (buf.byteLength > 6 * 1024 * 1024) return null;
      return { url: u, buf };
    })
  );

  let kit: BrandKit;
  try {
    kit = await extractBrandKit({
      url,
      html,
      extraPages: subHtmls.filter((x): x is { url: string; html: string } => !!x),
      pdfs: pdfBuffers.filter((x) => !!x) as { url: string; buf: Buffer }[]
    });
  } catch (e) {
    console.error("brand kit extract failed", e);
    kit = {
      logo_url: ogImage ?? favicon ?? null,
      brand_colors: ["#A0522D", "#F5E6D3", "#2B1810"],
      tone: "warm",
      products: []
    };
  }

  if (!kit.logo_url) kit.logo_url = ogImage ?? favicon ?? null;

  // Last-resort product fallback so demo never shows zero items.
  if (!kit.products || kit.products.length === 0) {
    kit.products = FALLBACK_PRODUCTS;
  }

  const merchantName = name ?? (ogTitle?.trim() || "New Merchant");

  const sb = supabaseAdmin();
  const { data: existing } = await sb.from("merchants").select("id").eq("url", url).maybeSingle();
  let merchantId = existing?.id as string | undefined;
  if (merchantId) {
    await sb.from("merchants").update({
      logo_url: kit.logo_url,
      brand_colors: kit.brand_colors,
      tone: kit.tone,
      products: kit.products,
      name: merchantName
    }).eq("id", merchantId);
  } else {
    const ins = await sb.from("merchants").insert({
      city_id,
      name: merchantName,
      url,
      logo_url: kit.logo_url,
      brand_colors: kit.brand_colors,
      tone: kit.tone,
      products: kit.products
    }).select("id").single();
    merchantId = ins.data?.id as string;
  }

  return Response.json({
    merchant_id: merchantId,
    name: merchantName,
    ...kit,
    crawled: { menu_pages: menuPages.slice(0, 5), pdfs: pdfUrls.slice(0, 3) }
  });
}
