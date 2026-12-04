import type { NextRequest } from "next/server";
import { startGame } from "@/lib/game";
import { json, readJson, sameOrigin } from "@/lib/http";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  if (!sameOrigin(request)) return json({ error: "Forbidden." }, 403);
  const body = await readJson(request);
  const result = await startGame(body.nickname);
  if (!result.ok) return json({ error: result.error }, result.status);
  return json(result, 201);
}
