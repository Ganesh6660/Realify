// Local images for playing without Supabase (or offline).
//
// Writes images/ai/* and images/real/* to public/i/<id>.webp, and the answer key
// (id -> "ai" | "real") to src/generated/manifest.json, which only server code imports.
// When Supabase is configured the game uses the images uploaded with
// `npm run images:upload` instead, and these local files are ignored.
//
// Runs automatically before `npm run dev` and `npm run build`.

import { mkdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { processImages, summary } from "./image-pipeline.mjs";

const root = path.resolve(import.meta.dirname, "..");
const sourceDir = path.resolve(process.env.IMAGES_DIR || path.join(root, "images"));
const outDir = path.join(root, "public", "i");
const manifestPath = path.join(root, "src", "generated", "manifest.json");

await rm(outDir, { recursive: true, force: true });
await mkdir(outDir, { recursive: true });
await mkdir(path.dirname(manifestPath), { recursive: true });

const { images, problems } = await processImages(sourceDir);
for (const image of images) await writeFile(path.join(outDir, `${image.id}.webp`), image.data);
const manifest = images.map(({ id, label, w, h }) => ({ id, label, w, h }));
await writeFile(manifestPath, JSON.stringify(manifest, null, 2) + "\n");

const n = summary(images);
console.log(`Realify local images: ${n.ai} AI + ${n.real} real = ${n.total} total.`);
for (const problem of problems) console.warn(`  warning: ${problem}`);
