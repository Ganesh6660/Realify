"use client";

import { useSyncExternalStore } from "react";
import { local } from "@/lib/local";

const subscribe = (callback: () => void) => {
  window.addEventListener("storage", callback);
  return () => window.removeEventListener("storage", callback);
};

/** "<Name>'s best 14" pill for the last player on this device. Hidden until they have a score. */
export default function BestChip() {
  const name = useSyncExternalStore(subscribe, () => local.name(), () => "");
  const best = useSyncExternalStore(subscribe, () => (name ? local.player(name).best : 0), () => 0);
  if (!name || !best) return null;
  return (
    <span className="chip" title={`Best streak for ${name} on this device`}>
      <span className="m">{name}’s best</span>
      <b className="c-yellow">{best}</b>
    </span>
  );
}
