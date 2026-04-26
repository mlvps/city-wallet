import type { CompositeContext, NearbyMerchant, Weather } from "./types";
import { supabaseAdmin } from "./supabase";

// Coarse 500m grid bucket — never store raw GPS.
export function locationBucket(lat: number, lng: number): string {
  const latB = Math.round(lat * 222) / 222;   // ~500m latitude
  const lngB = Math.round(lng * 222) / 222;
  return `${latB.toFixed(3)},${lngB.toFixed(3)}`;
}

// Haversine in meters
export function distanceMeters(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const R = 6371000;
  const dLat = (b.lat - a.lat) * Math.PI / 180;
  const dLng = (b.lng - a.lng) * Math.PI / 180;
  const lat1 = a.lat * Math.PI / 180;
  const lat2 = b.lat * Math.PI / 180;
  const x = Math.sin(dLat / 2) ** 2 + Math.sin(dLng / 2) ** 2 * Math.cos(lat1) * Math.cos(lat2);
  return 2 * R * Math.asin(Math.sqrt(x));
}

// Deterministic per (merchant_id, hour). Lower = quieter.
export function quietnessScore(merchantId: string, hour: number): number {
  let h = 0;
  for (let i = 0; i < merchantId.length; i++) h = (h * 31 + merchantId.charCodeAt(i)) >>> 0;
  const base = ((h + hour * 17) % 100) / 100;
  // Bias quieter outside lunch/morning peaks
  const peakBoost = (hour >= 8 && hour <= 10) || (hour >= 12 && hour <= 13) ? 0.6 : 0.2;
  return Math.max(0, Math.min(1, base + peakBoost));
}

/// Time-of-day fit. 0..1 — higher = better match for current hour + weekday.
/// Uses merchant.rules.goal first, then product categories as fallback.
export function timeFitScore(
  m: { name?: string; products?: { name: string; category: string }[]; rules?: { goal?: string } },
  hour: number,
  isWeekend: boolean
): number {
  const goal = (m.rules?.goal ?? "").toLowerCase();
  const cats = (m.products ?? []).map(p => p.category.toLowerCase());
  const name = (m.name ?? "").toLowerCase();
  const blob = [goal, name, ...cats].join(" ");

  // Direct goal-to-hour rules (strong signals)
  const goalMatches: { keys: string[]; hours: [number, number]; weight: number }[] = [
    { keys: ["morning rush", "weekend morning", "weekend brunch"], hours: [6, 11],  weight: 1.0 },
    { keys: ["lunch window", "office lunch"],                       hours: [11, 14], weight: 1.0 },
    { keys: ["afternoon coffee", "afternoon lull", "weekend afternoon", "afternoon"], hours: [14, 17], weight: 1.0 },
    { keys: ["after-work apero", "evening fill", "dinner", "date night"], hours: [17, 22], weight: 1.0 },
    { keys: ["late night"],                                         hours: [21, 26], weight: 1.0 }
  ];

  for (const r of goalMatches) {
    if (r.keys.some(k => goal.includes(k))) {
      return inHourRange(hour, r.hours) ? 1.0 : 0.2;
    }
  }

  // Category-based fit
  const fit: { keys: string[]; hours: [number, number]; weight: number }[] = [
    // 6-10: breakfast — coffee, bread, pastry, juice, brunch
    { keys: ["café", "cafe", "espresso", "kaffee", "coffee", "bakery", "bäckerei", "brot", "pastry", "bagel", "donut", "juice", "smoothie", "brunch"], hours: [6, 11], weight: 1.0 },
    // 11-14: lunch — sandwich, salad, soup, pizza, deli, vegan, asian
    { keys: ["sandwich", "salad", "salat", "soup", "pizza", "deli", "vegan", "burger", "kebab", "sushi", "pho", "trattoria", "bowl"], hours: [11, 15], weight: 1.0 },
    // 14-17: afternoon — café, sweets, ice cream, books, fashion
    { keys: ["café", "cafe", "tea", "torte", "konditorei", "eis", "gelato", "chocolat", "book", "buch", "vinyl", "boutique"], hours: [14, 17], weight: 0.9 },
    // 17-22: dinner / drinks
    { keys: ["restaurant", "trattoria", "steak", "sushi", "pizza", "burger", "wine", "brewery", "bar", "cellar", "brauerei"], hours: [17, 23], weight: 1.0 },
    // 22+: late night
    { keys: ["bar", "wine", "kebab", "burger"], hours: [21, 26], weight: 0.8 }
  ];

  let best = 0.3; // base score so any merchant is still discoverable
  for (const r of fit) {
    if (r.keys.some(k => blob.includes(k)) && inHourRange(hour, r.hours)) {
      best = Math.max(best, r.weight);
    }
  }

  // Weekend bumps for leisure categories
  if (isWeekend && /(book|buch|boutique|vinyl|spa|brunch)/.test(blob)) {
    best = Math.max(best, 0.85);
  }
  return best;
}

function inHourRange(hour: number, range: [number, number]): boolean {
  const [s, e] = range;
  if (e > 24) return hour >= s || hour < (e - 24);
  return hour >= s && hour < e;
}

// Stub weather per city — fallback if Open-Meteo fails.
// Picked spring-defaults that won't mislead copy if the API is down.
export function stubWeather(city: string, override?: Partial<Weather>): Weather {
  const base: Record<string, Weather> = {
    stuttgart: { temp_c: 12, condition: "partly cloudy", rain_in_2h: false },
    linz:      { temp_c: 13, condition: "partly cloudy", rain_in_2h: false }
  };
  return { ...(base[city] ?? base.stuttgart), ...override };
}

/// Real weather via Open-Meteo (no API key). Falls back to stub on failure.
export async function fetchWeather(
  city: string,
  lat: number,
  lng: number,
  override?: Partial<Weather>
): Promise<Weather> {
  try {
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lng}&current=temperature_2m,weather_code&hourly=precipitation&forecast_hours=3&timezone=auto`;
    const res = await fetch(url, { signal: AbortSignal.timeout(6000), cache: "no-store" });
    if (!res.ok) throw new Error(`weather ${res.status}`);
    const data = await res.json() as {
      current?: { temperature_2m?: number; weather_code?: number };
      hourly?: { precipitation?: number[] };
    };
    const temp = data.current?.temperature_2m ?? 10;
    const code = data.current?.weather_code ?? 3;
    const precipNext2h = (data.hourly?.precipitation ?? []).slice(0, 2).reduce((a, b) => a + b, 0);
    return {
      temp_c: temp,
      condition: weatherCodeToCondition(code),
      rain_in_2h: precipNext2h > 0.1,
      ...override
    };
  } catch (e) {
    console.warn("weather fetch failed, using stub:", e);
    return stubWeather(city, override);
  }
}

// Open-Meteo WMO code → human label.
// 0 = clear sky, 1 = mainly clear, 2 = partly cloudy, 3 = overcast.
// We collapse 0-1 to "sunny" since "mainly clear" is, in plain English, sunny.
function weatherCodeToCondition(code: number): string {
  if (code <= 1) return "sunny";
  if (code === 2) return "partly cloudy";
  if (code === 3) return "overcast";
  if (code === 45 || code === 48) return "fog";
  if (code >= 51 && code <= 67) return "rain";
  if (code >= 71 && code <= 86) return "snow";
  if (code >= 95) return "thunderstorm";
  return "overcast";
}

export async function buildContext(args: {
  city: string;
  lat: number;
  lng: number;
  intent_vector: number[];
  weather_override?: Partial<Weather>;
}): Promise<CompositeContext> {
  const sb = supabaseAdmin();
  const { data: merchants } = await sb
    .from("merchants")
    .select("id, name, lat, lng, products, rules")
    .eq("city_id", args.city);

  // Vercel runs in UTC; both demo cities sit in Europe/Vienna (CET/CEST).
  // Use Intl with explicit timeZone so the local clock is always right —
  // no manual offset, no DST drift.
  const tz = "Europe/Vienna";
  const fmt = new Intl.DateTimeFormat("en-US", {
    timeZone: tz,
    year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", second: "2-digit",
    weekday: "long", hour12: false
  });
  const parts = Object.fromEntries(fmt.formatToParts(new Date()).map((p) => [p.type, p.value]));
  const hour = parseInt(parts.hour ?? "0", 10);
  const weekdayName = parts.weekday ?? "Monday";
  const dowMap: Record<string, number> = { Sunday: 0, Monday: 1, Tuesday: 2, Wednesday: 3, Thursday: 4, Friday: 5, Saturday: 6 };
  const dow = dowMap[weekdayName] ?? 1;
  const isWeekend = dow === 0 || dow === 6;
  const localIso = `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}:${parts.second}+02:00`;

  type RawMerchant = {
    id: string; name: string; lat: number | null; lng: number | null;
    products: { name: string; category: string }[];
    rules: { goal?: string };
  };

  const nearby: NearbyMerchant[] = (merchants as RawMerchant[] ?? [])
    .filter((m): m is RawMerchant & { lat: number; lng: number } => m.lat != null && m.lng != null)
    .map((m) => {
      const distance_m = Math.round(distanceMeters(
        { lat: args.lat, lng: args.lng },
        { lat: m.lat, lng: m.lng }
      ));
      // Combined score: lower = better. Distance dominates within ~2km;
      // time-of-day relevance pushes good-fit merchants up at the same range.
      const fit = timeFitScore(m, hour, isWeekend);
      const distanceCost = distance_m;            // m
      const fitPenalty = (1 - fit) * 1500;        // up to ~1.5km equivalent
      const score = distanceCost + fitPenalty;
      return {
        id: m.id, name: m.name, distance_m,
        quietness_score: quietnessScore(m.id, hour),
        _score: score
      } as NearbyMerchant & { _score: number };
    })
    .sort((a, b) => (a as { _score: number })._score - (b as { _score: number })._score)
    .slice(0, 200)
    .map(({ _score, ...rest }) => rest as unknown as NearbyMerchant);

  const weather = await fetchWeather(args.city, args.lat, args.lng, args.weather_override);

  return {
    city: args.city,
    timestamp: localIso,
    local_time: `${parts.hour}:${parts.minute}`,
    weekday: weekdayName,
    is_weekend: isWeekend,
    timezone: tz,
    weather,
    user_intent_vector: args.intent_vector,
    user_location_bucket: locationBucket(args.lat, args.lng),
    nearby_merchants: nearby,
    events_within_1km: []
  } as CompositeContext;
}
