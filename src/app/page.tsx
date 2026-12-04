import Link from "next/link";
import BestChip from "@/components/BestChip";
import Pixel, { Speech } from "@/components/Pixel";
import TopBar from "@/components/TopBar";
import { getStore, type ScoreRow } from "@/lib/store";

export const dynamic = "force-dynamic";

const FILM = ["--ai", "--real", "--yellow", "--sky", "--coral", "--ai", "--real", "--yellow"];
const RANK_COLORS = ["c-yellow", "c-sky", "c-real"];

async function topThree(): Promise<ScoreRow[]> {
  try {
    return await getStore().topScores(3);
  } catch (error) {
    console.error(error);
    return [];
  }
}

export default async function Home() {
  const top = await topThree();
  return (
    <>
      <TopBar>
        <Link href="/leaderboard" className="chip">
          <span className="m c-sky">Leaderboard</span>
        </Link>
        <BestChip />
      </TopBar>

      <main className="wrap home-main">
        <section className="home-hero">
          <div>
            <p className="m" style={{ margin: "0 0 24px" }}>An image recognition challenge</p>
            <h1 className="d home-title">
              <span className="c-real">Real</span>
              <br />
              or <span className="c-ai">AI?</span>
            </h1>
            <p className="home-lead">One image at a time. Ten seconds each. Get one wrong and it’s over. How long can you keep your streak alive?</p>
          </div>
          <div className="home-cta">
            <Link href="/play" className="cb cb-big" autoFocus>
              PLAY <span className="k">Enter</span>
            </Link>
            <span className="m">No sign-up. Play as often as you like.</span>
          </div>
        </section>

        <aside className="home-side">
          <div className="pixel-row">
            <Pixel mood="wave" size={160} />
            <Speech>
              Psst… half of these are fake.
              <br />
              Can you tell which?
            </Speech>
          </div>

          <section className="card mini-board" aria-labelledby="top-streaks">
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
              <h2 id="top-streaks" className="m" style={{ margin: 0, color: "var(--ink)" }}>Top streaks</h2>
              <Link href="/leaderboard" className="m c-sky">See top 10</Link>
            </div>
            {top.length ? (
              <ol>
                {top.map((row, i) => (
                  <li key={row.id}>
                    <span className={`m ${RANK_COLORS[i]}`}>{String(i + 1).padStart(2, "0")}</span>
                    <span style={{ fontSize: 17, fontWeight: i === 0 ? 600 : 400 }}>{row.nickname}</span>
                    <span className="d score">{row.best}</span>
                  </li>
                ))}
              </ol>
            ) : (
              <p style={{ margin: "16px 0 8px", color: "var(--soft)" }}>No scores yet. Be the first on the board!</p>
            )}
          </section>

          <div className="steps">
            <div>
              <p className="m c-sky" style={{ marginBottom: 8 }}>01</p>
              <p>Look closely at the image.</p>
            </div>
            <div>
              <p className="m c-ai" style={{ marginBottom: 8 }}>02</p>
              <p>
                Press <span className="k c-ai">1</span> for AI or <span className="k c-real">2</span> for Real.
              </p>
            </div>
            <div>
              <p className="m c-yellow" style={{ marginBottom: 8 }}>03</p>
              <p>Beat the clock. One miss ends the run.</p>
            </div>
          </div>
        </aside>
      </main>

      <footer className="wrap filmstrip" aria-hidden="true">
        {FILM.map((color, i) => (
          <div key={i} style={{ borderColor: `var(${color})` }}>
            <span className="m" style={{ color: `var(${color})` }}>FR 0{i + 1}</span>
          </div>
        ))}
      </footer>
    </>
  );
}
