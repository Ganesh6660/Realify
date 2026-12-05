import type { NextRequest } from "next/server";
import { attempt, guardAdminWrite } from "@/lib/admin-route";
import { json, readJson } from "@/lib/http";
import { deleteImage, setImageLabel } from "@/lib/image-admin";

export const dynamic = "force-dynamic";

const validId = (id: string) => /^[0-9a-f]{16}$/.test(id);

/** Changes a picture's answer: { label: "ai" | "real" }. */
export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const denied = await guardAdminWrite(request);
  if (denied) return denied;
  const { id } = await params;
  const { label } = await readJson(request);
  if (!validId(id)) return json({ error: "Unknown picture." }, 400);
  if (label !== "ai" && label !== "real") return json({ error: "Choose AI or Real." }, 400);
  return attempt(async () => {
    await setImageLabel(id, label);
    return json({ ok: true });
  });
}

/** Removes a picture from the game and deletes its file. */
export async function DELETE(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const denied = await guardAdminWrite(request);
  if (denied) return denied;
  const { id } = await params;
  if (!validId(id)) return json({ error: "Unknown picture." }, 400);
  return attempt(async () => {
    await deleteImage(id);
    return json({ ok: true });
  });
}
