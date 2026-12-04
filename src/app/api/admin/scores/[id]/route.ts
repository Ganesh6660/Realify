import type { NextRequest } from "next/server";
import { isAdmin } from "@/lib/admin-auth";
import { json, sameOrigin } from "@/lib/http";
import { getStore } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function DELETE(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  if (!sameOrigin(request)) return json({ error: "Forbidden." }, 403);
  if (!(await isAdmin())) return json({ error: "Please sign in again." }, 401);
  const id = Number((await params).id);
  if (!Number.isSafeInteger(id) || id < 1) return json({ error: "Unknown entry." }, 400);
  await getStore().deleteScore(id);
  return json({ ok: true });
}
