// Close-ups. The camera really is closer: each one looks again at the same solid things.
import { clamp, smooth, hash1, hash3, noise3, fbm, bayer, gradient, pick, norm } from "./lib.mjs";
import { WeatherPalette, Sheet } from "./paint.mjs";
import { look, LEAN, SPOT } from "./still.mjs";
import { paintThing } from "./table.mjs";

/** Painted wider and taller than the part that matters (SAFE), so no window shape shows an edge. */
export const W = 1536, H = 864;
/** White paper stays white: the hour only touches it. */
function tone(c, time, weather) {
  const k = { dawn: [1, 0.985, 0.975], day: [1, 1, 1], dusk: [1, 0.972, 0.955], night: [0.965, 0.955, 0.965] }[time], o = c.map((v, i) => v * k[i]);
  return weather === "rain" ? o.map((v, i) => v * [0.965, 0.985, 1][i]) : o;
}
export function palettes() {
  const base = new WeatherPalette(), over = new WeatherPalette(), lit = (n, stops) => base.ramp(n, (time, t, _, w) => tone(gradient(stops, t), time, w));
  const R = {
    white: lit(18, ["#a8b8d4", "#d4deec", "#f4f7fc", "#ffffff", "#ffffff"]), paper: lit(14, ["#c4c8d8", "#eceef4", "#ffffff", "#ffffff"]), dark: lit(8, ["#0c0c12", "#2c2c38", "#707084"]),
    silver: lit(16, ["#74849c", "#b4c0d0", "#e4eaf2", "#ffffff"]), oak: lit(12, ["#6c3c1c", "#b87840", "#ecb478", "#ffe8c0"]), red: lit(14, ["#a02020", "#ec4430", "#ff7c58", "#ffccb0"]),
    bread: lit(11, ["#7c3010", "#d07024", "#f8b04c", "#ffe4a4"]), soil: lit(9, ["#301c14", "#7c5438", "#c89c70", "#f4dcb4"]), gold: lit(9, ["#b07810", "#f0b41c", "#ffe04c", "#fffac4"]),
    wood: lit(8, ["#1c6438", "#3c9444", "#7cc850", "#c8f080"]), grass: lit(14, ["#2c6424", "#58a030", "#92d048", "#ccf074", "#f6ffc0"]), water: lit(8, ["#2c84b4", "#7cc4ec", "#e4f6ff"]), hide: lit(4, ["#8c4c2c", "#f4c490"]),
    cloud: lit(6, ["#a4c0e0", "#ffffff"]), heat: lit(6, ["#ff7430", "#ffe8a8"]), sky: lit(8, ["#ffffff", "#88c8f6", "#2474d0"]), bloom: lit(8, ["#ecc0d4", "#ffffff"]),
  };
  const O = {
    none: over.ramp(1, () => [0, 0, 0, 0]),
    sway: over.ramp(16, (time, _, i, w) => [104, 132, 190, (w === "rain" ? 0.06 : time === "night" ? 0.1 : 0.2) * (0.5 + 0.5 * Math.cos((i / 16) * Math.PI * 2))], 1.4),
    steam: over.ramp(12, (_, __, i) => [255, 255, 255, 0.55 * Math.pow(0.5 + 0.5 * Math.cos((i / 12) * Math.PI * 2), 1.4)], 4),
  };
  return { base, over, R, O };
}
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

/**
 * A camera facing a spot square on, so flat things stay true rectangles.
 * per = pixels to one unit at the spot; (sx, sy) = where on the picture the spot lands.
 */
export function camera({ at, right, up, per, sx, sy, far = 16 }) {
  const back = cross(right, up).map((v) => -v), eye = at.map((v, i) => v + back[i] * far), f = per * far;
  return (x, y) => ({ o: eye, d: norm([0, 1, 2].map((i) => right[i] * (x + 0.5 - sx) + up[i] * (sy - y - 0.5) - back[i] * f)) });
}
export const above = (name, per, sx, sy, oz = 0) => {
  const s = SPOT[name], c = Math.cos(s.a), n = Math.sin(s.a);
  return camera({ at: [s.x + n * oz, 0.3, s.z + c * oz], right: [c, 0, -n], up: [n, 0, c], per, sx, sy });
};
export const facing = (per, sx, sy) => {
  const s = SPOT.laptop, c = Math.cos(s.a), n = Math.sin(s.a), l = [0, 0.14 + 1.57 * Math.cos(LEAN), 1.42 + 1.57 * Math.sin(LEAN)];
  const out = (x, y, z) => [x * c + z * n, y, -x * n + z * c];
  return camera({ at: out(...l).map((v, i) => v + [s.x, 0, s.z][i]), right: out(1, 0, 0), up: out(0, Math.cos(LEAN), Math.sin(LEAN)), per, sx, sy });
};

export function shoot(ray, only, { R, O }, garden) {
  return (x, y) => {
    const { o, d } = ray(x, y), h = look(o, d, 60, { only });
    if (!h) return garden(x, y);
    const dapple = h.mat === "cloth" ? fbm(h.p[0] * 0.6, h.p[2] * 0.6, 8, 3) : 0;
    return [paintThing(h, x, y, R, true), dapple > 0.52 ? O.sway.lo + (Math.floor(dapple * 60) % 16) : 0];
  };
}
/** The valley, far out of focus. */
export const blur = (R) => (x, y) => {
  let v = 0.66 + 0.4 * (noise3(x * 0.004, y * 0.008, 3) - 0.5) + 0.0002 * (400 - y), petal = 0;
  for (let i = 0; i < 60; i++) { const cx = hash1(i + 3) * W, cy = 560 * hash1(i + 53), r = 16 + 38 * hash1(i + 103), q = Math.hypot(x - cx, y - cy) / r; if (q < 1) { if (i % 2) petal = Math.max(petal, 0.6 + 0.3 * q); else v += 0.05 + 0.05 * smooth(0.8, 1, q); } }
  return [petal > bayer(x, y) ? pick(R.bloom, 0.5 + 0.4 * petal, x, y) : pick(R.grass, v, x, y), 0];
};

/** A sheet of card, ready for real words. The page adds its shadow. */
export function card(s, R, x, y, w, h, { lean = 0, ruled = false } = {}) {
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const e = Math.min(i, j, w - 1 - i, h - 1 - j), grain = 0.05 * (noise3(i * 0.4, j * 0.4, 7) - 0.5) + 0.05 * (noise3(i * 0.02, j * 0.02, 3) - 0.5);
    s.put(Math.round(x + i + lean * j), y + j, pick(R.paper, e < 1 ? 0.3 : 0.93 + grain - (ruled && j % 26 === 25 && j > 40 ? 0.13 : 0), i, j, 0.7));
  }
}
export { Sheet, clamp, hash1, hash3, noise3, bayer, pick, gradient, SPOT, smooth };
