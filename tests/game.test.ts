import { beforeEach, describe, expect, it } from "vitest";
import { answerRound, startGame } from "@/lib/game";
import { setImagesForTest, type GameImage } from "@/lib/images";
import { checkNickname } from "@/lib/nickname";
import { rankFor } from "@/lib/rules";
import { installMemoryStore } from "@/lib/store";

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
