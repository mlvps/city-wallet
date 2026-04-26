"use client";
import { useState } from "react";
import Link from "next/link";
import { Scanner } from "@yudiel/react-qr-scanner";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

type RedeemResult = {
  ok: boolean; merchant_id?: string; cashback_cents?: number; error?: string;
};

export default function ScanPage() {
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<RedeemResult | null>(null);

  async function handle(value: string) {
    if (busy) return;
    setBusy(true);
    try {
      const res = await fetch("/api/redeem", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token: value })
      });
      const json = await res.json();
      setResult(json);
    } catch (e: unknown) {
      setResult({ ok: false, error: e instanceof Error ? e.message : "network error" });
    } finally {
      setTimeout(() => setBusy(false), 1500);
    }
  }

  return (
    <main className="min-h-screen p-6">
      <div className="max-w-md mx-auto pt-8">
        <Link href="/" className="text-sm text-muted-foreground hover:underline">← back</Link>
        <h1 className="text-3xl font-bold mt-4 mb-1">Scan customer QR</h1>
        <p className="text-muted-foreground mb-6">Hold the customer&apos;s wallet pass in front of the camera.</p>

        <Card>
          <CardHeader><CardTitle>Camera</CardTitle></CardHeader>
          <CardContent>
            <div className="rounded-lg overflow-hidden">
              <Scanner
                onScan={(codes) => codes[0] && handle(codes[0].rawValue)}
                onError={(e) => console.error(e)}
                constraints={{ facingMode: "environment" }}
                paused={busy}
              />
            </div>
          </CardContent>
        </Card>

        {result && (
          <Card className={`mt-4 ${result.ok ? "border-green-500" : "border-red-500"}`}>
            <CardContent className="p-6 text-center">
              {result.ok ? (
                <>
                  <div className="text-5xl mb-2">✓</div>
                  <div className="text-2xl font-bold">+€{((result.cashback_cents ?? 0) / 100).toFixed(2)}</div>
                  <div className="text-muted-foreground">cashback applied</div>
                </>
              ) : (
                <>
                  <div className="text-5xl mb-2">✕</div>
                  <div className="font-bold">{result.error ?? "redemption failed"}</div>
                </>
              )}
              <Button className="mt-4" variant="outline" onClick={() => setResult(null)}>Scan next</Button>
            </CardContent>
          </Card>
        )}
      </div>
    </main>
  );
}
