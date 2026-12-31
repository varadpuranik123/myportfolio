// The shape of the valley: one height for every spot on the ground, in metres.
import { clamp, mix, smooth, fract, noise3, fbm, ridged } from "./lib.mjs";

export const W = 1536, H = 864, F = 900, CX = 768, HZ = 436, EYE = 50;
export const PEAK = 640, MEET = 290; // where the two summits touch
/** Both worlds are round: their horizons fall away to the sides. */
export const bend = (x) => 0.00006 * (x - PEAK) ** 2;

/**
 * How high the hills may stand at each column. Both worlds stop well short of the line where
 * they would meet, so open sky runs from edge to edge and no hill is ever sliced off.
 */
const SKYLINE = Array.from({ length: W + 802 }, (_, i) => { const x = i - 400; return MEET + 0.000055 * (x - PEAK) ** 2 + 30 + 118 * (1 - ridged(x * 0.0036 + 1.3, 5, 3, 4)); });
const skyline = (x) => SKYLINE[Math.round(clamp(x, -399, W + 400)) + 400];
const settled = (h, X, z) => { if (h < 12) return h; const x = CX + (X * F) / z, top = EYE + ((HZ + bend(x) - skyline(x)) * z) / F; return h / Math.pow(1 + Math.pow(h / top, 4), 0.25); };
/** Where the picture is taken from: z enlarges, (x, y) is the corner. A closer look paints more, never bigger pixels. */
export const view = { x: 0, y: 0, z: 1, near: 84 };

export const river = (z) => -34 + 62 * Math.sin(z * 0.0062 + 0.5) + 46 * Math.sin(z * 0.0023 + 2.2);
export const rwide = (z) => 11 + 0.014 * z + 3 * noise3(z * 0.02, 4, 4);
export const SHORE = 900, FAR = 2500; // the lake lies between these
export function lake(X, z) {
  const edge = 120 * (fbm(X * 0.0022, 3, 7, 3) - 0.5) * 2;
  return z > SHORE + edge && z < FAR + edge && Math.abs(X + 60) < 1500 - 300 * smooth(1800, 2500, z);
}
/** Places levelled for something worth looking at. */
export const MOUNDS = { castle: [-292, 600, 52, 62], pagoda: [196, 470, 40, 34], shrine: [60, 760, 14, 40] };
/** The land before any terraces were cut. */
export function wild(X, z) {
  if (lake(X, z)) return -0.4;
  const s = X - river(z), a = Math.abs(s);
  if (a < rwide(z) && z < SHORE + 160) return -0.4;
  if (z > FAR) return 6 + 110 * smooth(FAR, FAR + 500, z) * fbm(X * 0.0013 + 9, z * 0.001, 2, 4);
  const n = fbm(X * 0.0034 + 4, z * 0.0034, 5, 3) - 0.5, flat = 84 + 0.17 * Math.min(z, 1200), rise = smooth(flat, flat + 420 + 0.16 * z, a + 190 * n);
  let h = 1.4 * smooth(rwide(z), rwide(z) + 14, a) + 1.6 * n;
  if (rise > 0) h += rise * (s < 0 ? 1.12 : 0.95) * (110 + 360 * Math.pow(ridged(X * 0.0023 + 3.7, z * 0.0023, 2, 4), 1.7)) * (1 - 0.97 * smooth(520, 780, z) * smooth(2200, 1300, Math.abs(X)));
  for (const [mx, mz, top, r] of Object.values(MOUNDS)) { const q = Math.hypot(X - mx, z - mz); if (q < r * 2.4) h = mix(h, Math.max(h, top), smooth(r * 2.4, r * 0.9, q)); }
  return settled(h, X, z);
}
export function terrain(X, z) {
  const h = wild(X, z);
  // rice terraces follow the lower slopes
  if (h < 4 || h > 88) return h;
  const terr = smooth(4, 10, h) * smooth(88, 60, h) * smooth(0.4, 0.47, fbm(X * 0.0052 + 30, z * 0.0052, 8, 2) + 0.06);
  if (terr <= 0) return h;
  const st = 3.6;
  return mix(h, Math.floor(h / st) * st + st * smooth(0.7, 1, fract(h / st)), terr);
}
/** Where a ray from the eye lands: distance along the ground, or -1 for sky. */
export function cast(x, y, z0 = view.near, z1 = 4000) {
  const sx = (x - CX) / F, sy = (HZ + bend(x) - y) / F;
  let pz = z0;
  for (let z = z0; z < z1;) {
    const up = EYE + sy * z;
    if (up > 640) return -1;
    const gap = up - terrain(sx * z, z);
    if (gap < 0) {
      let lo = pz, hi = z;
      for (let i = 0; i < 8; i++) { const m = (lo + hi) / 2; if (EYE + sy * m < terrain(sx * m, m)) hi = m; else lo = m; }
      return hi;
    }
    pz = z;
    z += Math.max(0.6 + z * 0.006, gap * 0.42);
  }
  return -1;
}
export const project = (X, h, z) => { const x = CX + (X * F) / z; return [(x - view.x) * view.z, (HZ + bend(x) + ((EYE - h) * F) / z - view.y) * view.z, (F / z) * view.z]; };
/** Can the eye see this point, or is a hill in the way? */
export function seen(X, h, z) {
  for (let k = 0.12; k < 0.985; k += Math.max(0.004, 0.014 * (1 - k))) if (EYE + (h - EYE) * k < terrain(X * k, z * k) - 0.6) return false;
  return true;
}
export { clamp };
