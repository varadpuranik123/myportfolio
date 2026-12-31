// The ocean floor. A turtle the size of a mountain swims past with a city on its back,
// and the table stands under a dome of glass.
import { vista } from "./vista.mjs";
import { Brush, mix, FREE, R, W, clamp, smooth, fract, hash1, hash3, noise3, fbm, ridged, bayer, pick, mixRgb, hex, dye, pulse, ground as land, shade, lights, helmet, cat, dog, limb, scales, overPalette as V, finer } from "./kit.mjs";

/* ---------- colours ---------- */
const TINT = { dawn: ["#e0a8a8", 0.16], day: ["#58d4d4", 0.12], dusk: ["#c058a0", 0.24], night: ["#0c3078", 0.52] };
/** Everything down here is seen through water. */
const wet = (k = 1) => (c, time) => mixRgb(c, hex(TINT[time][0]), TINT[time][1] * k);
const SEA = dye(FREE.air, {
  dawn: ["#12163c", "#34407c", "#7c74a4", "#e0a0a0", "#ffd8b8", "#fff8e8"], day: ["#04284c", "#0a5484", "#1690b0", "#48ccd0", "#a4f0e4", "#f4fff8"],
  dusk: ["#180c38", "#48246c", "#983c84", "#ec7080", "#ffc090", "#fff0d0"], night: ["#020a20", "#06204c", "#0c4078", "#1c709c", "#54b0c0", "#c4f4ec"],
}, (c) => c);
const SAND = dye(FREE.stone, ["#34506c", "#7c9ca0", "#d4d8b8", "#fcf0d0", "#ffffff"], wet(0.55));
const PINK = dye(FREE.a, ["#5c1444", "#c8386c", "#ff7888", "#ffc4b0", "#fff2e4"], wet(0.8));
const PLUM = dye(FREE.b, ["#30206c", "#7c4cb0", "#cc94e8", "#f8dcff"], wet(0.8));
const MINT = dye(FREE.c, ["#0c4854", "#1c9c88", "#80e4ac", "#ecffd4"], wet(0.8));
const FISH = dye(FREE.d, ["#a43414", "#ff8428", "#ffd078", "#fff8e8"], wet(0.6));
const SHELL = dye(FREE.e, ["#122c34", "#2c6458", "#6c9c68", "#c8cc88", "#fff4c8"], wet());
const GLOW = dye(FREE.glow, ["#0c4058", "#28c8dc", "#a8fff0", "#fff4b0"], null);
const L = {
  ray: V.ramp(20, (time, _, i) => [...hex({ dawn: "#ffe0c8", day: "#e8fff8", dusk: "#ffc8a0", night: "#88d8f0" }[time]), 0.05 + 0.2 * pulse(i, 20, 1.6)], 1.3),
  glint: V.ramp(12, (_, __, i) => [255, 255, 255, 0.6 * pulse(i, 12, 3)], 4),
  lamp: V.ramp(8, (time, _, i) => [255, 240, 170, { dawn: 0.7, day: 0.35, dusk: 0.9, night: 1 }[time] * [1, 0.9, 0.8, 0.95, 1, 0.85, 0.95, 0.9][i]], 1.6),
  bio: V.ramp(12, (time, _, i) => [120, 255, 236, { dawn: 0.4, day: 0.15, dusk: 0.6, night: 0.95 }[time] * (0.35 + 0.65 * pulse(i, 12, 1.4))], 2),
  glass: V.ramp(12, (_, __, i) => [255, 255, 255, 0.34 + 0.3 * pulse(i, 12, 3)], 1.4),
};
const LIGHT = [700, -230];

/* ---------- a canyon under the sea ---------- */
const way = (z) => 40 + 260 * Math.sin(z * 0.0009 + 0.6) + 0.02 * z, wide = (z) => 330 + 0.13 * z;
/** Spires of coral: how much one adds here. */
function spire(X, z) {
  let best = 0;
  const g = 760, a = Math.floor(X / g), c = Math.floor(z / g);
  for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
    const k = hash3(a + i, c + j, 31), px = (a + i + 0.2 + 0.6 * hash3(a + i, c + j, 32)) * g, pz = (c + j + 0.2 + 0.6 * hash3(a + i, c + j, 33)) * g;
    if (k < 0.42 || pz < 900 || Math.abs(px - way(pz)) < wide(pz) * 0.8) continue;
    const r = 70 + 110 * k, d = Math.hypot(X - px, z - pz) / r;
    if (d < 1.6) best = Math.max(best, (420 + 900 * (k - 0.4)) * (0.72 * smooth(1, 0.55, d + 0.16 * noise3(X * 0.02, z * 0.02, 3)) + 0.28 * smooth(1.6, 0, d)));
  }
  return best;
}
export function height(X, z) {
  const off = Math.abs(X - way(z)) - wide(z) - 120 * (noise3(X * 0.003, z * 0.003, 4) - 0.5), a = ridged(X * 0.0006 + 3, z * 0.0006 + 2, 2, 5), shelf = 0.5 + 0.5 * noise3(X * 0.006, z * 0.006, 8);
  let h = 14 * fbm(X * 0.006, z * 0.006, 3, 3);
  if (off > 0) { const up = smooth(0, 900, off) * a ** 1.5 * (1250 + 0.05 * z); h += mix(up, Math.floor(up / 90) * 90 + 90 * smooth(0.5, 1, fract(up / 90)), 0.55 * shelf); }
  return h + spire(X, z);
}
const V3 = vista({ eye: 430, hz: 300, height, top: 2600, z0: 330, z1: 16000, sun: [-0.3, 0.86, 0.1] });
/** The colour of the water itself, and the shafts of sun in it. */
function water(wx, wy) {
  const dx = wx - LIGHT[0], dy = wy - LIGHT[1], far = Math.hypot(dx * 0.72, dy), ang = Math.atan2(dx, dy);
  let v = Math.max(0.17, 1.1 - far / 830) + 0.05 * (fbm(wx * 0.006, wy * 0.012, 3, 4) - 0.5);
  const shaft = Math.max(0, fbm(ang * 15 + 4, 1, 2, 3) - 0.43) * 3.2 * smooth(980, 100, far);
  if (wy < 96) { const w = ridged(wx * 0.011 + 3, wy * 0.05 + 0.2, 4, 4), f = ridged(wx * 0.034, wy * 0.13, 7, 3); if (w > 0.78) v += (w - 0.78) * 3.2 * smooth(96, 0, wy); if (f > 0.86) v += 0.16 * smooth(96, 10, wy); }
  return [v + 0.15 * shaft, shaft, ang];
}
const ray = (shaft, ang, g) => (shaft > 0.2 + 0.7 * g ? L.ray.lo + ((Math.floor(ang * 40 + 60) % 20) + 20) % 20 : 0);
/** How much water lies between us and something z metres away. */
const veil = (z) => 1 - Math.exp(-Math.max(0, z - 260) / 820);
/** Colour is the first thing the water takes: near by there is some, further off only light and dark, and then nothing. */
const through = (ramp, tone, f, v, g) => (clamp((f - 0.16) / 0.42) > g ? [SEA, clamp(v + (1 - f) ** 0.62 * 0.62 * (tone - 0.42) + 0.045 * (tone - 0.4))] : [ramp, tone]);
export function field(wx, wy, x, y) {
  const g = bayer(x, y), [v, shaft, ang] = water(wx, wy), z = V3.cast(wx, wy), glow = ray(shaft, ang, g);
  if (z < 0) return [pick(SEA, clamp(v), x, y), glow];
  const X = ((wx - V3.cx) * z) / V3.F, { h, steep, sun } = V3.light(X, z), fine = hash3(x, y, 12), kind = fbm(X * 0.0024 + 9, z * 0.0024, 5, 4), f = veil(z), top = V3.wood(X + 0.8 * h, z, 3 + z * 0.009), tone = 0.16 + 0.7 * sun + 0.3 * (top[0] - 0.4) + 0.12 * (fine - 0.5);
  // gardens on the shelves and tops, dark rock between them
  const flat = smooth(0.62, 0.3, steep), garden = flat * smooth(0.4, 0.56, kind) > 0.35 + 0.5 * top[1], net = ridged(X * 0.018, z * 0.018, 7, 3), ramp = garden ? [PINK, MINT, PLUM, PINK, FISH][Math.floor(top[1] * 41) % 5] : h < 24 ? SAND : SHELL, t = garden ? 0.1 + tone : h < 24 ? 0.3 + 0.4 * sun + (net > 0.84 ? 0.2 : 0) : 0.04 + 0.7 * sun + 0.3 * (ridged(X * 0.02, h * 0.03, 5, 3) - 0.6);
  const [a, q] = through(ramp, t, f, v - 0.1 * (1 - f), g);
  return [pick(a, q, x, y), glow];
}

/* ---------- the city on its floor ---------- */
/** One building: a tower with a cap, its windows lit; the further off, the more it is only light in the water. */
function tower(b, x, y, u, w, h, i, z) {
  const f = z ? veil(z) : 0, ramp = [R.white, PINK, PLUM, MINT, R.white][i % 5], W2 = w * u, H2 = h * u, cap = W2 * [0.95, 1.7, 1.1][i % 3], [vw] = water(x, y);
  b.fill(x - W2 * 1.2, y - H2 - cap * 1.3, x + W2 * 1.2, y + 1, (a, c, X, Y) => {
    const s = (a - x) / W2, t = (c - y + H2) / H2;
    let tone;
    if (t < 0) { const q = (y - H2 - c) / cap; if (i % 3 === 1 ? Math.abs(s) > 1 - q : Math.hypot(s, q) > 1) return null; tone = 0.9 - 0.36 * s; }
    else { const tier = i % 4 === 0 && t < 0.35 ? 0.66 : 1; if (Math.abs(s) > tier) return null; tone = 0.7 - 0.36 * s - 0.1 * t;
      const col = Math.max(1.9, 5 * u), row = Math.max(2.3, 7 * u), p = Math.floor((a - x + W2) / col), r = Math.floor((c - y + H2) / row);
      if (hash3(p, r, i) > 0.42 && fract((a - x + W2) / col) > 0.36 && fract((c - y + H2) / row) > 0.42 && Math.abs(s) < tier * 0.86) return hash3(p, r, i + 9) > 0.3 ? [GLOW, z ? 0.98 - 0.42 * f : 0.95] : through(ramp, 0.12, f, vw, bayer(X, Y)); }
    return through(ramp, tone, f, vw + 0.05 * (1 - f), bayer(X, Y));
  });
}
export function behind(b) {
  const things = [], add = (z, f) => things.push([z, f]);
  for (let i = 0; i < 2300; i++) {
    const z = 1050 + 5600 * hash1(i + 40) ** 1.2, lane = (hash1(i + 2040) * 2 - 1), X = way(z) + lane * wide(z) * 1.02, h = height(X, z);
    if (Math.abs(lane) < 0.07 || h > 60 || fract(z / 210) < 0.12) continue;
    const mid = Math.exp(-(((z - 2900) / 1300) ** 2)) * (1 - Math.abs(lane)), tall = 40 + 110 * hash1(i + 4040) ** 2 + 330 * mid * hash1(i + 6040) ** 1.6;
    add(z, () => { const [x, y, u] = V3.project(X, h, z); if (x > -80 && x < W + 80) tower(b, x, y, u, 12 + 12 * hash1(i + 8040) + tall * 0.035, tall, i, z); });
  }
  // the great house in the middle of it: dome on dome, taller than any hill
  add(2700, () => { const [x, y, u] = V3.project(way(2700) - 20, 6, 2700), f = veil(2700), [vw] = water(x, y - 200 * u);
    const lay = (tone) => (a, c, X, Y) => [SEA, clamp(vw + 0.13 + 0.3 * (tone - 0.45) + 0 * f + 0 * X + 0 * Y)];
    for (const [w, h0, h1] of [[230, 0, 90], [170, 90, 190], [116, 190, 300]]) { b.fill(x - w * u, y - h1 * u, x + w * u, y - h0 * u, (a, c, X, Y) => { const s = (a - x) / (w * u), k = fract((a - x) / (15 * u)), arch = (y - h0 * u - c) / ((h1 - h0) * u); return k > 0.3 && k < 0.7 && arch > 0.12 && arch < 0.7 ? [GLOW, 0.8 - 0.3 * Math.abs(s)] : lay(0.86 - 0.36 * s)(a, c, X, Y); }); b.disc(x, y - h1 * u, w * u * 1.03, 8 * u, (p, q, a, c) => lay(0.95 - 0.3 * p)(a, c, b.X(a) | 0, b.Y(c) | 0)); }
    b.fill(x - 100 * u, y - 430 * u, x + 100 * u, y - 300 * u, (a, c, X, Y) => { const p = (a - x) / (98 * u), q = (y - 300 * u - c) / (126 * u); return Math.hypot(p, q) < 1 ? lay(0.95 - 0.34 * p - 0.2 * Math.hypot(p, q) - (Math.abs(fract(Math.asin(clamp(p / Math.sqrt(Math.max(0.01, 1 - q * q)), -1, 1)) * 3) - 0.5) > 0.44 ? 0.16 : 0))(a, c, X, Y) : null; });
    b.fill(x - 4 * u, y - 560 * u, x + 4 * u, y - 424 * u, (a, c) => (Math.abs(a - x) < ((c - y + 560 * u) / (136 * u)) * 4 * u + 0.4 ? [GLOW, 1] : null));
    for (const s of [-1, 1]) for (const [o, h] of [[250, 200], [190, 300]]) tower(b, x + s * o * u, y, u, 24, h, 5 + (o & 1), 2300); });
  // kelp, tall as cathedrals, swaying along the walls
  for (let i = 0; i < 150; i++) { const z = 640 + 1700 * hash1(i + 510), side = hash1(i + 520) > 0.3 ? -1 : 1, X = way(z) + side * (wide(z) + 10 + 300 * hash1(i + 530)), h = height(X, z); if (h > 300) continue; add(z, () => { const [x, y, u] = V3.project(X, h, z), tall = (240 + 380 * hash1(i + 540)) * u, f = veil(z); if (x < -40 || x > W + 40) return; for (let j = 0; j <= tall; j += 0.8) { const t = j / tall, cx = x + (30 * Math.sin(t * 3.4 + i) + 7 * Math.sin(t * 9 + i * 2)) * u * t, k = Math.floor(j / (6.5 * u)), side2 = k & 1 ? 1 : -1, l = 13 * u * (1 - 0.5 * t) * (0.4 + 0.6 * hash1(k + i * 77)) * (1 - fract(j / (6.5 * u))), [vw] = water(cx, y - j); b.fill(cx - 0.5 - (side2 < 0 ? l : 0), y - j - 0.45, cx + 0.5 + (side2 > 0 ? l : 0), y - j + 0.45, (a, c, XX, YY) => through(MINT, 0.12 + 0.34 * t + 0.1 * side2, f, vw - 0.14 * (1 - f), bayer(XX, YY))); } }); }
  things.sort((p, q) => q[0] - p[0]).forEach(([, f]) => f());
  // shoals, turning in the light: thousands, as small as dust
  for (const [cx, cy, rx, ry, n, s, tilt] of [[1120, 170, 250, 62, 700, 2.1, 0.16], [760, 250, 110, 34, 380, 1.2, -0.2], [260, 560, 150, 30, 260, 1.7, 0.1], [1390, 330, 120, 40, 240, 1.4, -0.12]]) for (let i = 0; i < n; i++) { const a = hash1(i + cx) * 6.283, q = 0.35 + 0.65 * Math.sqrt(hash1(i + cy + 900)), x = cx + Math.cos(a) * q * rx + 0.18 * rx * Math.sin(q * 7 + a), y = cy + Math.sin(a) * q * ry + (x - cx) * tilt, r = s * (0.7 + 0.7 * hash1(i + 1300)); b.fill(x - r * 1.8, y - r, x + r * 1.7, y + r, (u, v) => { const p = (u - x) / r, w = (v - y) / r; return Math.hypot(p / 1.25, w * 2) < 1 ? [FISH, 0.8 - 0.4 * w] : p > 0.8 && p < 1.6 && Math.abs(w) < (p - 0.7) * 0.6 ? [FISH, 0.5] : null; }); }
  b.glaze(0, 330, W, 760, (x, y) => { const n = hash3(Math.floor(x / 3), Math.floor(y / 3), 8), q = Math.hypot(fract(x / 3) - 0.5, fract(y / 3) - 0.5); return n > 0.997 && q < 0.42 ? L.bio.lo + Math.floor(n * 9999) % 12 : null; });
}

/* ---------- the turtle and its city ---------- */
const T = [430, 372]; // the middle of the shell
const dome = (x) => { const u = (x - T[0]) / 372; return Math.abs(u) > 1 ? 1e9 : T[1] - 150 * Math.pow(1 - u * u, 0.6); };
/** beat 0..1 is one stroke of its flippers. It is drawn large, and shown at the size of the brush. */
export function turtle(b, beat) {
  const s = Math.sin(beat * 6.283), c = Math.cos(beat * 6.283);
  const skin = (tone, size = 13) => (t, side, x, y) => { const [e, id] = scales(x + 0.3 * y, y, size), lead = smooth(0.35, 0.8, -side); return [SHELL, tone + 0.24 * (id - 0.5) + 0.22 * (1 - Math.abs(side)) - 0.2 * side - (e > 0.72 ? -0.22 : 0) + 0.12 * lead - 0.16 * t]; };
  const paddle = (w) => (t) => w * (0.62 + 0.75 * Math.sin(Math.PI * Math.min(1, 0.16 + t * 0.74))) * (1 - t ** 5) + 2;
  limb(b, [640, 420], [800, 450 + 60 * s], [900, 640 + 190 * s], paddle(34), skin(0.2)); limb(b, [210, 410], [110, 460 + 24 * c], [10, 540 + 50 * c], paddle(24), skin(0.2)); limb(b, [90, 400], [30, 408], [-30, 430], (t) => 20 * (1 - t) + 3, skin(0.3));
  limb(b, [690, 420], [790, 418], [874, 372], (t) => 66 - 24 * t, (t, side, x, y) => { const [e, id] = scales(x, y, 15), fold = Math.abs(fract(t * 9) - 0.5) < 0.06 ? -0.16 : 0; return [SHELL, 0.54 - 0.32 * side + 0.24 * (id - 0.5) + (e > 0.74 ? 0.18 : 0) + fold]; });
  const [hx, hy] = [900, 364];
  b.fill(hx - 84, hy - 58, hx + 92, hy + 58, (x, y) => {
    const u = (x - hx) / 84, v = (y - hy) / 48, q = u > 0 ? Math.hypot(u, v * (1 + 0.6 * u) + 0.14 * u) : Math.hypot(u, v);
    if (q > 1) return null;
    const [e, id] = scales(x * 1.1, y, 17), mouth = Math.abs(v - 0.44 + 0.3 * (u - 0.2) ** 2) < 0.028 && u > 0.2, brow = Math.abs(v + 0.22 - 0.4 * (u - 0.34) ** 2) < 0.06 && Math.abs(u - 0.36) < 0.24;
    if (mouth) return [SHELL, 0.04];
    return [SHELL, 0.68 - 0.34 * v - 0.08 * u + (u > 0.66 ? 0.04 : 0.22 * (id - 0.5) + (e > 0.76 ? 0.18 : 0)) - 0.3 * smooth(0.84, 1, q) + (brow ? 0.22 : 0)];
  });
  b.disc(hx + 32, hy - 4, 8.4, 6.4, () => [SHELL, 0.03]); b.disc(hx + 30, hy - 6, 2.2, 1.8, () => [R.white, 1]);
  b.disc(T[0], T[1] + 24, 366, 78, (u, v, x, y) => (v > -0.5 ? [SHELL, 0.56 - 0.4 * v - 0.12 * u + 0.16 * (fbm(x * 0.04, y * 0.12, 5, 4) - 0.5) - (Math.abs(fract(x / 74 + 0.2) - 0.5) < 0.02 ? 0.2 : 0)] : null));
  b.fill(T[0] - 380, T[1] - 170, T[0] + 380, T[1] + 40, (x, y) => {
    const u = (x - T[0]) / 372, top = dome(x), low = T[1] + 26 * Math.sqrt(Math.max(0, 1 - u * u));
    if (Math.abs(u) > 1 || y < top || y > low) return null;
    const v = (y - top) / (low - top), a = u * (1 + 0.24 * v) * 5.2, row = v * 2.5, off = Math.floor(row) & 1 ? 0.5 : 0, cu = fract(a + off) - 0.5, cv = fract(row) - 0.5, edge = Math.min(0.5 - Math.abs(cu), (0.5 - Math.abs(cv)) * 0.7), moss = fbm(x * 0.022, y * 0.03, 9, 5);
    if (moss > 0.55 + 0.32 * v && edge > 0.02) return [MINT, 0.18 + 0.9 * (moss - 0.46) + 0.4 * (1 - v) * (0.5 - 0.4 * u) + 0.2 * (hash3(x | 0, y | 0, 3) - 0.5)];
    return [SHELL, v > 0.93 ? 0.8 - 0.3 * u : 0.66 - 0.34 * u - 0.36 * v + (edge < 0.03 ? -0.26 : 0) + Math.sin(edge * 74) * 0.04 + 0.26 * (fbm(x * 0.05, y * 0.05, 4, 4) - 0.5)];
  });
  for (let i = 0; i < 150; i++) { const x = T[0] - 340 + 680 * hash1(i + 11), y = dome(x) + 4 + 34 * hash1(i + 91) ** 2; b.crown(x, y - 3, 5 + 7 * hash1(i + 31), 4 + 4 * hash1(i + 51), [MINT, MINT, PINK, PLUM][i % 4], i + 900, { size: 2, tone: 0.5, density: 1.3 }); }
  const homes = Array.from({ length: 190 }, (_, i) => { const x = T[0] - 318 + 636 * hash1(i + 300), mid = 1 - Math.abs(x - T[0] + 14) / 340; return { i, x, y: dome(x) + 4 + 34 * hash1(i + 340), w: 2.6 + 4 * hash1(i + 380), h: 8 + 34 * hash1(i + 440) * mid + 104 * mid ** 2 * hash1(i + 420) ** 2.4 }; });
  homes.push({ i: 0, x: T[0] - 14, y: dome(T[0]) + 22, w: 12, h: 160 }, { i: 4, x: T[0] + 26, y: dome(T[0]) + 24, w: 7, h: 104 }, { i: 1, x: T[0] - 52, y: dome(T[0]) + 24, w: 7, h: 92 });
  for (const { i, x, y, w, h } of homes.sort((p, q) => p.y - q.y)) tower(b, x, y, 1, w, h, i, 0);
  limb(b, [640, 436], [770, 490 + 70 * s], [820, 700 + 220 * s], paddle(52), skin(0.46, 15)); limb(b, [230, 430], [160, 510 + 26 * c], [60, 610 + 60 * c], paddle(35), skin(0.44, 14));
}
/** Where it hangs in the water when nobody has called it, and how large it looks from here. */
const HOME = { x: 420, y: 282, k: 0.56 }, BEATS = 12;
const swim = { name: "turtle", id: 8, far: true, x: HOME.x, y: HOME.y, box: [272, 190, 322, 250], n: BEATS, play: { rest: Array.from({ length: BEATS }, (_, i) => i), fps: 4, enter: [0], loop: Array.from({ length: BEATS }, (_, i) => i), leave: [0], act: 9 }, draw: (b, i) => turtle(new Brush(b.s, { x: T[0] - (HOME.x - b.ox) / HOME.k, y: T[1] - (HOME.y - b.oy) / HOME.k, z: HOME.k * b.z }), i / BEATS) };
/** Off over the city and out of sight; then back from behind us, close by, and slowly into its place. */
function voyage() {
  const fps = 24, path = [], a = 4.6, c = 6.6, ease = (t) => t * t * (3 - 2 * t);
  for (let f = 0; f < (a + c) * fps; f++) {
    const t = f / fps;
    if (t < a) { const k = (t / a) ** 1.9; path.push([Math.floor(t * 11) % BEATS, 1500 * k, 60 * Math.sin(k * 3) - 230 * k, 1 - 0.42 * k]); }
    else { const k = 1 - (1 - (t - a) / c) ** 2.3, far = 1 - k; path.push([Math.floor(6 + t * (4 + 7 * far)) % BEATS, -1330 * far, 210 * far * ease(far) + 40 * Math.sin(far * 3.1), 1 + 0.95 * far]); }
  }
  // it comes to rest on the beat it left on
  return { fps, path: path.map(([i, x, y, k]) => [i, Math.round(x), Math.round(y), Math.round(k * 1000) / 1000]) };
}
export const also = () => ({ trips: { turtle: voyage() } });

/* ---------- the sea bed ---------- */
const front = (x) => 930 - 228 * smooth(520, 1120, x) + 7 * Math.sin(x * 0.012) + 4 * noise3(x * 0.03, 5, 5);
/** A branching coral; every fork is thinner. */
function coral(b, x, y, len, a, r, ramp, seed, depth) {
  const x1 = x + Math.cos(a) * len, y1 = y + Math.sin(a) * len;
  b.limbs([[0, 0, r, x1 - x, y1 - y, r * 0.74, ramp, 0, 0.1]], x, y, 1);
  if (!depth) { b.dot(x1, y1, r * 1.15, ramp, 0.98); return; }
  const n = depth > 3 ? 3 : 2 + (hash1(seed) > 0.6 ? 1 : 0);
  for (let i = 0; i < n; i++) coral(b, x1, y1, len * (0.72 + 0.16 * hash1(seed + i)), a + (i - (n - 1) / 2) * (0.62 + 0.2 * hash1(seed + i + 5)) + 0.1 * (hash1(seed + i + 9) - 0.5), r * 0.72, ramp, seed * 3 + i + 1, depth - 1);
}
export function ground(b) {
  // the valley beyond the crest, with its own gardens
  b.fill(0, 744, 1000, 912, (x, y, X, Y) => { const edge = 806 + 30 * Math.sin(x * 0.007 + 1) + 14 * noise3(x * 0.02, 3, 3); return y < edge ? null : [SAND, 0.44 + 0.22 * (fbm(x * 0.02, y * 0.07, 4, 4) - 0.5) + 0.1 * smooth(30, 0, y - edge) + 0.04 * (hash3(X, Y, 2) - 0.5)]; });
  for (let i = 0; i < 54; i++) { const x = -20 + 860 * hash1(i + 60), y = 836 + 70 * hash1(i + 160) ** 0.8, ramp = [PINK, PLUM, MINT, FISH][i % 4], r = 16 + 24 * hash1(i + 260); if (i % 3 === 0) coral(b, x, y, r * 0.8, -1.57 + 0.3 * (hash1(i) - 0.5), r * 0.2, ramp, i + 40, 3); else b.crown(x, y - r * 0.5, r, r * 0.72, ramp, i + 500, { size: 3, tone: 0.56, density: 1.5 }); }
  land(b, front, (x, y, run, X, Y) => {
    // ripples left by the tide, and light that has come all the way down
    const wave = Math.sin((y - 700) * (0.9 - run * 0.0024) + 5 * fbm(x * 0.012, y * 0.03, 3, 3) + x * 0.02), net = ridged(x * 0.021, y * 0.062, 7, 3 + finer());
    return [SAND, 0.66 + 0.2 * smooth(40, 0, run) + 0.05 * wave + 0.26 * (fbm(x * 0.03, y * 0.09, 6, 4) - 0.5) + (net > 0.86 ? 0.18 : 0) - 0.0009 * run + 0.04 * (hash3(X, Y, 2) - 0.5)];
  });
  shade(b, front, SAND, 0.42);
  // shells, stars and small growth
  for (let i = 0; i < 150; i++) {
    const x = 640 + 896 * hash1(i + 20), y = front(x) + 8 + 190 * hash1(i + 420) ** 1.3, k = i % 6, r = 2 + 3 * hash1(i + 820);
    if (Math.hypot((x - 1172) / 150, (y - 790) / 60) < 1) continue;
    if (k === 0) b.disc(x, y, r * 1.6, r * 1.6, (u, v) => { const a = Math.atan2(v, u), q = Math.hypot(u, v); return q < 0.42 + 0.5 * Math.cos(a * 5 + i) ** 2 ? [FISH, 0.8 - 0.4 * q] : null; });
    else if (k === 1) b.disc(x, y, r * 1.3, r, (u, v) => (v < 0.4 ? [R.white, 0.9 - 0.2 * Math.abs(Math.sin(u * 8)) - 0.2 * v] : null));
    else if (k === 2) for (let j = 0; j < 5; j++) b.branch(x + j * 2.4 - 5, y, 0.9, x + j * 3.4 - 7, y - 10 - 9 * hash1(i + j), 0.4, MINT, i + j);
    else b.dot(x, y, r * 0.5, SAND, 0.95);
  }
}
export function landmark(b) {
  // a coral as big as a tree, and its smaller neighbours
  coral(b, 1440, 806, 92, -1.6, 27, PINK, 7, 5);
  coral(b, 1510, 830, 46, -1.3, 13, PLUM, 23, 4); coral(b, 1366, 822, 30, -1.8, 8, MINT, 31, 3);
  for (const [x, y, r, ramp] of [[1480, 842, 26, MINT], [1404, 846, 18, FISH], [1330, 852, 13, PLUM], [980, 866, 15, PINK]]) b.crown(x, y, r, r * 0.7, ramp, x, { size: 3, tone: 0.6, density: 1.6 });
  lights(b, [[996, 612], [1100, 620], [1240, 598], [1352, 560]], 18);
  b.limbs([[0, 0, 3, 0, -190, 2, R.silver]], 996, 802, 1);
}
/** The dome, over everything near the table. */
const DOME = [1180, 806, 236, 262];
export function above(b) {
  const [cx, cy, rx, ry] = DOME;
  b.glaze(cx - rx - 4, cy - ry - 4, cx + rx + 4, cy + 8, (x, y, X, Y) => {
    const u = (x - cx) / rx, v = (y - cy) / ry, q = Math.hypot(u, v), g = bayer(X, Y);
    if (v > 0.02) return null;
    if (q > 0.985 && q < 1.006) return L.glass.lo + (Math.floor(Math.atan2(v, u) * 12 + 60) % 12);
    if (q > 1) return null;
    const rib = [-0.55, 0, 0.55].some((m) => Math.abs(u - m * Math.sqrt(Math.max(0, 1 - v * v))) < 0.0035) || Math.abs(v + 0.52) < 0.003, shine = u < -0.34 && u > -0.74 && q > 0.9 && q < 0.93 && v < -0.36, haze = smooth(0.86, 1, q) * 0.3;
    return rib ? L.glass.lo + 6 : shine ? L.glass.lo + 1 : haze > g ? L.glass.lo + 5 : null;
  });
  b.fill(cx - rx - 8, cy - 6, cx + rx + 8, cy + 16, (x, y) => { const u = (x - cx) / (rx + 6), e = Math.abs(y - cy - 4); return Math.abs(u) < 1 && Math.abs(u) > 0.97 && e < 8 ? [R.silver, 0.6 - 0.3 * u] : null; });
}

/* ---------- who lives here ---------- */
function seahorse(b, x, y, k, { flip = 1, bob = 0, curl = 0 } = {}, ramp = FISH) {
  const f = flip, o = { flip: f };
  b.limbs([
    [0, -26, 4.6, 2, -14, 6.4, ramp], [2, -14, 6.4, 3, -4, 5, ramp], [3, -4, 4.8, 0, 6, 3, ramp], [0, 6, 3, -5 + curl, 13, 2.2, ramp], [-5 + curl, 13, 2.2, -10 + curl, 11, 1.7, ramp], [-10 + curl, 11, 1.7, -9 + curl, 7, 1.3, ramp],
    [0, -26, 4.4, -4, -33, 4.6, ramp, 1], [-4, -33, 4.4, -13, -30, 1.8, ramp, 2], [-3, -38, 1.6, -2, -42, 1, ramp, 1], [0, -36, 1.6, 3, -39, 0.8, ramp, 1], [7, -16, 1.4, 14, -17 + bob, 3.4, PLUM, -2, 0.1], [7, -12, 1.4, 13, -10 + bob, 2.4, PLUM, -2, 0.1],
  ], x, y, k, o);
  b.dot(x - f * 5 * k, y - 34 * k, 1.15 * k, R.dark, 0.05); b.dot(x - f * 5.4 * k, y - 34.4 * k, 0.4 * k, R.white, 1);
  for (let i = 0; i < 6; i++) b.fill(x - 4 * k, y + (-20 + i * 4) * k, x + 6 * k, y + (-19.3 + i * 4) * k, (a) => (Math.abs((a - x) / k - f * 1.4) < 4.4 - Math.abs(i - 2) * 0.5 ? [ramp, 0.34] : null));
}
function crab(b, x, y, k, { snap = 0, step = 0 } = {}) {
  const legs = [];
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { const a = 9 + i * 3.6, l = step ? (i % 2 ? 1.4 : -1.4) * s : 0; legs.push([s * 6, -5, 1.1, s * a, -7 + i, 1, PINK, -1], [s * a, -7 + i, 1, s * (a + 2.4) + l, 0, 0.7, PINK, -1]); }
  b.limbs([...legs, [-5, -6, 5, 5, -6, 5, PINK, 2], [-8, -9, 1.4, -13, -14 - 3 * snap, 1.3, PINK, 2], [8, -9, 1.4, 13, -14 - 3 * snap, 1.3, PINK, 2], [-14, -17 - 4 * snap, 3.4, -12 - snap, -21 - 4 * snap, 1.5, PINK, 3], [-14, -17 - 4 * snap, 3.2, -17 + snap, -20 - 4 * snap, 1.2, PINK, 3], [14, -17 - 4 * snap, 3.4, 12 + snap, -21 - 4 * snap, 1.5, PINK, 3], [14, -17 - 4 * snap, 3.2, 17 - snap, -20 - 4 * snap, 1.2, PINK, 3], [-2.6, -10, 0.7, -2.8, -14, 0.7, PINK, 3], [2.6, -10, 0.7, 2.8, -14, 0.7, PINK, 3]], x, y, k);
  for (const s of [-1, 1]) { b.dot(x + s * 2.8 * k, y - 15 * k, 1.7 * k, R.white, 1); b.dot(x + s * 2.6 * k, y - 15 * k, 0.8 * k, R.dark, 0); }
}
function clown(b, x, y, k, { flip = 1, tail = 0 } = {}) {
  b.limbs([[-5, 0, 5, 3, 0, 4.4, FISH], [3, 0, 3.6, 9, 0, 1.8, FISH], [9, 0, 1.6, 14, -3 + tail, 2.6, FISH, 0, 0.1], [9, 0, 1.6, 14, 3 + tail, 2.6, FISH, 0, 0.1], [-1, -5, 1.6, 4, -6, 1.2, FISH, 0], [0, 2, 1.4, 4, 5 - tail, 1.8, FISH, 3, 0.12]], x, y, k, { flip });
  for (const m of [-3.4, 4]) b.fill(x - 8 * k, y - 5 * k, x + 8 * k, y + 5 * k, (a, c) => { const u = ((a - x) * flip) / k, v = (c - y) / k; return Math.abs(u - m - 0.12 * v * v * 0.4) < 0.95 && Math.abs(v) < 4.7 - Math.abs(m) * 0.22 ? [R.white, 0.96 - 0.05 * v] : null; });
  b.dot(x - flip * 7 * k, y - 1.2 * k, 1.1 * k, R.dark, 0.04); b.dot(x - flip * 7.4 * k, y - 1.6 * k, 0.4 * k, R.white, 1);
}
const sea = (x, y, k, flip, ramp, n) => ({ name: `seahorse-${n}`, kind: "seahorses", id: 4, x, y, box: [26 * k, 46 * k, 26 * k, 18 * k], n: 5, play: { rest: [0, 0, 1, 1], fps: 2.4, enter: [2], loop: [3, 4], leave: [2], act: 8 }, draw: (b, i) => seahorse(b, x, y - [0, 2, 5, 12, 9][i], k, { flip, bob: [-1, 1, 3, -3, 3][i], curl: [0, 1, 2, -3, 3][i] }, ramp) });
const nemo = (x, y, k, flip, n) => ({ name: `fish-${n}`, kind: "fish", id: 6, x, y, box: [18 * k, 11 * k, 18 * k, 11 * k], n: 4, play: { rest: [0, 1], fps: 4, enter: [2], loop: [3, 2], leave: [2], act: 14 }, drift: { x: 22, y: 7, secs: 13 + n * 3 }, draw: (b, i) => clown(b, x, y, k, { flip, tail: [-1.2, 1.2, -3, 3][i] }) });
export const crew = [
  swim,
  sea(930, 806, 1.9, -1, FISH, 1), sea(866, 816, 1.45, 1, PLUM, 2),
  { name: "crab", id: 7, x: 962, y: 872, box: [46, 58, 46, 6], n: 5, play: { rest: [0, 0, 0, 1, 0, 0], enter: [2], loop: [3, 4], leave: [2], act: 6 }, draw: (b, i) => crab(b, 962, 872, 2, { snap: [0, 0, 0.5, 1, 0.2][i], step: i % 2 }) },
  nemo(760, 730, 2.1, 1, 1), nemo(824, 690, 1.6, 1, 2), nemo(700, 776, 1.5, -1, 3),
  dog((b, x, y) => helmet(b, x, y, 17.5), [2, 8, 14, 14, 8, 2]), cat(),
  // a ray glides across, high up
  { name: "ray", far: true, x: 110, y: 120, box: [108, 60, 120, 56], n: 4, play: { rest: [0, 1, 2, 3], fps: 3 }, cross: { from: W, to: 0, secs: 66, wait: 5 }, draw(b, i) { const f = [0, 12, 0, -12][i]; b.limbs([[-34, 0, 12, 30, 2, 9, SHELL, 3, 0], [-20, 0, 12, -4, -34 + f, 4, SHELL, 0, -0.08], [10, 0, 10, -4, -34 + f, 4, SHELL, 0, -0.08], [-20, 2, 12, -2, 34 - f, 4, SHELL, 1, 0.06], [10, 2, 10, -2, 34 - f, 4, SHELL, 1, 0.06], [30, 2, 5, 60, 6, 2, SHELL], [60, 6, 2, 108, 2 + f * 0.4, 0.9, SHELL], [-44, -4, 3, -52, -7, 1.6, SHELL, 4], [-44, 5, 3, -52, 9, 1.6, SHELL, 4]], 110, 120, 1); for (const v of [-5, 6]) b.dot(76, 120 + v, 2, R.dark, 0.05); } },
];
