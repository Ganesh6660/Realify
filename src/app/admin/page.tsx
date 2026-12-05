import type { Metadata } from "next";
import { AdminLogin, RemoveScore, SignOut } from "@/components/AdminClient";
import TopBar from "@/components/TopBar";
import { adminConfigured, isAdmin } from "@/lib/admin-auth";
import { getImages } from "@/lib/images";
import { formatTime } from "@/lib/rules";
import { getStore } from "@/lib/store";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Admin", robots: { index: false, follow: false } };

export default async function AdminPage() {
  if (!(await isAdmin())) {
    return (
      <>
        <TopBar />
        <main className="wrap" style={{ display: "flex", justifyContent: "center", paddingBlock: 48 }}>
          <AdminLogin configured={adminConfigured()} />
        </main>
      </>
    );
  }

  const store = getStore();
  const [rows, games] = await Promise.all([store.topScores(50), store.gamesPlayed()]);
  const images = await getImages();
  const ai = images.filter((image) => image.label === "ai").length;
  const real = images.length - ai;

  return (
    <>
      <TopBar>
        <span className="m">Admin</span>
        <SignOut />
      </TopBar>
      <main className="wrap" style={{ display: "flex", flexDirection: "column", gap: 40, paddingBottom: 56 }}>
        <div className="admin-tiles">
          <div className="card">
            <p className="m" style={{ margin: "0 0 12px" }}>AI images</p>
            <p className="d c-ai" style={{ margin: 0, fontSize: 48 }}>{ai}</p>
            <p className="m" style={{ margin: "10px 0 0" }}>from images/ai/</p>
          </div>
          <div className="card">
            <p className="m" style={{ margin: "0 0 12px" }}>Real images</p>
            <p className="d c-real" style={{ margin: 0, fontSize: 48 }}>{real}</p>
            <p className="m" style={{ margin: "10px 0 0" }}>from images/real/</p>
          </div>
          <div className="card">
            <p className="m" style={{ margin: "0 0 12px" }}>Games played</p>
            <p className="d c-sky" style={{ margin: 0, fontSize: 48 }}>{games.toLocaleString("en-IN")}</p>
            <p className="m" style={{ margin: "10px 0 0" }}>all time</p>
          </div>
        </div>

        <section>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 16, flexWrap: "wrap", marginBottom: 16 }}>
            <h1 className="h-strong" style={{ margin: 0, fontSize: 28 }}>Leaderboard entries</h1>
            <span className="m">Removing a name deletes its best score. The top 50 are listed.</span>
          </div>
          {rows.length ? (
            <div style={{ overflowX: "auto" }}>
              <table className="table">
                <thead>
                  <tr>
                    <th scope="col" className="m" style={{ width: 72 }}>Rank</th>
                    <th scope="col" className="m">Name</th>
                    <th scope="col" className="m">Streak</th>
                    <th scope="col" className="m">Time</th>
                    <th scope="col" className="m">Date</th>
                    <th scope="col" className="m" style={{ textAlign: "right" }}>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row, i) => (
                    <tr key={row.id}>
                      <td className="m">{String(i + 1).padStart(2, "0")}</td>
                      <td style={{ fontSize: 16 }}>{row.nickname}</td>
                      <td style={{ fontSize: 16, fontWeight: 600 }}>{row.best}</td>
                      <td className="m">{formatTime(row.ms) || "—"}</td>
                      <td className="m">{new Date(row.achievedAt).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}</td>
                      <td style={{ textAlign: "right" }}>
                        <RemoveScore id={row.id} nickname={row.nickname} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p style={{ color: "var(--soft)" }}>No scores yet.</p>
          )}
        </section>
      </main>
    </>
  );
}
