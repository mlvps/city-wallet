"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabaseAnon } from "@/lib/supabase-client";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from "recharts";

type BrandKit = {
  merchant_id: string;
  name?: string;
  logo_url: string | null;
  brand_colors: string[];
  tone: string;
  products: { name: string; price_cents: number; category: string }[];
};

type Preview = {
  headline: string;
  subline: string;
  image_url: string | null;
  color_accent: string;
  discount_pct: number;
  expires_at?: string;
};

type OfferRow = {
  id: string;
  merchant_id: string;
  status: string;
  created_at: string;
  expires_at: string;
  accepted_at: string | null;
  redeemed_at: string | null;
  cashback_cents: number;
  generated_payload: { headline: string; subline?: string };
};
type RedRow = { id: string; offer_id: string; redeemed_at: string; cashback_cents: number };

const TIMELINE_STEPS = [
  { label: "Reading your website…", ms: 1500 },
  { label: "Extracting your brand…", ms: 1400 },
  { label: "Learning your tone…", ms: 1100 },
  { label: "Cataloging your menu…", ms: 1300 },
  { label: "Ready.", ms: 600 },
] as const;

export default function Home() {
  // ── top bar / city ──────────────────────────────────────────
  const city = "linz" as const;

  // ── hero / onboard ──────────────────────────────────────────
  const [url, setUrl] = useState("https://www.cafe-traxlmayr.at/");
  const [stepIdx, setStepIdx] = useState(-1);
  const [scraping, setScraping] = useState(false);
  const [scrapeErr, setScrapeErr] = useState<string | null>(null);
  const [kit, setKit] = useState<BrandKit | null>(null);
  const ruleSec = useRef<HTMLDivElement | null>(null);

  // ── rules ──────────────────────────────────────────────────
  const [goal, setGoal] = useState("Move today's leftover pastries");
  const [maxDiscount, setMaxDiscount] = useState(15);
  const [pushItems, setPushItems] = useState<string[]>([]);
  const [previews, setPreviews] = useState<Preview[]>([]);
  const [previewLoading, setPreviewLoading] = useState(false);

  // ── live feed + stats ──────────────────────────────────────
  const [offers, setOffers] = useState<OfferRow[]>([]);
  const [reds, setReds] = useState<RedRow[]>([]);
  const [pulse, setPulse] = useState<string | null>(null);

  // ── timeline runner ────────────────────────────────────────
  const runTimeline = useCallback(() => {
    setStepIdx(0);
    let i = 0;
    const tick = () => {
      i++;
      if (i >= TIMELINE_STEPS.length) return;
      setStepIdx(i);
      setTimeout(tick, TIMELINE_STEPS[i].ms);
    };
    setTimeout(tick, TIMELINE_STEPS[0].ms);
  }, []);

  async function generate() {
    if (!url) return;
    setScrapeErr(null);
    setScraping(true);
    setKit(null);
    runTimeline();
    try {
      const res = await fetch("/api/brand-scrape", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url, city_id: city }),
      });
      if (!res.ok) throw new Error(await res.text());
      const data: BrandKit = await res.json();
      // wait for timeline visual to feel finished
      const totalMs = TIMELINE_STEPS.reduce((s, x) => s + x.ms, 0);
      setTimeout(() => {
        setKit(data);
        setPushItems(data.products.slice(0, 2).map((p) => p.name));
        setScraping(false);
        ruleSec.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      }, Math.max(0, totalMs - 200));
    } catch (e) {
      setScrapeErr(e instanceof Error ? e.message : "scrape failed");
      setScraping(false);
      setStepIdx(-1);
    }
  }

  // ── live preview regen on rules change ─────────────────────
  const ruleKey = useMemo(
    () => JSON.stringify({ goal, maxDiscount, pushItems, kit: kit?.merchant_id }),
    [goal, maxDiscount, pushItems, kit?.merchant_id]
  );

  useEffect(() => {
    if (!kit) return;
    const handle = setTimeout(async () => {
      setPreviewLoading(true);
      try {
        await fetch("/api/merchant/rules", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            merchant_id: kit.merchant_id,
            rules: { goal, max_discount_pct: maxDiscount, push_items: pushItems },
          }),
        });
        const ctxRes = await fetch("/api/sense", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            city,
            lat: 48.3069,
            lng: 14.2858,
            intent_vector: [],
          }),
        });
        const baseCtx = await ctxRes.json();

        // Three parallel previews showing different copy angles the AI is choosing between.
        const results = await Promise.all(
          [0, 1, 2].map(() =>
            fetch("/api/offer", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ context: baseCtx, merchant_id: kit.merchant_id, fast: true, preview: true }),
            }).then((r) => (r.ok ? r.json() : null))
          )
        );
        const valid = results.filter((x): x is Preview => !!x);
        if (valid.length) setPreviews(valid);
      } catch (e) {
        console.error(e);
      } finally {
        setPreviewLoading(false);
      }
    }, 500);
    return () => clearTimeout(handle);
  }, [ruleKey, kit, city, goal, maxDiscount, pushItems]);

  // ── supabase realtime feed ─────────────────────────────────
  useEffect(() => {
    const sb = supabaseAnon();
    let cancelled = false;
    (async () => {
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const since = today.toISOString();
      // Include offers either created today OR accepted/redeemed today (an old
      // offer the user just saved still counts as today's activity).
      const [o, r] = await Promise.all([
        sb
          .from("offers")
          .select("*")
          .or(`created_at.gte.${since},accepted_at.gte.${since},redeemed_at.gte.${since}`)
          .order("created_at", { ascending: false })
          .limit(100),
        sb.from("redemptions").select("*").gte("redeemed_at", since),
      ]);
      if (cancelled) return;
      if (o.data) setOffers(o.data as OfferRow[]);
      if (r.data) setReds(r.data as RedRow[]);
    })();

    const ch = sb
      .channel("home-live")
      .on("postgres_changes", { event: "*", schema: "public", table: "offers" }, (p) => {
        const row = p.new as OfferRow;
        setOffers((cur) => [row, ...cur.filter((x) => x.id !== row.id)].slice(0, 50));
        if (row.status === "redeemed") setPulse(row.id);
      })
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "redemptions" }, (p) => {
        const row = p.new as RedRow;
        setReds((cur) => [row, ...cur]);
        setPulse(row.offer_id);
      })
      .subscribe();

    return () => {
      cancelled = true;
      sb.removeChannel(ch);
    };
  }, []);

  useEffect(() => {
    if (!pulse) return;
    const t = setTimeout(() => setPulse(null), 1400);
    return () => clearTimeout(t);
  }, [pulse]);

  // ── derived stats (city-wide across all merchants today) ─────
  const acceptRate = useMemo(() => {
    if (!offers.length) return 0;
    const accepted = offers.filter((o) => o.status === "accepted" || o.status === "redeemed").length;
    return Math.round((accepted / offers.length) * 100);
  }, [offers]);

  const redemptionsCount = reds.length;
  const revenueCents = reds.reduce((s, r) => s + r.cashback_cents, 0);
  const quietFill = useMemo(() => {
    if (!offers.length) return 0;
    const inQuiet = offers.filter((o) => {
      const h = new Date(o.created_at).getHours();
      return h >= 11 && h < 14;
    }).length;
    return Math.round((inQuiet / offers.length) * 100);
  }, [offers]);

  const hourly = useMemo(() => {
    const buckets = Array.from({ length: 24 }, (_, h) => ({ hour: `${h}`, accept: 0, total: 0, rate: 0 }));
    offers.forEach((o) => {
      const h = new Date(o.created_at).getHours();
      buckets[h].total++;
      if (o.status === "accepted" || o.status === "redeemed") buckets[h].accept++;
    });
    buckets.forEach((b) => (b.rate = b.total ? Math.round((b.accept / b.total) * 100) : 0));
    return buckets;
  }, [offers]);

  const liveFeed = useMemo(() => {
    const cutoff = Date.now() - 6 * 60 * 60 * 1000; // last 6h
    return offers
      .filter((o) => new Date(o.created_at).getTime() >= cutoff)
      .slice(0, 8)
      .map((o) => ({
        id: o.id,
        text: o.generated_payload?.headline ?? "…",
        status: o.status,
        time: relativeTime(o.created_at),
      }));
  }, [offers]);

  return (
    <main className="min-h-screen cw-grain text-[var(--cw-ink)]">
      {/* ── top bar ─────────────────────────────────────────── */}
      <div className="sticky top-0 z-30 backdrop-blur-md" style={{ background: "rgba(244,237,224,0.82)", borderBottom: "1px solid var(--cw-line)" }}>
        <div className="max-w-6xl mx-auto px-6 h-14 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <span className="font-display text-[20px] font-semibold tracking-tight text-[var(--cw-ink)]">
              City Wallet
            </span>
            <span className="hidden sm:inline cw-eyebrow text-[10px]">for merchants</span>
          </div>
          <div className="flex items-center gap-3 text-sm" />

        </div>
      </div>

      <div className="max-w-6xl mx-auto px-6">
        {/* ── 1. hero / onboard ──────────────────────────────── */}
        <section className="pt-16 pb-16 lg:pt-24 lg:pb-24 max-w-3xl mx-auto text-center">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/app-icon.png"
            alt="City Wallet"
            className="mb-7 mx-auto w-[104px] h-[104px] sm:w-[120px] sm:h-[120px] rounded-[28px]"
            style={{ boxShadow: "0 24px 60px -18px rgba(154,74,34,0.42), 0 8px 24px -8px rgba(26,31,44,0.12)" }}
          />
          <div className="cw-eyebrow mb-5">DSV-Gruppe · Hack-Nation 2026 · Linz, Austria</div>
          <h1 className="font-display text-[48px] sm:text-[64px] lg:text-[76px] leading-[1.02] tracking-[-0.02em] text-[var(--cw-ink)] font-medium">
            Your first AI campaign,{" "}
            <span className="italic font-normal" style={{ color: "var(--cw-cognac)" }}>live in 30 seconds.</span>
          </h1>
          <p className="mt-6 text-[17px] leading-[1.55] text-[var(--cw-ink-2)] max-w-[520px] mx-auto">
            Paste your website. We extract your brand, learn your tone, catalog your menu,
            and start generating offers tuned to this hour, this user, this weather.
          </p>

          <div className="mt-10 flex flex-col sm:flex-row gap-2.5 max-w-xl mx-auto">
            <div className="flex-1 relative">
              <Input
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                placeholder="https://your-cafe.com"
                className="h-[54px] px-5 text-[15px] rounded-full bg-white border-[var(--cw-line-2)] shadow-[var(--cw-shadow-sm)] focus-visible:ring-[3px] focus-visible:ring-[var(--cw-cognac-soft)]"
                onKeyDown={(e) => {
                  if (e.key === "Enter") generate();
                }}
              />
            </div>
            <Button
              onClick={generate}
              disabled={!url || scraping}
              className="h-[54px] px-7 rounded-full text-[15px] font-semibold tracking-tight shadow-[var(--cw-shadow)]"
              style={{ background: "var(--cw-cognac)", color: "white" }}
            >
              {scraping ? "Working…" : "Generate"}
            </Button>
          </div>
          {scrapeErr && <p className="text-sm text-red-600 mt-3">{scrapeErr}</p>}

          <div className="mt-7 flex flex-wrap gap-1.5 text-[12px] justify-center text-[var(--cw-ink-3)]">
            <Pill>GDPR-native</Pill>
            <Pill>Geofence redemption</Pill>
            <Pill>URL to brand kit</Pill>
            <Pill>Country-agnostic</Pill>
          </div>
        </section>

        {/* ── 2. brand kit preview ──────────────────────────── */}
        {kit && (
          <section className="pb-16 lg:pb-20">
            <SectionHead num="01" title="Your brand, extracted" />
            <div className="rounded-[20px] bg-white border border-[var(--cw-line-2)] p-6 lg:p-8 shadow-[var(--cw-shadow)]">
              <div className="grid md:grid-cols-4 gap-6">
                <Field label="Logo">
                  {kit.logo_url ? (
                    /* eslint-disable-next-line @next/next/no-img-element */
                    <img src={kit.logo_url} alt="logo" className="h-14 object-contain" />
                  ) : (
                    <div className="h-14 grid place-items-center text-xs text-muted-foreground">none</div>
                  )}
                </Field>
                <Field label="Colors">
                  <div className="flex gap-2">
                    {kit.brand_colors.map((c) => (
                      <div key={c} className="w-10 h-10 rounded-xl border border-black/5 shadow-sm" style={{ background: c }} title={c} />
                    ))}
                  </div>
                </Field>
                <Field label="Tone">
                  <span className="inline-flex items-center px-3 py-1.5 rounded-full text-[13px] font-medium border border-[var(--cw-line-2)]" style={{ background: "var(--cw-paper)", color: "var(--cw-cognac)" }}>
                    {kit.tone}
                  </span>
                </Field>
                <Field label={`Menu (${kit.products.length})`}>
                  <div className="flex flex-wrap gap-1.5 max-h-32 overflow-y-auto pr-1">
                    {kit.products.slice(0, 24).map((p) => (
                      <span key={p.name} className="px-2.5 py-1 rounded-full text-[12px] border border-[var(--cw-line-2)] bg-[var(--cw-paper)] text-[var(--cw-ink-2)]">
                        {p.name}
                        <span className="text-[var(--cw-ink-4)] ml-1 tabular-nums">€{(p.price_cents / 100).toFixed(2)}</span>
                      </span>
                    ))}
                  </div>
                </Field>
              </div>
            </div>
          </section>
        )}

        {/* ── 3. rules + live preview ───────────────────────── */}
        <section ref={ruleSec} className="pb-16 lg:pb-20">
          <SectionHead num={kit ? "02" : "01"} title="Tune the campaign" sub="Three controls. AI handles the rest." />
          <div className="grid md:grid-cols-2 gap-6">
            <div className="rounded-[20px] bg-white border border-[var(--cw-line-2)] p-6 lg:p-8 shadow-[var(--cw-shadow)] space-y-7">
              <div>
                <Label htmlFor="goal" className="cw-eyebrow">Goal</Label>
                <Input
                  id="goal"
                  value={goal}
                  onChange={(e) => setGoal(e.target.value)}
                  placeholder="Move today's leftover pastries"
                  className="mt-2 h-12 rounded-xl border-[var(--cw-line-2)] bg-white text-[15px] focus-visible:ring-[3px] focus-visible:ring-[var(--cw-cognac-soft)]"
                />
              </div>
              <div>
                <div className="flex justify-between items-baseline">
                  <Label className="cw-eyebrow">Max discount</Label>
                  <span className="font-display tabular-nums" style={{ color: "var(--cw-cognac)", fontSize: 26, fontWeight: 500 }}>{maxDiscount}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={30}
                  step={1}
                  value={maxDiscount}
                  onChange={(e) => setMaxDiscount(Number(e.target.value))}
                  className="cognac-slider mt-3 w-full"
                  style={
                    {
                      "--pct": `${(maxDiscount / 30) * 100}%`,
                    } as React.CSSProperties
                  }
                />
                <div className="mt-2 flex justify-between cw-eyebrow tabular-nums">
                  <span>0%</span>
                  <span>30%</span>
                </div>
              </div>
              <div>
                <Label className="cw-eyebrow mb-2 block">Push items</Label>
                <div className="flex flex-wrap gap-1.5">
                  {(kit?.products ?? PLACEHOLDER_PRODUCTS).map((p) => {
                    const on = pushItems.includes(p.name);
                    return (
                      <button
                        key={p.name}
                        type="button"
                        disabled={!kit}
                        onClick={() => setPushItems(on ? pushItems.filter((x) => x !== p.name) : [...pushItems, p.name])}
                        className="px-3 py-1.5 rounded-full border text-[13px] font-medium transition-colors disabled:opacity-50"
                        style={
                          on
                            ? { background: "var(--cw-cognac)", color: "white", borderColor: "var(--cw-cognac)" }
                            : { background: "white", color: "var(--cw-ink-2)", borderColor: "var(--cw-line-2)" }
                        }
                      >
                        {p.name}
                      </button>
                    );
                  })}
                </div>
                {!kit && <p className="text-xs text-[var(--cw-ink-3)] mt-3">Onboard above to load real products.</p>}
              </div>
            </div>

            {/* preview: stacked iOS-style cards */}
            <div className="rounded-[20px] p-6 lg:p-7 border border-[var(--cw-line-2)] shadow-[var(--cw-shadow)]" style={{ background: "var(--cw-cream)" }}>
              <div className="flex items-center justify-between mb-3">
                <span className="cw-eyebrow">Live preview · 3 sample variations</span>
                {previewLoading && <span className="text-[11px] uppercase tracking-[0.14em] font-semibold" style={{ color: "var(--cw-cognac)" }}>regenerating…</span>}
              </div>
              <p className="text-[13px] text-[var(--cw-ink-2)] mb-5 leading-[1.55]">
                Three different cards the AI is choosing between for{" "}
                <strong className="text-[var(--cw-ink)] font-semibold">{kit?.name ?? "your shop"}</strong>,
                tuned to <strong className="font-semibold" style={{ color: "var(--cw-cognac)" }}>your goal: &ldquo;{goal || "…"}&rdquo;</strong>{" "}
                plus the current weather and hour. Each shipped card is picked per-user at delivery time.
              </p>

              {previews.length === 0 ? (
                <div className="aspect-[4/5] grid place-items-center rounded-[18px] border border-dashed border-[var(--cw-line-2)] text-[14px] text-[var(--cw-ink-3)] text-center px-6 bg-white/40">
                  {kit ? "Adjust a rule to generate three live cards." : "Onboard to generate your first cards."}
                </div>
              ) : (
                <div className="space-y-3">
                  {previews.map((p, i) => (
                    <MiniOfferCard
                      key={i}
                      preview={p}
                      merchantName={kit?.name ?? "Café"}
                    />
                  ))}
                </div>
              )}

            </div>
          </div>
        </section>

        {/* ── 4. live offer feed ────────────────────────────── */}
        <section className="pb-16 lg:pb-20">
          <SectionHead num={kit ? "03" : "02"} title="Live offer feed" sub="Every offer generated for any merchant in Linz in the last 6 hours. Each row appears the moment a real user, near a merchant, gets an offer generated for them by the AI. Each card is logged with the weather, hour, and context that applied at that exact moment. Pulled live from Supabase." />
          <div className="rounded-[20px] bg-white border border-[var(--cw-line-2)] shadow-[var(--cw-shadow)] overflow-hidden">
            {liveFeed.length === 0 && (
              <div className="px-6 py-12 text-[14px] text-[var(--cw-ink-3)] text-center max-w-md mx-auto leading-[1.55]">
                Nothing in the last 6 hours. As soon as a real user near any merchant in Linz gets an offer generated for them, the row lands here within a second, tagged with the weather, hour, and context that applied at that moment.
              </div>
            )}
            <ul className="divide-y divide-[var(--cw-line)]">
              {liveFeed.map((row) => (
                <li
                  key={row.id}
                  className="px-5 py-4 flex items-center gap-4 transition-colors"
                  style={pulse === row.id ? { background: "rgba(11, 122, 62, 0.08)" } : undefined}
                >
                  <div className="flex-1 min-w-0">
                    <div className="font-medium text-[15px] text-[var(--cw-ink)] truncate">{row.text}</div>
                    <div className="text-[12px] text-[var(--cw-ink-3)] mt-0.5 tabular-nums">{row.time}</div>
                  </div>
                  <StatusChip status={row.status} />
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* ── 5. today performance ──────────────────────────── */}
        <section className="pb-16 lg:pb-20">
          <SectionHead num={kit ? "04" : "03"} title="Today in Linz" sub="Across every merchant onboarded in Linz today. Accept rate counts cards saved into the user's in-app wallet (drag-down to keep). Redemptions count QR scans at the counter. Revenue is cashback assisted on those redeemed cards." />
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
            <StatCard label="Accept rate" value={`${acceptRate}%`} />
            <StatCard label="Redemptions" value={String(redemptionsCount)} />
            <StatCard label="Revenue assisted" value={`€${(revenueCents / 100).toFixed(2)}`} />
            <StatCard label="Quiet hours filled" value={`${quietFill}%`} />
          </div>

          <div className="rounded-[20px] bg-white border border-[var(--cw-line-2)] p-6 shadow-[var(--cw-shadow)]">
            <div className="flex items-baseline justify-between mb-5">
              <div>
                <div className="cw-eyebrow">Hourly accept rate</div>
                <div className="font-display text-[20px] tracking-[-0.01em] text-[var(--cw-ink)] mt-1.5" style={{ fontWeight: 500 }}>Today, 0 – 24h</div>
              </div>
              <div className="cw-eyebrow">% accepted</div>
            </div>
            <div style={{ height: 220 }}>
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={hourly} margin={{ top: 4, right: 8, bottom: 4, left: -16 }}>
                  <CartesianGrid stroke="rgba(26,31,44,0.06)" vertical={false} />
                  <XAxis dataKey="hour" stroke="var(--cw-ink-4)" fontSize={11} tickLine={false} axisLine={false} />
                  <YAxis stroke="var(--cw-ink-4)" fontSize={11} tickLine={false} axisLine={false} width={32} />
                  <Tooltip
                    contentStyle={{ borderRadius: 12, border: "1px solid rgba(26,31,44,0.10)", background: "white", boxShadow: "var(--cw-shadow)" }}
                    labelStyle={{ color: "var(--cw-ink)", fontWeight: 600 }}
                  />
                  <Line
                    type="monotone"
                    dataKey="rate"
                    stroke="var(--cw-cognac)"
                    strokeWidth={2.5}
                    dot={{ r: 0 }}
                    activeDot={{ r: 5, fill: "#9A4A22" }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
        </section>

        {/* ── footer ────────────────────────────────────────── */}
        <footer className="py-10 mt-6 border-t border-[var(--cw-line-2)] flex flex-wrap items-center gap-x-6 gap-y-2 text-[12px] text-[var(--cw-ink-3)]">
          <span className="font-display text-[15px] tracking-tight text-[var(--cw-ink-2)]">City Wallet</span>
          <span className="cw-eyebrow">DSV-Gruppe · Generative City Wallet</span>
          <span className="ml-auto cw-eyebrow">Hack-Nation 2026</span>
        </footer>
      </div>

      {/* legacy hub link, hidden but accessible */}
      <div className="sr-only">
        <Link href="/onboard">Onboard</Link>
        <Link href="/rules">Rules</Link>
        <Link href="/dashboard">Dashboard</Link>
        <Link href="/scan">Scan</Link>
      </div>

      <OnboardingOverlay open={scraping} stepIdx={stepIdx} url={url} />
    </main>
  );
}

function OnboardingOverlay({ open, stepIdx, url }: { open: boolean; stepIdx: number; url: string }) {
  if (!open) return null;
  const cur = TIMELINE_STEPS[Math.max(0, Math.min(stepIdx, TIMELINE_STEPS.length - 1))];
  const pct = Math.round(((Math.max(0, stepIdx) + 1) / TIMELINE_STEPS.length) * 100);
  let host = "";
  try {
    host = new URL(url).hostname.replace(/^www\./, "");
  } catch {
    host = url;
  }
  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center"
      style={{
        background: "rgba(244,237,224,0.82)",
        backdropFilter: "blur(36px) saturate(140%)",
        WebkitBackdropFilter: "blur(36px) saturate(140%)",
      }}
      role="dialog"
      aria-live="polite"
    >
      <div className="relative w-full max-w-2xl px-8 text-center">
        <div className="cw-eyebrow mb-7">Onboarding {host}</div>

        <div className="relative h-36 sm:h-44 grid place-items-center">
          {TIMELINE_STEPS.map((s, i) => {
            const active = i === Math.max(0, stepIdx);
            return (
              <div
                key={s.label}
                className="absolute inset-0 grid place-items-center transition-all duration-500"
                style={{
                  opacity: active ? 1 : 0,
                  transform: active ? "translateY(0)" : i < stepIdx ? "translateY(-14px)" : "translateY(14px)",
                  filter: active ? "blur(0)" : "blur(8px)",
                }}
              >
                <div
                  className="font-display tracking-[-0.02em] leading-[1.05] text-[var(--cw-ink)]"
                  style={{ fontSize: "clamp(36px, 5.6vw, 56px)", fontWeight: 500 }}
                >
                  {s.label}
                </div>
              </div>
            );
          })}
        </div>

        <div className="mt-10 flex items-center justify-center gap-1.5">
          {TIMELINE_STEPS.map((_, i) => (
            <span
              key={i}
              className="h-[3px] rounded-full transition-all duration-500"
              style={{
                width: i === Math.max(0, stepIdx) ? 36 : 12,
                background: i <= stepIdx ? "var(--cw-cognac)" : "rgba(154,74,34,0.18)",
              }}
            />
          ))}
        </div>

        <div className="mt-6 cw-eyebrow tabular-nums">
          {pct}% · step {Math.max(1, stepIdx + 1)} of {TIMELINE_STEPS.length}
        </div>

        <div className="mt-10">
          <Spinner color={cur.label === "Ready." ? "#0c7a3e" : "var(--cw-cognac)"} />
        </div>
      </div>
    </div>
  );
}

function Spinner({ color }: { color: string }) {
  return (
    <span
      className="inline-block w-7 h-7 rounded-full border-[3px] animate-spin"
      style={{ borderColor: `${color}33`, borderTopColor: color }}
    />
  );
}

// ── helpers ────────────────────────────────────────────────────

function Pill({ children }: { children: React.ReactNode }) {
  return (
    <span className="px-3 py-1.5 rounded-full bg-white/70 border border-[var(--cw-line-2)] text-[var(--cw-ink-2)] font-medium">
      {children}
    </span>
  );
}

function SectionHead({ num, title, sub }: { num: string; title: string; sub?: string }) {
  return (
    <div className="mb-7">
      <div className="flex items-baseline gap-4">
        <span className="cw-eyebrow tabular-nums">{num}</span>
        <div className="flex-1 cw-rule mb-1" />
      </div>
      <h2 className="font-display text-[28px] sm:text-[34px] tracking-[-0.015em] font-medium leading-[1.1] mt-3 text-[var(--cw-ink)]">{title}</h2>
      {sub && <p className="text-[14px] text-[var(--cw-ink-3)] mt-1.5 max-w-xl">{sub}</p>}
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <div className="cw-eyebrow mb-2.5">{label}</div>
      {children}
    </div>
  );
}

function StatCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-[18px] bg-white border border-[var(--cw-line-2)] p-5 shadow-[var(--cw-shadow)]">
      <div className="cw-eyebrow">{label}</div>
      <div
        className="mt-2 font-display tabular-nums tracking-[-0.02em] text-[var(--cw-ink)]"
        style={{ fontSize: 36, lineHeight: 1, fontWeight: 500 }}
      >
        {value}
      </div>
    </div>
  );
}

function StatusChip({ status }: { status: string }) {
  const map: Record<string, { bg: string; fg: string; label: string }> = {
    live: { bg: "var(--cw-paper)", fg: "var(--cw-cognac)", label: "live" },
    pending: { bg: "var(--cw-paper)", fg: "var(--cw-ink-3)", label: "pending" },
    accepted: { bg: "rgba(154,74,34,0.08)", fg: "var(--cw-cognac)", label: "accepted" },
    declined: { bg: "var(--cw-cream-deep)", fg: "var(--cw-ink-3)", label: "declined" },
    redeemed: { bg: "rgba(11,122,62,0.10)", fg: "#0c7a3e", label: "redeemed" },
  };
  const s = map[status] ?? { bg: "var(--cw-paper)", fg: "var(--cw-ink-3)", label: status };
  return (
    <span className="px-2.5 py-1 rounded-full text-[11px] font-semibold uppercase tracking-[0.06em]" style={{ background: s.bg, color: s.fg }}>
      {s.label}
    </span>
  );
}

function MiniOfferCard({
  preview,
  merchantName,
}: {
  preview: Preview;
  merchantName: string;
}) {
  const accent = pickReadableAccent(preview.color_accent);
  return (
    <div
      className="rounded-[18px] overflow-hidden flex items-stretch shadow-[0_8px_20px_-10px_rgba(26,31,44,0.20)]"
      style={{ background: accent, minHeight: 116 }}
    >
      <div className="flex-1 px-4 py-3.5 flex flex-col justify-between min-w-0">
        <div
          className="font-display text-white leading-[1.05] tracking-[-0.01em]"
          style={{ fontSize: 22, fontWeight: 600 }}
        >
          <span className="line-clamp-2">{preview.headline}</span>
        </div>
        <div className="flex items-center gap-1.5 text-[13px] text-white/90 font-medium">
          <span className="truncate">{merchantName}</span>
          <span aria-hidden className="text-white/70">›</span>
        </div>
        <div className="flex items-center gap-1 text-[11px] text-white/80 font-semibold tracking-[0.02em] uppercase">
          <span>{preview.discount_pct}% off · Add to Wallet</span>
        </div>
      </div>
      <div className="flex items-start pt-3 pr-4 pl-1">
        <span
          className="font-display text-white"
          style={{ fontSize: 56, lineHeight: 1, fontWeight: 700, letterSpacing: "-0.02em" }}
        >
          {preview.discount_pct}
        </span>
        <span
          className="font-display text-white/90"
          style={{ fontSize: 22, lineHeight: 1, fontWeight: 700, paddingTop: 8 }}
        >
          %
        </span>
      </div>
    </div>
  );
}

function pickReadableAccent(hex: string): string {
  // mirror iOS isBrownish fallback to coral so cards never look muddy.
  const m = /^#?([0-9a-f]{6})$/i.exec(hex);
  if (!m) return "#E27A5F";
  const v = parseInt(m[1], 16);
  const r = ((v >> 16) & 0xff) / 255;
  const g = ((v >> 8) & 0xff) / 255;
  const b = (v & 0xff) / 255;
  const maxC = Math.max(r, g, b);
  const minC = Math.min(r, g, b);
  const brightness = (maxC + minC) / 2;
  const chroma = maxC - minC;
  const brownish = r >= g && g >= b && r - b < 0.45 && brightness < 0.55 && chroma < 0.35;
  return brownish ? "#E27A5F" : `#${m[1]}`;
}

function relativeTime(iso: string) {
  const ms = Date.now() - new Date(iso).getTime();
  const m = Math.floor(ms / 60000);
  if (m < 1) return "just now";
  if (m < 60) return `${m}m ago`;
  return `${Math.floor(m / 60)}h ago`;
}

const PLACEHOLDER_PRODUCTS = [
  { name: "Cappuccino" },
  { name: "Croissant" },
  { name: "Latte" },
  { name: "Pretzel" },
];

