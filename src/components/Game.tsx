"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Wordmark } from "@/components/Brand";
import SeasonDecor from "@/components/SeasonDecor";
import Pixel, { Speech, type Mood } from "@/components/Pixel";
import { local } from "@/lib/local";
import {
  BADGES,
  BANNER_PAUSE_MS,
  COLORS,
  HIT_PAUSE_MS,
  MILESTONES,
  ROUND_SECONDS,
  formatTime,
  rankFor,
  type BadgeId,
  type EndReason,
  type Label,
} from "@/lib/rules";
import { setMuted as setSoundMuted, sfx, unlockAudio } from "@/lib/sound";

type Round = { index: number; total: number; image: string; w: number; h: number };
type Phase = "boot" | "name" | "count" | "play" | "wait" | "hit" | "over" | "error";
type End = { reason: EndReason; rank: number | null; newBest: boolean; ms: number };
type Choice = Label | "timeout";

const COUNT_TEXT = ["3", "2", "1", "GO!"];
const COUNT_COLORS = [COLORS.yellow, COLORS.real, COLORS.coral, COLORS.green];
const CONFETTI = Array.from({ length: 36 }, (_, i) => ({
  left: `${(i * 37) % 100}%`,
  width: 8 + (i % 3) * 4,
  color: [COLORS.ai, COLORS.real, COLORS.yellow, COLORS.sky, COLORS.coral, COLORS.green][i % 6],
  delay: `${((i * 53) % 600) / 1000}s`,
}));
const RING = 2 * Math.PI * 40;

class ApiError extends Error {
  constructor(message: string, public status: number) {
    super(message);
  }
}

async function post<T>(path: string, body: unknown): Promise<T> {
  let response: Response;
  try {
    response = await fetch(path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  } catch {
    throw new ApiError("Connection lost. Check your internet and try again.", 0);
  }
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new ApiError(data.error || "Something went wrong. Please try again.", response.status);
  return data as T;
}

function preload(url: string): Promise<void> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => (img.decode ? img.decode().then(resolve, () => resolve()) : resolve());
    img.onerror = () => resolve();
    img.src = url;
  });
}

const pad = (n: number) => String(n).padStart(2, "0");

export default function Game() {
  const [phase, setPhase] = useState<Phase>("boot");
  const [name, setName] = useState("");
  const [nameError, setNameError] = useState("");
  // On a shared device, the name screen offers "Play as <last player>" unless a new player asks to type a name.
  const [newPlayer, setNewPlayer] = useState(false);
  const [round, setRound] = useState<Round | null>(null);
  const [streak, setStreak] = useState(0);
  const [best, setBest] = useState(0);
  const [earned, setEarned] = useState<BadgeId[]>([]);
  const [fresh, setFresh] = useState<BadgeId[]>([]);
  const [banner, setBanner] = useState<number | null>(null);
  const [end, setEnd] = useState<End | null>(null);
  const [remaining, setRemaining] = useState(ROUND_SECONDS);
  const [count, setCount] = useState(0);
  const [pressed, setPressed] = useState<Label | null>(null);
  const [muted, setMuted] = useState(false);
  const [toast, setToast] = useState("");
  const [error, setError] = useState("");
  const [announce, setAnnounce] = useState("");

  // Mutable game state for timers and async callbacks (avoids stale closures).
  const phaseRef = useRef<Phase>("boot");
  const nameRef = useRef("");
  const runId = useRef<string | null>(null);
  const streakRef = useRef(0);
  const bestRef = useRef(0);
  const bestAtStart = useRef(0);
  const earnedRef = useRef<BadgeId[]>([]);
  const deadline = useRef(0);
  const lastWhole = useRef(ROUND_SECONDS);
  const timers = useRef<number[]>([]);
  const generation = useRef(0);

  const go = (next: Phase) => {
    phaseRef.current = next;
    setPhase(next);
  };
  const later = (fn: () => void, ms: number) => {
    timers.current.push(window.setTimeout(fn, ms));
  };
  const wait = (ms: number) => new Promise<void>((resolve) => later(resolve, ms));
  const clearTimers = () => {
    timers.current.forEach((id) => window.clearTimeout(id));
    timers.current = [];
  };

  function award(newStreak: number, secondsLeft: number) {
    const gained: BadgeId[] = [];
    const add = (id: BadgeId) => {
      if (!earnedRef.current.includes(id) && !gained.includes(id)) gained.push(id);
    };
    add("first");
    if (secondsLeft > ROUND_SECONDS - 2) add("lightning");
    if (secondsLeft < 1) add("clutch");
    if (newStreak >= 5) add("five");
    if (newStreak >= 10) add("ten");
    if (gained.length) grant(gained);
  }

  /** Shows this player's own best streak and badges (several people can share one device). */
  function loadPlayer(playerName: string) {
    const data = local.player(playerName);
    bestRef.current = data.best;
    setBest(data.best);
    earnedRef.current = data.badges;
    setEarned(data.badges);
  }

  function changePlayer() {
    clearTimers();
    generation.current++;
    setNameError("");
    setNewPlayer(true);
    // Don't show the previous player's best or badges to the new one.
    bestRef.current = 0;
    setBest(0);
    earnedRef.current = [];
    setEarned([]);
    go("name");
  }

  function grant(ids: BadgeId[]) {
    earnedRef.current = [...earnedRef.current, ...ids];
    setEarned(earnedRef.current);
    setFresh((list) => [...list, ...ids]);
    local.setBadges(nameRef.current, earnedRef.current);
  }

  function startRound(next: Round) {
    setRound(next);
    setRemaining(ROUND_SECONDS);
    deadline.current = performance.now() + ROUND_SECONDS * 1000;
    lastWhole.current = ROUND_SECONDS;
    go("play");
  }

  async function begin(playerName: string, retry: boolean) {
    unlockAudio();
    clearTimers();
    const gen = ++generation.current;
    nameRef.current = playerName;
    loadPlayer(playerName);
    runId.current = null;
    streakRef.current = 0;
    bestAtStart.current = bestRef.current;
    setStreak(0);
    setBanner(null);
    setEnd(null);
    setFresh([]);
    setToast("");
    setError("");
    setRound(null);
    setRemaining(ROUND_SECONDS);
    if (retry && !earnedRef.current.includes("comeback")) grant(["comeback"]);
    setCount(0);
    go("count");
    sfx.count();
    [1, 2, 3].forEach((step) =>
      later(() => {
        setCount(step);
        if (step === 3) sfx.go();
        else sfx.count();
      }, 700 * step),
    );

    const ready = (async () => {
      const data = await post<{ runId: string; nickname: string; round: Round }>("/api/game/start", { nickname: playerName });
      runId.current = data.runId;
      nameRef.current = data.nickname;
      setName(data.nickname);
      local.setName(data.nickname);
      await preload(data.round.image);
      return data.round;
    })();

    try {
      const [first] = await Promise.all([ready, wait(2700)]);
      if (gen !== generation.current) return;
      setAnnounce("Go! Is this image real or AI-generated?");
      startRound(first);
    } catch (problem) {
      if (gen !== generation.current) return;
      clearTimers();
      const err = problem as ApiError;
      if (err.status === 400) {
        setNameError(err.message);
        setNewPlayer(true);
        go("name");
      } else {
        setError(err.message);
        go("error");
      }
    }
  }

  async function submit(choice: Choice) {
    if (phaseRef.current !== "play" || !runId.current) return;
    const gen = generation.current;
    const secondsLeft = Math.max(0, (deadline.current - performance.now()) / 1000);
    if (choice !== "timeout") {
      setPressed(choice);
      later(() => setPressed(null), 140);
      sfx.click();
    }
    go("wait");

    type Reply = { result: "correct"; streak: number; round: Round } | { result: EndReason; streak: number; ms: number; rank: number | null };
    let reply: Reply;
    try {
      reply = await post<Reply>("/api/game/answer", { runId: runId.current, choice });
    } catch (problem) {
      if (gen !== generation.current) return;
      clearTimers();
      setError((problem as Error).message);
      go("error");
      return;
    }
    if (gen !== generation.current) return;

    const newStreak = reply.streak;
    if (newStreak > streakRef.current) award(newStreak, secondsLeft);
    streakRef.current = newStreak;
    setStreak(newStreak);
    if (newStreak > bestRef.current) {
      bestRef.current = newStreak;
      setBest(newStreak);
      local.setBest(nameRef.current, newStreak);
    }

    if (reply.result === "correct") {
      const milestone = MILESTONES[newStreak] ? newStreak : null;
      setBanner(milestone);
      if (milestone) sfx.fanfare();
      else sfx.pop();
      setAnnounce(`Correct! ${newStreak} in a row.`);
      go("hit");
      const next = reply.round;
      await Promise.all([preload(next.image), wait(milestone ? BANNER_PAUSE_MS : HIT_PAUSE_MS)]);
      if (gen !== generation.current) return;
      setBanner(null);
      startRound(next);
    } else {
      if (reply.result === "win") sfx.win();
      else sfx.buzz();
      setEnd({ reason: reply.result, rank: reply.rank, newBest: newStreak > bestAtStart.current, ms: reply.ms });
      setAnnounce(
        reply.result === "win" ? `You beat every image! Final streak ${newStreak}.` : `${reply.result === "timeout" ? "Time's up" : "Wrong answer"}. Game over. Streak ${newStreak}.`,
      );
      go("over");
    }
  }

  function toggleMute() {
    const next = !muted;
    setMuted(next);
    setSoundMuted(next);
    local.setMuted(next);
  }

  async function share() {
    const url = `${window.location.origin}/s?n=${encodeURIComponent(nameRef.current)}&s=${streakRef.current}`;
    const text = `I spotted ${streakRef.current} in a row on Realify. Real or AI? Can you beat me?`;
    if (navigator.share) {
      try {
        await navigator.share({ title: "Realify", text, url });
        return;
      } catch {
        // Cancelled or unsupported: fall back to copying.
      }
    }
    try {
      await navigator.clipboard.writeText(`${text} ${url}`);
      setToast("Copied! Paste it anywhere.");
    } catch {
      setToast(url);
    }
  }

  // First load: read saved data, then ask who's playing. The device may be shared,
  // so a remembered name is offered ("Play as …"), never used without asking.
  useEffect(() => {
    const saved = local.name();
    const isMuted = local.muted();
    setMuted(isMuted);
    setSoundMuted(isMuted);
    if (saved) {
      nameRef.current = saved;
      setName(saved);
      loadPlayer(saved);
    }
    setNewPlayer(!saved);
    go("name");
    return () => {
      generation.current++;
      clearTimers();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Countdown clock while an image is on screen.
  useEffect(() => {
    if (phase !== "play") return;
    const id = window.setInterval(() => {
      const left = Math.max(0, (deadline.current - performance.now()) / 1000);
      const whole = Math.ceil(left);
      if (whole < lastWhole.current) {
        lastWhole.current = whole;
        if (whole <= 3 && whole > 0) sfx.tick();
      }
      setRemaining(left);
      if (left <= 0) void submit("timeout");
    }, 50);
    return () => window.clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);

  // Keyboard controls.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.altKey || event.ctrlKey || event.metaKey || event.repeat) return;
      const target = event.target as HTMLElement | null;
      if (target?.tagName === "INPUT") return;
      const key = event.key.toLowerCase();
      if ((target?.tagName === "BUTTON" || target?.tagName === "A") && (key === "enter" || key === " ")) return;
      unlockAudio();
      if (key === "1") void submit("ai");
      else if (key === "2") void submit("real");
      else if ((key === "r" || key === "enter") && (phaseRef.current === "over" || phaseRef.current === "error")) void begin(nameRef.current, true);
      else if (key === "m") toggleMute();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  // ----- Derived view state -----
  const rank = rankFor(streak);
  const left = phase === "play" ? remaining : phase === "wait" || phase === "hit" ? remaining : ROUND_SECONDS;
  const ringColor = left <= 3 ? COLORS.coral : left <= 6 ? COLORS.yellow : COLORS.green;
  const flameColor = streak < 3 ? COLORS.yellow : streak < 7 ? COLORS.real : streak < 12 ? COLORS.coral : COLORS.ai;
  const missed = phase === "over" && end?.reason !== "win";

  let mood: Mood = "idle";
  let speech = "";
  if (phase === "name") mood = "wave";
  else if (phase === "count") [mood, speech] = ["cheer", "Get ready!"];
  else if (phase === "hit") [mood, speech] = banner ? ["dance", "You’re on fire!"] : ["cheer", ""];
  else if (phase === "over") mood = end?.reason === "win" ? "dance" : "shocked";
  else if (phase === "play" && remaining <= 3) mood = "sweat";
  else if (streak >= 5) mood = "cool";

  const over = end
    ? end.reason === "win"
      ? { l1: `You beat all ${round?.total ?? ""}!`, l2: "Flawless!!", color: COLORS.green, line: "Bow down, legend!" }
      : end.reason === "timeout"
        ? { l1: "Time’s up.", l2: "Game over!!", color: COLORS.coral, line: "Too slow! Game over!!" }
        : { l1: "Wrong answer.", l2: "Game over!!", color: COLORS.coral, line: "Nope! Game over!!" }
    : null;

  const photoClass =
    phase === "hit" ? "hit" : missed ? "miss" : phase === "play" && round ? (round.index % 2 ? "inA" : "inB") : "";

  return (
    <div className={`game${missed ? " shake" : ""}`}>
      <SeasonDecor snow={false} />
      <p className="sr-only" aria-live="polite">{announce}</p>

      <header className="wrap topbar">
        <Link href="/" className="logo" aria-label="Realify home">
          <Wordmark />
        </Link>
        <div className="nav">
          <span className="chip">
            <span className="m">Rank</span>
            <b style={{ color: rank.current.color }}>{rank.current.title}</b>
          </span>
          <span className="chip">
            <span className="m">Best</span>
            <b className="c-yellow">{best}</b>
          </span>
          <button type="button" className="chip" onClick={toggleMute} aria-label={muted ? "Turn sound on" : "Mute sound"} aria-pressed={muted}>
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M4 9v6h4l5 4V5L8 9H4z" />
              {muted ? <path d="M17 9l5 6M22 9l-5 6" /> : <><path d="M16 9a4 4 0 010 6" /><path d="M18.5 6.5a8 8 0 010 11" /></>}
            </svg>
          </button>
        </div>
      </header>

      {phase === "name" ? (
        <main className="wrap" style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center", paddingBottom: 64 }}>
          {name && !newPlayer ? (
            <div className="name-card">
              <div className="pixel-row">
                <Pixel mood="wave" size={130} />
                <Speech>Who’s playing today?</Speech>
              </div>
              <h1 className="d" style={{ margin: 0, fontSize: "clamp(48px, 7vw, 84px)", overflowWrap: "anywhere" }}>
                Is it <span className="c-sky">{name}</span>?
              </h1>
              <p style={{ margin: 0, fontSize: 15, lineHeight: 1.5, color: "var(--muted)" }}>
                {best > 0 ? `${name}’s best on this device: ${best}. ` : ""}Not {name}? Pick New player so your score goes under your own name.
              </p>
              <div className="actions">
                <button type="button" className="cb" autoFocus onClick={() => void begin(name, false)}>
                  PLAY AS {name.toUpperCase()} <span className="k">Enter</span>
                </button>
                <button type="button" className="cb cb-sky" onClick={changePlayer}>
                  NEW PLAYER
                </button>
                <Link href="/" className="m c-sky">Back</Link>
              </div>
            </div>
          ) : (
          <form
            className="name-card"
            onSubmit={(event) => {
              event.preventDefault();
              const value = new FormData(event.currentTarget).get("nickname");
              setNameError("");
              void begin(String(value ?? ""), false);
            }}
          >
            <div className="pixel-row">
              <Pixel mood="wave" size={130} />
              <Speech>Who’s playing today?</Speech>
            </div>
            <h1 className="d" style={{ margin: 0, fontSize: "clamp(56px, 8vw, 96px)" }}>
              Pick a<br />
              <span className="c-sky">nickname.</span>
            </h1>
            <label style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              <span className="m">Nickname</span>
              <input
                className="name-input"
                name="nickname"
                defaultValue=""
                minLength={2}
                maxLength={20}
                required
                autoFocus
                autoComplete="nickname"
                spellCheck={false}
              />
            </label>
            <p className="error" role="alert">{nameError}</p>
            <p style={{ margin: 0, fontSize: 15, lineHeight: 1.5, color: "var(--muted)" }}>
              Shown on the leaderboard if you reach the top 10. 2–20 characters, keep it friendly. Using the same name again brings back your best score on this device.
            </p>
            <div className="actions">
              <button type="submit" className="cb">
                START <span className="k">Enter</span>
              </button>
              {name ? (
                <button
                  type="button"
                  className="btn-small"
                  onClick={() => {
                    setNameError("");
                    nameRef.current = name;
                    loadPlayer(name);
                    setNewPlayer(false);
                  }}
                >
                  Play as {name} instead
                </button>
              ) : (
                <Link href="/" className="m c-sky">Back</Link>
              )}
            </div>
          </form>
          )}
        </main>
      ) : (
        <main className="wrap game-grid">
          <aside className="side">
            <div className="card streak-card">
              <svg className="flame" style={{ ["--f" as string]: (0.7 + Math.min(streak, 15) * 0.05).toFixed(2) }} width="90" height="110" viewBox="0 0 24 30" aria-hidden="true">
                <path d="M12 1c1 5 7 8 7 16a7 7 0 01-14 0c0-4 2-6 3-8 0 3 1 4 2 5 0-5 1-9 2-13z" fill={flameColor} />
                <path d="M12 14c.5 3 4 4.5 4 8.5a4 4 0 01-8 0c0-2.5 1.5-3.5 2-5 .5 1.5 1 2 1.5 2.5 0-2.5.2-4.5.5-6z" fill="#FFFDF5" opacity=".75" />
              </svg>
              <div style={{ textAlign: "center" }}>
                <p className={`d streak-num ${streak ? (streak % 2 ? "popA" : "popB") : ""}`} style={{ color: flameColor }}>
                  {streak}
                </p>
                <p className="m" style={{ margin: 0 }}>In a row</p>
              </div>
            </div>
            <div className="card rank-card">
              <p className="m" style={{ margin: "0 0 8px" }}>Next rank</p>
              <p className="h-strong" style={{ margin: "0 0 12px", fontSize: 20, color: rank.next?.color ?? COLORS.ai }}>
                {rank.next?.title ?? "Max rank reached"}
              </p>
              <div className="bar">
                <div style={{ width: `${Math.round(rank.progress * 100)}%`, background: rank.next?.color ?? COLORS.ai }} />
              </div>
              <p className="m" style={{ margin: "10px 0 0" }}>{rank.next ? `${rank.toGo} more in a row` : "You are an AI Whisperer"}</p>
            </div>
            <div className="pixel-corner">
              {speech && <Speech key={speech}>{speech}</Speech>}
              <Pixel mood={mood} size={130} />
            </div>
            <p className="m keys">
              Keys: <span className="k c-ai">1</span> AI · <span className="k c-real">2</span> Real
              <br />
              <span className="k">R</span> Retry · <span className="k">M</span> Mute
            </p>
          </aside>

          <section className="stage" aria-label="Image to judge">
            <div className={`photo ${photoClass}`} key={round ? round.index : "empty"}>
              {round && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={round.image} width={round.w} height={round.h} alt="Is this a real photo or AI-generated?" draggable={false} />
              )}
              {round && (
                <span className="tag m" style={{ left: 16, top: 14 }}>
                  Frame {pad(round.index + 1)} / {pad(round.total)}
                </span>
              )}
              {!round && phase !== "error" && <div className="spinner" aria-label="Loading image" />}
              <div className={`ring${phase === "play" && remaining <= 3 ? " pulse" : ""}`} role="timer" aria-label={`${Math.ceil(left)} seconds left`}>
                <svg width="104" height="104" viewBox="0 0 104 104" aria-hidden="true">
                  <circle cx="52" cy="52" r="40" fill="none" stroke={COLORS.line} strokeWidth="10" />
                  <circle
                    cx="52"
                    cy="52"
                    r="40"
                    fill="none"
                    stroke={ringColor}
                    strokeWidth="10"
                    strokeLinecap="round"
                    strokeDasharray={RING}
                    strokeDashoffset={RING * (1 - left / ROUND_SECONDS)}
                    transform="rotate(-90 52 52)"
                  />
                </svg>
                <span className="d" style={{ color: ringColor }}>{Math.ceil(left)}</span>
              </div>
              {phase === "hit" && (
                <div className="hit-badge">
                  <span className="d">+1</span>
                </div>
              )}
              {missed && (
                <svg className="crack" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
                  <path
                    d="M48 0 L52 22 L44 36 L56 52 L47 70 L54 100 M52 22 L70 30 L84 26 M44 36 L26 42 L10 38 M56 52 L78 60 M47 70 L28 78"
                    fill="none"
                    stroke={COLORS.coral}
                    strokeWidth="3"
                    vectorEffect="non-scaling-stroke"
                  />
                </svg>
              )}
            </div>
            <div className="answers">
              <button type="button" className={`cb cb-ai${pressed === "ai" ? " down" : ""}`} disabled={phase !== "play"} onClick={() => void submit("ai")}>
                <span className="k">1</span>AI-GENERATED
              </button>
              <button type="button" className={`cb cb-real${pressed === "real" ? " down" : ""}`} disabled={phase !== "play"} onClick={() => void submit("real")}>
                <span className="k">2</span>REAL PHOTO
              </button>
            </div>
          </section>

          <aside className="card badges" aria-label="Badges">
            <p className="m" style={{ margin: 0 }}>Badges · {earned.length} / {BADGES.length}</p>
            {BADGES.map((badge) => {
              const on = earned.includes(badge.id);
              return (
                <div className="badge" key={badge.id} style={{ opacity: on ? 1 : 0.55 }}>
                  <span
                    className="badge-icon"
                    style={{ background: on ? badge.color : "transparent", borderColor: on ? badge.color : "var(--line-2)", boxShadow: on ? "0 4px 0 rgba(0,0,0,.3)" : "none" }}
                  >
                    <svg width="22" height="22" viewBox="0 0 24 24" fill={on ? COLORS.ground : "#2C3A80"} aria-hidden="true">
                      <path d="M12 2l2.9 6.3 6.9.7-5.2 4.6 1.5 6.8L12 17l-6.1 3.4 1.5-6.8L2.2 9l6.9-.7z" />
                    </svg>
                  </span>
                  <span style={{ minWidth: 0 }}>
                    <span className="badge-name">
                      {badge.name} {fresh.includes(badge.id) && <span className="m c-yellow">New</span>}
                      <span className="sr-only">{on ? " (earned)" : " (locked)"}</span>
                    </span>
                    <span className="badge-desc">{badge.desc}</span>
                  </span>
                </div>
              );
            })}
          </aside>
        </main>
      )}

      {phase === "count" && (
        <div className="overlay" aria-hidden="true">
          <span key={count} className={`d count ${count % 2 ? "zoomA" : "zoomB"}`} style={{ color: COUNT_COLORS[count] }}>
            {COUNT_TEXT[count]}
          </span>
          {count === 3 && (
            <div style={{ position: "absolute", bottom: "18%", display: "flex", alignItems: "center", gap: 12 }}>
              <div className="spinner" />
              <span className="m">Loading image…</span>
            </div>
          )}
        </div>
      )}

      {phase === "hit" && banner && (
        <div className="overlay clear" aria-hidden="true">
          {CONFETTI.map((piece, i) => (
            <span key={i} className="confetti" style={{ left: piece.left, width: piece.width, background: piece.color, animationDelay: piece.delay }} />
          ))}
          <div className="banner-wrap">
            <span className="d banner" style={{ background: MILESTONES[banner].color }}>{MILESTONES[banner].text}</span>
          </div>
        </div>
      )}

      {phase === "over" && end && over && (
        <>
          {missed && <div className="flash" style={{ background: COLORS.coral }} />}
          <div className="overlay" role="dialog" aria-modal="true" aria-labelledby="over-title">
            <div className="panel" style={{ borderColor: over.color }}>
              <div className="panel-pixel">
                <Speech tail="right">{over.line}</Speech>
                <Pixel mood={mood} size={150} />
              </div>
              <h2 id="over-title" className="d">
                {over.l1}
                <br />
                <span style={{ color: over.color }}>{over.l2}</span>
              </h2>
              <div className="stats">
                <div>
                  <p className="m">Streak</p>
                  <p className="d c-yellow">{streak}</p>
                  {streak > 0 && <p className="m" style={{ margin: "6px 0 0" }}>in {formatTime(end.ms)}</p>}
                </div>
                <div>
                  <p className="m">Rank reached</p>
                  <p className="h-strong" style={{ fontSize: 24, lineHeight: 1.1, marginTop: 10, color: rank.current.color }}>{rank.current.title}</p>
                </div>
                <div>
                  <p className="m">{end.newBest ? "New best!" : "Your best"}</p>
                  <p className="d c-sky">{best}</p>
                </div>
              </div>
              <p style={{ margin: 0, fontSize: 17, color: "var(--soft)" }}>
                {end.rank ? (
                  <>
                    You’re <b className="c-yellow">#{end.rank}</b> on the leaderboard!
                  </>
                ) : streak > 0 ? (
                  "Not in the top 10 yet. One more go?"
                ) : (
                  "Shake it off. One more go?"
                )}
              </p>
              {fresh.length > 0 && (
                <p style={{ margin: 0, fontSize: 16, color: "var(--soft)" }}>
                  <span className="m c-yellow">New badges</span>{" "}
                  {BADGES.filter((badge) => fresh.includes(badge.id)).map((badge) => badge.name).join(" · ")}
                </p>
              )}
              <div className="actions">
                <button type="button" className="cb" autoFocus onClick={() => void begin(nameRef.current, true)}>
                  RETRY <span className="k">R</span>
                </button>
                <button type="button" className="cb cb-sky" onClick={() => void share()} disabled={streak === 0}>
                  SHARE
                </button>
                <Link href="/leaderboard" className="m c-sky">Leaderboard</Link>
                <button type="button" className="btn-small" onClick={changePlayer}>New player</button>
              </div>
              {toast && <p className="m c-green" role="status" style={{ margin: 0, wordBreak: "break-all" }}>{toast}</p>}
            </div>
          </div>
        </>
      )}

      {phase === "error" && (
        <div className="overlay" role="alertdialog" aria-labelledby="error-title">
          <div className="panel" style={{ borderColor: COLORS.yellow }}>
            <div className="panel-pixel">
              <Speech tail="right">Uh-oh…</Speech>
              <Pixel mood="sweat" size={150} />
            </div>
            <h2 id="error-title" className="d" style={{ fontSize: "clamp(40px, 6vw, 64px)" }}>Hmm, that didn’t work.</h2>
            <p style={{ margin: 0, fontSize: 18, color: "var(--soft)" }}>{error}</p>
            <div className="actions">
              <button type="button" className="cb" autoFocus onClick={() => void begin(nameRef.current, false)}>
                TRY AGAIN
              </button>
              <Link href="/" className="m c-sky">Home</Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
