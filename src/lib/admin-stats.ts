// Dashboard numbers. With Supabase these come from the admin_stats() and
// image_stats() SQL functions; this file holds the same rules in TypeScript for
// the in-memory store (local play and tests). Keep the two in step.

export type AdminStats = {
  gamesToday: number;
  gamesWeek: number;
  gamesAll: number;
  playersToday: number;
  playersWeek: number;
  playersAll: number;
  /** Average streak of finished games, or null before any. */
  avgStreak: number | null;
  /** Players (by nickname) who ever reached 5 / 10 in a row, or beat every picture. */
  reached5: number;
  reached10: number;
  perfect: number;
  /** Games started per day for the last 14 days (India time), oldest first. */
  perDay: { day: string; games: number }[];
};

/** How often a picture was shown in finished games, and how often it was answered right. */
export type ImageStat = { shown: number; correct: number };

export type RunSummary = {
  nicknameKey: string;
  orderIds: string[];
  streak: number;
  status: "playing" | "wrong" | "timeout" | "win";
  createdAt: number; // epoch ms
};

const IST_OFFSET_MS = 5.5 * 3600 * 1000;
const DAY_MS = 86_400_000;

/** Calendar day in India time, as YYYY-MM-DD. */
export function istDay(ms: number) {
  return new Date(ms + IST_OFFSET_MS).toISOString().slice(0, 10);
}

export function computeStats(runs: RunSummary[], now = Date.now()): AdminStats {
  const today = istDay(now);
  const weekStart = istDay(now - 6 * DAY_MS);
  const days = runs.map((run) => ({ run, day: istDay(run.createdAt) }));
  const inToday = days.filter((d) => d.day === today);
  const inWeek = days.filter((d) => d.day >= weekStart);
  const players = (list: { run: RunSummary }[]) => new Set(list.map((d) => d.run.nicknameKey)).size;
  const finished = runs.filter((run) => run.status !== "playing");
  const reached = (test: (run: RunSummary) => boolean) => new Set(runs.filter(test).map((run) => run.nicknameKey)).size;

  const perDay = Array.from({ length: 14 }, (_, i) => {
    const day = istDay(now - (13 - i) * DAY_MS);
    return { day, games: days.filter((d) => d.day === day).length };
  });

  return {
    gamesToday: inToday.length,
    gamesWeek: inWeek.length,
    gamesAll: runs.length,
    playersToday: players(inToday),
    playersWeek: players(inWeek),
    playersAll: players(days),
    avgStreak: finished.length ? Math.round((finished.reduce((sum, run) => sum + run.streak, 0) / finished.length) * 10) / 10 : null,
    reached5: reached((run) => run.streak >= 5),
    reached10: reached((run) => run.streak >= 10),
    perfect: reached((run) => run.status === "win"),
    perDay,
  };
}

/** A finished run got its first `streak` pictures right; on wrong/timeout it missed the next one. */
export function computeImageStats(runs: RunSummary[]): Map<string, ImageStat> {
  const stats = new Map<string, ImageStat>();
  const bump = (id: string | undefined, right: boolean) => {
    if (!id) return;
    const stat = stats.get(id) ?? { shown: 0, correct: 0 };
    stat.shown++;
    if (right) stat.correct++;
    stats.set(id, stat);
  };
  for (const run of runs) {
    if (run.status === "playing") continue;
    run.orderIds.slice(0, run.streak).forEach((id) => bump(id, true));
    if (run.status === "wrong" || run.status === "timeout") bump(run.orderIds[run.streak], false);
  }
  return stats;
}
