import { getImages } from "@/lib/images";
import { IMAGE_BUCKET, supabaseAdmin } from "@/lib/supabase";

// Serves a game picture from the private Supabase bucket. Names are content
// hashes, so a picture never changes and the CDN may cache it for a year.
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const db = supabaseAdmin();
  if (!db || !/^[0-9a-f]{16}$/.test(id)) return new Response("Not found", { status: 404 });
  if (!(await getImages()).some((image) => image.id === id)) return new Response("Not found", { status: 404 });

  const { data, error } = await db.storage.from(IMAGE_BUCKET).download(`${id}.webp`);
  if (error || !data) return new Response("Not found", { status: 404 });

  return new Response(data, {
    headers: {
      "Content-Type": "image/webp",
      "Cache-Control": "public, max-age=31536000, s-maxage=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
