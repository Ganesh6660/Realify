import { ImageResponse } from "next/og";
import type { NextRequest } from "next/server";
import { checkNickname } from "@/lib/nickname";

const C = { ground: "#0F154A", tile: "#16205C", ink: "#FFFFFF", muted: "#AEB8DE", yellow: "#F7C12B", ai: "#49CEEA", real: "#F4902F", green: "#91BE3B", sky: "#41A9CE", coral: "#F06740" };
const JUNIOR = ["#F06740", "#91BE3B", "#F7C12B", "#41A9CE", "#F06740", "#F4902F", "#91BE3B"];

/** The logo as a data URL, or null if it can't be loaded (the card still renders). */
async function loadLogo(base: string) {
  try {
    const res = await fetch(new URL("/brand/skillx-logo.png", base));
    if (!res.ok) return null;
    return `data:image/png;base64,${Buffer.from(await res.arrayBuffer()).toString("base64")}`;
  } catch {
    return null;
  }
}

export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const name = checkNickname(params.get("n") ?? "");
  const score = Math.max(0, Math.min(9999, Math.floor(Number(params.get("s")) || 0)));
  const who = name.ok ? name.nickname : "Someone";
  const tiles = [C.ai, C.real, C.ai, C.real, C.real, C.ai, C.real, C.ai, C.ai, C.real, C.ai, C.coral];
  const logo = await loadLogo(request.url);

  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", background: C.ground, color: C.ink, padding: "56px 64px", fontFamily: "sans-serif" }}>
        <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", flex: 1 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 22 }}>
            <div style={{ display: "flex", fontSize: 44, fontWeight: 900, letterSpacing: -1 }}>
              {"REALIFY".split("").map((ch, i) => (
                <span key={i} style={{ color: JUNIOR[i] }}>{ch}</span>
              ))}
            </div>
            {logo && (
              <div style={{ display: "flex", alignItems: "center", gap: 10, background: "#FFFFFF", borderRadius: 12, padding: "6px 14px" }}>
                <span style={{ fontSize: 15, color: C.ground }}>a game by</span>
                <img src={logo} alt="NATTON SkillX Junior" width={170} height={56} />
              </div>
            )}
          </div>
          <div style={{ display: "flex", flexDirection: "column" }}>
            <div style={{ fontSize: 26, color: C.muted, textTransform: "uppercase", letterSpacing: 3 }}>{`${who} spotted`}</div>
            <div style={{ display: "flex", fontSize: 112, fontWeight: 900, lineHeight: 1, marginTop: 12, letterSpacing: -4 }}>
              {`${score}\u00a0`}<span style={{ color: C.yellow }}>in a row.</span>
            </div>
            <div style={{ display: "flex", fontSize: 40, fontWeight: 700, marginTop: 24 }}>
              <span style={{ color: C.real }}>Real</span>&nbsp;or&nbsp;<span style={{ color: C.ai }}>AI?</span>&nbsp;
              <span style={{ color: C.yellow }}>Can you beat it?</span>
            </div>
          </div>
          <div style={{ fontSize: 22, color: C.muted }}>{request.nextUrl.host}</div>
        </div>
        <div style={{ display: "flex", flexWrap: "wrap", width: 330, alignContent: "center", gap: 12 }}>
          {tiles.map((color, i) => (
            <div key={i} style={{ width: 98, height: 98, borderRadius: 10, border: `4px solid ${color}`, background: C.tile, display: "flex", alignItems: "flex-end", justifyContent: "flex-end", padding: 10, fontSize: 28, fontWeight: 900, color }}>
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
