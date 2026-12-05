"use client";

import { useId } from "react";
import { COLORS } from "@/lib/rules";
import { useSeason } from "@/lib/season";

export type Mood = "idle" | "wave" | "cheer" | "sweat" | "cool" | "shocked" | "dance" | "proud";

const INK = COLORS.ground;
const FUR = "#FF9F1C";
const SHIRT = "#BFE9F5";
const SHIRT_SHADE = "#94D3E6";
/** The SkillX "X" (transparent background) printed on Pixel's T-shirt. */
const SHIRT_LOGO = "/brand/skillx-x-shirt.png";

/**
 * Pixel the cat, the NATTON SkillX Junior mascot. One eye is the Real colour,
 * the other the AI colour. Wears a SkillX T-shirt, and a Santa hat in December.
 */
export default function Pixel({
  mood = "idle",
  size = 160,
  className = "",
  badge = true,
}: {
  mood?: Mood;
  size?: number;
  className?: string;
  badge?: boolean;
}) {
  const hat = useSeason() === "christmas" && mood !== "proud";
  const happyEyes = mood === "cheer" || mood === "dance" || mood === "proud";
  const shocked = mood === "shocked";
  const sweat = mood === "sweat";
  const cool = mood === "cool";
  const bothArms = mood === "cheer" || mood === "proud";
  const armRight = bothArms || mood === "wave" || mood === "dance";
  const armLeft = bothArms || mood === "dance";
  const look = sweat ? 4 : 0;
  const clip = `px-body-${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  const motion =
    shocked ? "px-shake" : mood === "cheer" || mood === "dance" ? "px-bounce" : mood === "wave" ? "px-bob" : "px-breathe";

  return (
    <svg
      className={`pixel ${className}`}
      width={size}
      height={size}
      viewBox="0 0 200 200"
      role="img"
      aria-label={`Pixel the cat looks ${mood === "idle" ? "curious" : mood}`}
      style={{ overflow: "visible" }}
    >
      <ellipse cx="100" cy="192" rx="54" ry="7" fill="rgba(0,0,0,.28)" />
      <g className={motion}>
        <g className={mood === "dance" ? "px-dance" : undefined}>
          <g className="px-tail">
            <path d="M140 168 C178 160 186 122 166 98" fill="none" stroke={INK} strokeWidth="22" strokeLinecap="round" />
            <path d="M140 168 C178 160 186 122 166 98" fill="none" stroke={FUR} strokeWidth="14" strokeLinecap="round" />
            <path d="M172 112 l-12 -3" stroke="#D97A00" strokeWidth="4" strokeLinecap="round" />
          </g>
          <ellipse cx="100" cy="158" rx="48" ry="32" fill={FUR} stroke={INK} strokeWidth="4" />
          {badge ? (
            <g>
              <clipPath id={clip}>
                <ellipse cx="100" cy="158" rx="46" ry="30" />
              </clipPath>
              <g clipPath={`url(#${clip})`}>
                <path d="M40 120 H160 V181 Q100 188 40 181 Z" fill={SHIRT} />
                <path d="M128 120 Q150 150 140 181 H160 V120 Z M72 120 Q50 150 60 181 H40 V120 Z" fill={SHIRT_SHADE} />
                <path d="M40 181 Q100 188 160 181" fill="none" stroke={INK} strokeWidth="3" />
                <path d="M44 177 Q100 184 156 177" fill="none" stroke={SHIRT_SHADE} strokeWidth="2" />
              </g>
              <path d="M80 137 Q100 150 120 137" fill="none" stroke={SHIRT_SHADE} strokeWidth="5" strokeLinecap="round" />
              <image href={SHIRT_LOGO} x="85" y="148" width="30" height="30" preserveAspectRatio="xMidYMid meet" />
              <path d="M72 170 q5 -3 9 1 M121 172 q4 -4 9 -1" fill="none" stroke={SHIRT_SHADE} strokeWidth="2" strokeLinecap="round" />
              <ellipse cx="100" cy="158" rx="48" ry="32" fill="none" stroke={INK} strokeWidth="4" />
            </g>
          ) : (
            <ellipse cx="100" cy="164" rx="26" ry="18" fill="#FFE3B8" />
          )}
          <ellipse cx="78" cy="186" rx="15" ry="8" fill={FUR} stroke={INK} strokeWidth="4" />
          <ellipse cx="122" cy="186" rx="15" ry="8" fill={FUR} stroke={INK} strokeWidth="4" />
          {badge && !armLeft && <path d="M54 146 Q50 158 56 166 L70 160 Q66 150 70 142 Z" fill={SHIRT} stroke={INK} strokeWidth="3.5" strokeLinejoin="round" />}
          {badge && !armRight && <path d="M146 146 Q150 158 144 166 L130 160 Q134 150 130 142 Z" fill={SHIRT} stroke={INK} strokeWidth="3.5" strokeLinejoin="round" />}
          {!armLeft && <ellipse cx="64" cy="168" rx="11" ry="10" fill={FUR} stroke={INK} strokeWidth="4" />}
          {!armRight && <ellipse cx="136" cy="168" rx="11" ry="10" fill={FUR} stroke={INK} strokeWidth="4" />}
          {armLeft && (
            <g>
              <path d="M66 150 L36 106" stroke={INK} strokeWidth="24" strokeLinecap="round" />
              <path d="M66 150 L36 106" stroke={FUR} strokeWidth="16" strokeLinecap="round" />
              {badge && (
                <>
                  <path d="M68 152 L57 136" stroke={INK} strokeWidth="27" strokeLinecap="round" />
                  <path d="M68 152 L57 136" stroke={SHIRT} strokeWidth="20" strokeLinecap="round" />
                </>
              )}
            </g>
          )}
          {armRight && (
            <g className={mood === "wave" ? "px-wave" : undefined}>
              <path d="M134 150 L164 106" stroke={INK} strokeWidth="24" strokeLinecap="round" />
              <path d="M134 150 L164 106" stroke={FUR} strokeWidth="16" strokeLinecap="round" />
              {badge && (
                <>
                  <path d="M132 152 L143 136" stroke={INK} strokeWidth="27" strokeLinecap="round" />
                  <path d="M132 152 L143 136" stroke={SHIRT} strokeWidth="20" strokeLinecap="round" />
                </>
              )}
            </g>
          )}
          <polygon points="40,64 50,12 90,40" fill={FUR} stroke={INK} strokeWidth="4" strokeLinejoin="round" />
          <polygon points="160,64 150,12 110,40" fill={FUR} stroke={INK} strokeWidth="4" strokeLinejoin="round" />
          <polygon points="54,50 56,26 76,40" fill="#FFB4A2" />
          <polygon points="146,50 144,26 124,40" fill="#FFB4A2" />
          <ellipse cx="100" cy="86" rx="66" ry="54" fill={FUR} stroke={INK} strokeWidth="4" />
          <path d="M92 36 l4 13 M100 34 v15 M108 36 l-4 13" stroke="#D97A00" strokeWidth="4" strokeLinecap="round" />
          <ellipse cx="58" cy="108" rx="9" ry="5" fill="#FF5D73" opacity=".4" />
          <ellipse cx="142" cy="108" rx="9" ry="5" fill="#FF5D73" opacity=".4" />

          {!happyEyes && !cool && (
            <g>
              <circle cx="76" cy="84" r={shocked ? 20 : 17} fill="#FFFDF5" stroke={INK} strokeWidth="3" />
              <circle cx="124" cy="84" r={shocked ? 20 : 17} fill="#FFFDF5" stroke={INK} strokeWidth="3" />
              {!shocked && (
                <>
                  <circle cx={76 + look} cy="85" r="12" fill={COLORS.real} />
                  <circle cx={124 + look} cy="85" r="12" fill={COLORS.ai} />
                  <circle cx={76 + look} cy="85" r="8" fill="none" stroke="rgba(255,255,255,.45)" strokeWidth="1.5" />
                  <circle cx={124 + look} cy="85" r="8" fill="none" stroke="rgba(255,255,255,.45)" strokeWidth="1.5" />
                </>
              )}
              <circle cx={76 + look} cy="85" r={shocked ? 3.5 : 6} fill={INK} />
              <circle cx={124 + look} cy="85" r={shocked ? 3.5 : 6} fill={INK} />
              <circle cx="81" cy="79" r="3.5" fill="#FFFDF5" />
              <circle cx="129" cy="79" r="3.5" fill="#FFFDF5" />
            </g>
          )}
          {happyEyes && (
            <g fill="none" stroke={INK} strokeWidth="5" strokeLinecap="round">
              <path d="M63 88 Q76 72 89 88" />
              <path d="M111 88 Q124 72 137 88" />
            </g>
          )}
          {cool && (
            <g>
              <rect x="54" y="72" width="44" height="24" rx="9" fill={INK} />
              <rect x="102" y="72" width="44" height="24" rx="9" fill={INK} />
              <path d="M98 80 h4 M54 80 l-12 -4 M146 80 l12 -4" stroke={INK} strokeWidth="4" strokeLinecap="round" />
              <path d="M62 78 l10 0 M110 78 l10 0" stroke={COLORS.ai} strokeWidth="3" strokeLinecap="round" />
            </g>
          )}

          <path d="M94 102 L106 102 L100 109 Z" fill="#FF5D73" stroke={INK} strokeWidth="2" strokeLinejoin="round" />
          {(mood === "idle" || mood === "wave") && (
            <path d="M88 112 Q94 120 100 112 Q106 120 112 112" fill="none" stroke={INK} strokeWidth="3.5" strokeLinecap="round" />
          )}
          {happyEyes && (
            <g>
              <path d="M86 112 Q100 138 114 112 Z" fill={INK} stroke={INK} strokeWidth="3" strokeLinejoin="round" />
              <ellipse cx="100" cy="124" rx="7" ry="5" fill="#FF5D73" />
            </g>
          )}
          {shocked && <ellipse cx="100" cy="122" rx="7" ry="10" fill={INK} />}
          {sweat && <path d="M86 120 q7 -6 14 0 t14 0" fill="none" stroke={INK} strokeWidth="3.5" strokeLinecap="round" />}
          {cool && <path d="M90 116 Q104 124 116 108" fill="none" stroke={INK} strokeWidth="3.5" strokeLinecap="round" />}
          <path d="M36 98 L62 103 M36 112 L62 110 M164 98 L138 103 M164 112 L138 110" stroke={INK} strokeWidth="2.5" strokeLinecap="round" opacity=".55" />
          {mood === "proud" && (
            <polygon points="70,30 70,4 85,17 100,-4 115,17 130,4 130,30" fill={COLORS.yellow} stroke={INK} strokeWidth="4" strokeLinejoin="round" />
          )}
          {hat && (
            <g>
              <path d="M58 40 C70 4 120 -14 160 -6 C176 -2 184 8 182 22 C168 10 150 8 140 30 Z" fill="#E8384F" stroke={INK} strokeWidth="4" strokeLinejoin="round" />
              <rect x="50" y="28" width="100" height="20" rx="10" fill="#FFFFFF" stroke={INK} strokeWidth="4" />
              <circle cx="182" cy="26" r="12" fill="#FFFFFF" stroke={INK} strokeWidth="4" />
            </g>
          )}
        </g>
      </g>
      {sweat && (
        <path className="px-drop" d="M160 36 q10 14 0 20 q-10 -6 0 -20z" fill={COLORS.sky} stroke={INK} strokeWidth="2.5" />
      )}
      {(mood === "cheer" || mood === "proud") && (
        <g className="px-twinkle" fill={COLORS.yellow} stroke={INK} strokeWidth="2">
          <path d="M22 40 l4 10 10 4 -10 4 -4 10 -4 -10 -10 -4 10 -4z" />
          <path d="M176 28 l3 8 8 3 -8 3 -3 8 -3 -8 -8 -3 8 -3z" />
        </g>
      )}
      {mood === "dance" && (
        <g className="px-notes" stroke={INK} strokeWidth="2">
          <path d="M24 60 v-26 l16 -4 v24" fill="none" strokeWidth="3" />
          <circle cx="20" cy="60" r="6" fill={COLORS.ai} />
          <circle cx="36" cy="54" r="6" fill={COLORS.ai} />
          <path d="M178 46 v-22" fill="none" strokeWidth="3" />
          <circle cx="173" cy="46" r="6" fill={COLORS.real} />
        </g>
      )}
    </svg>
  );
}

export function Speech({ children, tail = "left", className = "" }: { children: React.ReactNode; tail?: "left" | "right"; className?: string }) {
  return <p className={`speech speech-${tail} ${className}`}>{children}</p>;
}
