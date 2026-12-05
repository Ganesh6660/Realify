"use client";

import { useState } from "react";
import type { AdminStats } from "@/lib/admin-stats";

const n = (value: number) => value.toLocaleString("en-IN");
const shortDay = (day: string) => new Date(`${day}T00:00:00Z`).toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "UTC" });

function Tile({ label, value, color, children }: { label: string; value: string; color: string; children?: React.ReactNode }) {
  return (
    <div className="card admin-tile">
      <p className="m">{label}</p>
      <p className="d" style={{ color }}>{value}</p>
      {children && <p className="admin-tile-sub">{children}</p>}
    </div>
  );
}

/** Games started per day, last 14 days. One series, so no legend; hover shows the value. */
function GamesChart({ perDay }: { perDay: AdminStats["perDay"] }) {
  const [hover, setHover] = useState<number | null>(null);
  const W = 700;
  const H = 180;
  const top = 18;
  const bottom = 28;
  const left = 8;
  const plotH = H - top - bottom;
  const slot = (W - left * 2) / perDay.length;
  const barW = Math.min(30, slot - 6);
  const max = Math.max(1, ...perDay.map((d) => d.games));
  const total = perDay.reduce((sum, d) => sum + d.games, 0);

  return (
    <figure className="card admin-chart">
      <figcaption>
        <span className="h-strong">Games per day</span> <span className="m">last 14 days · {n(total)} games</span>
      </figcaption>
      <div className="admin-chart-plot">
        <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Games per day for the last 14 days, ${n(total)} in total`} onMouseLeave={() => setHover(null)}>
          <line x1={left} x2={W - left} y1={top + plotH} y2={top + plotH} stroke="var(--line-2)" strokeWidth="1" />
          <text x={left} y={12} className="admin-axis">{n(max)}</text>
          <line x1={left + 26} x2={W - left} y1={top} y2={top} stroke="var(--line)" strokeWidth="1" strokeDasharray="2 4" />
          {perDay.map((d, i) => {
            const cx = left + slot * i + slot / 2;
            const h = d.games ? Math.max(4, (d.games / max) * plotH) : 0;
            const y = top + plotH - h;
            const r = Math.min(4, h / 2, barW / 2);
            return (
              <g key={d.day} onMouseEnter={() => setHover(i)}>
                <rect x={cx - slot / 2} y={top} width={slot} height={plotH + bottom} fill="transparent" />
                {h > 0 && (
                  <path
                    d={`M${cx - barW / 2} ${top + plotH} V${y + r} Q${cx - barW / 2} ${y} ${cx - barW / 2 + r} ${y} H${cx + barW / 2 - r} Q${cx + barW / 2} ${y} ${cx + barW / 2} ${y + r} V${top + plotH} Z`}
                    fill="var(--sky)"
                    opacity={hover === null || hover === i ? 1 : 0.45}
                  />
                )}
                {(i % 2 === perDay.length % 2 || i === perDay.length - 1) && (
                  <text x={cx} y={H - 8} textAnchor="middle" className="admin-axis">{i === perDay.length - 1 ? "Today" : shortDay(d.day)}</text>
                )}
              </g>
            );
          })}
        </svg>
        {hover !== null && (
          <div className="admin-tip" style={{ left: `${((left + slot * hover + slot / 2) / W) * 100}%` }}>
            <b>{n(perDay[hover].games)}</b> {perDay[hover].games === 1 ? "game" : "games"}
            <span>{shortDay(perDay[hover].day)}</span>
          </div>
        )}
      </div>
      <details className="admin-table-view">
        <summary className="m">Show as table</summary>
        <table className="table">
          <thead>
            <tr>
              <th scope="col" className="m">Day</th>
              <th scope="col" className="m">Games</th>
            </tr>
          </thead>
          <tbody>
            {perDay.map((d) => (
              <tr key={d.day}>
                <td>{shortDay(d.day)}</td>
                <td>{n(d.games)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </figure>
  );
}

export default function StatsPanel({ stats }: { stats: AdminStats }) {
  return (
    <section id="stats" className="admin-section" aria-labelledby="stats-title">
      <h2 id="stats-title" className="h-strong admin-h">Stats</h2>
      <div className="admin-tiles">
        <Tile label="Games today" value={n(stats.gamesToday)} color="var(--sky)">
          {n(stats.gamesWeek)} this week · {n(stats.gamesAll)} all time
        </Tile>
        <Tile label="Players today" value={n(stats.playersToday)} color="var(--green)">
          {n(stats.playersWeek)} this week · {n(stats.playersAll)} all time
        </Tile>
        <Tile label="Average streak" value={stats.avgStreak == null ? "—" : String(stats.avgStreak)} color="var(--yellow)">
          per finished game
        </Tile>
        <Tile label="Reached 10 in a row" value={n(stats.reached10)} color="var(--real)">
          {n(stats.reached5)} reached 5 · {n(stats.perfect)} got every picture
        </Tile>
      </div>
      <GamesChart perDay={stats.perDay} />
    </section>
  );
}
