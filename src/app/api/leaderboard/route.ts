import { json } from "@/lib/http";
import { getStore } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function GET() {
  const rows = await getStore().topScores(10);
  return json(rows.map(({ nickname, best, ms, achievedAt }) => ({ nickname, best, ms, achievedAt })));
}
