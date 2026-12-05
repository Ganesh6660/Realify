import "server-only";
import manifest from "@/generated/manifest.json";
import type { Label } from "./rules";
import { supabaseAdmin } from "./supabase";

export type GameImage = { id: string; label: Label; w: number; h: number };

// With Supabase configured, the pictures and their answers live there (uploaded
// with `npm run images:upload`), never in the Git repository. Without it, the
// game uses the local pictures that build-images.mjs prepares in public/i.
const REFRESH_MS = 30_000;

let override: GameImage[] | null = null;
let cached: { at: number; list: GameImage[] } | null = null;
let loading: Promise<GameImage[]> | null = null;

async function loadFromSupabase(): Promise<GameImage[]> {
  const db = supabaseAdmin()!;
  const { data, error } = await db.from("images").select("id, label, w, h").order("id");
  if (error) throw new Error(`Database error: ${error.message}`);
  return (data ?? []) as GameImage[];
}

/** Every picture in the game, with its answer. Server only. */
export async function getImages(): Promise<GameImage[]> {
  if (override) return override;
  if (!supabaseAdmin()) return manifest as GameImage[];
  if (cached && Date.now() - cached.at < REFRESH_MS) return cached.list;
  loading ??= loadFromSupabase()
    .then((list) => {
      cached = { at: Date.now(), list };
      return list;
    })
    .catch((error) => {
      // Keep playing with the last good list if a refresh fails.
      if (cached) return cached.list;
      throw error;
    })
    .finally(() => {
      loading = null;
    });
  return loading;
}

/** Where the browser loads a picture from. The URL never reveals the answer. */
export function imageUrl(id: string) {
  return !override && supabaseAdmin() ? `/img/${id}` : `/i/${id}.webp`;
}

/** Drops the cached list so the next request sees admin changes straight away (on this server). */
export function forgetImages() {
  cached = null;
}

/** For tests only. */
export function setImagesForTest(list: GameImage[] | null) {
  override = list;
}
