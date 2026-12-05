// Game rules shared by the browser and the server. No secrets in here.

export const ROUND_SECONDS = 10;

/** Total answer time for a run, e.g. 42600 -> "42.6s". Ties on the leaderboard go to the faster run. */
export function formatTime(ms: number | null | undefined) {
  if (ms == null) return "";
  return `${(Math.max(0, ms) / 1000).toFixed(1)}s`;
}
/** Pause after a correct answer before the next image (ms). */
export const HIT_PAUSE_MS = 650;
/** Longer pause when a milestone banner plays (ms). */
export const BANNER_PAUSE_MS = 1500;

export type Label = "ai" | "real";
export type EndReason = "wrong" | "timeout" | "win";

/** NATTON SkillX Junior brand colours (from the logo). Keep in step with globals.css. */
export const COLORS = {
  ground: "#0F154A",
  surface: "#16205C",
  line: "#24307A",
  ink: "#FFFFFF",
  muted: "#AEB8DE",
  ai: "#49CEEA",
  real: "#F4902F",
  saffron: "#F7C12B",
  yellow: "#F7C12B",
  green: "#91BE3B",
  coral: "#F06740",
  sky: "#41A9CE",
} as const;

export const RANKS = [
  { at: 0, title: "Rookie", color: COLORS.muted },
  { at: 3, title: "Spotter", color: COLORS.sky },
  { at: 7, title: "Detective", color: COLORS.green },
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
  10: { text: "ON FIRE: 10!", color: COLORS.real },
  15: { text: "UNSTOPPABLE: 15!", color: COLORS.ai },
  20: { text: "LEGENDARY: 20!", color: COLORS.yellow },
  30: { text: "UNREAL: 30!", color: COLORS.green },
  40: { text: "ARE YOU A ROBOT? 40!", color: COLORS.coral },
};

export type BadgeId = "first" | "lightning" | "clutch" | "five" | "ten" | "comeback";

export const BADGES: { id: BadgeId; name: string; desc: string; color: string }[] = [
  { id: "first", name: "First Spot", desc: "Get your first one right", color: COLORS.green },
  { id: "lightning", name: "Lightning", desc: "Correct in under 2 seconds", color: COLORS.yellow },
  { id: "clutch", name: "Clutch", desc: "Correct with under 1 second left", color: COLORS.coral },
  { id: "five", name: "High Five", desc: "5 in a row", color: COLORS.sky },
  { id: "ten", name: "Perfect Ten", desc: "10 in a row", color: COLORS.ai },
  { id: "comeback", name: "Never Give Up", desc: "Hit Retry after a game over", color: COLORS.real },
];
