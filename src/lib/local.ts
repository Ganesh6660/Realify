"use client";

import type { BadgeId } from "./rules";

// Player data kept in this browser only.
const KEYS = { name: "realify.name", best: "realify.best", badges: "realify.badges", muted: "realify.muted" };

function read(key: string) {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function write(key: string, value: string) {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Private mode or storage full: the game still works, it just won't remember.
  }
}

export const local = {
  name: () => read(KEYS.name) ?? "",
  setName: (name: string) => write(KEYS.name, name),
  best: () => Math.max(0, Number(read(KEYS.best)) || 0),
  setBest: (best: number) => write(KEYS.best, String(best)),
  badges: (): BadgeId[] => {
    try {
      const list = JSON.parse(read(KEYS.badges) ?? "[]");
      return Array.isArray(list) ? list : [];
    } catch {
      return [];
    }
  },
  setBadges: (list: BadgeId[]) => write(KEYS.badges, JSON.stringify(list)),
  muted: () => read(KEYS.muted) === "1",
  setMuted: (value: boolean) => write(KEYS.muted, value ? "1" : "0"),
};
