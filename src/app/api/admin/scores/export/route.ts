import { isAdmin } from "@/lib/admin-auth";
import { istDay } from "@/lib/admin-stats";
import { getStore } from "@/lib/store";

export const dynamic = "force-dynamic";

/** Quotes a CSV cell, and stops spreadsheet apps treating it as a formula. */
function cell(value: string | number) {
  let text = String(value);
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

/** The whole leaderboard as a CSV file (opens in Excel or Google Sheets). */
export async function GET() {
  if (!(await isAdmin())) return new Response("Please sign in again.", { status: 401 });
  const rows = await getStore().topScores(10_000);
  const lines = [
    ["Rank", "Nickname", "Streak", "Time (seconds)", "Achieved (India time)"].join(","),
    ...rows.map((row, i) =>
      [
        i + 1,
        cell(row.nickname),
        row.best,
        row.ms == null ? "" : (row.ms / 1000).toFixed(1),
        new Date(row.achievedAt).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", dateStyle: "medium", timeStyle: "short" }),
      ]
        .map((value) => cell(value))
        .join(","),
    ),
  ];
  // The byte-order mark makes Excel read the names as UTF-8.
  return new Response("\uFEFF" + lines.join("\r\n") + "\r\n", {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="realify-leaderboard-${istDay(Date.now())}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
