"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

async function call(path: string, method: string, body?: unknown) {
  const response = await fetch(path, {
    method,
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || "Something went wrong.");
  return data;
}

export function AdminLogin({ configured }: { configured: boolean }) {
  const router = useRouter();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <form
      className="name-card"
      onSubmit={async (event) => {
        event.preventDefault();
        setBusy(true);
        setError("");
        try {
          await call("/api/admin/login", "POST", { password: new FormData(event.currentTarget).get("password") });
          router.refresh();
        } catch (problem) {
          setError((problem as Error).message);
        } finally {
          setBusy(false);
        }
      }}
    >
      <h1 className="d" style={{ margin: 0, fontSize: 64 }}>Admin</h1>
      {!configured && <p className="error">Set ADMIN_PASSWORD and SESSION_SECRET in your environment variables first.</p>}
      <label style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        <span className="m">Password</span>
        <input className="name-input" name="password" type="password" required autoComplete="current-password" autoFocus />
      </label>
      <p className="error" role="alert">{error}</p>
      <div className="actions">
        <button type="submit" className="cb" disabled={busy || !configured}>SIGN IN</button>
      </div>
    </form>
  );
}

export function SignOut() {
  const router = useRouter();
  return (
    <button
      type="button"
      className="btn-small"
      onClick={async () => {
        await call("/api/admin/logout", "POST").catch(() => {});
        router.refresh();
      }}
    >
      SIGN OUT
    </button>
  );
}

export function RemoveScore({ id, nickname }: { id: number; nickname: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  return (
    <button
      type="button"
      className="btn-small"
      disabled={busy}
      onClick={async () => {
        if (!window.confirm(`Remove "${nickname}" from the leaderboard?`)) return;
        setBusy(true);
        try {
          await call(`/api/admin/scores/${id}`, "DELETE");
          router.refresh();
        } catch (problem) {
          window.alert((problem as Error).message);
        } finally {
          setBusy(false);
        }
      }}
    >
      {busy ? "REMOVING…" : "REMOVE"}
    </button>
  );
}
