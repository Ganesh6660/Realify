import "server-only";
import manifest from "@/generated/manifest.json";
import type { Label } from "./rules";

export type GameImage = { id: string; label: Label; w: number; h: number };

let images: GameImage[] = manifest as GameImage[];

export function getImages(): GameImage[] {
  return images;
}

/** For tests only. */
export function setImagesForTest(list: GameImage[]) {
  images = list;
}

export function imageUrl(id: string) {
  return `/i/${id}.webp`;
}
