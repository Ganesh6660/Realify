// Shared by build-images.mjs (local play) and upload-images.mjs (Supabase).
//
// Turns images/ai/* and images/real/* into game-ready WebP files:
// - re-encoded to WebP (max 1600x1200), so EXIF, camera data, AI-tool metadata
//   and the original filename are all thrown away;
// - named after a hash of the pixels, so the name says nothing about the answer.

import { createHash } from "node:crypto";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

export const LABELS = ["ai", "real"];
const EXTENSIONS = new Set([".jpg", ".jpeg", ".png", ".webp", ".avif", ".gif", ".tif", ".tiff"]);

/** @returns {Promise<{ images: { id: string, label: "ai" | "real", w: number, h: number, data: Buffer }[], problems: string[] }>} */
export async function processImages(sourceDir) {
  const images = [];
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
      try {
        const { data, info } = await sharp(await readFile(path.join(dir, name)), { animated: false, limitInputPixels: 80_000_000 })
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
        images.push({ id, label, w: info.width, h: info.height, data });
      } catch (error) {
        problems.push(`${label}/${name} could not be read (${error.message}); skipped.`);
      }
    }
  }

  images.sort((a, b) => a.id.localeCompare(b.id));
  return { images, problems };
}

export function summary(images) {
  const count = (label) => images.filter((item) => item.label === label).length;
  return { ai: count("ai"), real: count("real"), total: images.length };
}
