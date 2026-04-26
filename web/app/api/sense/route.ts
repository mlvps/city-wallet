import { NextRequest } from "next/server";
import { z } from "zod";
import { buildContext } from "@/lib/sense";

export const runtime = "nodejs";

const Body = z.object({
  city: z.string(),
  lat: z.number(),
  lng: z.number(),
  intent_vector: z.array(z.number()).default([]),
  weather_override: z
    .object({
      temp_c: z.number().optional(),
      condition: z.string().optional(),
      rain_in_2h: z.boolean().optional()
    })
    .optional()
});

export async function POST(req: NextRequest) {
  const body = Body.parse(await req.json());
  const ctx = await buildContext(body);
  return Response.json(ctx);
}
