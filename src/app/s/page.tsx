import type { Metadata } from "next";
import Link from "next/link";
import { BrandPlate } from "@/components/Brand";
import Pixel, { Speech } from "@/components/Pixel";
import SeasonDecor from "@/components/SeasonDecor";
import TopBar from "@/components/TopBar";
import { checkNickname } from "@/lib/nickname";

type Props = { searchParams: Promise<{ n?: string; s?: string }> };

async function readShare(searchParams: Props["searchParams"]) {
  const { n, s } = await searchParams;
  const name = checkNickname(n ?? "");
  const score = Math.max(0, Math.min(9999, Math.floor(Number(s)) || 0));
  return { who: name.ok ? name.nickname : "Someone", score };
}

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const { who, score } = await readShare(searchParams);
  const title = `${who} spotted ${score} in a row on Realify by NATTON SkillX Junior`;
  const image = `/api/og?n=${encodeURIComponent(who)}&s=${score}`;
  return {
    title,
    description: "Real or AI? Can you beat it?",
    openGraph: { title, description: "Real or AI? Can you beat it?", images: [{ url: image, width: 1200, height: 630 }] },
    twitter: { card: "summary_large_image", title, images: [image] },
  };
}

export default async function SharePage({ searchParams }: Props) {
  const { who, score } = await readShare(searchParams);
  return (
    <div className="page">
      <SeasonDecor />
      <TopBar />
      <main className="wrap" style={{ display: "flex", flexDirection: "column", alignItems: "center", textAlign: "center", gap: 28, paddingBlock: "40px 64px" }}>
        <div className="pixel-row">
          <Pixel mood="cheer" size={150} />
          <Speech>Think you can do better?</Speech>
        </div>
        <p className="m" style={{ margin: 0 }}>{who} spotted</p>
        <h1 className="d" style={{ margin: 0, fontSize: "clamp(64px, 11vw, 140px)" }}>
          {score} <span className="c-yellow">in a row.</span>
        </h1>
        <p style={{ margin: 0, fontSize: 24, color: "var(--soft)" }}>
          <span className="c-real">Real</span> or <span className="c-ai">AI?</span> Can you beat it?
        </p>
        <Link href="/play" className="cb cb-big">
          PLAY NOW
        </Link>
        <BrandPlate />
      </main>
    </div>
  );
}
