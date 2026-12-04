"use client";

import { useSyncExternalStore } from "react";
import { local } from "@/lib/local";

const subscribe = (callback: () => void) => {
  window.addEventListener("storage", callback);
  return () => window.removeEventListener("storage", callback);
};

/** "Best 14" pill, read from this browser. Hidden until the player has a score. */
export default function BestChip() {
  const best = useSyncExternalStore(subscribe, () => local.best(), () => 0);
  if (!best) return null;
  return (
    <span className="chip">
      <span className="m">Your best</span>
      <b className="c-yellow">{best}</b>
    </span>
  );
}
