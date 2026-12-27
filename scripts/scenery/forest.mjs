// The giant forest. You are the size of a beetle: trees like towers with a village in their
// bark, a snail that carries its house, and a table on top of a mushroom.
import { FREE, R, W, clamp, mix, smooth, fract, hash1, hash3, noise3, fbm, ridged, bayer, pick, mixRgb, hex, dye, pulse, ground as land, shade, lights, cat, dog, limb, scales, overPalette as V, finer } from "./kit.mjs";

/* ---------- colours ---------- */
const damp = (k) => (c, time, w) => { const [t, a] = { dawn: ["#f0b48c", 0.14], day: ["#d8f0a0", 0.05], dusk: ["#e07850", 0.2], night: ["#143c84", 0.6] }[time], o = mixRgb(c, hex(t), a * k); return w === "rain" ? mixRgb(o, hex("#5c8c8c"), 0.22) : o; };
const AIR = dye(FREE.air, {
  dawn: ["#1c2c34", "#44584c", "#8c8c60", "#dcb878", "#ffe0a4", "#fff8e0"], day: ["#0c2c20", "#24583c", "#4c9450", "#94cc64", "#d8f494", "#fdffe0"],
  dusk: ["#241428", "#54283c", "#a04c40", "#e48848", "#ffc878", "#fff0c0"], night: ["#040c20", "#0c2040", "#184464", "#2c7484", "#64b4a8", "#ccf4e0"],
}, (c, _, w) => (w === "rain" ? mixRgb(c, hex("#6c9090"), 0.3) : c));
const CAP = dye(FREE.stone, ["#5c0c1c", "#a81c28", "#e4402c", "#ff7c50", "#ffc09c"], damp(0.7));
const BARK = dye(FREE.a, ["#1c1418", "#4c3428", "#84603c", "#b8905c", "#e8cc94"], damp(1));
const MOSS = dye(FREE.b, ["#143820", "#347434", "#84b43c", "#dcf078"], damp(0.9));
const FERN = dye(FREE.c, ["#0c4430", "#208c4c", "#6cd06c", "#ccf8a0"], damp(0.9));
const SHELL = dye(FREE.d, ["#7c3c5c", "#d87c8c", "#ffc4a8", "#fff0d4"], damp(0.7));
const STEM = dye(FREE.e, ["#4c3c44", "#947c70", "#d4c0a0", "#f8ecd0", "#ffffff"], damp(0.8));
const LAMP = dye(FREE.glow, { dawn: ["#8c4c1c", "#ffb040", "#ffe88c"], day: ["#6c4c24", "#e8a848", "#ffec9c"], dusk: ["#a4481c", "#ffac3c", "#fff09c"], night: ["#c86c1c", "#ffc044", "#fff8b4"] }, null);
const EVE = { dawn: 0.6, day: 0.3, dusk: 0.9, night: 1 };
const L = {
  ray: V.ramp(20, (time, _, i, w) => [...hex({ dawn: "#ffe4b0", day: "#fcffd0", dusk: "#ffcc88", night: "#a4e0e8" }[time]), (w === "rain" ? 0.4 : 1) * { dawn: 1, day: 1, dusk: 0.9, night: 0.5 }[time] * (0.1 + 0.2 * pulse(i, 20, 1.4))], 0.8),
  glow: V.ramp(10, (time, _, i) => [255, 210, 110, EVE[time] * (0.12 + 0.38 * pulse(i, 10, 1.2))], 1.2),
  cap: V.ramp(12, (time, _, i) => [110, 255, 220, { dawn: 0.3, day: 0.12, dusk: 0.55, night: 0.9 }[time] * (0.4 + 0.6 * pulse(i, 12, 1.2))], 1.6),
};
const SUN = [640, 40];

/* ---------- trunks beyond trunks ---------- */
/** One row of trees: null between them, else how far across the trunk, its depth and where its foot is. */
function trunk(x, y, step, wide, seed, foot) {
  const c = Math.floor(x / step);
  for (let i = c - 1; i <= c + 1; i++) {
    const w = wide * (0.7 + 0.6 * hash3(i, seed, 1)), lean = 26 * (hash3(i, seed, 2) - 0.5), cx = (i + 0.5 + 0.44 * (hash3(i, seed, 3) - 0.5)) * step + lean * Math.sin(y * 0.004 + i), root = smooth(foot - 170, foot + 30, y), flare = w * (1 + 0.16 * Math.sin(y * 0.011 + i * 2)) * (1 + 1.25 * root * root) + 12 * root * Math.sin(x * 0.09 + i), u = (x - cx) / flare;
    if (Math.abs(u) < 1) return [u, i, cx, flare];
  }
  return null;
}
const ROWS = [[560, 104, 17, 4, 0.56, 640], [640, 206, 38, 9, 0.38, 700], [760, 356, 70, 15, 0.18, 790]];
export function field(wx, wy, x, y) {
  const g = bayer(x, y), dx = wx - SUN[0], dy = wy - SUN[1], far = Math.hypot(dx * 0.72, dy * 0.92), haze = 1.02 - far / 900 + 0.12 * (fbm(wx * 0.006, wy * 0.007, 4, 4) - 0.5), ang = Math.atan2(dx, dy + 220), shaft = Math.max(0, fbm(ang * 11 + 7, 2, 3, 3) - 0.46) * 3.4 * smooth(900, 160, far);
  const beam = shaft > 0.2 + 0.7 * g ? L.ray.lo + ((Math.floor(ang * 40 + 60) % 20) + 20) % 20 : 0;
  // the roof of leaves, ragged, nearest first
  for (const [low, size, seed, tone] of [[74, 34, 3, 0.04], [150, 25, 6, 0.16], [224, 18, 8, 0.3]]) {
    const hang = low + 70 * (fbm(wx * 0.008 + seed, seed, 2, 4) - 0.5) + 60 * smooth(420, 900, Math.abs(wx - SUN[0]) + 200);
    if (wy < hang + 24) { const [e, id, a] = scales(wx + 0.4 * wy, wy * 1.5 - 0.2 * wx, size / 2); if (wy < hang + 24 * id && e < 0.96) return [pick(AIR, clamp(tone + 0.26 * id + 0.24 * (0.4 - a) + 0.34 * Math.exp(-far / 240)), x, y), 0]; }
  }
  for (let n = ROWS.length - 1; n >= 0; n--) {
    const [, step, wide, seed, pale, foot] = ROWS[n], hit = trunk(wx, wy, step, wide, seed, foot);
    // the ground between the trees, rising towards the light
    if (wy > foot + 18 * Math.sin(wx * 0.008 + seed) + 10 * noise3(wx * 0.04, seed, 1)) { const [e, id] = scales(wx, wy * 2, 15 - n * 2), v = mix(0.2 + 0.24 * id - 0.1 * e, haze, pale + 0.12); return [pick(AIR, clamp(v), x, y), 0]; }
    if (!hit) continue;
    const [u, id, cx] = hit, groove = ridged((wx - cx) * (1.7 / wide) + id, wy * 0.0052, seed, 4 + finer()), rim = smooth(0.7, 1, Math.abs(u)) * 0.22 * Math.sign((SUN[0] - cx) * u) * (Math.abs(cx - SUN[0]) > 60 ? 1 : 0), v = 0.2 + 0.36 * (groove - 0.5) - 0.12 * Math.abs(u) + rim;
    return [pick(AIR, clamp(mix(v, haze, pale + 0.14 * (1 - far / 900))), x, y), n < 2 ? beam : 0];
  }
  return [pick(AIR, clamp(haze + 0.1 * shaft), x, y), beam];
}

/* ---------- a village in the bark ---------- */
const lit = (b, x, y, r) => b.glaze(x - r, y - r, x + r, y + r, (u, v, X, Y) => { const q = Math.hypot(u - x, v - y) / r; return q < 1 && (1 - q) ** 1.5 * 0.95 > bayer(X, Y) ? L.glow.lo + ((Math.floor(q * 5 + x) % 10) + 10) % 10 : null; });
function giant(b, cx, w, foot, seed) {
  const half = (y) => { const root = smooth(foot - 260, foot + 20, y); return w * (1 + 0.1 * Math.sin(y * 0.009 + seed)) * (1 + 0.85 * root * root); };
  b.fill(cx - w * 2.4, -10, cx + w * 2.4, foot + 40, (x, y) => {
    const h = half(y), u = (x - cx - 10 * Math.sin(y * 0.006 + seed)) / h, toe = foot + 22 * Math.sin(x * 0.05 + seed);
    if (Math.abs(u) > 1 || y > toe) return null;
    const a = Math.asin(clamp(u, -1, 1)) * 1.6, groove = ridged(a * 3.2 + seed + 0.5 * noise3(x * 0.012, y * 0.006, 3), y * 0.0042, seed, 5 + finer()), crack = groove < 0.5 ? -0.18 : 0, green = smooth(0.5, 0.66, fbm(x * 0.013, y * 0.01, seed, 4) + 0.18 * smooth(foot - 260, foot, y));
    const v = 0.5 + 0.62 * (groove - 0.62) - 0.26 * u - 0.2 * u * u + crack;
    return green > 0.5 && groove > 0.52 ? [MOSS, v + 0.12] : [BARK, v];
  });
  return half;
}
function door(b, x, y, w, h) {
  lit(b, x, y - h * 0.5, w * 3.4);
  b.fill(x - w * 1.3, y - h * 1.16, x + w * 1.3, y + 3, (a, c) => { const u = (a - x) / w, t = (y - c) / h, arch = t < 0.62 ? Math.abs(u) : Math.hypot(u, (t - 0.62) / 0.44); return arch < 0.82 ? (Math.hypot(u - 0.5, (t - 0.42) * 2.4) < 0.12 ? [R.gold, 0.9] : [LAMP, 0.42 + (Math.abs(fract(u * 2.5) - 0.5) < 0.07 ? -0.4 : 0) - 0.1 * u]) : arch < 1.16 ? [STEM, 0.7 - 0.2 * u] : null; });
}
function window(b, x, y, r, seed = 0) {
  lit(b, x, y, r * 3.6);
  b.disc(x, y, r * 1.35, r * 1.35, (u, v) => { const q = Math.hypot(u, v) * 1.35; return q > 1.05 ? [STEM, 0.72 - 0.3 * (u + v)] : Math.abs(u) < 0.07 || Math.abs(v) < 0.07 ? [BARK, 0.3] : [LAMP, 0.72 + 0.28 * hash1(seed) - 0.2 * v]; });
}
/** A bracket fungus, big enough to be somebody's balcony. */
function shelf(b, x, y, w, ramp = STEM) {
  b.fill(x - w, y - w * 0.3, x + w, y + w * 0.3, (a, c) => { const u = (a - x) / w, v = (c - y) / (w * 0.3); if (Math.abs(u) > 1) return null; const e = Math.sqrt(1 - u * u); return v > -e * 0.5 && v < e ? (v > e * 0.5 ? [ramp, 0.36 - 0.1 * u + (Math.abs(fract(a / 3) - 0.5) < 0.2 ? -0.1 : 0)] : [ramp, 0.86 - 0.22 * u - 0.1 * Math.sin(Math.hypot(u, v) * 16)]) : null; });
}
/** A toadstool: cap, spots, gills and all. */
function toadstool(b, x, y, w, h, ramp, seed, bend = 0) {
  const top = y - h;
  limb(b, [x + bend, y], [x + bend * 0.2, y - h * 0.5], [x, top + w * 0.1], (t) => w * (0.24 - 0.07 * t + 0.08 * (1 - t) ** 3), (t, side, a) => [STEM, 0.72 + 0.32 * side - 0.18 * Math.abs(side) + 0.07 * Math.sin(a * 2)]);
  b.fill(x - w, top - w * 0.66, x + w, top + w * 0.36, (a, c) => {
    const u = (a - x) / w, v = (c - top) / w;
    if (Math.abs(u) > 1) return null;
    const e = Math.sqrt(1 - u * u), up = -0.64 * e ** 1.15, brim = 0.2 * e + 0.03 * Math.sin(u * 14 + seed);
    if (v < up || v > brim) return null;
    if (v > brim - 0.13 * e - 0.01 && v > 0.03) return [STEM, 0.42 - 0.2 * u + (Math.abs(fract(Math.atan2(v + 0.5, u) * 14) - 0.5) < 0.16 ? -0.16 : 0)];
    const su = u / (e * 0.3 + 0.7), sv = (v - up) / (brim - up), [, id, d] = scales(su * 3.2 + seed, sv * 2.5, 1), spot = id > 0.32 && d < 0.18 + 0.2 * id;
    return spot ? [R.white, 0.92 - 0.24 * u] : [ramp, 0.72 - 0.34 * u - 0.34 * sv + (sv < 0.2 ? 0.1 : 0)];
  });
}
const fern = (b, x, y, len, a, ramp, seed) => { const n = 22, tip = [x + Math.cos(a) * len, y + Math.sin(a) * len + len * 0.28]; for (let i = 1; i <= n; i++) { const t = i / n, px = mix(x, tip[0], t), py = mix(y, tip[1], t) - Math.sin(t * Math.PI) * len * 0.3, l = len * 0.3 * Math.sin(Math.PI * (0.16 + 0.8 * t)), d = Math.atan2(tip[1] - y, tip[0] - x) - 0.9 + 1.4 * t; for (const s of [-1, 1]) limb(b, [px, py], [px + Math.cos(d + s) * l * 0.6, py + Math.sin(d + s) * l * 0.6], [px + Math.cos(d + s * 1.3) * l, py + Math.sin(d + s * 1.3) * l + 2], (q) => len * 0.021 * (1 - q) + 0.5, (q, side) => [ramp, 0.62 + (s < 0 ? 0.16 : -0.1) + 0.2 * side - 0.1 * t + 0.06 * hash1(seed + i)]); } };
export function behind(b) {
  // two giants and the lights of whoever lives in them
  giant(b, 232, 128, 846, 3);
  for (const [x, y, r] of [[200, 214, 11], [262, 268, 9], [178, 338, 12], [284, 398, 10], [214, 452, 11], [292, 540, 12], [172, 570, 10], [238, 128, 9], [306, 660, 11]]) window(b, x, y, r, x);
  door(b, 236, 806, 27, 82); door(b, 262, 344, 12, 34);
  for (const [x, y, w] of [[152, 372, 44], [306, 352, 40], [318, 578, 50], [142, 604, 46], [262, 350, 30]]) shelf(b, x, y, w);
  // stairs winding up the bark, a lantern on every turn
  for (let i = 0; i < 74; i++) { const t = i / 73, a = t * 15, x = 236 + Math.sin(a) * (150 - 22 * t), y = 800 - t * 690; if (Math.cos(a) < -0.25) continue; b.fill(x - 11, y - 2, x + 11, y + 3.4, (u, v) => [R.oak, 0.78 - (v - y) * 0.09 - 0.012 * (u - x)]); b.fill(x - 0.8, y - 14, x + 0.8, y - 2, () => [R.oak, 0.4]); if (i % 9 === 4) { lit(b, x, y - 18, 17); b.dot(x, y - 18, 3, LAMP, 0.95); } }
  // rope bridges to the next tree
  for (const [x0, y0, x1, y1, sag] of [[318, 574, 640, 520, 42], [306, 350, 706, 300, 54]]) for (let i = 0; i <= 90; i++) { const t = i / 90, x = mix(x0, x1, t), y = mix(y0, y1, t) + sag * Math.sin(t * Math.PI); b.fill(x - 1.5, y, x + 1.5, y + 3, () => [R.oak, i % 2 ? 0.62 : 0.4]); b.fill(x - 2, y - 13, x + 2, y - 12.2, () => [R.oak, 0.5]); if (i % 7 === 0) { b.fill(x - 0.5, y - 13, x + 0.5, y, () => [R.oak, 0.4]); if (i % 14 === 0) { lit(b, x, y - 8, 13); b.dot(x, y - 9, 2.2, LAMP, 0.95); } } }
  shelf(b, 722, 306, 46); lit(b, 742, 288, 20); b.dot(742, 290, 3.4, LAMP, 0.95); for (const [x, y, r] of [[728, 246, 8], [742, 372, 8], [716, 440, 7]]) window(b, x, y, r, x);
  // toadstools as tall as houses, glowing underneath
  for (const [x, y, w, h, r, sd, bend] of [[520, 800, 74, 214, 0, 5, 14], [640, 826, 104, 330, 1, 8, -20], [430, 838, 48, 120, 2, 12, 10], [742, 836, 56, 170, 0, 17, 12], [384, 852, 30, 66, 1, 19, 4]]) { b.glaze(x - w * 1.3, y - h - 6, x + w * 1.3, y - h + w * 0.9, (u, v, X, Y) => { const q = Math.hypot((u - x) / (w * 1.3), (v - y + h - w * 0.16) / (w * 0.8)); return q < 1 && (1 - q) * 0.62 > bayer(X, Y) ? L.cap.lo + ((Math.floor(q * 9) % 12) + 12) % 12 : null; }); toadstool(b, x, y, w, h, [CAP, SHELL, MOSS][r], sd, bend); }
}

/* ---------- the forest floor, and the mushroom we sit on ---------- */
const front = (x) => 705 + (x - 1184) ** 2 / 1500 + 2 * Math.sin(x * 0.02);
export function ground(b) {
  // leaves as large as boats
  b.fill(0, 800, 900, 912, (x, y) => { const top = 852 + 16 * Math.sin(x * 0.013) + 10 * noise3(x * 0.03, 2, 2); if (y < top) return null; const [e, id] = scales(x, y * 1.7, 34); return e > 0.84 ? [BARK, 0.1] : id > 0.62 ? [CAP, 0.34 + 0.3 * id - 0.2 * e] : id > 0.34 ? [MOSS, 0.3 + 0.5 * id] : [BARK, 0.36 + 0.7 * id]; });
  for (let i = 0; i < 15; i++) { const x = -10 + 760 * hash1(i + 50), y = 880 + 22 * hash1(i + 80), l = 60 + 70 * hash1(i + 110); for (const a of [-2.5, -2.05, -1.57, -1.1, -0.64]) fern(b, x, y, l * (0.8 + 0.3 * hash1(i * 9 + a * 10)), a, i % 2 ? FERN : MOSS, i); }
  // the cap: red, domed, spotted, a little wet
  land(b, front, (x, y, run, X, Y) => {
    const flat = 1 - smooth(0, 220, run) * 0.5, u = (x - 1184) / 420, [, id, d] = scales(x * 0.92 + 40 + 7 * noise3(x * 0.05, y * 0.1, 8), (y - 0.12 * Math.abs(x - 1184)) * 2.5, 84), size = 0.2 + 0.2 * id, spot = id > 0.34 && d < size && run > 9, edge = id > 0.34 && d < size + 0.035 && !spot && run > 9;
    if (run < 2) return [CAP, 1];
    if (spot) return [R.white, 0.86 - 0.12 * u + 0.16 * (noise3(x * 0.12, y * 0.3, 3) - 0.5) - (d > size - 0.03 ? 0.2 : 0)];
    const shine = Math.exp(-(((x - 1000 - 0.8 * run) / 40) ** 2)) * smooth(0, 20, run) * smooth(120, 40, run) * 0.24;
    return [CAP, 0.62 * flat + 0.22 * smooth(40, 0, run) - 0.16 * u + (edge ? -0.12 : 0) + shine + 0.07 * (fbm(x * 0.05, y * 0.12, 5, 3) - 0.5) + 0.04 * (hash3(X, Y, 2) - 0.5)];
  });
  shade(b, front, CAP, 0.12);
  // moss, and a few smaller caps growing on the big one
  for (let i = 0; i < 900; i++) { const e = hash1(i + 6000) ** 2.2, x = 1500 - 260 * e, y = front(x) + 3 + 150 * hash1(i + 7000), h = 3 + 6 * hash1(i + 8000); b.fill(x - 2, y - h, x + 2, y, (a, c) => (Math.abs(a - x - (y - c) * 0.12 * (hash1(i) - 0.5)) < 0.7 ? [MOSS, 0.4 + 0.5 * ((y - c) / h)] : null)); }
}
export function landmark(b) {
  // the next giant along, with a front door behind the chairs
  const w = 104; giant(b, 1476, w, 846, 11);
  door(b, 1452, 812, 30, 92); for (const [x, y, r] of [[1420, 660, 13], [1500, 610, 11], [1430, 520, 12], [1508, 470, 10], [1450, 380, 12], [1424, 268, 10], [1496, 316, 9]]) window(b, x, y, r, x);
  for (const [x, y, q] of [[1384, 690, 40], [1392, 560, 36], [1398, 420, 34]]) { shelf(b, x, y, q); lit(b, x - 12, y - 14, 18); b.dot(x - 12, y - 13, 3, LAMP, 0.95); }
  toadstool(b, 1354, 812, 24, 46, SHELL, 3, 3); toadstool(b, 1332, 820, 15, 26, STEM, 5, -3); toadstool(b, 1006, 806, 13, 24, SHELL, 9, 2);
  for (const a of [-2.7, -2.3, -1.9]) fern(b, 1536, 846, 96, a, FERN, 5);
  b.branch(992, 812, 2.2, 1000, 604, 1.4, BARK, 3);
  lights(b, [[1000, 606], [1110, 612], [1250, 594], [1392, 554]], 18);
}

/* ---------- company ---------- */
/** hide 0..1 draws the snail back into its house. */
function snail(b, x, y, k, { hide = 0, look = 0, slide = 0 } = {}) {
  const n = 1 - hide * 0.8;
  b.limbs([[24, -3, 2.4, 6, -4, 5, STEM], [6, -4, 5, -20 * n, -5, 5.6, STEM], [-18 * n, -6, 5.4, -30 * n, -17 * n, 5.4, STEM, 2, 0.05], [-30 * n, -18 * n, 5, -36 * n, -40 * n + look, 1.3, STEM, 1], [-27 * n, -18 * n, 5, -26 * n, -42 * n - look, 1.3, STEM, 3], [-34 * n, -12 * n, 1.6, -40 * n, -9 * n, 1, STEM, 3]], x + slide * k, y, k);
  for (const [a, c] of [[-36 * n, -41 * n + look], [-26 * n, -43 * n - look]]) if (hide < 0.7) { b.dot(x + (a + slide) * k, y + c * k, 2.7 * k, R.white, 0.98); b.dot(x + (a - 0.8 + slide) * k, y + c * k, 1.4 * k, R.dark, 0.03); }
  const cx = x + (7 + slide) * k, cy = y - 25 * k, r = 23 * k;
  // the house: a coil with a door, windows and a chimney
  b.fill(cx + 7 * k, cy - 34 * k, cx + 13 * k, cy - 16 * k, (a) => [CAP, 0.7 - 0.06 * ((a - cx) / k - 7)]); b.fill(cx + 6 * k, cy - 36 * k, cx + 14 * k, cy - 33 * k, () => [STEM, 0.8]);
  b.disc(cx, cy, r, r, (u, v) => { const q = Math.hypot(u, v), a = Math.atan2(v, u), turn = fract(q * 2.5 - a / 6.283 + 0.1), ridge = Math.abs(turn - 0.5); return [SHELL, 0.76 - 0.3 * u - 0.36 * v - (ridge > 0.42 ? 0.42 : 0) + 0.1 * Math.cos(a * 15) * (1 - ridge * 2)]; });
  for (const [a, c, w] of [[-10, 3, 3.4], [9, -8, 3], [12, 7, 2.6]]) b.disc(cx + a * k, cy + c * k, w * 1.3 * k, w * 1.3 * k, (u, v) => (Math.hypot(u, v) > 0.76 ? [STEM, 0.8] : Math.abs(u) < 0.09 || Math.abs(v) < 0.09 ? [BARK, 0.3] : [LAMP, 0.95]));
  b.fill(cx - 5 * k, cy + 6 * k, cx + 5 * k, cy + 22 * k, (a, c) => { const u = (a - cx) / (5 * k), t = (c - cy) / k; return t > 10 || Math.hypot(u, (10 - t) / 4) < 1 ? (Math.abs(u) > 0.8 ? [STEM, 0.8] : [BARK, 0.5 - 0.2 * u]) : null; });
}
function ladybird(b, x, y, k, { open = 0, up = 0 } = {}) {
  const Y = y - up;
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) b.limbs([[s * (3 + i), -4, 0.8, s * (8 + i * 1.6), -0.4, 0.6, R.dark, -1]], x, up ? Y + 2 * k : y, k);
  if (open > 0.4) for (const s of [-1, 1]) b.disc(x + s * 11 * k, Y - 11 * k, 9 * k, 4 * k, (u, v) => (Math.abs(fract(u * 3) - 0.5) < 0.12 || Math.hypot(u, v) > 0.86 ? [R.white, 0.7] : hash3(u * 40 | 0, v * 40 | 0, 2) > 0.5 ? [R.white, 0.95] : null));
  b.limbs([[-7, -5, 3.6, -9, -5, 3.2, R.dark, 1, 0.05], [-10, -8, 0.6, -13, -11, 0.6, R.dark, 2], [-9, -8, 0.6, -10, -12, 0.6, R.dark, 2], [0, -6, 7, 1, -6, 7, R.dark, 0]], x, Y, k);
  for (const s of [-1, 1]) b.fill(x - 10 * k, Y - 18 * k, x + 13 * k, Y + 1 * k, (a, c) => { const u = (a - x) / k - 1 - s * 0.4, v = (c - Y) / k + 6.4 + (s < 0 ? open * 6 : open * 2.4); const q = Math.hypot(u / 8, v / 7.2); if (q > 1 || (s < 0 ? v > 0.4 - open * 3 : v < -0.4)) return null; const dot = [[-3, 3], [3, 3.4], [0, 0.4], [-3, -3.4], [3.4, -3]].some(([p, r]) => Math.hypot(u - p, v - r) < 1.5); return dot ? [R.dark, 0.1] : [CAP, 0.8 - 0.5 * q * q - 0.05 * v]; });
  b.dot(x - 10.4 * k, Y - 5.6 * k, 0.9 * k, R.white, 1);
}
const bug = (x, y, k, n) => ({ name: `ladybird-${n}`, kind: "ladybirds", id: 6, x, y, box: [22 * k, 50 * k, 22 * k, 3 * k], n: 6, play: { rest: [0], enter: [1, 2], loop: [3, 4, 5, 4], leave: [2, 1], act: 12 }, draw: (b, i) => ladybird(b, x, y, k, { open: [0, 0.6, 1, 1, 0.8, 1][i], up: [0, 0, 6, 16, 20, 17][i] * k }) });
export const crew = [
  { name: "snail", id: 4, x: 900, y: 830, box: [110, 158, 88, 6], n: 7, play: { rest: [0, 0, 1, 1, 0, 2, 2, 0], fps: 2, enter: [3, 4], loop: [5, 5, 5, 6], leave: [4, 3], act: 7 }, draw: (b, i) => snail(b, 900, 830, 2.35, { look: [0, 2.4, -2.4, 0, 0, 0, 0][i], hide: [0, 0, 0, 0.4, 0.8, 1, 0.92][i] }) },
  bug(1310, 846, 1.5, 1), bug(1230, 866, 1.2, 2), bug(1372, 868, 1.7, 3),
  dog((b, x, y) => { limb(b, [x + 12, y - 12], [x + 2, y - 30], [x - 14, y - 30], (t) => 8 * Math.sin(Math.PI * (0.1 + 0.88 * t)), (t, s) => [FERN, 0.7 + 0.2 * s - (Math.abs(s) < 0.1 ? 0.3 : 0)]); }),
  cat((b, x, y) => { b.disc(x, y - 9, 15, 8, (u, v) => (v < 0.35 ? [CAP, 0.76 - 0.3 * u - 0.2 * v] : null)); for (const [a, c] of [[-6, -11], [3, -13], [8, -8]]) b.dot(x + a, y + c, 1.7, R.white, 0.95); }),
  // a moth the size of a kite
  { name: "moth", far: true, x: 70, y: 200, box: [64, 60, 64, 60], n: 4, play: { rest: [0, 1, 2, 3], fps: 9 }, cross: { from: W, to: 0, secs: 48, wait: 7 }, draw(b, i) { const f = [1, 0.6, 0.2, 0.6][i]; for (const s of [-1, 1]) { b.fill(70 - 60, 200 - 58, 70 + 60, 200 + 58, (x, y) => { const u = (x - 70 - 6) / 42, v = ((y - 200) * s) / (50 * f + 4); if (v < 0 || v > 1) return null; const wide = 0.95 * Math.sin(Math.PI * Math.min(1, v * 0.86 + 0.12)), d = Math.abs(u - 0.1 + 0.32 * v); if (d > wide) return null; const eye = Math.hypot(u - 0.02, (v - 0.55) * 1.3); return eye < 0.13 ? [R.dark, 0.1] : eye < 0.22 ? [R.gold, 0.8] : [d > wide - 0.1 ? STEM : SHELL, 0.8 - 0.4 * v + 0.1 * Math.sin(v * 18)]; }); } b.limbs([[-18, 0, 5, 16, 0, 6, STEM, 9], [16, 0, 6, 34, 1, 3, STEM, 9], [-20, -2, 1, -32, -12, 0.8, STEM, 9], [-20, 2, 1, -32, 12, 0.8, STEM, 9]], 70, 200, 1); } },
];
