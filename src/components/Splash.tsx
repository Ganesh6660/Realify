"use client";

import { useEffect } from "react";
import { BRAND_NAME, LOGO_SRC, LOGO_H, LOGO_W, Wordmark } from "@/components/Brand";
import { local } from "@/lib/local";
import { canPlayNow, setMuted, sfx } from "@/lib/sound";

const DURATION_MS = 2700;

/**
 * The NATTON SkillX Junior logo intro. The boot script in <head> decides
 * whether it shows (first visit of the session, home page, motion allowed)
 * by setting <html data-splash>, so it never flashes. A tap or key skips it.
 */
export default function Splash() {
  useEffect(() => {
    const html = document.documentElement;
    if (html.dataset.splash !== "1") return;
    try {
      sessionStorage.setItem("realify.splash", "1");
    } catch {
      // Storage blocked: the intro may play again next time, which is fine.
    }
    setMuted(local.muted());
    if (canPlayNow()) sfx.jingle();

    let done = false;
    const close = () => {
      if (done) return;
      done = true;
      html.dataset.splash = "out";
      window.setTimeout(() => delete html.dataset.splash, 320);
      window.removeEventListener("keydown", onKey, true);
    };
    // Swallow the key that skips the intro, so Enter doesn't also start a game.
    const onKey = (event: KeyboardEvent) => {
      event.preventDefault();
      event.stopPropagation();
      close();
    };
    window.addEventListener("keydown", onKey, true);
    const timer = window.setTimeout(close, DURATION_MS);
    const el = document.getElementById("splash");
    el?.addEventListener("pointerdown", close);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("keydown", onKey, true);
      el?.removeEventListener("pointerdown", close);
    };
  }, []);

  return (
    <div id="splash" className="splash" aria-hidden="true">
      <div className="splash-streak" />
      <div className="splash-flash" />
      <div className="splash-plate"><img src={LOGO_SRC} alt={BRAND_NAME} width={560} height={Math.round((LOGO_H / LOGO_W) * 560)} /></div>
      <p className="m splash-rise" style={{ animationDelay: "1.25s" }}>presents</p>
      <Wordmark className="splash-rise splash-word" />
      <p className="m splash-skip">Tap or press any key to skip</p>
    </div>
  );
}
