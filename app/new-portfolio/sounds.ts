/**
 * The instruments and the robot, worked out from sine waves and plucked strings,
 * so there is nothing to download. Every maker returns plain samples from -1 to 1.
 */
const TAU = Math.PI * 2;
export type Voice = "piano" | "harp" | "kalimba" | "bells" | "vibes";
export const hertz = (note: number) => 440 * 2 ** ((note - 69) / 12);
/** Each instrument is made at a few heights; notes in between are bent from the nearest one. */
export const HEIGHTS: Record<Voice, number[]> = { piano: [43, 52, 61, 70, 79], harp: [48, 57, 66, 75, 84], kalimba: [55, 64, 73, 82], bells: [67, 76, 85], vibes: [50, 60, 70, 80] };

const random = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
function level(x: Float32Array<ArrayBuffer>, peak: number) {
  let m = 0;
  for (const v of x) m = Math.max(m, Math.abs(v));
  if (m) for (let i = 0; i < x.length; i++) x[i] *= peak / m;
  return x;
}
/** Struck things: a stack of ringing tones, each [times the note, loudness, seconds it lasts]. */
function struck(rate: number, hz: number, seconds: number, attack: number, tones: [times: number, loud: number, life: number][]) {
  const n = Math.round(rate * seconds), x = new Float32Array(n);
  for (const [times, loud, life] of tones) {
    const w = (TAU * hz * times) / rate;
    if (w > 2.4 || loud < 0.0005) continue;
    // turned a little each sample, which is far quicker than asking for every sine
    const c = Math.cos(w), s = Math.sin(w), fall = Math.exp(-1 / (life * rate));
    let re = 1, im = 0, a = loud;
    for (let i = 0; i < n; i++) { x[i] += im * a; const r = re * c - im * s; im = re * s + im * c; re = r; a *= fall; }
  }
  const rise = attack * rate, end = 0.25 * rate;
  for (let i = 0; i < rise; i++) x[i] *= Math.sin((i / rise) * Math.PI * 0.5) ** 2;
  for (let i = 0; i < end; i++) x[n - 1 - i] *= i / end;
  return level(x, 0.7);
}
/** A string, plucked with the soft part of the finger. */
function plucked(rate: number, hz: number, seconds: number, seed: number) {
  const r = random(seed), n = Math.round(rate * seconds), x = new Float32Array(n), long = rate / hz - 0.5, size = Math.floor(long), part = long - size, line = new Float32Array(size + 1);
  let soft = 0, softer = 0;
  const dull = Math.min(0.5, (hz * 5) / rate);
  for (let k = 0; k < 4; k++) for (let i = 0; i <= size; i++) { if (k === 0) line[i] = r() * 2 - 1; soft += (line[i] - soft) * dull; softer += (soft - softer) * dull; if (k === 3) line[i] = softer; }
  let mean = 0;
  for (const v of line) mean += v / line.length;
  for (let i = 0; i < line.length; i++) line[i] -= mean;
  const hold = Math.exp(-1 / (hz * (seconds * 0.3)));
  let at = 0, last = 0;
  for (let i = 0; i < n; i++) {
    const next = (at + 1) % (size + 1), v = line[at] * part + line[next] * (1 - part);
    x[i] = v;
    line[at] = (v * 0.5 + last * 0.5) * hold; last = v;
    at = next;
  }
  const rise = 0.004 * rate, end = 0.3 * rate;
  for (let i = 0; i < rise; i++) x[i] *= i / rise;
  for (let i = 0; i < end; i++) x[n - 1 - i] *= i / end;
  return level(x, 0.7);
}
export function note(rate: number, voice: Voice, height: number) {
  const hz = hertz(height), high = (height - 40) / 45;
  if (voice === "harp") return plucked(rate, hz, 5 - 2 * high, height);
  if (voice === "kalimba") return struck(rate, hz, 2.8, 0.004, [[1, 1, 0.75], [2, 0.1, 0.3], [3.01, 0.05, 0.16], [5.6, 0.07, 0.07]]);
  if (voice === "bells") return struck(rate, hz, 4.5, 0.004, [[1, 1, 1.3], [2.001, 0.16, 0.8], [3.98, 0.12, 0.35], [6.9, 0.03, 0.12]]);
  if (voice === "vibes") return struck(rate, hz, 6, 0.02, [[1, 1, 2.1], [1.0022, 0.5, 2], [3.99, 0.09, 0.6]]);
  // a piano with felt over its strings: two strings a note, hardly any top
  return struck(rate, hz, 6.5 - 2 * high, 0.012, Array.from({ length: 12 }, (_, i) => i + 1).flatMap((k) => { const loud = Math.exp((-k * hz) / 620) / k ** 0.6, bend = Math.sqrt(1 + 0.00032 * k * k), life = (2.4 - 1.2 * high) / (1 + 0.42 * (k - 1)); return [[k * bend, loud, life], [k * bend * 1.0009, loud * 0.6, life * 1.3]] as [number, number, number][]; }));
}

/* ---------- the rover ---------- */
/** A robot's word: [seconds, pitch from, pitch to, mouth from, mouth to, wobble?]. Mouth 0 is "oo", 1 is "ee". */
type Word = [life: number, from: number, to: number, shut: number, open: number, wobble?: number];
const SAYS: Record<"hello" | "ask" | "glad" | "think" | "sigh", Word[]> = {
  hello: [[0.15, 330, 470, 0.1, 0.55], [0.05, 0, 0, 0, 0], [0.3, 440, 620, 0.35, 0.95, 5]],
  ask: [[0.11, 400, 360, 0.5, 0.2], [0.04, 0, 0, 0, 0], [0.1, 380, 420, 0.2, 0.5], [0.05, 0, 0, 0, 0], [0.32, 390, 760, 0.15, 1]],
  glad: [[0.08, 520, 640, 0.4, 0.8], [0.03, 0, 0, 0, 0], [0.08, 600, 700, 0.5, 0.9], [0.03, 0, 0, 0, 0], [0.09, 700, 560, 0.9, 0.4], [0.03, 0, 0, 0, 0], [0.26, 560, 820, 0.4, 1, 11]],
  think: [[0.2, 300, 280, 0, 0.15, 7], [0.1, 0, 0, 0, 0], [0.09, 420, 440, 0.4, 0.5], [0.05, 0, 0, 0, 0], [0.18, 340, 400, 0.1, 0.6]],
  sigh: [[0.12, 480, 500, 0.5, 0.6], [0.04, 0, 0, 0, 0], [0.5, 460, 230, 0.55, 0, 4]],
};
export const SAID = Object.keys(SAYS) as (keyof typeof SAYS)[];
/** A small voice through a small speaker: a buzz shaped by a mouth that opens and shuts. */
export function robot(rate: number, what: keyof typeof SAYS) {
  const words = SAYS[what], x = new Float32Array(Math.round(rate * (words.reduce((s, w) => s + w[0], 0) + 0.15)));
  let at = 0, phase = 0, a1 = 0, a2 = 0, b1 = 0, b2 = 0, kept = 0;
  for (const [life, from, to, shut, open, wobble = 0] of words) {
    const n = Math.round(life * rate);
    for (let i = 0; i < n && from; i++) {
      const t = i / n, ease = t * t * (3 - 2 * t), hz = (from + (to - from) * ease) * (1 + 0.022 * (wobble ? Math.sin((TAU * wobble * i) / rate) : 0));
      phase += hz / rate;
      const p = phase % 1, buzz = Math.sin(TAU * p) * 0.6 + (p < 0.5 ? 0.28 : -0.28) + 0.2 * Math.sin(TAU * p * 2);
      // two resonances slide as the mouth moves
      const m = shut + (open - shut) * ease, f1 = 380 + 420 * Math.sin(m * Math.PI * 0.8), f2 = 800 + 1500 * m;
      a1 += (TAU * f1 * a2) / rate; a2 += ((buzz - a1 - 0.22 * a2) * TAU * f1) / rate;
      b1 += (TAU * f2 * b2) / rate; b2 += ((buzz - b1 - 0.16 * b2) * TAU * f2) / rate;
      const v = (0.42 * buzz + 0.3 * a2 + 0.3 * b2) * (0.86 + 0.14 * Math.sin((TAU * 74 * i) / rate));
      // held for a few samples, the way a cheap chip would
      if (i % 5 === 0) kept += (v - kept) * 0.85;
      x[at + i] = kept * Math.min(1, t * 9) * Math.min(1, (1 - t) * 6);
    }
    at += n;
  }
  return level(x, 0.6);
}
/** Its neck going up or down: a tiny motor with a few teeth missing. */
export function motor(rate: number, up: boolean) {
  const n = Math.round(rate * 0.62), x = new Float32Array(n);
  let phase = 0, low = 0;
  for (let i = 0; i < n; i++) {
    const t = i / n, go = Math.min(1, t * 7) * Math.min(1, (1 - t) * 5), hz = up ? 130 + 120 * t : 240 - 120 * t;
    phase += (hz * (0.72 + 0.28 * go)) / rate;
    const p = phase % 1, teeth = 0.7 + 0.3 * Math.sin(TAU * phase * 0.25);
    low += ((p * 2 - 1) * teeth - low) * 0.09;
    x[i] = (low + 0.16 * Math.sin(TAU * phase * 6)) * go;
  }
  return level(x, 0.5);
}
