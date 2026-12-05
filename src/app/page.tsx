import ArcadeHome, { type HomeScore } from "@/components/ArcadeHome";
import Splash from "@/components/Splash";
import { getStore } from "@/lib/store";

export const dynamic = "force-dynamic";

async function topTen(): Promise<HomeScore[]> {
  try {
    return (await getStore().topScores(10)).map(({ id, nickname, best, ms }) => ({ id, nickname, best, ms }));
  } catch (error) {
    console.error(error);
    return [];
  }
}

export default async function Home() {
  const top = await topTen();
  return (
    <>
      <ArcadeHome top={top} />
      <Splash />
    </>
  );
}
