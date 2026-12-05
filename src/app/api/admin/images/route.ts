import type { NextRequest } from "next/server";
import { attempt, guardAdminWrite } from "@/lib/admin-route";
import { json } from "@/lib/http";
import { addImage } from "@/lib/image-admin";

export const dynamic = "force-dynamic";

const MAX_BYTES = 4 * 1024 * 1024;

/** Adds one picture: multipart form with `file` and `label` ("ai" | "real"). */
export async function POST(request: NextRequest) {
  const denied = await guardAdminWrite(request);
  if (denied) return denied;
  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return json({ error: "Upload a picture." }, 400);
  }
  const file = form.get("file");
  const label = form.get("label");
  if (label !== "ai" && label !== "real") return json({ error: "Choose AI or Real." }, 400);
  if (!(file instanceof Blob) || !file.size) return json({ error: "Upload a picture." }, 400);
  if (file.size > MAX_BYTES) return json({ error: "That picture is too large (over 4 MB)." }, 413);
  return attempt(async () => json({ ok: true, ...(await addImage(Buffer.from(await file.arrayBuffer()), label)) }));
}
