"use client";

import Link from "next/link";
import { useSyncExternalStore } from "react";
import Pixel, { Speech } from "@/components/Pixel";
import { local } from "@/lib/local";
import { formatTime } from "@/lib/rules";

/** `ms`: total answer time of the best run. Same streak, faster time ranks higher. */
export type BoardRow = { nickname: string; best: number; ms: number | null; achievedAt: string };

const MEDALS = {
  1: { color: "#F7C12B", shade: "#B88400", h: 210, av: 96, avFont: 40, nameFont: 24, scoreFont: 72, delay: "0.45s" },
  2: { color: "#DCE2F5", shade: "#8C97C9", h: 150, av: 76, avFont: 32, nameFont: 20, scoreFont: 56, delay: "0.25s" },
  3: { color: "#F0A36B", shade: "#B0642E", h: 110, av: 76, avFont: 32, nameFont: 20, scoreFont: 56, delay: "0.1s" },
} as const;

const date = (iso: string) => new Date(iso).toLocaleDateString("en-IN", { day: "2-digit", month: "short" });
const noop = () => () => {};

export default function LeaderboardView({ rows }: { rows: BoardRow[] }) {
  const me = useSyncExternalStore(noop, () => local.name().toLowerCase(), () => "");

  if (!rows.length) {
    return (
      <div className="empty">
        <Pixel mood="sweat" size={160} />
        <Speech>The podium is empty… for now.</Speech>
        <Link href="/play" className="cb cb-big">BE THE FIRST</Link>
      </div>
    );
  }

  // Podium order on screen: 2nd, 1st, 3rd.
  const podium = ([2, 1, 3] as const).filter((place) => rows[place - 1]);

  return (
    <>
      <section className="podium" aria-label="Top three">
        <div className="podium-host">
          <Speech>Bow to the champ!</Speech>
          <Pixel mood="proud" size={180} />
        </div>
        {podium.map((place) => {
          const row = rows[place - 1];
          const medal = MEDALS[place];
          const mine = row.nickname.toLowerCase() === me;
          return (
            <div className="step" key={place} style={{ animationDelay: medal.delay, gridColumn: podium.length < 3 ? "auto" : undefined }}>
              {place === 1 && (
                <>
                  <div className="spotlight" />
                  <svg className="sparkle" style={{ left: "6%", top: 40 }} width="26" height="26" viewBox="0 0 24 24" fill="#F7C12B" aria-hidden="true">
                    <path d="M12 0l3 9 9 3-9 3-3 9-3-9-9-3 9-3z" />
                  </svg>
                  <svg className="sparkle" style={{ right: "8%", top: 96, animationDelay: "0.5s" }} width="18" height="18" viewBox="0 0 24 24" fill="#FFFDF5" aria-hidden="true">
                    <path d="M12 0l3 9 9 3-9 3-3 9-3-9-9-3 9-3z" />
                  </svg>
                  <svg className="crown" width="76" height="56" viewBox="0 0 76 56" aria-hidden="true">
                    <path d="M6 50 L6 14 L24 30 L38 4 L52 30 L70 14 L70 50 Z" fill="#F7C12B" stroke="#0F154A" strokeWidth="4" strokeLinejoin="round" />
                    <circle cx="38" cy="36" r="5" fill="#F06740" />
                    <circle cx="20" cy="40" r="3.5" fill="#49CEEA" />
                    <circle cx="56" cy="40" r="3.5" fill="#91BE3B" />
                  </svg>
                </>
              )}
              <span
                className="avatar"
                aria-hidden="true"
                style={{ width: medal.av, height: medal.av, fontSize: medal.avFont, background: medal.color, boxShadow: `0 0 0 4px ${medal.color}` }}
              >
                {row.nickname[0]?.toUpperCase()}
              </span>
              <p className="who" style={{ fontSize: medal.nameFont }}>
                {row.nickname} {mine && <span className="m c-saffron">· you</span>}
              </p>
              <p className="d" style={{ margin: 0, fontSize: medal.scoreFont, color: medal.color }}>{row.best}</p>
              <p className="m" style={{ margin: "0 0 8px" }}>
                in a row{row.ms != null && <> · <span className="c-sky">{formatTime(row.ms)}</span></>} · {date(row.achievedAt)}
              </p>
              <div className="block" style={{ height: medal.h, background: medal.color, boxShadow: `0 10px 0 ${medal.shade}, inset 0 8px 0 rgba(255,255,255,.35)` }}>
                <span className="d">
                  <span className="sr-only">Place </span>
                  {place}
                </span>
              </div>
            </div>
          );
        })}
      </section>

      {rows.length > 3 && (
        <ol className="rest" start={4} aria-label="Places 4 to 10">
          {rows.slice(3).map((row, i) => {
            const mine = row.nickname.toLowerCase() === me;
            return (
              <li key={row.nickname} className={mine ? "me" : undefined}>
                <span className="m" style={{ fontSize: 14, color: mine ? "var(--saffron)" : undefined }}>{String(i + 4).padStart(2, "0")}</span>
                <span style={{ fontSize: 17, fontWeight: 600, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis" }}>
                  {row.nickname} {mine && <span className="m c-saffron">· you</span>}
                </span>
                <span className="m date">{date(row.achievedAt)}</span>
                <span className="d score">
                  {row.best}
                  {row.ms != null && <span className="m time">{formatTime(row.ms)}</span>}
                </span>
              </li>
            );
          })}
        </ol>
      )}
    </>
  );
}
