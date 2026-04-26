import { GoogleGenAI, Type } from "@google/genai";
import type { CompositeContext, Merchant, OfferTextJSON, BrandKit } from "./types";
import { offerSystemPrompt, offerUserPrompt, brandScrapeSystemPrompt, imagePromptBuilder } from "./prompts";

let _ai: GoogleGenAI | null = null;
function ai(): GoogleGenAI {
  if (_ai) return _ai;
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new Error("Missing GEMINI_API_KEY");
  _ai = new GoogleGenAI({ apiKey: key });
  return _ai;
}

// Free-tier-friendly defaults. Override via env to use Gemini 3 once billing on.
const TEXT_MODEL = process.env.GEMINI_TEXT_MODEL || "gemini-2.5-flash";
const FAST_MODEL = process.env.GEMINI_FAST_MODEL || "gemini-2.5-flash";
const IMAGE_MODEL_PRIMARY  = process.env.GEMINI_IMAGE_MODEL || "gemini-3.1-flash-image-preview";
const IMAGE_MODEL_FALLBACK = "gemini-2.5-flash-image";

const offerSchema = {
  type: Type.OBJECT,
  required: ["headline", "subline", "image_prompt", "discount_pct", "expiry_minutes", "cta_text", "color_accent", "tone_used"],
  properties: {
    headline:        { type: Type.STRING },
    subline:         { type: Type.STRING },
    image_prompt:    { type: Type.STRING },
    discount_pct:    { type: Type.INTEGER },
    expiry_minutes:  { type: Type.INTEGER },
    cta_text:        { type: Type.STRING },
    color_accent:    { type: Type.STRING },
    tone_used:       { type: Type.STRING }
  }
} as const;

export async function generateOfferText(args: {
  context: CompositeContext;
  merchant: Merchant;
  fast?: boolean;
}): Promise<OfferTextJSON> {
  const { context, merchant, fast } = args;
  const res = await ai().models.generateContent({
    model: fast ? FAST_MODEL : TEXT_MODEL,
    contents: offerUserPrompt(context, merchant),
    config: {
      systemInstruction: offerSystemPrompt,
      responseMimeType: "application/json",
      responseSchema: offerSchema,
      temperature: 0.85
    }
  });
  const txt = res.text ?? "";
  return JSON.parse(txt) as OfferTextJSON;
}

export async function generateOfferImage(args: {
  base_prompt: string;
  brand_colors: string[];
  weather: { temp_c: number; condition: string };
}): Promise<Buffer> {
  const prompt = imagePromptBuilder(args);

  async function tryModel(model: string): Promise<Buffer | null> {
    try {
      const res = await ai().models.generateContent({ model, contents: prompt });
      const parts = res.candidates?.[0]?.content?.parts ?? [];
      for (const p of parts) {
        if (p.inlineData?.data) return Buffer.from(p.inlineData.data, "base64");
      }
      return null;
    } catch (e: unknown) {
      const status = (e as { status?: number })?.status;
      // 429/403: quota or perms — try fallback. Other errors: rethrow.
      if (status === 429 || status === 403) return null;
      throw e;
    }
  }

  const primary = await tryModel(IMAGE_MODEL_PRIMARY);
  if (primary) return primary;
  const fallback = await tryModel(IMAGE_MODEL_FALLBACK);
  if (fallback) return fallback;
  throw new Error("Image generation failed on all models");
}

const brandKitSchema = {
  type: Type.OBJECT,
  required: ["logo_url", "brand_colors", "tone", "products"],
  properties: {
    logo_url: { type: Type.STRING, nullable: true },
    brand_colors: { type: Type.ARRAY, items: { type: Type.STRING } },
    tone: { type: Type.STRING },
    products: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        required: ["name", "price_cents", "category"],
        properties: {
          name: { type: Type.STRING },
          price_cents: { type: Type.INTEGER },
          category: { type: Type.STRING }
        }
      }
    }
  }
} as const;

export async function extractBrandKit(args: {
  url: string;
  html: string;
  screenshot?: Buffer;
  extraPages?: { url: string; html: string }[];
  pdfs?: { url: string; buf: Buffer }[];
}): Promise<BrandKit> {
  const parts: Array<
    { text: string } | { inlineData: { data: string; mimeType: string } }
  > = [
    { text: `Source URL: ${args.url}\n\nHomepage HTML (truncated):\n${args.html.slice(0, 30_000)}` }
  ];

  for (const sub of args.extraPages ?? []) {
    parts.push({
      text: `\n\n--- Linked menu page: ${sub.url} ---\n${sub.html.slice(0, 20_000)}`
    });
  }

  for (const pdf of args.pdfs ?? []) {
    parts.push({ text: `\n\n--- Menu PDF: ${pdf.url} ---` });
    parts.push({
      inlineData: {
        data: pdf.buf.toString("base64"),
        mimeType: "application/pdf"
      }
    });
  }

  if (args.screenshot) {
    parts.push({
      inlineData: {
        data: args.screenshot.toString("base64"),
        mimeType: "image/png"
      }
    });
  }

  const res = await ai().models.generateContent({
    model: TEXT_MODEL,
    contents: [{ role: "user", parts }],
    config: {
      systemInstruction: brandScrapeSystemPrompt,
      responseMimeType: "application/json",
      responseSchema: brandKitSchema,
      temperature: 0.4
    }
  });
  return JSON.parse(res.text ?? "") as BrandKit;
}
