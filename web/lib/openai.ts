import OpenAI from "openai";
import type { CompositeContext, Merchant, OfferTextJSON } from "./types";
import { offerSystemPrompt, offerUserPrompt } from "./prompts";

let _client: OpenAI | null = null;
function client(): OpenAI {
  if (_client) return _client;
  const key = process.env.OPENAI_API_KEY;
  if (!key) throw new Error("Missing OPENAI_API_KEY");
  _client = new OpenAI({ apiKey: key });
  return _client;
}

// gpt-4o-mini: ~$0.15/1M input, $0.60/1M output. ~$0.0001 per offer call.
// $20 credits → ~200k offers. Plenty for the demo.
const MODEL = process.env.OPENAI_MODEL || "gpt-4o-mini";

const offerJsonSchema = {
  name: "Offer",
  strict: true,
  schema: {
    type: "object",
    additionalProperties: false,
    required: [
      "headline", "subline", "image_prompt",
      "discount_pct", "expiry_minutes",
      "cta_text", "color_accent", "tone_used"
    ],
    properties: {
      headline:       { type: "string" },
      subline:        { type: "string" },
      image_prompt:   { type: "string" },
      discount_pct:   { type: "integer" },
      expiry_minutes: { type: "integer" },
      cta_text:       { type: "string" },
      color_accent:   { type: "string" },
      tone_used:      { type: "string" }
    }
  }
} as const;

export async function generateOfferTextOpenAI(args: {
  context: CompositeContext;
  merchant: Merchant;
}): Promise<OfferTextJSON> {
  const { context, merchant } = args;
  const res = await client().chat.completions.create({
    model: MODEL,
    messages: [
      { role: "system", content: offerSystemPrompt },
      { role: "user",   content: offerUserPrompt(context, merchant) }
    ],
    response_format: { type: "json_schema", json_schema: offerJsonSchema },
    temperature: 0.85
  });
  const txt = res.choices[0]?.message?.content ?? "";
  return JSON.parse(txt) as OfferTextJSON;
}
