// Uploads images/ai/* and images/real/* to Supabase, so the game can use them
// without the pictures (or the answers) ever being in the Git repository.
//
//   npm run images:upload            add new pictures
//   npm run images:upload -- --prune also remove pictures that are no longer
//                                    in the images/ folders
//
// Pictures are processed exactly like local ones (WebP, resized, metadata
// stripped, hashed name), stored in the private "game-images" bucket, and listed
// with their answer in the "images" table. Both are readable only with the
// service_role key. The live site picks up changes within about a minute.
//
// Needs SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY (read from .env.local).

import path from "node:path";
import { createClient } from "@supabase/supabase-js";
import { processImages, summary } from "./image-pipeline.mjs";

const BUCKET = "game-images";
const root = path.resolve(import.meta.dirname, "..");
const sourceDir = path.resolve(process.env.IMAGES_DIR || path.join(root, "images"));
const prune = process.argv.includes("--prune");

const url = process.env.SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) {
  console.error("Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in .env.local first.");
  process.exit(1);
}
const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });

function fail(step, error) {
  console.error(`Could not ${step}: ${error.message}`);
  if (/relation .*images.* does not exist|Could not find the table/i.test(error.message)) {
    console.error("Run supabase/schema.sql in the Supabase SQL Editor first.");
  }
  process.exit(1);
}

// 1. Make sure the private bucket exists.
const bucket = await db.storage.getBucket(BUCKET);
if (bucket.error) {
  const created = await db.storage.createBucket(BUCKET, { public: false, allowedMimeTypes: ["image/webp"] });
  if (created.error) fail("create the storage bucket", created.error);
  console.log(`Created the private storage bucket "${BUCKET}".`);
} else if (bucket.data.public) {
  console.error(`The bucket "${BUCKET}" is public. Make it private in Supabase → Storage, then run this again.`);
  process.exit(1);
}

// 2. Process the local pictures.
const { images, problems } = await processImages(sourceDir);
for (const problem of problems) console.warn(`  warning: ${problem}`);
const local = summary(images);
console.log(`Found ${local.ai} AI + ${local.real} real pictures in ${path.relative(root, sourceDir) || "."}.`);

// 3. Upload the ones Supabase doesn't have yet (file first, then the row).
const existing = await db.from("images").select("id, label");
if (existing.error) fail("read the images table", existing.error);
const known = new Map(existing.data.map((row) => [row.id, row.label]));

let added = 0;
for (const image of images) {
  if (known.get(image.id) === image.label) continue;
  const upload = await db.storage.from(BUCKET).upload(`${image.id}.webp`, image.data, {
    contentType: "image/webp",
    cacheControl: "31536000",
    upsert: true,
  });
  if (upload.error) fail(`upload ${image.label} picture ${image.id}`, upload.error);
  const row = await db.from("images").upsert({ id: image.id, label: image.label, w: image.w, h: image.h });
  if (row.error) fail(`save picture ${image.id}`, row.error);
  added++;
}

// 4. Optionally remove pictures that are gone from the local folders.
let removed = 0;
const stale = [...known.keys()].filter((id) => !images.some((image) => image.id === id));
if (prune && stale.length) {
  const rows = await db.from("images").delete().in("id", stale);
  if (rows.error) fail("remove old pictures", rows.error);
  const files = await db.storage.from(BUCKET).remove(stale.map((id) => `${id}.webp`));
  if (files.error) fail("delete old picture files", files.error);
  removed = stale.length;
}

// 5. Report what the game now has.
const after = await db.from("images").select("label");
if (after.error) fail("count the pictures", after.error);
const live = { ai: after.data.filter((r) => r.label === "ai").length, real: after.data.filter((r) => r.label === "real").length };
console.log(`Uploaded ${added} new, removed ${removed}. Supabase now has ${live.ai} AI + ${live.real} real = ${live.ai + live.real} pictures.`);
if (!prune && stale.length) {
  console.log(`${stale.length} picture(s) in Supabase are no longer in your folders. Run "npm run images:upload -- --prune" to remove them.`);
}
if (!live.ai || !live.real) console.warn("  warning: the game needs at least one AI and one real picture.");
