import { beforeEach, describe, expect, it } from "vitest";
import { answerRound, startGame } from "@/lib/game";
import { setImagesForTest, type GameImage } from "@/lib/images";
import { checkNickname } from "@/lib/nickname";
import { rankFor } from "@/lib/rules";
import { computeImageStats, computeStats, istDay, type RunSummary } from "@/lib/admin-stats";
import { blockKey, installMemoryStore } from "@/lib/store";

const IMAGES: GameImage[] = [
  { id: "a000000000000001", label: "ai", w: 100, h: 80 },
  { id: "a000000000000002", label: "ai", w: 100, h: 80 },
  { id: "r000000000000001", label: "real", w: 100, h: 80 },
  { id: "r000000000000002", label: "real", w: 100, h: 80 },
];
const labelOf = (url: string) => IMAGES.find((image) => url.includes(image.id))!.label;
const other = (label: string) => (label === "ai" ? "real" : "ai");

let store: ReturnType<typeof installMemoryStore>;
beforeEach(() => {
  store = installMemoryStore();
  setImagesForTest(IMAGES);
});

async function start(name = "Rohan", now = 1_000_000) {
  const result = await startGame(name, now);
  if (!result.ok) throw new Error(result.error);
  return result;
}

describe("nicknames", () => {
  it("accepts and tidies normal names", () => {
    expect(checkNickname("  Meera   K ")).toEqual({ ok: true, nickname: "Meera K", key: "meera k" });
    expect(checkNickname("ಅನು_07").ok).toBe(true);
    expect(checkNickname("badminton fan").ok).toBe(true);
  });
  it("rejects bad lengths, symbols, rude and reserved names", () => {
    expect(checkNickname("a").ok).toBe(false);
    expect(checkNickname("x".repeat(21)).ok).toBe(false);
    expect(checkNickname("<script>").ok).toBe(false);
    expect(checkNickname("fuck").ok).toBe(false);
    expect(checkNickname("f u c k").ok).toBe(false);
    expect(checkNickname("Admin").ok).toBe(false);
    expect(checkNickname(42).ok).toBe(false);
  });

  it("allows real names that contain a rude word by chance", () => {
    for (const name of ["Anusha", "Anushka", "Dhanush", "Anusuya", "Harshit", "Harshitha", "Akshit", "Dikshit", "Kshitij", "Shital", "Shitanshu", "Shithil", "Fagun", "Sanal", "Sanaliya", "Kanal", "Pannalal", "Shivanal", "Pornima", "Dickson", "Hentaiya", "Turdu"]) {
      expect(checkNickname(name)).toMatchObject({ ok: true });
    }
    for (const word of ["anus", "shit", "bullshit", "shithead", "fag", "a n u s", "anal", "porn", "dick", "hentai", "turd"]) {
      expect(checkNickname(word).ok).toBe(false);
    }
  });
});

describe("ranks", () => {
  it("climbs titles with the streak", () => {
    expect(rankFor(0).current.title).toBe("Rookie");
    expect(rankFor(3).current.title).toBe("Spotter");
    expect(rankFor(12).current.title).toBe("Truth Hunter");
    expect(rankFor(25).next).toBeUndefined();
  });
});

describe("a game", () => {
  it("never sends the answer to the browser", async () => {
    const game = await start();
    const text = JSON.stringify(game);
    expect(text).not.toMatch(/"label"|"ai"|"real"/);
    expect(game.round.image).toMatch(/^\/i\/[ar]0{14}\d\.webp$/);
  });

  it("plays a flawless run to victory and records the score", async () => {
    const game = await start();
    let round = game.round;
    let now = 1_000_000;
    for (let i = 1; i < IMAGES.length; i++) {
      now += 2_000;
      const reply = await answerRound(game.runId, labelOf(round.image), now);
      expect(reply).toMatchObject({ ok: true, result: "correct", streak: i });
      if (reply.ok && reply.result === "correct") round = reply.round;
    }
    const last = await answerRound(game.runId, labelOf(round.image), now + 2_000);
    expect(last).toMatchObject({ ok: true, result: "win", streak: 4, rank: 1 });
    expect(await store.topScores(10)).toMatchObject([{ nickname: "Rohan", best: 4 }]);
    const seen = new Set([...store.runs.values()][0].orderIds);
    expect(seen.size).toBe(IMAGES.length);
  });

  it("ends on a wrong answer and refuses further answers", async () => {
    const game = await start();
    const reply = await answerRound(game.runId, other(labelOf(game.round.image)), 1_001_000);
    expect(reply).toMatchObject({ ok: true, result: "wrong", streak: 0, rank: null });
    expect(await answerRound(game.runId, "ai", 1_002_000)).toMatchObject({ ok: false, status: 409 });
    expect(await store.topScores(10)).toEqual([]);
  });

  it("counts a late answer as a timeout even if it is right", async () => {
    const game = await start();
    const reply = await answerRound(game.runId, labelOf(game.round.image), 1_000_000 + 60_000);
    expect(reply).toMatchObject({ ok: true, result: "timeout" });
  });

  it("keeps only the best score per name", async () => {
    for (const streakWanted of [1, 0]) {
      const game = await start("Sana");
      let round = game.round;
      for (let i = 0; i < streakWanted; i++) {
        const reply = await answerRound(game.runId, labelOf(round.image), 1_001_000);
        if (reply.ok && reply.result === "correct") round = reply.round;
      }
      await answerRound(game.runId, other(labelOf(round.image)), 1_002_000);
    }
    expect(await store.topScores(10)).toMatchObject([{ nickname: "Sana", best: 1 }]);
  });

  /** Plays a run: answers `correct` images right, each after `thinkMs`, then misses one (unless it wins). */
  async function play(name: string, correct: number, thinkMs: number, startAt = 1_000_000) {
    const game = await start(name, startAt);
    let round = game.round;
    let shownAt = startAt + 2_700; // after the 3-2-1 intro
    for (let i = 0; i < correct; i++) {
      const reply = await answerRound(game.runId, labelOf(round.image), shownAt + thinkMs);
      if (!reply.ok) throw new Error(reply.error);
      if (reply.result !== "correct") return reply;
      round = reply.round;
      shownAt = shownAt + thinkMs + 650; // the short pause after a correct answer
    }
    return answerRound(game.runId, other(labelOf(round.image)), shownAt + 1_000);
  }

  it("times only the correct answers", async () => {
    const reply = await play("Kiran", 2, 3_000);
    expect(reply).toMatchObject({ ok: true, result: "wrong", streak: 2, ms: 6_000 });
    expect(await store.topScores(10)).toMatchObject([{ nickname: "Kiran", best: 2, ms: 6_000 }]);
  });

  it("breaks a tie on streak with the faster time", async () => {
    await play("Slow", 2, 4_000);
    await play("Fast", 2, 1_500);
    await play("Best", 3, 5_000);
    const top = await store.topScores(10);
    expect(top.map((row) => [row.nickname, row.best, row.ms])).toEqual([
      ["Best", 3, 15_000],
      ["Fast", 2, 3_000],
      ["Slow", 2, 8_000],
    ]);
    const fastAgain = await play("Slow", 2, 1_000);
    expect(fastAgain).toMatchObject({ rank: 2 });
    expect((await store.topScores(10)).map((row) => row.nickname)).toEqual(["Best", "Slow", "Fast"]);
  });

  it("keeps the faster run when a name repeats its best streak more slowly", async () => {
    await play("Asha", 2, 1_000);
    await play("Asha", 2, 4_000);
    expect(await store.topScores(10)).toMatchObject([{ nickname: "Asha", best: 2, ms: 2_000 }]);
  });

  it("caps the time on one image at the 10 second clock", async () => {
    const reply = await play("Dev", 1, 12_000);
    expect(reply).toMatchObject({ streak: 1, ms: 10_000 });
  });

  it("rejects junk input and unknown games", async () => {
    expect(await startGame("x")).toMatchObject({ ok: false, status: 400 });
    expect(await answerRound("not-a-uuid", "ai")).toMatchObject({ ok: false, status: 400 });
    expect(await answerRound("00000000-0000-0000-0000-000000000000", "ai")).toMatchObject({ ok: false, status: 404 });
    const game = await start();
    expect(await answerRound(game.runId, "maybe")).toMatchObject({ ok: false, status: 400 });
  });

  it("says 'coming soon' when one folder is empty", async () => {
    setImagesForTest(IMAGES.filter((image) => image.label === "ai"));
    expect(await startGame("Rohan")).toMatchObject({ ok: false, status: 503 });
  });
});

describe("admin", () => {
  it("blocks names and their look-alikes", async () => {
    await store.blockName(blockKey("Lucky"), "Lucky");
    expect(await startGame("l.u c-k_Y")).toMatchObject({ ok: false, status: 400, error: expect.stringMatching(/isn't available/) });
    expect((await startGame("Lucky2")).ok).toBe(true);
    await store.unblockName(blockKey("lucky"));
    expect((await startGame("Lucky")).ok).toBe(true);
  });

  it("removes several entries and resets the leaderboard", async () => {
    await store.submitScore("a", "A", 3, 1000);
    await store.submitScore("b", "B", 2, 1000);
    await store.submitScore("c", "C", 1, 1000);
    const [a, , c] = await store.topScores(10);
    await store.deleteScores([a.id, c.id]);
    expect((await store.topScores(10)).map((row) => row.nickname)).toEqual(["B"]);
    await store.resetScores();
    expect(await store.topScores(10)).toEqual([]);
  });

  it("counts games, players and milestones by India day", () => {
    const now = Date.parse("2026-12-05T12:00:00Z"); // 17:30 in India
    const run = (key: string, streak: number, status: RunSummary["status"], hoursAgo: number): RunSummary => ({
      nicknameKey: key,
      orderIds: [],
      streak,
      status,
      createdAt: now - hoursAgo * 3600_000,
    });
    const stats = computeStats(
      [
        run("asha", 12, "wrong", 1),
        run("asha", 13, "win", 2),
        run("dev", 5, "timeout", 3),
        run("dev", 0, "playing", 4), // unfinished: counts as a game, not in the average
        run("kiran", 2, "wrong", 30), // yesterday
        run("old", 1, "wrong", 24 * 10), // 10 days ago
      ],
      now,
    );
    expect(stats).toMatchObject({
      gamesToday: 4,
      gamesWeek: 5,
      gamesAll: 6,
      playersToday: 2,
      playersWeek: 3,
      playersAll: 4,
      avgStreak: 6.6,
      reached5: 2,
      reached10: 1,
      perfect: 1,
    });
    expect(stats.perDay).toHaveLength(14);
    expect(stats.perDay.at(-1)).toEqual({ day: "2026-12-05", games: 4 });
    expect(stats.perDay.at(-2)).toEqual({ day: "2026-12-04", games: 1 });
    expect(istDay(Date.parse("2026-12-05T19:00:00Z"))).toBe("2026-12-06"); // 00:30 in India
  });

  it("works out how often each picture is answered right", () => {
    const base = { nicknameKey: "x", createdAt: 0 };
    const stats = computeImageStats([
      { ...base, orderIds: ["p1", "p2", "p3"], streak: 1, status: "wrong" }, // p1 right, p2 missed
      { ...base, orderIds: ["p2", "p1", "p3"], streak: 3, status: "win" }, // all right
      { ...base, orderIds: ["p3", "p1", "p2"], streak: 0, status: "timeout" }, // p3 missed
      { ...base, orderIds: ["p1", "p2", "p3"], streak: 2, status: "playing" }, // ignored
    ]);
    expect(Object.fromEntries(stats)).toEqual({
      p1: { shown: 2, correct: 2 },
      p2: { shown: 2, correct: 1 },
      p3: { shown: 2, correct: 1 },
    });
  });
});
