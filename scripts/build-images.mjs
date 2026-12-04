// Turns images/ai/* and images/real/* into game-ready files.
//
// - Every image is re-encoded to WebP (max 1600x1200) so EXIF, camera data,
//   AI-tool metadata and the original filename are all thrown away.
// - Each output file is named after a hash of its pixels, so the name
//   says nothing about the answer: public/i/3f9a0c1d2e4b5a6c.webp
// - The answer key (id -> "ai" | "real") goes to src/generated/manifest.json,
//   which is only ever imported by server code and never sent to browsers.
//
// Runs automatically before `npm run dev` and `npm run build`.

import { createHash } from "node:crypto";
import { mkdir, readdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

const root = path.resolve(import.meta.dirname, "..");
const sourceDir = path.resolve(process.env.IMAGES_DIR || path.join(root, "images"));
const outDir = path.join(root, "public", "i");
const manifestPath = path.join(root, "src", "generated", "manifest.json");
const LABELS = ["ai", "real"];
const EXTENSIONS = new Set([".jpg", ".jpeg", ".png", ".webp", ".avif", ".gif", ".tif", ".tiff"]);

await rm(outDir, { recursive: true, force: true });
await mkdir(outDir, { recursive: true });
await mkdir(path.dirname(manifestPath), { recursive: true });

const manifest = [];
const seen = new Map();
const problems = [];

for (const label of LABELS) {
  const dir = path.join(sourceDir, label);
  let files = [];
  try {
    files = (await readdir(dir, { withFileTypes: true }))
      .filter((entry) => entry.isFile() && EXTENSIONS.has(path.extname(entry.name).toLowerCase()))
      .map((entry) => entry.name)
      .sort();
  } catch {
    // Folder missing: treat as empty.
  }

  for (const name of files) {
    const source = path.join(dir, name);
    try {
      const { data, info } = await sharp(await readFile(source), { animated: false, limitInputPixels: 80_000_000 })
        .rotate() // apply EXIF orientation before the metadata is dropped
        .resize({ width: 1600, height: 1200, fit: "inside", withoutEnlargement: true })
        .webp({ quality: 84 })
        .toBuffer({ resolveWithObject: true });

      const id = createHash("sha256").update(data).digest("hex").slice(0, 16);
      if (seen.has(id)) {
        problems.push(`${label}/${name} is the same picture as ${seen.get(id)}; skipped.`);
        continue;
      }
      seen.set(id, `${label}/${name}`);
      await writeFile(path.join(outDir, `${id}.webp`), data);
      manifest.push({ id, label, w: info.width, h: info.height });
    } catch (error) {
      problems.push(`${label}/${name} could not be read (${error.message}); skipped.`);
    }
  }
}

manifest.sort((a, b) => a.id.localeCompare(b.id));
await writeFile(manifestPath, JSON.stringify(manifest, null, 2) + "\n");

const count = (label) => manifest.filter((item) => item.label === label).length;
console.log(`Realify images: ${count("ai")} AI + ${count("real")} real = ${manifest.length} total.`);
for (const problem of problems) console.warn(`  warning: ${problem}`);
if (!count("ai") || !count("real")) {
  console.warn("  warning: add pictures to both images/ai and images/real, or the game will show 'coming soon'.");
}
