import type { Metadata } from "next";
import Link from "next/link";
import BestChip from "@/components/BestChip";
import { BrandPlate } from "@/components/Brand";
import LeaderboardView, { type BoardRow } from "@/components/LeaderboardView";
import SeasonDecor from "@/components/SeasonDecor";
import TopBar from "@/components/TopBar";
import { getStore } from "@/lib/store";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Leaderboard" };

export default async function LeaderboardPage() {
  let rows: BoardRow[] = [];
  let failed = false;
  try {
    rows = (await getStore().topScores(10)).map(({ nickname, best, ms, achievedAt }) => ({ nickname, best, ms, achievedAt }));
  } catch (error) {
    console.error(error);
    failed = true;
  }

  return (
    <div className="page">
      <SeasonDecor />
      <TopBar>
        <BestChip />
      </TopBar>
      <main className="wrap" style={{ paddingBottom: 56 }}>
        <div className="lb-head">
          <div>
            <p className="m" style={{ margin: "0 0 12px" }}>All-time top 10 · best streak per name · ties go to the faster time</p>
            <h1 className="d">
              Hall of <span className="c-sky">sharp</span> <span className="c-yellow">eyes.</span>
            </h1>
          </div>
          <div className="lb-actions">
            <BrandPlate height={44} />
            <Link href="/play" className="cb">PLAY NOW</Link>
          </div>
        </div>
        {failed ? (
          <p className="error" style={{ marginTop: 40 }}>The leaderboard couldn’t load right now. Please try again in a moment.</p>
        ) : (
          <LeaderboardView rows={rows} />
        )}
        <p className="m" style={{ marginTop: 28 }}>Ties: the faster total time ranks higher. If the times match too, whoever got there first.</p>
      </main>
    </div>
  );
}
