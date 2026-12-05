"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { formatTime } from "@/lib/rules";

export type AdminScore = { id: number; nickname: string; best: number; ms: number | null; achievedAt: string };
export type AdminBlocked = { key: string; nickname: string; blockedAt: string };

const EXPORT_URL = "/api/admin/scores/export";

async function send(path: string, method: string, body?: unknown) {
  const response = await fetch(path, {
    method,
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || "Something went wrong.");
  return data;
}

/** Downloads the leaderboard CSV and resolves once the file is saved locally. */
async function downloadBackup() {
  const response = await fetch(EXPORT_URL);
  if (!response.ok) throw new Error("Couldn't download the backup, so nothing was reset.");
  const blob = await response.blob();
  const name = /filename="([^"]+)"/.exec(response.headers.get("content-disposition") ?? "")?.[1] ?? "realify-leaderboard.csv";
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

const when = (iso: string) => new Date(iso).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" });

export default function LeaderboardManager({ scores, blocked }: { scores: AdminScore[]; blocked: AdminBlocked[] }) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [busy, setBusy] = useState(false);
  const [resetOpen, setResetOpen] = useState(false);
  const [confirmText, setConfirmText] = useState("");
  const [blockInput, setBlockInput] = useState("");
  const [message, setMessage] = useState("");

  const ranked = useMemo(() => scores.map((row, i) => ({ ...row, rank: i + 1 })), [scores]);
  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? ranked.filter((row) => row.nickname.toLowerCase().includes(q)) : ranked;
  }, [ranked, query]);
  const allVisibleSelected = visible.length > 0 && visible.every((row) => selected.has(row.id));

  async function run(action: () => Promise<unknown>, done?: string) {
    setBusy(true);
    setMessage("");
    try {
      await action();
      if (done) setMessage(done);
      router.refresh();
      return true;
    } catch (problem) {
      window.alert((problem as Error).message);
      return false;
    } finally {
      setBusy(false);
    }
  }

  function toggle(id: number) {
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  return (
    <section id="leaderboard" className="admin-section" aria-labelledby="lb-title">
      <div className="admin-head">
        <h2 id="lb-title" className="h-strong admin-h">Leaderboard</h2>
        <p className="m">{scores.length} {scores.length === 1 ? "entry" : "entries"} · best run per name</p>
      </div>

      <div className="admin-toolbar">
        <input
          className="admin-search"
          type="search"
          placeholder="Search names"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          aria-label="Search names"
        />
        <a className="btn-small" href={EXPORT_URL} download>Download CSV</a>
        <button type="button" className="btn-small btn-danger" onClick={() => setResetOpen((v) => !v)} disabled={!scores.length}>
          Reset leaderboard…
        </button>
      </div>

      {resetOpen && (
        <div className="card admin-reset">
          <p style={{ margin: 0 }}>
            This removes all <b>{scores.length}</b> leaderboard entries, for example to start a new event. A CSV backup downloads first. Games played and picture stats are kept.
          </p>
          <label className="admin-reset-row">
            <span className="m">Type RESET to confirm</span>
            <input className="admin-search" value={confirmText} onChange={(e) => setConfirmText(e.target.value)} autoComplete="off" />
          </label>
          <div className="actions">
            <button
              type="button"
              className="btn-small btn-danger"
              disabled={confirmText !== "RESET" || busy}
              onClick={() =>
                void run(async () => {
                  await downloadBackup();
                  await send("/api/admin/scores/reset", "POST", { confirm: "RESET" });
                  setResetOpen(false);
                  setConfirmText("");
                  setSelected(new Set());
                }, "Leaderboard reset. The backup CSV is in your downloads.")
              }
            >
              {busy ? "Working…" : "Download backup & reset"}
            </button>
            <button type="button" className="btn-small" onClick={() => setResetOpen(false)}>Cancel</button>
          </div>
        </div>
      )}

      {selected.size > 0 && (
        <div className="admin-selbar">
          <span>{selected.size} selected</span>
          <button
            type="button"
            className="btn-small btn-danger"
            disabled={busy}
            onClick={() => {
              if (!window.confirm(`Remove ${selected.size} ${selected.size === 1 ? "entry" : "entries"} from the leaderboard?`)) return;
              void run(async () => {
                await send("/api/admin/scores/delete", "POST", { ids: [...selected] });
                setSelected(new Set());
              }, "Removed.");
            }}
          >
            Remove selected
          </button>
          <button type="button" className="btn-small" onClick={() => setSelected(new Set())}>Clear</button>
        </div>
      )}
      {message && <p className="m c-green" role="status">{message}</p>}

      {visible.length ? (
        <div style={{ overflowX: "auto" }}>
          <table className="table admin-scores">
            <thead>
              <tr>
                <th scope="col" style={{ width: 44 }}>
                  <input
                    type="checkbox"
                    aria-label="Select all shown"
                    checked={allVisibleSelected}
                    onChange={() =>
                      setSelected((current) => {
                        const next = new Set(current);
                        visible.forEach((row) => (allVisibleSelected ? next.delete(row.id) : next.add(row.id)));
                        return next;
                      })
                    }
                  />
                </th>
                <th scope="col" className="m" style={{ width: 64 }}>Rank</th>
                <th scope="col" className="m">Name</th>
                <th scope="col" className="m">Streak</th>
                <th scope="col" className="m">Time</th>
                <th scope="col" className="m">Date</th>
                <th scope="col" className="m" style={{ textAlign: "right" }}>Action</th>
              </tr>
            </thead>
            <tbody>
              {visible.map((row) => (
                <tr key={row.id} className={selected.has(row.id) ? "is-selected" : undefined}>
                  <td>
                    <input type="checkbox" aria-label={`Select ${row.nickname}`} checked={selected.has(row.id)} onChange={() => toggle(row.id)} />
                  </td>
                  <td className="m">{String(row.rank).padStart(2, "0")}</td>
                  <td style={{ fontSize: 16 }}>{row.nickname}</td>
                  <td style={{ fontSize: 16, fontWeight: 600 }}>{row.best}</td>
                  <td className="m">{formatTime(row.ms) || "—"}</td>
                  <td className="m">{when(row.achievedAt)}</td>
                  <td style={{ textAlign: "right" }}>
                    <button
                      type="button"
                      className="btn-small"
                      disabled={busy}
                      onClick={() => {
                        if (!window.confirm(`Block "${row.nickname}"? Their entry is removed and nobody can play with this name (or look-alikes such as "${row.nickname.split("").join(".")}").`)) return;
                        void run(() => send("/api/admin/blocked", "POST", { nickname: row.nickname, scoreId: row.id }), `Blocked "${row.nickname}".`);
                      }}
                    >
                      Block
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p style={{ color: "var(--soft)" }}>{scores.length ? "No names match your search." : "No scores yet."}</p>
      )}

      <div className="card admin-blocked">
        <h3 className="h-strong" style={{ margin: 0, fontSize: 20 }}>Blocked names</h3>
        <p className="m" style={{ margin: 0 }}>Blocked names can’t be used to play. Matching ignores capitals, spaces, dots, dashes and underscores.</p>
        <form
          className="admin-toolbar"
          onSubmit={(e) => {
            e.preventDefault();
            const name = blockInput.trim();
            if (!name) return;
            void run(async () => {
              await send("/api/admin/blocked", "POST", { nickname: name });
              setBlockInput("");
            }, `Blocked "${name}".`);
          }}
        >
          <input className="admin-search" placeholder="Name to block" value={blockInput} onChange={(e) => setBlockInput(e.target.value)} maxLength={40} aria-label="Name to block" />
          <button type="submit" className="btn-small" disabled={busy || !blockInput.trim()}>Block name</button>
        </form>
        {blocked.length ? (
          <ul className="admin-chips">
            {blocked.map((item) => (
              <li key={item.key}>
                <span>{item.nickname}</span>
                <button
                  type="button"
                  aria-label={`Unblock ${item.nickname}`}
                  title="Unblock"
                  disabled={busy}
                  onClick={() => void run(() => send("/api/admin/blocked", "DELETE", { key: item.key }), `Unblocked "${item.nickname}".`)}
                >
                  ×
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="m" style={{ margin: 0 }}>None yet.</p>
        )}
      </div>
    </section>
  );
}
