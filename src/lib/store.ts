import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { computeImageStats, computeStats, type AdminStats, type ImageStat } from "./admin-stats";
import type { EndReason } from "./rules";
import { supabaseAdmin } from "./supabase";

export type Run = {
  id: string;
  nickname: string;
  nicknameKey: string;
  orderIds: string[];
  position: number;
  streak: number;
  deadline: number; // epoch ms
  /** Time spent on correctly answered images so far (ms). Breaks leaderboard ties. */
  elapsedMs: number;
  status: "playing" | EndReason;
  createdAt: number; // epoch ms
};

/** `ms` is the total answer time of the best run; null for scores saved before times were recorded. */
export type ScoreRow = { id: number; nickname: string; best: number; ms: number | null; achievedAt: string };

export interface Store {
  createRun(run: Run): Promise<void>;
  getRun(id: string): Promise<Run | null>;
  /** Moves to the next image. Only succeeds if nobody else moved it first. */
  advanceRun(id: string, fromPosition: number, streak: number, deadline: number, elapsedMs: number): Promise<boolean>;
  /** Ends a game. Only succeeds once. */
  endRun(id: string, fromPosition: number, status: EndReason, streak: number, elapsedMs: number): Promise<boolean>;
  /** Keeps a name's best run: a higher streak, or the same streak in less time. */
  submitScore(key: string, nickname: string, streak: number, ms: number): Promise<void>;
  topScores(limit: number): Promise<ScoreRow[]>;
  /** How many leaderboard entries beat this streak outright. */
  countAbove(streak: number): Promise<number>;
  deleteScores(ids: number[]): Promise<void>;
  /** Empties the leaderboard. Games played (runs) are kept for the stats. */
  resetScores(): Promise<void>;
  gamesPlayed(): Promise<number>;
  stats(now?: number): Promise<AdminStats>;
  imageStats(): Promise<Map<string, ImageStat>>;
  /** `key` is from blockKey(). */
  isBlocked(key: string): Promise<boolean>;
  blockName(key: string, nickname: string): Promise<void>;
  unblockName(key: string): Promise<void>;
  blockedNames(): Promise<BlockedName[]>;
}

export type BlockedName = { key: string; nickname: string; blockedAt: string };

/** Blocked names match ignoring case, spaces, dots, dashes and underscores. */
export function blockKey(nickname: string) {
  return nickname.normalize("NFKC").toLowerCase().replace(/[\s._-]+/g, "");
}

// ---------- Supabase (production) ----------

class SupabaseStore implements Store {
  constructor(private db: SupabaseClient) {}

  private check<T extends { error: { message: string } | null }>(result: T): T {
    if (result.error) throw new Error(`Database error: ${result.error.message}`);
    return result;
  }

  async createRun(run: Run) {
    this.check(
      await this.db.from("runs").insert({
        id: run.id,
        nickname: run.nickname,
        nickname_key: run.nicknameKey,
        order_ids: run.orderIds,
        position: run.position,
        streak: run.streak,
        deadline: new Date(run.deadline).toISOString(),
        elapsed_ms: run.elapsedMs,
        status: run.status,
        created_at: new Date(run.createdAt).toISOString(),
      }),
    );
  }

  async getRun(id: string): Promise<Run | null> {
    const { data } = this.check(await this.db.from("runs").select("*").eq("id", id).maybeSingle());
    if (!data) return null;
    return {
      id: data.id,
      nickname: data.nickname,
      nicknameKey: data.nickname_key,
      orderIds: data.order_ids,
      position: data.position,
      streak: data.streak,
      deadline: Date.parse(data.deadline),
      elapsedMs: data.elapsed_ms ?? 0,
      status: data.status,
      createdAt: Date.parse(data.created_at),
    };
  }

  async advanceRun(id: string, fromPosition: number, streak: number, deadline: number, elapsedMs: number) {
    const { data } = this.check(
      await this.db
        .from("runs")
        .update({ position: fromPosition + 1, streak, deadline: new Date(deadline).toISOString(), elapsed_ms: elapsedMs })
        .eq("id", id)
        .eq("position", fromPosition)
        .eq("status", "playing")
        .select("id"),
    );
    return (data?.length ?? 0) > 0;
  }

  async endRun(id: string, fromPosition: number, status: EndReason, streak: number, elapsedMs: number) {
    const { data } = this.check(
      await this.db
        .from("runs")
        .update({ status, streak, elapsed_ms: elapsedMs, ended_at: new Date().toISOString() })
        .eq("id", id)
        .eq("position", fromPosition)
        .eq("status", "playing")
        .select("id"),
    );
    return (data?.length ?? 0) > 0;
  }

  async submitScore(key: string, nickname: string, streak: number, ms: number) {
    this.check(await this.db.rpc("submit_score", { p_key: key, p_name: nickname, p_streak: streak, p_ms: ms }));
  }

  async topScores(limit: number): Promise<ScoreRow[]> {
    const { data } = this.check(
      await this.db
        .from("scores")
        .select("id, nickname, best, best_ms, achieved_at")
        .order("best", { ascending: false })
        .order("best_ms", { ascending: true, nullsFirst: false })
        .order("achieved_at", { ascending: true })
        .limit(limit),
    );
    return (data ?? []).map((row) => ({
      id: row.id,
      nickname: row.nickname,
      best: row.best,
      ms: row.best_ms ?? null,
      achievedAt: row.achieved_at,
    }));
  }

  async countAbove(streak: number) {
    const { count } = this.check(await this.db.from("scores").select("id", { count: "exact", head: true }).gt("best", streak));
    return count ?? 0;
  }

  async deleteScores(ids: number[]) {
    if (ids.length) this.check(await this.db.from("scores").delete().in("id", ids));
  }

  async resetScores() {
    this.check(await this.db.from("scores").delete().gt("id", 0));
  }

  async gamesPlayed() {
    const { count } = this.check(await this.db.from("runs").select("id", { count: "exact", head: true }));
    return count ?? 0;
  }

  async stats() {
    const { data } = this.check(await this.db.rpc("admin_stats"));
    const stats = data as AdminStats;
    return { ...stats, avgStreak: stats.avgStreak == null ? null : Number(stats.avgStreak), perDay: stats.perDay ?? [] };
  }

  async imageStats() {
    const { data } = this.check(await this.db.rpc("image_stats"));
    const rows = (data ?? []) as { image_id: string; shown: number; correct: number }[];
    return new Map(rows.map((row) => [row.image_id, { shown: Number(row.shown), correct: Number(row.correct) }]));
  }

  async isBlocked(key: string) {
    const { count } = this.check(await this.db.from("blocked_names").select("name_key", { count: "exact", head: true }).eq("name_key", key));
    return (count ?? 0) > 0;
  }

  async blockName(key: string, nickname: string) {
    this.check(await this.db.from("blocked_names").upsert({ name_key: key, nickname }));
  }

  async unblockName(key: string) {
    this.check(await this.db.from("blocked_names").delete().eq("name_key", key));
  }

  async blockedNames() {
    const { data } = this.check(await this.db.from("blocked_names").select("name_key, nickname, created_at").order("created_at", { ascending: false }));
    return (data ?? []).map((row) => ({ key: row.name_key, nickname: row.nickname, blockedAt: row.created_at }));
  }
}

// ---------- In-memory (local development without Supabase) ----------

class MemoryStore implements Store {
  runs = new Map<string, Run>();
  scores = new Map<string, ScoreRow & { key: string }>();
  nextScoreId = 1;

  async createRun(run: Run) {
    this.runs.set(run.id, { ...run });
  }
  async getRun(id: string) {
    const run = this.runs.get(id);
    return run ? { ...run, orderIds: [...run.orderIds] } : null;
  }
  async advanceRun(id: string, fromPosition: number, streak: number, deadline: number, elapsedMs: number) {
    const run = this.runs.get(id);
    if (!run || run.position !== fromPosition || run.status !== "playing") return false;
    Object.assign(run, { position: fromPosition + 1, streak, deadline, elapsedMs });
    return true;
  }
  async endRun(id: string, fromPosition: number, status: EndReason, streak: number, elapsedMs: number) {
    const run = this.runs.get(id);
    if (!run || run.position !== fromPosition || run.status !== "playing") return false;
    Object.assign(run, { status, streak, elapsedMs });
    return true;
  }
  async submitScore(key: string, nickname: string, streak: number, ms: number) {
    const existing = this.scores.get(key);
    if (existing && (existing.best > streak || (existing.best === streak && (existing.ms ?? Infinity) <= ms))) return;
    this.scores.set(key, { id: existing?.id ?? this.nextScoreId++, key, nickname, best: streak, ms, achievedAt: new Date().toISOString() });
  }
  async topScores(limit: number) {
    return [...this.scores.values()]
      .sort((a, b) => b.best - a.best || (a.ms ?? Infinity) - (b.ms ?? Infinity) || a.achievedAt.localeCompare(b.achievedAt) || a.id - b.id)
      .slice(0, limit)
      .map(({ id, nickname, best, ms, achievedAt }) => ({ id, nickname, best, ms, achievedAt }));
  }
  async countAbove(streak: number) {
    return [...this.scores.values()].filter((row) => row.best > streak).length;
  }
  blocked = new Map<string, BlockedName>();

  async deleteScores(ids: number[]) {
    for (const [key, row] of this.scores) if (ids.includes(row.id)) this.scores.delete(key);
  }
  async resetScores() {
    this.scores.clear();
  }
  async gamesPlayed() {
    return this.runs.size;
  }
  async stats(now = Date.now()) {
    return computeStats([...this.runs.values()], now);
  }
  async imageStats() {
    return computeImageStats([...this.runs.values()]);
  }
  async isBlocked(key: string) {
    return this.blocked.has(key);
  }
  async blockName(key: string, nickname: string) {
    this.blocked.set(key, { key, nickname, blockedAt: new Date().toISOString() });
  }
  async unblockName(key: string) {
    this.blocked.delete(key);
  }
  async blockedNames() {
    return [...this.blocked.values()].sort((a, b) => b.blockedAt.localeCompare(a.blockedAt));
  }
}

// The Supabase store is kept per module load, so when the code changes in
// development the new code gets a fresh store (an old instance would keep
// calling the database the old way). The in-memory store lives on globalThis
// so its scores survive those reloads.
let supabaseStore: Store | undefined;
const globalStore = globalThis as unknown as { __realifyMemoryStore?: Store };

export function getStore(): Store {
  if (globalStore.__realifyMemoryStore) return globalStore.__realifyMemoryStore;
  if (supabaseStore) return supabaseStore;
  const db = supabaseAdmin();
  if (db) {
    supabaseStore = new SupabaseStore(db);
    return supabaseStore;
  }
  if (process.env.NODE_ENV === "production" && !process.env.REALIFY_ALLOW_MEMORY_STORE) {
    throw new Error("SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be set in production.");
  }
  console.warn("Realify: Supabase is not configured; using a temporary in-memory leaderboard.");
  globalStore.__realifyMemoryStore = new MemoryStore();
  return globalStore.__realifyMemoryStore;
}

/** For tests. */
export function installMemoryStore(): MemoryStore {
  const store = new MemoryStore();
  globalStore.__realifyMemoryStore = store;
  return store;
}
