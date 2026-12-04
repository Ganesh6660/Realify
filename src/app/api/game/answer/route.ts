import type { NextRequest } from "next/server";
import { answerRound } from "@/lib/game";
import { json, readJson, sameOrigin } from "@/lib/http";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  const receivedAt = Date.now();
  if (!sameOrigin(request)) return json({ error: "Forbidden." }, 403);
  const body = await readJson(request);
  const result = await answerRound(body.runId, body.choice, receivedAt);
  if (!result.ok) return json({ error: result.error }, result.status);
  return json(result);
}
