export type Mood = "idle" | "wave" | "cheer" | "sweat" | "cool" | "shocked" | "dance" | "proud";

const INK = "#15133B";
const FUR = "#FF9F1C";

/** Pixel the cat. One eye is green (Real), the other violet (AI). */
export default function Pixel({ mood = "idle", size = 160, className = "" }: { mood?: Mood; size?: number; className?: string }) {
  const happyEyes = mood === "cheer" || mood === "dance" || mood === "proud";
  const shocked = mood === "shocked";
  const sweat = mood === "sweat";
  const cool = mood === "cool";
  const bothArms = mood === "cheer" || mood === "proud";
  const armRight = bothArms || mood === "wave" || mood === "dance";
  const armLeft = bothArms || mood === "dance";
  const look = sweat ? 4 : 0;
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
          <ellipse cx="100" cy="164" rx="26" ry="18" fill="#FFE3B8" />
          <ellipse cx="78" cy="186" rx="15" ry="8" fill={FUR} stroke={INK} strokeWidth="4" />
          <ellipse cx="122" cy="186" rx="15" ry="8" fill={FUR} stroke={INK} strokeWidth="4" />
          {!armLeft && <ellipse cx="64" cy="164" rx="11" ry="10" fill={FUR} stroke={INK} strokeWidth="4" />}
          {!armRight && <ellipse cx="136" cy="164" rx="11" ry="10" fill={FUR} stroke={INK} strokeWidth="4" />}
          {armLeft && (
            <g>
              <path d="M66 150 L36 106" stroke={INK} strokeWidth="24" strokeLinecap="round" />
              <path d="M66 150 L36 106" stroke={FUR} strokeWidth="16" strokeLinecap="round" />
            </g>
          )}
          {armRight && (
            <g className={mood === "wave" ? "px-wave" : undefined}>
              <path d="M134 150 L164 106" stroke={INK} strokeWidth="24" strokeLinecap="round" />
              <path d="M134 150 L164 106" stroke={FUR} strokeWidth="16" strokeLinecap="round" />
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
                  <circle cx={76 + look} cy="85" r="12" fill="#3DDC97" />
                  <circle cx={124 + look} cy="85" r="12" fill="#A78BFA" />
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
              <path d="M62 78 l10 0 M110 78 l10 0" stroke="#4CC9F0" strokeWidth="3" strokeLinecap="round" />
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
            <polygon points="70,30 70,4 85,17 100,-4 115,17 130,4 130,30" fill="#FFD23F" stroke={INK} strokeWidth="4" strokeLinejoin="round" />
          )}
        </g>
      </g>
      {sweat && (
        <path className="px-drop" d="M160 36 q10 14 0 20 q-10 -6 0 -20z" fill="#4CC9F0" stroke={INK} strokeWidth="2.5" />
      )}
      {(mood === "cheer" || mood === "proud") && (
        <g className="px-twinkle" fill="#FFD23F" stroke={INK} strokeWidth="2">
          <path d="M22 40 l4 10 10 4 -10 4 -4 10 -4 -10 -10 -4 10 -4z" />
          <path d="M176 28 l3 8 8 3 -8 3 -3 8 -3 -8 -8 -3 8 -3z" />
        </g>
      )}
      {mood === "dance" && (
        <g className="px-notes" stroke={INK} strokeWidth="2">
          <path d="M24 60 v-26 l16 -4 v24" fill="none" strokeWidth="3" />
          <circle cx="20" cy="60" r="6" fill="#4CC9F0" />
          <circle cx="36" cy="54" r="6" fill="#4CC9F0" />
          <path d="M178 46 v-22" fill="none" strokeWidth="3" />
          <circle cx="173" cy="46" r="6" fill="#A78BFA" />
        </g>
      )}
    </svg>
  );
}

export function Speech({ children, tail = "left", className = "" }: { children: React.ReactNode; tail?: "left" | "right"; className?: string }) {
  return <p className={`speech speech-${tail} ${className}`}>{children}</p>;
}
