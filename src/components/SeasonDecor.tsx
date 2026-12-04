"use client";

import { useSeason } from "@/lib/season";

const FLAKES = Array.from({ length: 42 }, (_, i) => ({
  left: `${(i * 61) % 100}%`,
  size: 3 + ((i * 7) % 6),
  duration: `${7 + ((i * 13) % 8)}s`,
  delay: `-${(i * 29) % 14}s`,
}));
const BULB_COLORS = ["#E8384F", "#F7C12B", "#91BE3B", "#49CEEA"];
const BULBS = Array.from({ length: 24 }, (_, i) => ({
  left: `calc(${((i + 0.5) / 24) * 100}% - 7px)`,
  top: 2 + 18 * Math.abs(Math.sin(((i + 0.5) / 4) * Math.PI)),
  color: BULB_COLORS[i % 4],
  delay: `${(i % 4) * 0.4}s`,
}));

/**
 * Christmas decorations, shown only while the Christmas skin is on.
 * Snow is left off the play screen so nothing ever covers the photos.
 */
export default function SeasonDecor({ snow = true }: { snow?: boolean }) {
  if (useSeason() !== "christmas") return null;
  return (
    <div className="decor" aria-hidden="true">
      <svg className="decor-wire" viewBox="0 0 1200 40" preserveAspectRatio="none">
        <path d="M0 4 Q100 40 200 4 T400 4 T600 4 T800 4 T1000 4 T1200 4" fill="none" stroke="#2E5A3A" strokeWidth="3" />
      </svg>
      {BULBS.map((b, i) => (
        <span key={i} className="decor-bulb" style={{ left: b.left, top: b.top, background: b.color, boxShadow: `0 0 14px ${b.color}`, animationDelay: b.delay }} />
      ))}
      {snow &&
        FLAKES.map((f, i) => (
          <span key={`f${i}`} className="decor-flake" style={{ left: f.left, width: f.size, height: f.size, animationDuration: f.duration, animationDelay: f.delay }} />
        ))}
    </div>
  );
}
