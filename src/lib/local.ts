"use client";

import type { BadgeId } from "./rules";

// Player data kept in this browser only. Several people can share one device,
// so the best streak and badges are stored per nickname.
const KEYS = {
  name: "realify.name", // the last player on this device
  players: "realify.players", // { [nicknameKey]: { best, badges } }
  muted: "realify.muted",
  // Before per-player storage, one best and one badge list were kept for the whole browser.
  legacyBest: "realify.best",
  legacyBadges: "realify.badges",
};

export type PlayerData = { best: number; badges: BadgeId[] };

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

function remove(key: string) {
  try {
    window.localStorage.removeItem(key);
  } catch {
    // Ignore.
  }
}

function parse(value: string | null): unknown {
  try {
    return value ? JSON.parse(value) : null;
  } catch {
    return null;
  }
}

/** Same key the server uses for a nickname: tidied up and lowercased. */
export function playerKey(name: string) {
  return name.normalize("NFKC").replace(/\s+/g, " ").trim().toLowerCase();
}

function clean(value: unknown): PlayerData {
  const data = (value && typeof value === "object" ? value : {}) as { best?: unknown; badges?: unknown };
  return {
    best: Math.max(0, Number(data.best) || 0),
    badges: Array.isArray(data.badges) ? (data.badges.filter((b) => typeof b === "string") as BadgeId[]) : [],
  };
}

function allPlayers(): Record<string, PlayerData> {
  const raw = parse(read(KEYS.players));
  const map: Record<string, PlayerData> = raw && typeof raw === "object" && !Array.isArray(raw) ? (raw as Record<string, PlayerData>) : {};

  // One-time move of old browser-wide data to the player who earned it.
  const legacyBest = read(KEYS.legacyBest);
  const legacyBadges = read(KEYS.legacyBadges);
  if (legacyBest !== null || legacyBadges !== null) {
    const name = read(KEYS.name);
    if (name) {
      const key = playerKey(name);
      if (!map[key]) {
        map[key] = clean({ best: legacyBest, badges: parse(legacyBadges) });
        write(KEYS.players, JSON.stringify(map));
      }
    }
    remove(KEYS.legacyBest);
    remove(KEYS.legacyBadges);
  }
  return map;
}

function update(name: string, change: Partial<PlayerData>) {
  const map = allPlayers();
  const key = playerKey(name);
  map[key] = { ...clean(map[key]), ...change };
  write(KEYS.players, JSON.stringify(map));
}

export const local = {
  name: () => read(KEYS.name) ?? "",
  setName: (name: string) => write(KEYS.name, name),
  player: (name: string): PlayerData => (name ? clean(allPlayers()[playerKey(name)]) : clean(null)),
  setBest: (name: string, best: number) => update(name, { best }),
  setBadges: (name: string, badges: BadgeId[]) => update(name, { badges }),
  muted: () => read(KEYS.muted) === "1",
  setMuted: (value: boolean) => write(KEYS.muted, value ? "1" : "0"),
};
