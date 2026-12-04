// Game rules shared by the browser and the server. No secrets in here.

export const ROUND_SECONDS = 10;
/** Pause after a correct answer before the next image (ms). */
export const HIT_PAUSE_MS = 650;
/** Longer pause when a milestone banner plays (ms). */
export const BANNER_PAUSE_MS = 1500;

export type Label = "ai" | "real";
export type EndReason = "wrong" | "timeout" | "win";

export const COLORS = {
  ground: "#15133B",
  surface: "#1F1C4D",
  ink: "#FFFDF5",
  muted: "#B4B0D9",
  ai: "#A78BFA",
  real: "#3DDC97",
  saffron: "#FF9F1C",
  yellow: "#FFD23F",
  coral: "#FF5D73",
  sky: "#4CC9F0",
} as const;

export const RANKS = [
  { at: 0, title: "Rookie", color: COLORS.muted },
  { at: 3, title: "Spotter", color: COLORS.sky },
  { at: 7, title: "Detective", color: COLORS.real },
  { at: 12, title: "Truth Hunter", color: COLORS.yellow },
  { at: 20, title: "AI Whisperer", color: COLORS.ai },
] as const;

export function rankFor(streak: number) {
  let index = 0;
  RANKS.forEach((rank, i) => {
    if (streak >= rank.at) index = i;
  });
  const current = RANKS[index];
  const next = RANKS[index + 1];
  return {
    current,
    next,
    progress: next ? (streak - current.at) / (next.at - current.at) : 1,
    toGo: next ? next.at - streak : 0,
  };
}

export const MILESTONES: Record<number, { text: string; color: string }> = {
  5: { text: "5 IN A ROW!", color: COLORS.sky },
  10: { text: "ON FIRE: 10!", color: COLORS.saffron },
  15: { text: "UNSTOPPABLE: 15!", color: COLORS.ai },
  20: { text: "LEGENDARY: 20!", color: COLORS.yellow },
  30: { text: "UNREAL: 30!", color: COLORS.real },
  40: { text: "ARE YOU A ROBOT? 40!", color: COLORS.coral },
};

export type BadgeId = "first" | "lightning" | "clutch" | "five" | "ten" | "comeback";

export const BADGES: { id: BadgeId; name: string; desc: string; color: string }[] = [
  { id: "first", name: "First Spot", desc: "Get your first one right", color: COLORS.real },
  { id: "lightning", name: "Lightning", desc: "Correct in under 2 seconds", color: COLORS.yellow },
  { id: "clutch", name: "Clutch", desc: "Correct with under 1 second left", color: COLORS.coral },
  { id: "five", name: "High Five", desc: "5 in a row", color: COLORS.sky },
  { id: "ten", name: "Perfect Ten", desc: "10 in a row", color: COLORS.ai },
  { id: "comeback", name: "Never Give Up", desc: "Hit Retry after a game over", color: COLORS.saffron },
];
