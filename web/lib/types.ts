// Shared types — mirrored on iOS as Codable structs.

export type Tone = "warm" | "playful" | "formal" | "minimalist" | "cozy";

export type Product = {
  name: string;
  price_cents: number;
  category: string;
};

export type BrandKit = {
  logo_url: string | null;
  brand_colors: string[]; // hex with leading #
  tone: Tone;
  products: Product[];
};

export type MerchantRules = {
  goal: string;
  max_discount_pct: number;
  push_items: string[];
};

export type Merchant = {
  id: string;
  city_id: string;
  name: string;
  url: string | null;
  logo_url: string | null;
  brand_colors: string[];
  tone: Tone;
  products: Product[];
  lat: number | null;
  lng: number | null;
  rules: MerchantRules;
};

export type Weather = {
  temp_c: number;
  condition: string;     // overcast | sunny | rain | snow | cloudy
  rain_in_2h: boolean;
};

export type NearbyMerchant = {
  id: string;
  name: string;
  distance_m: number;
  quietness_score: number;
};

export type CompositeContext = {
  city: string;
  timestamp: string;          // ISO-8601 in Europe/Vienna time
  local_time?: string;        // "HH:MM" local
  weekday?: string;           // "Sunday", "Monday", ...
  is_weekend?: boolean;
  timezone?: string;          // e.g. "Europe/Vienna"
  weather: Weather;
  user_intent_vector: number[];
  user_location_bucket: string;
  nearby_merchants: NearbyMerchant[];
  events_within_1km: { name: string; starts_at: string }[];
};

export type OfferTextJSON = {
  headline: string;        // ≤6 words
  subline: string;         // ≤12 words, includes price
  image_prompt: string;    // for Nano Banana 2
  discount_pct: number;
  expiry_minutes: number;
  cta_text: string;
  color_accent: string;    // hex
  tone_used: Tone;
};

export type Offer = OfferTextJSON & {
  id: string;
  merchant_id: string;
  image_url: string | null;
  expires_at: string;
};
