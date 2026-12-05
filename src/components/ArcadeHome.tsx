"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import BestChip from "@/components/BestChip";
import { BrandPlate, Wordmark } from "@/components/Brand";
import Pixel, { Speech } from "@/components/Pixel";
import SeasonDecor from "@/components/SeasonDecor";
import { formatTime } from "@/lib/rules";
import { useSeason } from "@/lib/season";

export type HomeScore = { id: number | string; nickname: string; best: number; ms: number | null };

const ATTRACT_MS = 7000;
const MEDALS = ["var(--yellow)", "#DCE2F5", "var(--real)"];

/** Decorative "scanned frames" drifting behind the title. Same on every load. */
const TILES = Array.from({ length: 32 }, (_, i) => {
  const real = (i * 7 + 3) % 5 < 2 || i % 3 === 0;
  return { real, delay: `${((i * 37) % 48) / 10}s` };
});

/**
 * The arcade title screen. Like an arcade cabinet's "attract mode", it flips
 * between the title and the high scores every few seconds until someone plays.
 */
export default function ArcadeHome({ top }: { top: HomeScore[] }) {
  const router = useRouter();
  const christmas = useSeason() === "christmas";
  const [screen, setScreen] = useState<"title" | "scores">("title");
  const timer = useRef<number | undefined>(undefined);

  const restart = useCallback(() => {
    window.clearInterval(timer.current);
    if (!top.length) return;
    timer.current = window.setInterval(() => setScreen((s) => (s === "title" ? "scores" : "title")), ATTRACT_MS);
  }, [top.length]);

  useEffect(() => {
    restart();
    return () => window.clearInterval(timer.current);
  }, [restart]);

  // Enter starts a game from either screen (unless a button or link has focus).
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Enter" || event.defaultPrevented) return;
      const el = event.target as HTMLElement | null;
      if (el && el.closest("a, button, input, textarea, select")) return;
      router.push("/play");
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [router]);

  const show = (next: "title" | "scores") => {
    setScreen(next);
    restart();
  };

  const leader = top[0];

  return (
    <div className="arcade">
      <div className="arcade-wall" aria-hidden="true">
        {TILES.map((t, i) => (
          <div key={i} className="arcade-tile" style={{ color: t.real ? "var(--real)" : "var(--ai)", animationDelay: t.delay }}>
            <span className="m">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round">
                <path d={t.real ? "M4 12.5l5 5L20 6.5" : "M6 6l12 12M18 6L6 18"} />
              </svg>
              {t.real ? "Real" : "AI"}
            </span>
          </div>
        ))}
      </div>
      <div className="arcade-veil" aria-hidden="true" />
      <SeasonDecor />

      <header className="wrap arcade-top">
        <p className="px-font arcade-hi">
          Hi-score{" "}
          <span className="c-yellow">{leader ? `${leader.nickname} ${leader.best}` : "-- --"}</span>
        </p>
        <p className="px-font arcade-status">{christmas ? "Merry Christmas" : "Free play"}</p>
        <nav className="nav" aria-label="Main">
          <Link href="/leaderboard" className="chip">
            <span className="m c-sky">Leaderboard</span>
          </Link>
          <BestChip />
        </nav>
      </header>

      <main className="wrap arcade-main">
        {screen === "title" ? (
          <div className="arcade-title" key="title">
            <p className="px-font arcade-tag">
              <span className="c-real">Real</span> <span className="c-muted">or</span> <span className="c-ai">AI?</span>
            </p>
            <Wordmark as="h1" className="arcade-word" />
            <BrandPlate />
            <div className="pixel-row arcade-pixel">
              <Pixel mood="wave" size={170} />
              <Speech>
                {christmas ? "Ho ho ho! Half of these" : "Psst… half of these"}
                <br />
                are fake. Can you tell?
              </Speech>
            </div>
            <Link href="/play" className="cb cb-big arcade-cta" autoFocus>
              <span className="px-font blink">
                <span className="on-keys">Press Enter</span>
                <span className="on-touch">Tap to play</span>
              </span>
              <svg width="26" height="26" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <path d="M7 4l12 8-12 8z" />
              </svg>
            </Link>
            <p className="m">10 seconds per image · one miss ends the run · no sign-up</p>
          </div>
        ) : (
          <div className="arcade-scores" key="scores">
            <Pixel mood="proud" size={200} />
            <div className="arcade-board">
              <h2 className="px-font">High scores</h2>
              <ol>
                {top.map((row, i) => (
                  <li key={row.id} className="px-font" style={{ color: MEDALS[i] ?? "var(--soft)", fontSize: i < 3 ? 26 : 19 }}>
                    <span>{String(i + 1).padStart(2, "0")}</span>
                    <span className="arcade-name">{row.nickname}</span>
                    <span>
                      {String(row.best).padStart(3, "0")}
                      {row.ms != null && <span className="arcade-time">{formatTime(row.ms)}</span>}
                    </span>
                  </li>
                ))}
              </ol>
              <Link href="/play" className="m c-green blink arcade-beat">
                <span className="on-keys">Press Enter to beat them</span>
                <span className="on-touch">Tap here to beat them</span>
              </Link>
              <BrandPlate height={44} />
            </div>
          </div>
        )}
      </main>

      <footer className="wrap arcade-foot">
        <p className="m arcade-keys">
          <span><span className="c-ai">[1]</span> AI</span>
          <span><span className="c-real">[2]</span> Real</span>
          <span><span className="c-yellow">[R]</span> Retry</span>
          <span><span className="c-sky">[M]</span> Mute</span>
        </p>
        {top.length > 0 && (
          <div className="arcade-switch">
            <button type="button" className="chip" aria-pressed={screen === "title"} onClick={() => show("title")}>
              <span className="m">Title</span>
            </button>
            <button type="button" className="chip" aria-pressed={screen === "scores"} onClick={() => show("scores")}>
              <span className="m">High scores</span>
            </button>
          </div>
        )}
      </footer>
    </div>
  );
}
