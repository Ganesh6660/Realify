import "server-only";
import { randomInt, randomUUID } from "node:crypto";
import { getImages, imageUrl } from "./images";
import { checkNickname } from "./nickname";
import { BANNER_PAUSE_MS, HIT_PAUSE_MS, MILESTONES, ROUND_SECONDS, type EndReason } from "./rules";
import { getStore, type Run } from "./store";

// The browser shows a 10 s clock. The server allows extra slack for the
// 3-2-1 intro, animations, image loading and network delay, so honest players
// on slow connections aren't cut off. A cheater can gain only a few seconds.
const COUNTDOWN_MS = 2_700;
const SLACK_MS = 4_000;

export type RoundInfo = { index: number; total: number; image: string; w: number; h: number };

export type StartResult =
  | { ok: true; runId: string; nickname: string; round: RoundInfo }
  | { ok: false; status: number; error: string };

export type AnswerResult =
  | { ok: true; result: "correct"; streak: number; round: RoundInfo }
  | { ok: true; result: EndReason; streak: number; rank: number | null }
  | { ok: false; status: number; error: string };

function shuffle<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function roundFor(run: Pick<Run, "orderIds">, position: number): RoundInfo {
  const byId = new Map(getImages().map((image) => [image.id, image]));
  const image = byId.get(run.orderIds[position]);
  if (!image) throw new Error("An image in this game is no longer available.");
  return { index: position, total: run.orderIds.length, image: imageUrl(image.id), w: image.w, h: image.h };
}

export function gameAvailable() {
  const images = getImages();
  return images.some((image) => image.label === "ai") && images.some((image) => image.label === "real");
}

export async function startGame(nicknameInput: unknown, now = Date.now()): Promise<StartResult> {
  const name = checkNickname(nicknameInput);
  if (!name.ok) return { ok: false, status: 400, error: name.error };
  if (!gameAvailable()) return { ok: false, status: 503, error: "New images are coming soon. Check back shortly!" };

  const run: Run = {
    id: randomUUID(),
    nickname: name.nickname,
    nicknameKey: name.key,
    orderIds: shuffle(getImages().map((image) => image.id)),
    position: 0,
    streak: 0,
    deadline: now + COUNTDOWN_MS + ROUND_SECONDS * 1000 + SLACK_MS,
    status: "playing",
  };
  await getStore().createRun(run);
  return { ok: true, runId: run.id, nickname: run.nickname, round: roundFor(run, 0) };
}

async function finish(run: Run, reason: EndReason, streak: number): Promise<AnswerResult> {
  const store = getStore();
  if (!(await store.endRun(run.id, run.position, reason, streak))) {
    return { ok: false, status: 409, error: "This game has already finished." };
  }
  let rank: number | null = null;
  if (streak > 0) {
    await store.submitScore(run.nicknameKey, run.nickname, streak);
    const top = await store.topScores(10);
    const index = top.findIndex((row) => row.nickname === run.nickname && row.best === streak);
    rank = index >= 0 ? index + 1 : null;
  }
  return { ok: true, result: reason, streak, rank };
}

export async function answerRound(runId: unknown, choice: unknown, now = Date.now()): Promise<AnswerResult> {
  if (typeof runId !== "string" || !/^[0-9a-f-]{36}$/i.test(runId)) {
    return { ok: false, status: 400, error: "Unknown game." };
  }
  if (choice !== "ai" && choice !== "real" && choice !== "timeout") {
    return { ok: false, status: 400, error: "Choose AI or Real." };
  }
  const run = await getStore().getRun(runId);
  if (!run) return { ok: false, status: 404, error: "Unknown game." };
  if (run.status !== "playing") return { ok: false, status: 409, error: "This game has already finished." };

  if (choice === "timeout" || now > run.deadline) return finish(run, "timeout", run.streak);

  const image = getImages().find((item) => item.id === run.orderIds[run.position]);
  if (!image) return finish(run, "wrong", run.streak);
  if (choice !== image.label) return finish(run, "wrong", run.streak);

  const streak = run.streak + 1;
  if (run.position + 1 >= run.orderIds.length) return finish(run, "win", streak);

  const pause = MILESTONES[streak] ? BANNER_PAUSE_MS : HIT_PAUSE_MS;
  const deadline = now + pause + ROUND_SECONDS * 1000 + SLACK_MS;
  if (!(await getStore().advanceRun(run.id, run.position, streak, deadline))) {
    return { ok: false, status: 409, error: "That answer was already counted." };
  }
  return { ok: true, result: "correct", streak, round: roundFor(run, run.position + 1) };
}
