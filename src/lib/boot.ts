// Runs in <head>, so it must stay plain code that the server can import.

/**
 * Runs in <head> before the page paints (see layout.tsx), so seasonal colours
 * never flash. Christmas is on from 1 December to 1 January.
 * NEXT_PUBLIC_REALIFY_SEASON=christmas|none forces a season (handy for testing).
 *
 * It also decides whether to play the logo intro: once per browser session,
 * on the home page, and never for people who ask for reduced motion.
 */
export function bootScript(override: string | undefined) {
  const forced = override === "christmas" || override === "none" ? JSON.stringify(override) : "null";
  return `(function(){try{var h=document.documentElement,d=new Date(),f=${forced};
var s=f||((d.getMonth()===11||(d.getMonth()===0&&d.getDate()===1))?"christmas":"none");
if(s!=="none")h.dataset.season=s;
if(location.pathname==="/"&&!sessionStorage.getItem("realify.splash")&&!matchMedia("(prefers-reduced-motion: reduce)").matches)h.dataset.splash="1";
}catch(e){}})();`;
}
