import "server-only";
import { createHash } from "node:crypto";
import sharp, { type OutputInfo } from "sharp";
import { forgetImages } from "./images";
import type { Label } from "./rules";
import { IMAGE_BUCKET, supabaseAdmin } from "./supabase";

// Admin-side picture management (Supabase only). Processing matches
// scripts/image-pipeline.mjs: WebP, max 1600x1200, metadata dropped, named by a
// hash of the pixels so the name says nothing about the answer.

export type AdminImage = { id: string; label: Label; w: number; h: number; addedAt: string };

function db() {
  const client = supabaseAdmin();
  if (!client) throw new Error("Picture uploads need Supabase. Add SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.");
  return client;
}

export async function listImages(): Promise<AdminImage[]> {
  const { data, error } = await db().from("images").select("id, label, w, h, created_at").order("created_at", { ascending: false });
  if (error) throw new Error(`Database error: ${error.message}`);
  return (data ?? []).map((row) => ({ id: row.id, label: row.label, w: row.w, h: row.h, addedAt: row.created_at }));
}

export type AddResult = { id: string; label: Label; duplicate: boolean };

export async function addImage(input: Buffer, label: Label): Promise<AddResult> {
  const client = db();
  let processed: { data: Buffer; info: OutputInfo };
  try {
    processed = await sharp(input, { animated: false, limitInputPixels: 80_000_000 })
      .rotate()
      .resize({ width: 1600, height: 1200, fit: "inside", withoutEnlargement: true })
      .webp({ quality: 84 })
      .toBuffer({ resolveWithObject: true });
  } catch {
    throw new Error("That file isn't a picture we can read. Use JPG, PNG or WebP.");
  }
  const id = createHash("sha256").update(processed.data).digest("hex").slice(0, 16);

  const existing = await client.from("images").select("label").eq("id", id).maybeSingle();
  if (existing.error) throw new Error(`Database error: ${existing.error.message}`);
  if (existing.data) return { id, label: existing.data.label, duplicate: true };

  // File first, then the row, so the game never lists a picture that isn't stored.
  const upload = await client.storage.from(IMAGE_BUCKET).upload(`${id}.webp`, processed.data, {
    contentType: "image/webp",
    cacheControl: "31536000",
    upsert: true,
  });
  if (upload.error) throw new Error(`Upload failed: ${upload.error.message}`);
  const row = await client.from("images").insert({ id, label, w: processed.info.width, h: processed.info.height });
  if (row.error) throw new Error(`Database error: ${row.error.message}`);
  forgetImages();
  return { id, label, duplicate: false };
}

export async function setImageLabel(id: string, label: Label) {
  const { error } = await db().from("images").update({ label }).eq("id", id);
  if (error) throw new Error(`Database error: ${error.message}`);
  forgetImages();
}

export async function deleteImage(id: string) {
  const client = db();
  const row = await client.from("images").delete().eq("id", id);
  if (row.error) throw new Error(`Database error: ${row.error.message}`);
  forgetImages();
  const file = await client.storage.from(IMAGE_BUCKET).remove([`${id}.webp`]);
  if (file.error) throw new Error(`The picture was removed from the game, but its file couldn't be deleted: ${file.error.message}`);
}
