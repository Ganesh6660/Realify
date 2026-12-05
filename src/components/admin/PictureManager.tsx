"use client";

import { useRouter } from "next/navigation";
import { useMemo, useRef, useState } from "react";

export type AdminPicture = {
  id: string;
  label: "ai" | "real";
  url: string;
  addedAt: string | null;
  shown: number;
  correct: number;
};

type Sort = "newest" | "hardest" | "easiest" | "played";
type Status = { name: string; state: "waiting" | "uploading" | "added" | "duplicate" | "failed"; note?: string };

const LABEL = { ai: "AI", real: "Real" } as const;
// The server rejects bodies over 4 MB; bigger pictures are shrunk in the browser first.
const SEND_AS_IS_BYTES = 3.5 * 1024 * 1024;

async function prepare(file: File): Promise<Blob> {
  if (file.size <= SEND_AS_IS_BYTES && /^image\/(jpeg|png|webp)$/.test(file.type)) return file;
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    throw new Error("This browser can't open that file. Use JPG, PNG or WebP.");
  }
  const scale = Math.min(1, 1600 / bitmap.width, 1200 / bitmap.height);
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.92));
  if (!blob) throw new Error("Couldn't prepare that picture.");
  return blob;
}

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

function hitRate(p: AdminPicture) {
  return p.shown ? p.correct / p.shown : null;
}

export default function PictureManager({ pictures, canEdit }: { pictures: AdminPicture[]; canEdit: boolean }) {
  const router = useRouter();
  const [label, setLabel] = useState<"ai" | "real" | null>(null);
  const [queue, setQueue] = useState<Status[]>([]);
  const [busy, setBusy] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [filter, setFilter] = useState<"all" | "ai" | "real">("all");
  const [sort, setSort] = useState<Sort>("newest");
  const [working, setWorking] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);

  const ai = pictures.filter((p) => p.label === "ai").length;
  const real = pictures.length - ai;

  const shown = useMemo(() => {
    const list = pictures.filter((p) => filter === "all" || p.label === filter);
    const rate = (p: AdminPicture, empty: number) => hitRate(p) ?? empty;
    if (sort === "hardest") list.sort((a, b) => rate(a, 2) - rate(b, 2) || b.shown - a.shown);
    else if (sort === "easiest") list.sort((a, b) => rate(b, -1) - rate(a, -1) || b.shown - a.shown);
    else if (sort === "played") list.sort((a, b) => b.shown - a.shown);
    else list.sort((a, b) => (b.addedAt ?? "").localeCompare(a.addedAt ?? ""));
    return list;
  }, [pictures, filter, sort]);

  async function upload(files: File[]) {
    if (!label || !files.length || busy) return;
    const chosen = label;
    setBusy(true);
    const list: Status[] = files.map((file) => ({ name: file.name, state: "waiting" }));
    setQueue(list);
    const update = (i: number, change: Partial<Status>) => {
      list[i] = { ...list[i], ...change };
      setQueue([...list]);
    };
    for (let i = 0; i < files.length; i++) {
      update(i, { state: "uploading" });
      try {
        const form = new FormData();
        form.append("label", chosen);
        form.append("file", await prepare(files[i]), files[i].name);
        const response = await fetch("/api/admin/images", { method: "POST", body: form });
        const data = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(data.error || "Upload failed.");
        if (data.duplicate) update(i, { state: "duplicate", note: `already in the game as ${LABEL[data.label as "ai" | "real"]}` });
        else update(i, { state: "added" });
      } catch (problem) {
        update(i, { state: "failed", note: (problem as Error).message });
      }
    }
    setBusy(false);
    if (input.current) input.current.value = "";
    router.refresh();
  }

  async function act(id: string, action: () => Promise<unknown>) {
    setWorking(id);
    try {
      await action();
      router.refresh();
    } catch (problem) {
      window.alert((problem as Error).message);
    } finally {
      setWorking(null);
    }
  }

  const gap = Math.abs(ai - real);
  const short = ai < real ? "AI" : "Real";

  return (
    <section id="pictures" className="admin-section" aria-labelledby="pictures-title">
      <div className="admin-head">
        <h2 id="pictures-title" className="h-strong admin-h">Pictures</h2>
        <p className="m">
          <span className="c-ai">{ai} AI</span> · <span className="c-real">{real} Real</span> · {pictures.length} in the game
        </p>
      </div>

      {(!ai || !real) ? (
        <p className="admin-note admin-note-bad">The game needs at least one AI and one Real picture. Until then players see “New images are coming soon”.</p>
      ) : gap >= 2 ? (
        <p className="admin-note">
          Unbalanced: {ai} AI vs {real} Real. Add {gap} more {short} picture{gap === 1 ? "" : "s"}. The game tells players half of the pictures are fake, and a player who always picks the bigger side gets a head start.
        </p>
      ) : null}

      {canEdit ? (
        <div className="card admin-upload">
          <div className="admin-upload-step">
            <span className="m">1. These pictures are</span>
            <div className="admin-seg" role="radiogroup" aria-label="Picture type">
              {(["ai", "real"] as const).map((value) => (
                <button
                  key={value}
                  type="button"
                  role="radio"
                  aria-checked={label === value}
                  className={`admin-seg-btn admin-seg-${value}`}
                  onClick={() => setLabel(value)}
                  disabled={busy}
                >
                  {value === "ai" ? "AI-generated" : "Real photos"}
                </button>
              ))}
            </div>
          </div>
          <label
            className={`admin-drop${dragging ? " is-over" : ""}${!label ? " is-off" : ""}`}
            onDragOver={(e) => {
              e.preventDefault();
              if (label) setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragging(false);
              void upload([...e.dataTransfer.files].filter((f) => f.type.startsWith("image/")));
            }}
          >
            <input
              ref={input}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/avif,image/gif"
              multiple
              disabled={!label || busy}
              onChange={(e) => void upload([...(e.target.files ?? [])])}
            />
            <span className="h-strong">{busy ? "Uploading…" : label ? `2. Drop ${label === "ai" ? "AI" : "real"} pictures here, or click to choose` : "Choose AI or Real first"}</span>
            <span className="m">JPG, PNG or WebP · resized, metadata removed and renamed automatically</span>
          </label>
          {queue.length > 0 && (
            <ul className="admin-queue">
              {queue.map((item, i) => (
                <li key={i} className={`q-${item.state}`}>
                  <span className="admin-queue-name">{item.name}</span>
                  <span className="m">
                    {item.state === "waiting" ? "waiting" : item.state === "uploading" ? "uploading…" : item.state === "added" ? "added ✓" : item.state === "duplicate" ? `skipped, ${item.note}` : `failed: ${item.note}`}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : (
        <p className="admin-note">Uploading and editing pictures needs Supabase. Locally, add files to images/ai and images/real instead.</p>
      )}

      <div className="admin-toolbar">
        <div className="admin-seg" role="radiogroup" aria-label="Show">
          {(["all", "ai", "real"] as const).map((value) => (
            <button key={value} type="button" role="radio" aria-checked={filter === value} className="admin-seg-btn" onClick={() => setFilter(value)}>
              {value === "all" ? `All ${pictures.length}` : value === "ai" ? `AI ${ai}` : `Real ${real}`}
            </button>
          ))}
        </div>
        <label className="admin-select">
          <span className="m">Sort</span>
          <select value={sort} onChange={(e) => setSort(e.target.value as Sort)}>
            <option value="newest">Newest first</option>
            <option value="hardest">Hardest first</option>
            <option value="easiest">Easiest first</option>
            <option value="played">Most played</option>
          </select>
        </label>
      </div>

      {shown.length ? (
        <ul className="admin-gallery">
          {shown.map((p) => {
            const rate = hitRate(p);
            const other = p.label === "ai" ? "real" : "ai";
            return (
              <li key={p.id} className="card admin-pic">
                <div className="admin-pic-img">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={p.url} alt="" loading="lazy" />
                  <span className={`admin-badge admin-badge-${p.label}`}>{LABEL[p.label]}</span>
                </div>
                <div className="admin-pic-body">
                  {rate == null ? (
                    <p className="m">Not played yet</p>
                  ) : (
                    <>
                      <div className="admin-meter" aria-hidden="true">
                        <span style={{ width: `${Math.round(rate * 100)}%` }} />
                      </div>
                      <p className="admin-pic-stat">
                        <b>{Math.round(rate * 100)}%</b> got it right <span className="m">· {p.shown} {p.shown === 1 ? "play" : "plays"}</span>
                      </p>
                    </>
                  )}
                  {canEdit && (
                    <div className="admin-pic-actions">
                      <button
                        type="button"
                        className="btn-small"
                        disabled={working === p.id}
                        onClick={() => {
                          if (window.confirm(`Change this picture from ${LABEL[p.label]} to ${LABEL[other]}? Players will be marked by the new answer.`)) {
                            void act(p.id, () => send(`/api/admin/images/${p.id}`, "PATCH", { label: other }));
                          }
                        }}
                      >
                        Mark {LABEL[other]}
                      </button>
                      <button
                        type="button"
                        className="btn-small btn-danger"
                        disabled={working === p.id}
                        onClick={() => {
                          if (window.confirm("Remove this picture from the game? Its file is deleted from Supabase.")) {
                            void act(p.id, () => send(`/api/admin/images/${p.id}`, "DELETE"));
                          }
                        }}
                      >
                        {working === p.id ? "…" : "Remove"}
                      </button>
                    </div>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      ) : (
        <p style={{ color: "var(--soft)" }}>No pictures yet.</p>
      )}
    </section>
  );
}
