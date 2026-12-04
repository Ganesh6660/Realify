"use client";

// Tiny synthesized sound effects: no audio files to download.

let ctx: AudioContext | null = null;
let muted = false;

export function setMuted(value: boolean) {
  muted = value;
}

function audio() {
  if (typeof window === "undefined") return null;
  if (!ctx) {
    const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    ctx = new Ctor();
  }
  if (ctx.state === "suspended") void ctx.resume();
  return ctx;
}

/**
 * Plays only if the browser already allows sound. Before the visitor has
 * clicked or pressed a key, browsers keep audio paused; queued notes would
 * then play late, on the first click, so we skip them instead.
 */
export function canPlayNow() {
  const c = audio();
  return !!c && c.state === "running";
}

/** Call from a click or key press so browsers allow sound later. */
export function unlockAudio() {
  audio();
}

function tone(freq: number, dur: number, type: OscillatorType, vol: number, when = 0, slideTo?: number) {
  if (muted) return;
  const c = audio();
  if (!c) return;
  const t = c.currentTime + when;
  const osc = c.createOscillator();
  const gain = c.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  gain.gain.setValueAtTime(vol, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
  osc.connect(gain);
  gain.connect(c.destination);
  osc.start(t);
  osc.stop(t + dur + 0.03);
}

export const sfx = {
  tick: () => tone(1500, 0.05, "square", 0.04),
  pop: () => tone(520, 0.14, "sine", 0.22, 0, 1100),
  buzz: () => {
    tone(200, 0.55, "sawtooth", 0.12, 0, 60);
    tone(150, 0.55, "square", 0.05, 0, 50);
  },
  count: () => tone(660, 0.12, "square", 0.07),
  go: () => tone(990, 0.3, "square", 0.09),
  fanfare: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.22, "triangle", 0.16, i * 0.09)),
  win: () => [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, 0.3, "triangle", 0.16, i * 0.12)),
  click: () => tone(420, 0.06, "triangle", 0.08),
  /** The logo intro: a quick rising "whoosh" and a bright four-note chime. */
  jingle: () => {
    tone(300, 0.5, "sine", 0.08, 0, 1400);
    [784, 988, 1175, 1568].forEach((f, i) => tone(f, 0.28, "triangle", 0.13, 0.55 + i * 0.1));
  },
};
