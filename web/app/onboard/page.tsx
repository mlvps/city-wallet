"use client";
import { useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";

type BrandKitResponse = {
  merchant_id: string;
  logo_url: string | null;
  brand_colors: string[];
  tone: string;
  products: { name: string; price_cents: number; category: string }[];
};

export default function OnboardPage() {
  const [url, setUrl] = useState("");
  const [city, setCity] = useState("stuttgart");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [kit, setKit] = useState<BrandKitResponse | null>(null);

  async function submit() {
    setLoading(true); setError(null); setKit(null);
    try {
      const res = await fetch("/api/brand-scrape", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url, city_id: city })
      });
      if (!res.ok) throw new Error(await res.text());
      setKit(await res.json());
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="min-h-screen p-6">
      <div className="max-w-2xl mx-auto pt-12">
        <Link href="/" className="text-sm text-muted-foreground hover:underline">← back</Link>
        <h1 className="text-3xl font-bold mt-4 mb-1">Merchant onboarding</h1>
        <p className="text-muted-foreground mb-8">
          Paste your website URL. We extract your logo, colors, tone, and product list.
        </p>

        <Card>
          <CardHeader><CardTitle>1. Your website</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <div>
              <Label htmlFor="url">URL</Label>
              <Input id="url" placeholder="https://cafemueller.de"
                     value={url} onChange={(e) => setUrl(e.target.value)} />
            </div>
            <div>
              <Label htmlFor="city">City</Label>
              <select id="city" value={city} onChange={(e) => setCity(e.target.value)}
                      className="w-full border rounded-md h-9 px-3">
                <option value="stuttgart">Stuttgart</option>
                <option value="linz">Linz</option>
              </select>
            </div>
            <Button onClick={submit} disabled={!url || loading}>
              {loading ? "Analyzing site…" : "Extract brand kit"}
            </Button>
            {error && <p className="text-sm text-red-600">{error}</p>}
          </CardContent>
        </Card>

        {kit && (
          <Card className="mt-6">
            <CardHeader><CardTitle>2. Brand kit detected</CardTitle></CardHeader>
            <CardContent className="space-y-4">
              <div>
                <p className="text-xs uppercase text-muted-foreground">Tone</p>
                <Badge>{kit.tone}</Badge>
              </div>
              <div>
                <p className="text-xs uppercase text-muted-foreground mb-2">Colors</p>
                <div className="flex gap-2">
                  {kit.brand_colors.map((c, i) => (
                    <div key={i} className="w-12 h-12 rounded-md border shadow-sm"
                         style={{ background: c }} title={c} />
                  ))}
                </div>
              </div>
              {kit.logo_url && (
                <div>
                  <p className="text-xs uppercase text-muted-foreground mb-2">Logo</p>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={kit.logo_url} alt="logo" className="h-16 object-contain" />
                </div>
              )}
              <div>
                <p className="text-xs uppercase text-muted-foreground mb-2">Products ({kit.products.length})</p>
                <ul className="space-y-1 text-sm">
                  {kit.products.slice(0, 8).map((p, i) => (
                    <li key={i} className="flex justify-between border-b py-1">
                      <span>{p.name}</span>
                      <span className="text-muted-foreground">€{(p.price_cents / 100).toFixed(2)}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <Link href={`/rules?merchant_id=${kit.merchant_id}`}>
                <Button>3. Edit offer rules →</Button>
              </Link>
            </CardContent>
          </Card>
        )}
      </div>
    </main>
  );
}
