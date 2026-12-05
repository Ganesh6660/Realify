import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

/** Private storage bucket holding the game pictures (see scripts/upload-images.mjs). */
export const IMAGE_BUCKET = "game-images";

let client: SupabaseClient | null | undefined;

/**
 * The server's Supabase client (service_role key), or null when Supabase isn't
 * configured. Kept per module load so a code change in development gets a fresh one.
 */
export function supabaseAdmin(): SupabaseClient | null {
  if (client !== undefined) return client;
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  client = url && key ? createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } }) : null;
  return client;
}
