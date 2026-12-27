/**
 * Nature, made from noise and sine waves, so there is nothing to download.
 * Every maker returns plain samples from -1 to 1.
 */
const TAU = Math.PI * 2;
const random = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
/** Two-pole filter: call it with one sample at a time. */
function filter(kind: "low" | "band" | "high", hz: number, q: number, rate: number) {
  let low = 0, band = 0;
  const f = 2 * Math.sin(Math.PI * Math.min(0.16, hz / rate)), damp = 1 / q;
  return (x: number) => {
    let high = 0;
    for (let i = 0; i < 2; i++) { low += (f / 2) * band; high = x - low - damp * band; band += (f / 2) * high; }
    return kind === "low" ? low : kind === "band" ? band * damp : high;
  };
}
/** Folds the tail over the start so the loop has no seam. */
function loop(x: Float32Array, overlap: number) {
  const n = x.length - overlap, out = x.slice(0, n);
  for (let i = 0; i < overlap; i++) { const k = i / overlap; out[i] = x[i] * Math.sqrt(k) + x[n + i] * Math.sqrt(1 - k); }
  return out;
}
function level(x: Float32Array, peak: number) {
  let m = 0;
  for (const v of x) m = Math.max(m, Math.abs(v));
  if (m) for (let i = 0; i < x.length; i++) x[i] *= peak / m;
  return x;
}

/** A waterfall some way off: a deep body, a broad hiss, and drops catching the ear. */
export function waterfall(rate: number, seconds: number, seed: number) {
  const r = random(seed), n = Math.round(rate * (seconds + 1.5)), x = new Float32Array(n);
  const body = filter("low", 260, 0.7, rate), mid = filter("band", 900, 0.5, rate), hiss = filter("high", 2600, 0.7, rate), soft = filter("low", 6200, 0.7, rate);
  let brown = 0, swell = 0.5, goal = 0.5;
  for (let i = 0; i < n; i++) {
    const w = r() * 2 - 1;
    brown = (brown + 0.03 * w) / 1.015;
    if (i % 9000 === 0) goal = r();
    swell += (goal - swell) * 0.00012;
    x[i] = body(brown) * 0.95 + mid(w) * (0.8 + 0.35 * swell) + soft(hiss(w)) * (0.075 + 0.06 * swell);
  }
  return level(loop(x, Math.round(rate * 1.5)), 0.8);
}
/** A stream close by: hundreds of small bubbles, each a short rising note. */
export function stream(rate: number, seconds: number, seed: number) {
  const r = random(seed), n = Math.round(rate * (seconds + 0.5)), x = new Float32Array(n);
  for (let b = 0; b < seconds * 46; b++) {
    const at = Math.floor(r() * (n - rate * 0.12)), hz = 340 + 1500 * r() * r(), life = 0.012 + 0.05 * r(), gain = 0.1 + 0.9 * r() ** 3;
    let phase = 0;
    for (let i = 0; i < life * 5 * rate && at + i < n; i++) {
      const t = i / rate;
      phase += (TAU * hz * (1 + (t / life) * 0.09)) / rate;
      x[at + i] += Math.sin(phase) * Math.exp(-t / life) * Math.min(1, t * 700) * gain;
    }
  }
  return level(loop(x, Math.round(rate * 0.5)), 0.7);
}
/** A short songbird phrase. */
export function song(rate: number, seed: number) {
  const r = random(seed), notes = 3 + Math.floor(r() * 5), x = new Float32Array(Math.round(rate * 1.5)), home = 2700 + 1700 * r();
  let at = 0;
  for (let k = 0; k < notes; k++) {
    const life = 0.05 + 0.1 * r(), from = home * (0.82 + 0.4 * r()), to = from * (0.8 + 0.45 * r()), trill = r() > 0.6 ? 38 : 0;
    let phase = 0;
    for (let i = 0; i < life * rate; i++) {
      const t = i / rate / life, s = Math.floor(at * rate) + i;
      phase += (TAU * (from + (to - from) * t + (trill ? 260 * Math.sin((TAU * trill * i) / rate) : 0))) / rate;
      if (s < x.length) x[s] += Math.sin(phase) * Math.sin(Math.PI * t) ** 1.5;
    }
    at += life + 0.03 + 0.07 * r();
  }
  return level(x, 0.6);
}
/** A field of crickets. */
export function crickets(rate: number, seconds: number, seed: number) {
  const r = random(seed), n = Math.round(rate * seconds), x = new Float32Array(n);
  for (let c = 0; c < 7; c++) {
    const hz = 3900 + 900 * r(), turns = Math.round(seconds / (0.55 + 0.6 * r())), gain = 0.25 + 0.75 * r(), offset = r();
    for (let k = 0; k < turns; k++) for (let p = 0; p < 3; p++) {
      const at = Math.floor(((k + offset) / turns) * n + p * 0.036 * rate);
      for (let i = 0; i < 0.022 * rate; i++) x[(at + i) % n] += Math.sin((TAU * hz * i) / rate) * Math.sin((Math.PI * i) / (0.022 * rate)) * gain;
    }
  }
  return level(x, 0.5);
}
/** An owl, two notes. */
export function owl(rate: number) {
  const x = new Float32Array(Math.round(rate * 2));
  for (const [at, life, hz] of [[0, 0.28, 392], [0.52, 0.85, 372]]) for (let i = 0; i < life * rate; i++) {
    const t = i / rate / life, s = Math.floor(at * rate) + i, p = (TAU * hz * (1 - 0.05 * t) * i) / rate;
    x[s] = (Math.sin(p) + 0.16 * Math.sin(2 * p)) * Math.sin(Math.PI * Math.min(1, t * 1.02)) ** 0.7 * (0.86 + 0.14 * Math.sin((TAU * 7 * i) / rate));
  }
  return level(x, 0.6);
}
/** A torch: a low flutter with sharp little cracks. */
export function fire(rate: number, seconds: number, seed: number) {
  const r = random(seed), n = Math.round(rate * (seconds + 0.5)), x = new Float32Array(n), roar = filter("low", 320, 0.7, rate), snap = filter("band", 2600, 1.2, rate);
  let brown = 0, crack = 0;
  for (let i = 0; i < n; i++) {
    const w = r() * 2 - 1;
    brown = (brown + 0.03 * w) / 1.02;
    if (r() < 9 / rate) crack = 0.3 + 0.7 * r() ** 2;
    crack *= 1 - 260 / rate;
    x[i] = roar(brown) * 0.7 + snap(w * crack) * 2.6;
  }
  return level(loop(x, Math.round(rate * 0.5)), 0.7);
}
