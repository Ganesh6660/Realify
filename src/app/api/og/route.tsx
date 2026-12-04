import { ImageResponse } from "next/og";
import type { NextRequest } from "next/server";
import { checkNickname } from "@/lib/nickname";

const C = { ground: "#15133B", ink: "#FFFDF5", muted: "#B4B0D9", saffron: "#FF9F1C", yellow: "#FFD23F", ai: "#A78BFA", real: "#3DDC97", sky: "#4CC9F0", coral: "#FF5D73" };

export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const name = checkNickname(params.get("n") ?? "");
  const score = Math.max(0, Math.min(9999, Math.floor(Number(params.get("s")) || 0)));
  const who = name.ok ? name.nickname : "Someone";
  const tiles = [C.ai, C.real, C.yellow, C.sky, C.ai, C.real, C.yellow, C.sky, C.ai, C.real, C.yellow, C.coral];

  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", background: C.ground, color: C.ink, padding: "56px 64px", fontFamily: "sans-serif" }}>
        <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", flex: 1 }}>
          <div style={{ display: "flex", fontSize: 36, fontWeight: 900, letterSpacing: -1 }}>
            REALIFY<span style={{ color: C.saffron }}>.</span>
          </div>
          <div style={{ display: "flex", flexDirection: "column" }}>
            <div style={{ fontSize: 26, color: C.muted, textTransform: "uppercase", letterSpacing: 3 }}>{`${who} spotted`}</div>
            <div style={{ display: "flex", fontSize: 112, fontWeight: 900, lineHeight: 1, marginTop: 12, letterSpacing: -4 }}>
              {`${score}\u00a0`}<span style={{ color: C.yellow }}>in a row.</span>
            </div>
            <div style={{ display: "flex", fontSize: 40, fontWeight: 700, marginTop: 24 }}>
              <span style={{ color: C.real }}>Real</span>&nbsp;or&nbsp;<span style={{ color: C.ai }}>AI?</span>&nbsp;
              <span style={{ color: C.saffron }}>Can you beat it?</span>
            </div>
          </div>
          <div style={{ fontSize: 22, color: C.muted }}>{request.nextUrl.host}</div>
        </div>
        <div style={{ display: "flex", flexWrap: "wrap", width: 330, alignContent: "center", gap: 12 }}>
          {tiles.map((color, i) => (
            <div key={i} style={{ width: 98, height: 98, borderRadius: 10, border: `4px solid ${color}`, background: "#221F52", display: "flex", alignItems: "flex-end", justifyContent: "flex-end", padding: 10, fontSize: 28, fontWeight: 900, color }}>
              <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="4" strokeLinecap="round" strokeLinejoin="round">
                <path d={i === tiles.length - 1 ? "M6 6l12 12M18 6L6 18" : "M4 12.5l5 5L20 6.5"} />
              </svg>
            </div>
          ))}
        </div>
      </div>
    ),
    { width: 1200, height: 630 },
  );
}
