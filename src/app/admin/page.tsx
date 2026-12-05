import type { Metadata } from "next";
import { AdminLogin, SignOut } from "@/components/AdminClient";
import LeaderboardManager from "@/components/admin/LeaderboardManager";
import PictureManager, { type AdminPicture } from "@/components/admin/PictureManager";
import StatsPanel from "@/components/admin/StatsPanel";
import TopBar from "@/components/TopBar";
import { adminConfigured, isAdmin } from "@/lib/admin-auth";
import type { ImageStat } from "@/lib/admin-stats";
import { listImages } from "@/lib/image-admin";
import { getImages, imageUrl } from "@/lib/images";
import { getStore } from "@/lib/store";
import { supabaseAdmin } from "@/lib/supabase";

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
  const problems: string[] = [];
  const safe = async <T,>(work: Promise<T>, fallback: T, what: string): Promise<T> => {
    try {
      return await work;
    } catch (error) {
      console.error(error);
      problems.push(what);
      return fallback;
    }
  };
  const supabase = Boolean(supabaseAdmin());
  const [scores, stats, imageStats, blocked, list] = await Promise.all([
    safe(store.topScores(1000), [], "the leaderboard"),
    safe(store.stats(), null, "the stats"),
    safe(store.imageStats(), new Map<string, ImageStat>(), "the picture stats"),
    safe(store.blockedNames(), [], "the blocked names"),
    safe(
      supabase ? listImages() : getImages().then((images) => images.map((image) => ({ ...image, addedAt: null as string | null }))),
      [],
      "the pictures",
    ),
  ]);
  const pictures: AdminPicture[] = list.map((image) => ({
    id: image.id,
    label: image.label,
    url: imageUrl(image.id),
    addedAt: image.addedAt,
    shown: imageStats.get(image.id)?.shown ?? 0,
    correct: imageStats.get(image.id)?.correct ?? 0,
  }));

  return (
    <>
      <TopBar>
        <a href="#stats" className="m c-sky admin-jump">Stats</a>
        <a href="#pictures" className="m c-sky admin-jump">Pictures</a>
        <a href="#leaderboard" className="m c-sky admin-jump">Leaderboard</a>
        <SignOut />
      </TopBar>
      <main className="wrap admin-main">
        <h1 className="d admin-title">Admin</h1>
        {problems.length > 0 && (
          <p className="admin-note admin-note-bad">
            Couldn’t load {problems.join(", ")}. If you just updated the game, run the latest supabase/schema.sql in the Supabase SQL Editor.
          </p>
        )}
        {stats && <StatsPanel stats={stats} />}
        <PictureManager pictures={pictures} canEdit={supabase} />
        <LeaderboardManager scores={scores} blocked={blocked} />
      </main>
    </>
  );
}
