"use client";

import { useSyncExternalStore } from "react";

export type Season = "none" | "christmas";

const noop = () => () => {};

/**
 * The season the boot script (src/lib/boot.ts) put on <html data-season>.
 * "none" while rendering on the server.
 */
export function useSeason(): Season {
  return useSyncExternalStore(
    noop,
    () => (document.documentElement.dataset.season === "christmas" ? "christmas" : "none"),
    () => "none",
  );
}
