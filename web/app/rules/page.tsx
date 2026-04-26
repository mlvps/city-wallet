"use client";
import { Suspense, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";

function RulesInner() {
  const params = useSearchParams();
  const merchantId = params.get("merchant_id");
  const [merchant, setMerchant] = useState<{ id: string; name: string; city_id: string; products: { name: string }[]; rules: { goal: string; max_discount_pct: number; push_items: string[] } } | null>(null);
  const [goal, setGoal] = useState("");
  const [maxDiscount, setMaxDiscount] = useState(15);
  const [pushItems, setPushItems] = useState<string[]>([]);
  type Preview = { headline: string; subline: string; image_url: string | null; color_accent: string; discount_pct: number };
  const [preview, setPreview] = useState<Preview | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);

  useEffect(() => {
    if (!merchantId) return;
    fetch(`/api/merchant?id=${merchantId}`).then(async (r) => {
      if (!r.ok) return;
      const m = await r.json();
      setMerchant(m);
      setGoal(m.rules?.goal ?? "");
      setMaxDiscount(m.rules?.max_discount_pct ?? 15);
      setPushItems(m.rules?.push_items ?? []);
    });
  }, [merchantId]);

  // debounced preview regen
  const ruleKey = useMemo(() => JSON.stringify({ goal, maxDiscount, pushItems }), [goal, maxDiscount, pushItems]);
  useEffect(() => {
    if (!merchant) return;
    const handle = setTimeout(async () => {
      setPreviewLoading(true);
      try {
        // First save rules
        await fetch("/api/merchant/rules", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ merchant_id: merchant.id, rules: { goal, max_discount_pct: maxDiscount, push_items: pushItems } })
        });
        // Build stub context
        const ctxRes = await fetch("/api/sense", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ city: merchant.city_id, lat: 48.7775, lng: 9.1809, intent_vector: [] })
        });
        const ctx = await ctxRes.json();
        const offerRes = await fetch("/api/offer", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ context: ctx, merchant_id: merchant.id, fast: true })
        });
        if (!offerRes.ok) throw new Error("offer gen failed");
        setPreview(await offerRes.json());
      } catch (e) {
        console.error(e);
      } finally {
        setPreviewLoading(false);
      }
    }, 600);
    return () => clearTimeout(handle);
  }, [ruleKey, merchant, goal, maxDiscount, pushItems]);

  if (!merchantId) return <div className="p-6">Missing merchant_id.</div>;
  if (!merchant) return <div className="p-6">Loading…</div>;

  return (
    <main className="min-h-screen p-6">
      <div className="max-w-5xl mx-auto pt-8">
        <Link href="/" className="text-sm text-muted-foreground hover:underline">← back</Link>
        <h1 className="text-3xl font-bold mt-4 mb-1">{merchant.name} · Rules</h1>
        <p className="text-muted-foreground mb-8">Edit and watch the offer regenerate live.</p>

        <div className="grid md:grid-cols-2 gap-6">
          <Card>
            <CardHeader><CardTitle>Rules</CardTitle></CardHeader>
            <CardContent className="space-y-6">
              <div>
                <Label htmlFor="goal">Goal</Label>
                <Input id="goal" value={goal} onChange={(e) => setGoal(e.target.value)}
                       placeholder="fill quiet hours" />
              </div>
              <div>
                <Label>Max discount: {maxDiscount}%</Label>
                <Slider min={0} max={30} step={1} value={[maxDiscount]}
                        onValueChange={(v) => {
                          const arr = v as number[];
                          setMaxDiscount(arr[0]);
                        }} />
              </div>
              <div>
                <Label className="mb-2 block">Push items</Label>
                <div className="flex flex-wrap gap-2">
                  {merchant.products.map((p) => {
                    const on = pushItems.includes(p.name);
                    return (
                      <button key={p.name} type="button"
                        onClick={() => setPushItems(on ? pushItems.filter((x) => x !== p.name) : [...pushItems, p.name])}
                        className={`px-3 py-1.5 rounded-full border text-sm ${on ? "bg-primary text-primary-foreground" : "bg-background"}`}>
                        {p.name}
                      </button>
                    );
                  })}
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>Live preview {previewLoading && <Badge>regenerating…</Badge>}</CardTitle></CardHeader>
            <CardContent>
              {!preview ? (
                <p className="text-muted-foreground text-sm">Edit a rule to see the preview.</p>
              ) : (
                <div className="rounded-xl overflow-hidden border" style={{ borderColor: preview.color_accent }}>
                  {preview.image_url && (
                    /* eslint-disable-next-line @next/next/no-img-element */
                    <img src={preview.image_url} alt="" className="w-full aspect-square object-cover" />
                  )}
                  <div className="p-4 space-y-2">
                    <h3 className="text-xl font-bold leading-tight" style={{ color: preview.color_accent }}>{preview.headline}</h3>
                    <p className="text-sm text-muted-foreground">{preview.subline}</p>
                    <div className="flex justify-between items-center pt-2">
                      <Badge variant="outline">{preview.discount_pct}% off</Badge>
                      <span className="text-xs text-muted-foreground">Add to Wallet →</span>
                    </div>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </main>
  );
}

export default function RulesPage() {
  return <Suspense fallback={<div className="p-6">Loading…</div>}><RulesInner /></Suspense>;
}
