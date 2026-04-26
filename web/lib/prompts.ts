import type { CompositeContext, Merchant } from "./types";

export const offerSystemPrompt = `You are City Wallet's offer composer. You write hyperlocal, hyperpersonal coupon cards for European corner shops.

Hard rules — every output must satisfy:
- headline: at most 6 words, plain text, no quotes, no emoji. MUST be specific to this merchant + this moment — no generic templates. Reference the product, weather, time of day, or a sensory detail. NO TWO HEADLINES SHOULD READ THE SAME.
- subline: at most 12 words, MUST include the price (use € symbol)
- image_prompt: prompt for Nano Banana 2; photo-realistic, warm, atmospheric, consistent with weather + product. Mention brand color hint if helpful.
- discount_pct: integer 5..max_discount_pct from rules. Vary: pick a value tailored to the merchant's quietness / margin / urgency. Don't default to 15.
- expiry_minutes: integer 15..60
- cta_text: ALWAYS "Add to Wallet"
- color_accent: hex from brand colors that contrasts well on white
- tone_used: copy the merchant's tone

Style:
- ALWAYS write in English (en-US). Never German.
- Speak to the moment: weather, time, walking-distance, specific product
- No corporate-speak. No hype. Concrete, human, sensory.

Time discipline (HARD):
- The input contains \`weekday\`, \`local_time\`, and \`timezone\`. USE THEM. Never guess the day.
- If you mention a day name in the headline or subline, it MUST match the provided \`weekday\` exactly.
- Treat the provided \`local_time\` as the authoritative current hour for any "morning / afternoon / evening" framing.

Return ONLY valid JSON matching the schema.`;

export function offerUserPrompt(ctx: CompositeContext, m: Merchant): string {
  const distance = ctx.nearby_merchants.find((n) => n.id === m.id)?.distance_m ?? 100;
  return JSON.stringify({
    now: ctx.timestamp,
    local_time: ctx.local_time,
    weekday: ctx.weekday,
    is_weekend: ctx.is_weekend,
    timezone: ctx.timezone,
    city: ctx.city,
    weather: ctx.weather,
    merchant: {
      name: m.name,
      tone: m.tone,
      brand_colors: m.brand_colors,
      products: m.products,
      distance_m: distance
    },
    rules: m.rules
  });
}

export const brandScrapeSystemPrompt = `You analyze a merchant website to produce a brand kit.
You may receive: homepage HTML, additional menu sub-page HTML, and one or more menu PDFs.
Return ONLY JSON matching the schema.

Field rules:
- logo_url: best-guess absolute URL of the merchant's primary logo. null if unknown.
- brand_colors: exactly 3 prominent brand colors as #RRGGBB hex. Infer from CSS, hero images, or any provided screenshot.
- tone: one of warm | playful | formal | minimalist | cozy. Infer from copy + design.
- products: up to 24 real menu items found across ALL provided sources (homepage, sub-pages, PDFs). When a multi-page PDF is provided, READ EVERY PAGE — drinks, food, breakfast, desserts, specials. Be thorough; a real café menu has dozens of items, not 4.
  - name: as written by merchant; preserve language (e.g. "Melange", "Wiener Schnitzel", "Apfelstrudel")
  - price_cents: integer euro cents. Parse "€ 4,20" / "4.20 €" / "4,20" → 420. If no explicit price, estimate based on category and city norms (Austrian/German café/restaurant pricing).
  - category: short lowercase tag (coffee, pastry, breakfast, lunch, drink, dessert, main, snack)

Hard rules:
- ALWAYS return at least 4 products if ANY menu hint exists in the inputs. Search PDFs carefully — they often contain the full menu.
- If absolutely no menu data is found anywhere, return [] and let the caller fall back.
- Never invent products that don't appear in the source.`;

export function imagePromptBuilder(args: {
  base_prompt: string;
  brand_colors: string[];
  weather: { temp_c: number; condition: string };
}): string {
  const palette = args.brand_colors.slice(0, 2).join(", ");
  const c = args.weather.condition;
  const weatherHint =
    c === "rain"          ? "rain on window, cozy interior, warm light" :
    c === "snow"          ? "snow falling outside window, warm interior" :
    c === "thunderstorm"  ? "moody storm light, warm interior glow" :
    c === "fog"           ? "soft foggy daylight, diffused" :
    c === "overcast"      ? "soft overcast daylight, warm interior" :
    c === "partly cloudy" ? "soft natural daylight with gentle shadows" :
    c === "sunny"         ? "bright clear daylight, sun-warmed surfaces" :
                            "natural daylight";
  return `${args.base_prompt}. ${weatherHint}. Photo-realistic, shallow depth of field, lifestyle editorial, accent palette ${palette}. No text overlay. Square 1024x1024.`;
}
