"use client";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { supabaseAnon } from "@/lib/supabase-client";
import { BarChart, Bar, XAxis, YAxis, ResponsiveContainer, Tooltip } from "recharts";

type OfferRow = {
  id: string; merchant_id: string; status: string; created_at: string;
  expires_at: string; redeemed_at: string | null; cashback_cents: number;
  generated_payload: { headline: string };
};
type RedRow = { id: string; offer_id: string; redeemed_at: string; cashback_cents: number };

export default function DashboardPage() {
  const [offers, setOffers] = useState<OfferRow[]>([]);
  const [reds, setReds] = useState<RedRow[]>([]);

  useEffect(() => {
    const sb = supabaseAnon();
    let cancelled = false;
    (async () => {
      const today = new Date(); today.setHours(0,0,0,0);
      const since = today.toISOString();
      const [o, r] = await Promise.all([
        sb.from("offers").select("*").gte("created_at", since).order("created_at", { ascending: false }).limit(50),
        sb.from("redemptions").select("*").gte("redeemed_at", since)
      ]);
      if (cancelled) return;
      if (o.data) setOffers(o.data as OfferRow[]);
      if (r.data) setReds(r.data as RedRow[]);
    })();

    const ch = sb
      .channel("dashboard")
      .on("postgres_changes", { event: "*", schema: "public", table: "offers" }, (p) => {
        const row = p.new as OfferRow;
        setOffers((cur) => [row, ...cur.filter((x) => x.id !== row.id)].slice(0, 50));
      })
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "redemptions" }, (p) => {
        setReds((cur) => [p.new as RedRow, ...cur]);
      })
      .subscribe();

    return () => { cancelled = true; sb.removeChannel(ch); };
  }, []);

  const acceptRate = useMemo(() => {
    if (!offers.length) return 0;
    const accepted = offers.filter((o) => o.status === "accepted" || o.status === "redeemed").length;
    return Math.round((accepted / offers.length) * 100);
  }, [offers]);

  const revenue = useMemo(() => reds.reduce((s, r) => s + r.cashback_cents, 0), [reds]);

  const hourly = useMemo(() => {
    const buckets = Array.from({ length: 24 }, (_, h) => ({ hour: `${h}`, shown: 0, redeemed: 0 }));
    offers.forEach((o) => buckets[new Date(o.created_at).getHours()].shown++);
    reds.forEach((r) => buckets[new Date(r.redeemed_at).getHours()].redeemed++);
    return buckets;
  }, [offers, reds]);

  return (
    <main className="min-h-screen p-6">
      <div className="max-w-6xl mx-auto pt-8">
        <Link href="/" className="text-sm text-muted-foreground hover:underline">← back</Link>
        <h1 className="text-3xl font-bold mt-4 mb-1">Merchant dashboard</h1>
        <p className="text-muted-foreground mb-8">Live across all merchants in city. Filter coming.</p>

        <div className="grid sm:grid-cols-3 gap-4 mb-6">
          <Stat label="Annahmequote heute" value={`${acceptRate}%`} />
          <Stat label="Einlösungen" value={String(reds.length)} />
          <Stat label="Umsatz heute" value={`€${(revenue / 100).toFixed(2)}`} />
        </div>

        <Card className="mb-6">
          <CardHeader><CardTitle>Quiet-hour fill</CardTitle></CardHeader>
          <CardContent style={{ height: 220 }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={hourly}>
                <XAxis dataKey="hour" />
                <YAxis allowDecimals={false} />
                <Tooltip />
                <Bar dataKey="shown" fill="#94a3b8" />
                <Bar dataKey="redeemed" fill="#0ea5e9" />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Live offer feed</CardTitle></CardHeader>
          <CardContent>
            <ul className="divide-y">
              {offers.slice(0, 10).map((o) => (
                <li key={o.id} className="py-3 flex justify-between items-center">
                  <div>
                    <div className="font-medium">{o.generated_payload?.headline ?? "…"}</div>
                    <div className="text-xs text-muted-foreground">{new Date(o.created_at).toLocaleTimeString()}</div>
                  </div>
                  <StatusBadge status={o.status} />
                </li>
              ))}
              {!offers.length && <li className="py-6 text-sm text-muted-foreground">No offers yet.</li>}
            </ul>
          </CardContent>
        </Card>
      </div>
    </main>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <Card>
      <CardContent className="p-6">
        <div className="text-xs uppercase text-muted-foreground">{label}</div>
        <div className="text-3xl font-bold mt-1">{value}</div>
      </CardContent>
    </Card>
  );
}

function StatusBadge({ status }: { status: string }) {
  const variant = status === "redeemed" ? "default" : status === "accepted" ? "secondary" : "outline";
  return <Badge variant={variant}>{status}</Badge>;
}
