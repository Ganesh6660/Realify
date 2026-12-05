import type { NextRequest } from "next/server";
import { attempt, guardAdminWrite } from "@/lib/admin-route";
import { json, readJson } from "@/lib/http";
import { getStore } from "@/lib/store";

export const dynamic = "force-dynamic";

/** Removes several leaderboard entries: { ids: number[] }. */
export async function POST(request: NextRequest) {
  const denied = await guardAdminWrite(request);
  if (denied) return denied;
  const { ids } = await readJson(request);
  if (!Array.isArray(ids) || !ids.length || ids.length > 1000 || !ids.every((id) => Number.isSafeInteger(id) && id > 0)) {
    return json({ error: "Choose at least one entry." }, 400);
  }
  return attempt(async () => {
    await getStore().deleteScores(ids as number[]);
    return json({ ok: true, removed: ids.length });
  });
}
