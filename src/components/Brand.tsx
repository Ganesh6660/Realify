/**
 * The NATTON SkillX Junior logo. To use a new or sharper logo, replace
 * public/brand/skillx-logo.png (keep a white or transparent background) and
 * update LOGO_W / LOGO_H below to its pixel size.
 */
export const LOGO_SRC = "/brand/skillx-logo.png";
export const LOGO_W = 1300;
export const LOGO_H = 428;
export const BRAND_NAME = "NATTON SkillX Junior";

/** The "Junior" letter colours, reused for the REALIFY wordmark. */
export const JUNIOR = ["#F06740", "#91BE3B", "#F7C12B", "#41A9CE", "#F06740", "#F4902F", "#91BE3B"];

/** REALIFY lettered in the same colours as "Junior" in the logo. */
export function Wordmark({ className = "", as: Tag = "span" }: { className?: string; as?: "span" | "h1" | "p" }) {
  return (
    <Tag className={`wordmark ${className}`} aria-label="Realify">
      {"REALIFY".split("").map((ch, i) => (
        <span key={i} aria-hidden="true" style={{ color: JUNIOR[i % JUNIOR.length] }}>
          {ch}
        </span>
      ))}
    </Tag>
  );
}

/** "a game by" + the logo on a white plate, so its colours stay exact on the dark screens. */
export function BrandPlate({ height = 56, label = true, className = "" }: { height?: number; label?: boolean; className?: string }) {
  return (
    <p className={`brand-plate ${className}`}>
      {label && <span className="m">a game by</span>}
      <img src={LOGO_SRC} alt={BRAND_NAME} width={Math.round((LOGO_W / LOGO_H) * height)} height={height} />
    </p>
  );
}
