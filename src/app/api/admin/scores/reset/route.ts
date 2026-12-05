import type { NextRequest } from "next/server";
import { attempt, guardAdminWrite } from "@/lib/admin-route";
import { json, readJson } from "@/lib/http";
import { getStore } from "@/lib/store";

export const dynamic = "force-dynamic";

/** Empties the leaderboard: { confirm: "RESET" }. Games played are kept for the stats. */
export async function POST(request: NextRequest) {
  const denied = await guardAdminWrite(request);
  if (denied) return denied;
  const { confirm } = await readJson(request);
  if (confirm !== "RESET") return json({ error: 'Type RESET to confirm.' }, 400);
  return attempt(async () => {
    await getStore().resetScores();
    return json({ ok: true });
  });
}
