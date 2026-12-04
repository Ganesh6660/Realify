import type { Metadata } from "next";
import Link from "next/link";
import BestChip from "@/components/BestChip";
import LeaderboardView, { type BoardRow } from "@/components/LeaderboardView";
import TopBar from "@/components/TopBar";
import { getStore } from "@/lib/store";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Leaderboard" };

export default async function LeaderboardPage() {
  let rows: BoardRow[] = [];
  let failed = false;
  try {
    rows = (await getStore().topScores(10)).map(({ nickname, best, achievedAt }) => ({ nickname, best, achievedAt }));
  } catch (error) {
    console.error(error);
    failed = true;
  }

  return (
    <>
      <TopBar>
        <BestChip />
      </TopBar>
      <main className="wrap" style={{ paddingBottom: 56 }}>
        <div className="lb-head">
          <div>
            <p className="m" style={{ margin: "0 0 12px" }}>All-time top 10 · best streak per name</p>
            <h1 className="d">
              Hall of <span className="c-sky">sharp</span> <span className="c-yellow">eyes.</span>
            </h1>
          </div>
          <Link href="/play" className="cb">PLAY NOW</Link>
        </div>
        {failed ? (
          <p className="error" style={{ marginTop: 40 }}>The leaderboard couldn’t load right now. Please try again in a moment.</p>
        ) : (
          <LeaderboardView rows={rows} />
        )}
        <p className="m" style={{ marginTop: 28 }}>Ties: whoever got there first ranks higher.</p>
      </main>
    </>
  );
}
