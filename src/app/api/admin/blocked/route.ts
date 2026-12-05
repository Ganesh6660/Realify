import type { NextRequest } from "next/server";
import { attempt, guardAdminWrite } from "@/lib/admin-route";
import { json, readJson } from "@/lib/http";
import { blockKey, getStore } from "@/lib/store";

export const dynamic = "force-dynamic";

/** Blocks a nickname and removes its leaderboard entry: { nickname, scoreId? }. */
export async function POST(request: NextRequest) {
  const denied = await guardAdminWrite(request);
  if (denied) return denied;
  const { nickname, scoreId } = await readJson(request);
  if (typeof nickname !== "string" || !nickname.trim() || nickname.length > 40) return json({ error: "Enter a nickname to block." }, 400);
  const key = blockKey(nickname);
  if (!key) return json({ error: "Enter a nickname to block." }, 400);
  return attempt(async () => {
    const store = getStore();
    await store.blockName(key, nickname.trim());
    if (Number.isSafeInteger(scoreId) && (scoreId as number) > 0) await store.deleteScores([scoreId as number]);
    return json({ ok: true });
  });
}

/** Unblocks a nickname: { key }. */
export async function DELETE(request: NextRequest) {
  const denied = await guardAdminWrite(request);
  if (denied) return denied;
  const { key } = await readJson(request);
  if (typeof key !== "string" || !key) return json({ error: "Unknown name." }, 400);
  return attempt(async () => {
    await getStore().unblockName(key);
    return json({ ok: true });
  });
}
