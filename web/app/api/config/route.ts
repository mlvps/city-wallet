import { NextRequest } from "next/server";
import { readFile } from "node:fs/promises";
import path from "node:path";

export const runtime = "nodejs";

export async function GET(req: NextRequest) {
  const city = req.nextUrl.searchParams.get("city") ?? "stuttgart";
  if (!/^[a-z0-9_-]+$/.test(city)) {
    return new Response("bad city", { status: 400 });
  }
  try {
    const file = path.join(process.cwd(), "cities", `${city}.json`);
    const json = await readFile(file, "utf8");
    return new Response(json, {
      headers: { "Content-Type": "application/json", "Cache-Control": "public, max-age=60" }
    });
  } catch {
    return new Response("city not found", { status: 404 });
  }
}
