// The giant forest. You are the size of a beetle: trees like towers with a village in their
// bark, a snail that carries its house, and a table on top of a mushroom.
import { vista } from "./vista.mjs";
import { FREE, R, clamp, mix, smooth, fract, hash1, hash3, noise3, fbm, ridged, bayer, pick, mixRgb, hex, dye, pulse, ground as land, shade, lights, cat, dog, limb, scales, overPalette as V, finer } from "./kit.mjs";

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
  fall: V.ramp(14, (time, _, i) => [...hex({ dawn: "#fff0dc", day: "#f4ffee", dusk: "#ffe0c4", night: "#a4d4f0" }[time]), 0.4 + 0.5 * pulse(i, 14, 1.3)], 11),
  // the river: always some blue, and light running down it
  flow: V.ramp(18, (time, _, i, w) => { const p = pulse(i, 18, 3); return [...mixRgb(hex({ dawn: "#8cb4cc", day: "#58b8d8", dusk: "#b48cb4", night: "#2c5ca8" }[time]), [255, 255, 255], p * (w === "rain" ? 0.5 : 0.85)), 0.5 + 0.42 * p]; }, 9),
  cap: V.ramp(12, (time, _, i) => [110, 255, 220, { dawn: 0.3, day: 0.12, dusk: 0.55, night: 0.9 }[time] * (0.4 + 0.6 * pulse(i, 12, 1.2))], 1.6),
};
const SUN = [640, 40];

/* ---------- a valley of trees, all the way to the horizon ---------- */
/** Crowns packed together: how far one bulges here, and its own number. */
function crowns(X, z, g, seed) {
  const a = Math.floor(X / g), c = Math.floor(z / g);
  let best = 0, id = 0;
  for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const k = hash3(a + i, c + j, seed), dx = X - (a + i + 0.5 + (k - 0.5) * 0.7) * g, dz = z - (c + j + 0.5 + (hash3(a + i, c + j, seed + 1) - 0.5) * 0.7) * g, q = 1 - (dx * dx + dz * dz) / (g * g * (0.26 + 0.4 * k)); if (q > best) { best = q; id = k; } }
  return [Math.sqrt(best), id];
}
const river = (z) => 110 - 0.1 * z + 330 * Math.sin(z * 0.00062 + 0.9), wide = (z) => 124 + 0.04 * z, wet = (X, z) => Math.abs(X - river(z)) - wide(z);
export function height(X, z) {
  const off = wet(X, z), hills = 760 * ridged(X * 0.00023 + 3, z * 0.00021 + 6, 2, 4) ** 1.6 * smooth(0, 2600, off) * (0.5 + 0.00006 * z);
  if (off < 0) return 0;
  return 8 + hills + smooth(0, 60, off) * (62 * crowns(X, z, 118, 5)[0] + 26 * crowns(X, z, 46, 9)[0] + 34 * noise3(X * 0.004, z * 0.004, 3));
}
const V3 = vista({ eye: 620, hz: 404, height, top: 3000, z0: 420, z1: 42000, sun: [-0.1, 0.62, 0.55] });
/** The air over the valley, brightest where the sun comes through. */
function air(wx, wy) {
  const dx = wx - SUN[0], dy = wy - SUN[1], far = Math.hypot(dx * 0.62, dy), ang = Math.atan2(dx, dy + 260), shaft = Math.max(0, fbm(ang * 12 + 7, 2, 3, 3) - 0.45) * 3.4 * smooth(960, 140, far);
  return [1.0 - far / 1250 + 0.1 * (fbm(wx * 0.005, wy * 0.009, 4, 4) - 0.5), shaft, ang];
}
const beam = (shaft, ang, g) => (shaft > 0.2 + 0.7 * g ? L.ray.lo + ((Math.floor(ang * 40 + 60) % 20) + 20) % 20 : 0);
export function field(wx, wy, x, y) {
  const g = bayer(x, y), [v, shaft, ang] = air(wx, wy), z = V3.cast(wx, wy), ray = beam(shaft, ang, g);
  if (z < 0) return [pick(AIR, clamp(v + 0.1 * shaft - 0.1 * smooth(200, -40, wy)), x, y), ray];
  const X = ((wx - V3.cx) * z) / V3.F, f = 1 - Math.exp(-Math.max(0, z - 700) / 5200);
  if (wet(X, z) < 0) {
    // long ripples, running towards us
    const side = (X - river(z)) / wide(z), w = noise3(side * 5, Math.log(z) * 34, 3), run = -Math.log(z) * 46 - 5 * side * side + 7 * noise3(side * 6, Math.log(z) * 9, 5), bank = smooth(1, 0.8, Math.abs(side));
    return [pick(AIR, clamp(mix(0.42 + 0.3 * w, v, 0.75 * f) - 0.16 * (1 - bank)), x, y), f > 0.9 + 0.16 * g ? ray : L.flow.lo + ((Math.floor(run) % 18) + 18) % 18];
  }
  const { h, sun, dim } = V3.light(X, z), [top, id] = crowns(X, z, 118, 5), [leaf, id2] = crowns(X, z, 46, 9), fine = noise3(wx * 0.5, wy * 0.5, 7) - 0.5, tone = 0.08 + 0.4 * sun * (1 - 0.5 * dim) + 0.26 * top + 0.2 * leaf + 0.16 * fine + 0.16 * (id - 0.5);
  // mist lies in the hollows, and thickens with every ridge
  const low = smooth(170, 20, h - 40 * top) * smooth(1500, 6000, z) * 0.6, fog = clamp(f + low);
  if (fog > 0.18 + 0.62 * g) return [pick(AIR, clamp(mix(tone * 0.75, v, clamp(fog * 1.04)) + 0.05), x, y), ray];
  const gold = id > 0.9 && id2 > 0.3;
  return [pick(gold ? SHELL : id2 > 0.55 ? MOSS : FERN, clamp(tone + (gold ? 0.16 : 0)), x, y), ray];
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
/** Water from a height, thinning to mist. */
const falls = (b, x, y, w, h, seed) => b.glaze(x - w * 2, y, x + w * 2, y + h, (a, c, X, Y) => { const t = (c - y) / h, q = (a - x - 2 * Math.sin(c * 0.03 + seed)) / (w * (0.7 + 0.8 * t)); return Math.abs(q) < 1 && (1.1 - t) * (1.1 - 0.5 * q * q) * (0.6 + 0.6 * noise3(a * 0.6, c * 0.03, seed)) > bayer(X, Y) ? L.fall.lo + ((Math.floor(-c * 0.34 + 6 * hash3(Math.floor(a * 1.4), seed, 1)) % 14) + 14) % 14 : null; });
/**
 * One of the old trees: hundreds of metres high, with a town in it. fog 0..1 is how much air
 * lies between; far ones are little more than a darker shade of the light.
 */
function ancient(b, x, foot, top, w, seed, fog, towns = 1) {
  const tall = foot - top, half = (y) => { const t = (foot - y) / tall; return w * (0.62 + 0.38 * (1 - t) + 1.5 * Math.max(0, 0.2 - t) ** 1.4 * 6 + 0.5 * smooth(0.82, 1.02, t)) * (1 + 0.06 * Math.sin(y * 0.03 + seed)); };
  const inAir = (ramp, tone) => (a, c, X, Y) => { const [v] = air(a, c); return fog > 0.12 + 0.76 * bayer(X, Y) ? [AIR, clamp(mix(tone * 0.7, v, 0.35 + 0.5 * fog))] : [ramp, clamp(mix(tone, 0.6, fog * 0.4))]; };
  const mid = (y) => x + w * 0.5 * Math.sin((foot - y) / tall * 2.6 + seed);
  // the crown behind, the trunk and its arms, then the crown in front
  const puffs = (n, from, dark) => { for (let i = 0; i < n; i++) { const a = hash1(seed * 31 + i + from) * 2 - 1, q = hash1(seed * 37 + i + from), cx = mid(top) + a * tall * 0.86, cy = top - tall * 0.02 - tall * 0.3 * (1 - a * a) * q + tall * 0.13 * Math.abs(a) * hash1(i + seed), rx = tall * (0.1 + 0.1 * hash1(i * 3 + seed)), ry = rx * 0.5; b.fill(cx - rx * 1.1, cy - ry * 1.2, cx + rx * 1.1, cy + ry * 1.2, (p, c, X, Y) => { const u = (p - cx) / rx, v = (c - cy) / ry, rag = 0.74 + 0.5 * noise3(p * (9 / rx), c * (13 / rx), seed + i), k = Math.hypot(u, v); if (k > rag) return null; const leaf = noise3(p * 0.42, c * 0.5, i) - 0.5, clump = noise3(p * (5 / rx) + i, c * (7 / rx), seed) - 0.5; return inAir(i % 3 ? FERN : MOSS, 0.5 - dark - 0.3 * v - 0.1 * u + 0.5 * clump + 0.36 * leaf)(p, c, X, Y); }); } };
  puffs(Math.round(26 + tall * 0.05), 0, 0.2);
  const bark = (p, c, u, X, Y) => { const groove = ridged(u * 2.4 + seed + 0.02 * p, c * (0.9 / w), seed, 5), green = fbm(p * (1.6 / w), c * (0.9 / w), seed, 4) > 0.56; return inAir(green ? MOSS : BARK, 0.44 + 0.75 * (groove - 0.6) - 0.3 * u - 0.1 * u * u)(p, c, X, Y); };
  b.fill(x - w * 4, top - 10, x + w * 4, foot + 6, (p, c, X, Y) => { const h = half(c), u = (p - mid(c)) / h; return Math.abs(u) > 1 || c > foot - 14 * Math.abs(u) + 8 * Math.sin(p * 0.09) ? null : bark(p, c, u, X, Y); });
  for (let i = 0; i < 9; i++) { const s = i & 1 ? 1 : -1, y0 = top + tall * (0.03 + 0.3 * hash1(i + seed * 3)), l = tall * (0.34 + 0.4 * hash1(i + seed * 5)), r = w * (0.34 - 0.02 * i), ex = mid(y0) + s * l, ey = y0 - l * (0.36 + 0.24 * hash1(i + seed * 7)); limb(b, [mid(y0), y0 + r], [mid(y0) + s * l * 0.5, y0 - l * 0.04], [ex, ey], (t) => r * (1 - 0.82 * t), (t, e, p, c, d, X, Y) => bark(p, c, e, X, Y)); }
  puffs(Math.round(30 + tall * 0.06), 500, 0);
  // lights: windows up the trunk, lanterns on the stair that winds round it
  const n = Math.round(tall * (0.1 + w * 0.0022) * towns), size = Math.max(0.6, w * 0.02);
  for (let i = 0; i < n; i++) { const t = 0.05 + 0.84 * ((Math.floor(i / 3) + 0.5) / (n / 3)), y = foot - t * tall + w * 0.12 * (hash1(i + seed * 11) - 0.5), u = (hash1(i + seed * 13) - 0.5) * 1.6, px = mid(y) + u * half(y) * 0.86, k = size * (0.7 + 0.8 * hash1(i + seed * 17)); if (w > 24) lit(b, px, y, k * 5); b.fill(px - k, y - k * 1.3, px + k, y + k, () => [LAMP, 0.95 - 0.2 * fog]); if (w > 24 && i % 3 === 0) b.fill(px - k * 3.4, y + k * 1.8, px + k * 3.4, y + k * 2.7, () => [STEM, 0.6]); }
  if (w > 40) for (let i = 0; i < 400; i++) { const t = i / 399, a = t * 26 + seed, y = foot - 14 - t * tall * 0.84; if (Math.cos(a) < -0.1) continue; const px = mid(y) + Math.sin(a) * half(y) * 1.03; b.fill(px - w * 0.05, y - 0.5, px + w * 0.05, y + 0.6, () => [STEM, 0.7]); if (i % 7 === 0) b.fill(px - 0.7, y - w * 0.06 - 0.7, px + 0.7, y - w * 0.06 + 0.7, () => [LAMP, 1]); }
  return mid;
}
/* ---------- what grows between them ---------- */
/** Colours as they look through so much air. */
const veiled = (fog) => (ramp, tone) => (a, c, X, Y) => { const [v] = air(a, c); return fog > 0.12 + 0.76 * bayer(X, Y) ? [AIR, clamp(mix(tone * 0.72, v, 0.3 + 0.55 * fog))] : [ramp, clamp(mix(tone, 0.58, fog * 0.35))]; };
const blob = (b, x, y, rx, ry, ink, ramp, tone, seed) => b.fill(x - rx * 1.1, y - ry * 1.15, x + rx * 1.1, y + ry * 1.15, (p, c, X, Y) => { const u = (p - x) / rx, v = (c - y) / ry; if (Math.hypot(u, v) > 0.72 + 0.5 * noise3(p * (7 / rx), c * (9 / ry), seed)) return null; return ink(ramp, tone - 0.26 * v - 0.1 * u + 0.42 * (noise3(p * (4 / rx) + 0.6 * p, c * (4 / ry) + 0.7 * c, seed) - 0.5))(p, c, X, Y); });
/** A slim jungle tree: a pale stem, flat crowns one above another, and creepers hanging from them. */
function slim(b, x, y, h, seed, ink, dark) {
  const lean = (hash1(seed) - 0.5) * h * 0.16, w = Math.max(0.5, h * 0.022);
  b.fill(x - w - Math.abs(lean), y - h * 0.86, x + w + Math.abs(lean), y, (p, c, X, Y) => { const t = (y - c) / h; return Math.abs(p - x - lean * t * t) < w * (1.3 - 0.6 * t) ? ink(STEM, 0.42 - 0.3 * dark - 0.2 * ((p - x) / w))(p, c, X, Y) : null; });
  for (let i = 0; i < 4; i++) { const t = 0.62 + 0.12 * i, rx = h * (0.25 - 0.035 * i) * (0.8 + 0.4 * hash1(seed + i)), cx = x + lean * t * t + (hash1(seed + i * 3) - 0.5) * h * 0.2; blob(b, cx, y - h * t, rx, rx * 0.36, ink, dark ? FERN : i % 2 ? MOSS : FERN, 0.52 - 0.4 * dark - 0.03 * (3 - i), seed + i); if (h > 34) for (let k = 0; k < 3; k++) { const vx = cx + (hash1(seed + i * 7 + k) - 0.5) * rx * 1.6, l = h * (0.1 + 0.24 * hash1(seed + i * 9 + k)); b.fill(vx - 0.5, y - h * t, vx + 0.5, y - h * t + l, (p, c, X, Y) => ink(FERN, 0.26 + 0.3 * hash3(c | 0, k, seed))(p, c, X, Y)); } }
}
/** Bamboo: a stand of ringed canes, with thin leaves at the top. */
function bamboo(b, x, y, h, seed, ink) {
  for (let i = 0; i < 11; i++) {
    const cx = x + (hash1(seed + i) - 0.5) * h * 0.46, tall = h * (0.62 + 0.5 * hash1(seed + i + 40)), lean = (cx - x) * 0.7 + (hash1(seed + i + 80) - 0.5) * h * 0.1, w = Math.max(0.45, h * 0.013), tone = 0.34 + 0.4 * hash1(seed + i + 120), joint = Math.max(3, h * 0.085);
    b.fill(Math.min(cx, cx + lean) - w - 1, y - tall, Math.max(cx, cx + lean) + w + 1, y, (p, c, X, Y) => { const t = (y - c) / tall, u = (p - cx - lean * t * t) / w; return Math.abs(u) > 1 ? null : ink(MOSS, tone + 0.2 - 0.2 * u - (fract((y - c) / joint) < 0.8 / joint + 0.06 ? 0.4 : 0))(p, c, X, Y); });
    for (let k = 0; k < 9; k++) { const t = 0.5 + 0.5 * hash1(seed + i * 11 + k), px = cx + lean * t * t, py = y - tall * t, a = (hash1(seed + i * 13 + k) > 0.5 ? 0.5 : 2.64) + (hash1(seed + i * 17 + k) - 0.5) * 0.9, l = h * (0.06 + 0.07 * hash1(seed + i * 19 + k)); limb(b, [px, py], [px + Math.cos(a) * l * 0.5, py + Math.sin(a) * l * 0.2], [px + Math.cos(a) * l, py + Math.sin(a) * l], (q) => Math.max(0.45, h * 0.011 * (1 - q)), (q, side, p, c, d, X, Y) => ink(k % 3 ? FERN : MOSS, 0.56 + 0.2 * side + 0.16 * (k % 2))(p, c, X, Y)); }
  }
}
/** A banana plant: great paddles of leaves, torn along the edge, and one yellow bunch. */
function banana(b, x, y, h, seed, ink) {
  const top = y - h * 0.46, w = h * 0.05;
  b.fill(x - w * 1.5, top, x + w * 1.5, y, (p, c, X, Y) => { const t = (y - c) / (h * 0.46), u = (p - x) / (w * (1.4 - 0.5 * t)); return Math.abs(u) > 1 ? null : ink(MOSS, 0.5 - 0.24 * u + 0.12 * Math.sin(c * 0.7) * (h > 40 ? 1 : 0))(p, c, X, Y); });
  for (const [a, l] of [[-2.9, 0.62], [-0.3, 0.64], [-2.45, 0.74], [-0.72, 0.72], [-2, 0.76], [-1.16, 0.78], [-1.58, 0.7]]) {
    const L = l * h * (0.86 + 0.24 * hash1(seed + a * 10)), d = a + (hash1(seed + a * 20) - 0.5) * 0.2, ex = x + Math.cos(d) * L, ey = top + Math.sin(d) * L * 0.72 + L * 0.34 * Math.abs(Math.cos(d));
    limb(b, [x, top + 1], [x + Math.cos(d) * L * 0.5, top + Math.sin(d) * L * 0.86], [ex, ey], (t) => h * 0.098 * Math.sin(Math.PI * Math.min(1, 0.05 + t * 0.95)) ** 0.7 + 0.5, (t, side, p, c, q, X, Y) => (Math.abs(side) > 0.62 && fract(t * 11 + hash1(seed)) < 0.16 ? null : ink(FERN, 0.74 - 0.24 * side - 0.14 * t - (Math.abs(side) < 0.1 ? -0.2 : fract(t * 22 + Math.abs(side) * 1.6) < 0.22 ? 0.13 : 0))(p, c, X, Y)));
  }
  if (hash1(seed + 5) > 0.35) b.fill(x + w, top + h * 0.02, x + w + h * 0.1, top + h * 0.2, (p, c, X, Y) => (Math.hypot((p - x - w - h * 0.05) / (h * 0.05), (c - top - h * 0.11) / (h * 0.09)) < 1 ? ink(R.gold, 0.7 - 0.3 * (fract((p + c * 0.4) / Math.max(1.6, h * 0.022)) < 0.3 ? 1 : 0))(p, c, X, Y) : null));
}
/** A palm: a bent stem with rings, and fronds like combs. */
function palm(b, x, y, h, seed, ink) {
  const lean = (hash1(seed) - 0.5) * h * 0.5, w = Math.max(0.5, h * 0.018), tx = x + lean, ty = y - h * 0.8;
  limb(b, [x, y], [x + lean * 0.15, y - h * 0.45], [tx, ty], (t) => w * (1.5 - 0.6 * t), (t, side, p, c, d, X, Y) => ink(BARK, 0.62 - 0.26 * side - (fract(t * 24) < 0.2 ? 0.2 : 0))(p, c, X, Y));
  for (let i = 0; i < 11; i++) { const a = -Math.PI * (i / 10) + (hash1(seed + i) - 0.5) * 0.16, L = h * (0.34 + 0.08 * hash1(seed + i + 20)), ex = tx + Math.cos(a) * L, ey = ty + Math.sin(a) * L * 0.6 + L * 0.42; limb(b, [tx, ty], [tx + Math.cos(a) * L * 0.6, ty + Math.sin(a) * L * 0.9 - L * 0.05], [ex, ey], (t) => h * 0.05 * Math.sin(Math.PI * (0.1 + 0.86 * t)) + 0.4, (t, side, p, c, d, X, Y) => (Math.abs(side) > 0.16 && fract(t * 15 + Math.abs(side) * 0.8) < 0.42 ? null : ink(i % 2 ? FERN : MOSS, 0.62 - 0.2 * side - 0.2 * t)(p, c, X, Y))); }
  if (h > 26) for (let i = 0; i < 3; i++) b.disc(tx + (i - 1) * w * 1.3, ty + w * 1.4, w, w, (u, v, p, c) => ink(BARK, 0.34 - 0.2 * v)(p, c, 0, 0));
}
/** The old temple: stone steps gone green, with a light still on inside. */
function temple(b, x, y, h, ink) {
  for (const [w, lo, hi] of [[0.78, 0, 0.27], [0.6, 0.27, 0.52], [0.42, 0.52, 0.75], [0.26, 0.75, 1]]) b.fill(x - w * h, y - hi * h, x + w * h, y - lo * h, (p, c, X, Y) => {
    const u = (p - x) / (w * h), t = (y - lo * h - c) / ((hi - lo) * h), brick = Math.max(2.4, h * 0.05), row = Math.floor(c / brick), k = hash3(Math.floor(p / brick + (row & 1) * 0.5), row, 7), seam = fract(c / brick) < 0.16 || fract(p / brick + (row & 1) * 0.5) < 0.12, green = fbm(p * (3.4 / h), c * (3 / h), 4, 4) + 0.12 * k > 0.55 || t > 0.9 - 0.14 * k;
    if (Math.abs(p - x) < h * 0.075 && lo === 0.52 && t < 0.74) return [LAMP, 0.9 - 0.4 * t];
    if (Math.abs(p - x) < h * 0.13 && lo < 0.5) return ink(ROCKY, 0.42 - (fract(c / (brick * 0.6)) < 0.34 ? 0.34 : 0) - 0.1 * Math.abs(p - x) / (h * 0.13))(p, c, X, Y);
    return ink(green ? (k > 0.5 ? MOSS : FERN) : ROCKY, (green ? 0.36 : 0.34) - 0.22 * u + 0.16 * (k - 0.5) - (seam ? 0.2 : 0) + (t > 0.9 ? 0.14 : 0))(p, c, X, Y);
  });
  for (let i = 0; i < 26; i++) { const vx = x + (hash1(i + 70) - 0.5) * 1.4 * h, l = h * (0.08 + 0.3 * hash1(i + 170)), vy = y - h * (Math.abs(vx - x) < 0.26 * h ? 1 : Math.abs(vx - x) < 0.42 * h ? 0.75 : Math.abs(vx - x) < 0.6 * h ? 0.52 : 0.27); b.fill(vx - 0.7, vy, vx + 0.7, vy + l, (p, c, X, Y) => ink(FERN, 0.3 + 0.4 * hash3(c | 0, i, 3))(p, c, X, Y)); }
}
const ROCKY = R.silver;
/** Creepers hanging from the great branches. */
function creepers(b, x0, x1, y, long, n, seed, ink) { for (let i = 0; i < n; i++) { const x = mix(x0, x1, hash1(seed + i)), l = long * (0.25 + 0.85 * hash1(seed + i + 200) ** 1.6), y0 = y - 24 + 40 * hash1(seed + i + 400), wide = 0.8 + 1.1 * hash1(seed + i + 600); b.fill(x - 5, y0, x + 5, y0 + l, (p, c, X, Y) => { const t = (c - y0) / l, cx = x + 2.6 * Math.sin(t * 5 + i), leaf = fract(c / 7 + i * 0.37) < 0.42 ? 2.2 + wide : 0, d = p - cx; return Math.abs(d) < wide * 0.6 * (1.1 - 0.5 * t) || (leaf && (Math.floor(c / 7 + i * 0.37) & 1 ? d > 0 : d < 0) && Math.abs(d) < leaf * (1 - 0.5 * t)) ? ink(i % 3 ? FERN : MOSS, 0.4 + 0.34 * hash3((c / 3) | 0, i, 5) - 0.1 * t)(p, c, X, Y) : null; }); } }
/** A rope bridge with a lantern every few steps. */
function span(b, x0, y0, x1, y1, sag) { const n = Math.ceil(Math.abs(x1 - x0)); for (let i = 0; i <= n; i++) { const t = i / n, x = mix(x0, x1, t), y = mix(y0, y1, t) + sag * Math.sin(t * Math.PI); b.fill(x - 0.5, y - 0.4, x + 0.5, y + 0.7, () => [R.oak, i % 3 ? 0.62 : 0.34]); b.fill(x - 0.5, y - 5.2, x + 0.5, y - 4.7, () => [R.oak, 0.45]); if (i % 14 === 7) { lit(b, x, y - 3, 7); b.dot(x, y - 4, 1.1, LAMP, 0.98); } } }
export function behind(b) {
  // wood behind wood behind wood, until the air has swallowed them; only the river keeps a way open
  const stand = [];
  for (const [n, z0, z1, big, fog0, fog1] of [[44, 11000, 26000, 190, 0.93, 0.98], [34, 7000, 11000, 170, 0.82, 0.92], [24, 4600, 7000, 150, 0.66, 0.8], [15, 3300, 4600, 130, 0.46, 0.62]]) for (let i = 0; i < n; i++) {
    const k = (i + 0.2 + 0.6 * hash1(i + n * 31)) / n, z = mix(z0, z1, hash1(i + n * 37)), x = -40 + 1500 * k, X = ((x - V3.cx) * z) / V3.F;
    if (Math.abs(X - river(z)) < wide(z) * 1.9 + 0.028 * z) continue;
    const u = V3.F / z, tall = (760 + 620 * hash1(i + n * 41)) * u * (1 + z / 26000), foot = V3.project(X, 20, z)[1];
    stand.push([z, x, foot, Math.max(20, foot - tall), big * u * (0.5 + 0.5 * hash1(i + n * 43)), 40 + i + n * 3, mix(fog0, fog1, (z - z0) / (z1 - z0))]);
  }
  const things = stand.map(([z, x, foot, top, w, sd, fog]) => [z, () => ancient(b, x, foot, top, w, sd, fog, fog > 0.9 ? 0.5 : 1)]);
  // everything smaller: thick along the river, thinner up the slopes, and a good deal of it in the shade
  for (let i = 0; i < 2000; i++) {
    const z = 830 + 7600 * hash1(i + 20_000) ** 1.75, bank = hash1(i + 21_000) < 0.4, side = hash1(i + 22_000) > 0.5 ? 1 : -1, X = bank ? river(z) + side * (wide(z) + 24 + (90 + 0.05 * z) * hash1(i + 23_000)) : (hash1(i + 24_000) * 1.8 - 0.92) * z * 0.9;
    if (wet(X, z) < 20) continue;
    const [x, y, u] = V3.project(X, height(X, z) - 24, z), kind = hash1(i + 25_000), size = 0.7 + 0.6 * hash1(i + 26_000), fog = clamp(1 - Math.exp(-Math.max(0, z - 700) / 5200)), ink = veiled(fog), sd = i * 7 + 3;
    if (x < -60 || x > 1500 || y > 900) continue;
    // nothing may stand between us and the river
    const tall = [190, 230, 200, 130, 220, 60][kind < 0.34 ? 0 : kind < 0.5 ? 1 : kind < 0.66 ? 2 : kind < 0.8 ? 3 : kind < 0.9 ? 4 : 5] * size * u, half = tall * (kind > 0.66 && kind < 0.9 ? 0.4 : 0.26);
    let open = true;
    for (let yy = Math.max(V3.hz + 26, y - tall); yy < y && open; yy += 6) { const far = (V3.eye * V3.F) / (yy - V3.hz), rx = V3.cx + (river(far) * V3.F) / far, rw = (wide(far) * V3.F) / far; if (Math.abs(x - rx) < rw * 0.93 + half) open = false; }
    if (!open) continue;
    things.push([z, () => (kind < 0.34 ? slim(b, x, y, 190 * size * u, sd, ink, 1) : kind < 0.5 ? slim(b, x, y, 230 * size * u, sd, ink, 0) : kind < 0.66 ? bamboo(b, x, y, 200 * size * u, sd, ink) : kind < 0.8 ? banana(b, x, y, 130 * size * u, sd, ink) : kind < 0.9 ? palm(b, x, y, 220 * size * u, sd, ink) : blob(b, x, y - 18 * u, 70 * size * u, 44 * size * u, ink, FERN, 0.14, sd))]);
  }
  { const z = 2900, X = 1110, [x, y, u] = V3.project(X, height(X, z) - 40, z); things.push([z, () => temple(b, x, y, 470 * u, veiled(0.24))]); }
  let m, n;
  // the oldest of them, with a city up its side, and the one beside us
  things.push([2364, () => { m = ancient(b, 520, 640, 196, 62, 71, 0.16, 1.1); creepers(b, 330, 700, 260, 190, 34, 900, veiled(0.12)); falls(b, m(300) - 58, 262, 5, 330, 3); falls(b, m(300) + 84, 244, 4, 330, 5); falls(b, m(420) + 20, 418, 6, 210, 7); }]);
  things.push([1409, () => { n = ancient(b, 40, 800, 120, 74, 83, 0.02, 0.9); creepers(b, -10, 330, 250, 300, 30, 1300, veiled(0)); span(b, n(470) + 66, 470, m(400) - 56, 404, 40); span(b, n(610) + 78, 610, m(520) - 60, 528, 34); }]);
  things.sort((a, c) => c[0] - a[0]).forEach(([, f]) => f());
  // toadstools as tall as houses, glowing underneath
  for (const [x, y, w, h, r, sd, bend] of [[250, 836, 46, 120, 1, 19, 8], [372, 834, 34, 96, 0, 5, 8], [560, 842, 52, 138, 0, 17, 10], [656, 846, 30, 74, 2, 12, 6], [168, 846, 26, 60, 2, 8, -6]]) { b.glaze(x - w * 1.3, y - h - 6, x + w * 1.3, y - h + w * 0.9, (u, v, X, Y) => { const q = Math.hypot((u - x) / (w * 1.3), (v - y + h - w * 0.16) / (w * 0.8)); return q < 1 && (1 - q) * 0.62 > bayer(X, Y) ? L.cap.lo + ((Math.floor(q * 9) % 12) + 12) % 12 : null; }); toadstool(b, x, y, w, h, [CAP, SHELL, MOSS][r], sd, bend); }
}

/* ---------- the forest floor, and the mushroom we sit on ---------- */
const front = (x) => 705 + (x - 1184) ** 2 / 1500 + 2 * Math.sin(x * 0.02);
export function ground(b) {
  // what grows right in front of us
  const near = veiled(0);
  bamboo(b, 34, 880, 300, 41, near); bamboo(b, 470, 892, 190, 57, near); banana(b, 330, 880, 170, 63, near); banana(b, 118, 890, 150, 75, near);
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
function parrot(b, x, y, way, wing, coat) {
  const o = { flip: way };
  b.limbs([[-4, 0, 1.8, -13, 2, 0.7, coat, 0], [-4, 0, 2.2, 3, -1, 2.6, coat, 1], [3, -1.4, 2.2, 5.4, -2.4, 2, coat, 2], [7, -2.2, 0.9, 8.2, -1.2, 0.6, R.gold, 3], [0, -1, 1.8, -2, -1 - 7 * wing, 1.6, R.gold, 3], [-2, -1 - 7 * wing, 1.5, -5, -1 - 11 * wing, 0.8, R.tileBlue, 3]], x, y, 1, o);
  b.dot(x + way * 5.8, y - 3, 0.7, R.white, 1);
}
/** A leaf-sailed boat, from behind: it is going away. fire 0 nothing, 1 the engines are out, 2 to 4 they burn. */
function boat(b, x, y, k, bob, fire) {
  const Y = y - 16 * k - bob;
  // its wake, opening towards us
  b.fill(x - 46 * k, y - 15 * k, x + 46 * k, y, (a, c) => { const t = (c - y + 15 * k) / (15 * k), q = Math.abs(a - x) / k; return Math.abs(q - 20 - 22 * t) < 2.2 - t || (q < 18 && Math.abs(fract(t * 3 + 0.12 * Math.sin(a * 0.3)) - 0.5) < 0.13 && t > 0.2) ? [R.white, 0.96 - 0.2 * t] : null; });
  // the sail is one great leaf
  b.branch(x, Y - 6 * k, 1.5 * k, x + 1 * k, Y - 72 * k, 0.9 * k, R.oak, 3);
  b.fill(x - 30 * k, Y - 74 * k, x + 32 * k, Y - 18 * k, (a, c) => { const t = (Y - 18 * k - c) / (56 * k), p = (a - x - 1.5 * k) / k, w = 27 * Math.sin(Math.PI * Math.min(1, 0.1 + 0.88 * (1 - t))) ** 0.8 * (1 - 0.1 * t); if (Math.abs(p) > w) return null; const rib = Math.abs(p) < 0.8 || Math.abs(fract((Math.abs(p) * 0.6 + t * 40) / 8) - 0.5) < 0.07; return [FERN, 0.86 - 0.34 * (p / 27) - 0.16 * (1 - t) - (rib ? 0.2 : 0)]; });
  // the stern: planks, a rail, a lamp and somebody's window
  b.fill(x - 27 * k, Y - 20 * k, x + 27 * k, Y + 9 * k, (a, c) => { const p = (a - x) / k, q = (c - Y) / k, top = -16 - 3 * (p / 26) ** 2, low = 8 * Math.sqrt(Math.max(0, 1 - (p / 27) ** 4)), w = q < -4 ? 26 : 26 - 0.12 * (q + 4) ** 2; if (Math.abs(p) > w || q < top || q > low) return null; if (q < top + 3) return [STEM, 0.86]; return [R.oak, 0.66 - 0.3 * (p / 26) - 0.02 * q - (Math.abs(fract(q / 4.6) - 0.5) > 0.42 ? 0.22 : 0)]; });
  for (const s of [-1, 1]) b.fill(x + (s * 8 - 4) * k, Y - 9 * k, x + (s * 8 + 4) * k, Y - 2 * k, (a, c) => (Math.hypot((a - x) / k - s * 8, (c - Y) / k + 5.5) < 3.6 ? [LAMP, 0.95] : null));
  b.dot(x + 22 * k, Y - 25 * k, 2.8 * k, LAMP, 0.98); b.branch(x + 22 * k, Y - 18 * k, 0.8 * k, x + 22 * k, Y - 23 * k, 0.8 * k, R.oak, 1);
  if (fire) for (const s of [-1, 1]) b.fill(x + (s * 17 - 7) * k, Y - 14 * k, x + (s * 17 + 7) * k, Y - 1 * k, (a, c) => { const p = (a - x) / k - s * 17, q = (c - Y) / k + 7.5; return Math.hypot(p, q) < 6.4 ? (Math.hypot(p, q) < 3.6 ? [fire > 1 ? R.white : R.dark, fire > 1 ? 1 : 0.2] : [R.silver, 0.8 - 0.07 * (p + q)]) : null; });
  if (fire > 1) for (const s of [-1, 1]) b.fill(x + (s * 17 - 16) * k, Y - 14 * k, x + (s * 17 + 16) * k, Y + 60 * k, (a, c) => { const p = (a - x) / k - s * 17, q = (c - Y) / k + 5, long = 44 + 9 * ((fire + (s > 0 ? 1 : 0)) % 3), wide = q < 0 ? Math.sqrt(Math.max(0, 64 - q * q)) : 9.5 * (1 - q / long) ** 0.7 + 1.9 * Math.sin(q * 0.5 + fire * 2.1); return Math.abs(p) > wide || q > long ? null : Math.abs(p) < wide * 0.42 && q < long * 0.62 ? [R.white, 1] : Math.abs(p) < wide * 0.74 ? [R.gold, 0.86] : [CAP, 0.62]; });
}
/** Up the river and out of sight, then round again from behind the hill, for ever. */
function voyage() {
  const fps = 24, secs = 40, path = [];
  for (let i = 0; i < secs * fps; i++) { const t = i / (secs * fps), z = 1180 * Math.exp(3.36 * t), [x, y] = V3.project(river(z) + 0.16 * wide(z), 0, z); const k = Math.max(0.06, Math.min(1, 2900 / z) * (1 - 0.5 * t)); path.push([Math.round(x * 10) / 10, Math.round((y + 40 * k) * 10) / 10, Math.round(k * 1000) / 1000]); }
  return { fps, gone: 1.6, from: 200, path, fast: [2, 3, 4, 5] };
}
export const crew = [
  // somebody is always on their way up the river
  { name: "boat", id: 7, far: true, x: 700, y: 560, box: [48, 96, 48, 46], n: 6, play: { rest: [0, 0, 1, 1], fps: 3 }, route: voyage(), draw: (b, i) => boat(b, 700, 566, 1, i === 1 ? 1.4 : 0, i < 2 ? 0 : i - 1) },
  // parrots, crossing from tree to tree
  ...[[0, 60, 300, 1010, 230, 9, 0], [1, 1010, 400, 200, 300, 11, 5], [2, 240, 470, 1240, 250, 13, 9], [3, 1240, 330, 420, 210, 10, 2]].map(([n, x0, y0, x1, y1, secs, wait]) => { const fps = 24, path = Array.from({ length: secs * fps }, (_, i) => { const t = i / (secs * fps); return [Math.round(mix(x0, x1, t) * 10) / 10, Math.round((mix(y0, y1, t) - 46 * Math.sin(t * 3.14) + 7 * Math.sin(t * 40)) * 10) / 10, 0.8 + 0.5 * Math.sin(t * 3.14)]; }); return { name: `parrot-${n}`, far: true, x: 100, y: 100, box: [16, 14, 16, 12], n: 4, play: { rest: [0, 1, 2, 3], fps: 11 }, route: { fps, gone: 4 + 2 * n, from: wait * 24, path }, draw: (b, i) => parrot(b, 100, 100, x1 > x0 ? 1 : -1, [1, 0.2, -0.8, 0.1][i], [CAP, R.tileBlue, MOSS, CAP][n]) }; }),
  { name: "snail", id: 4, x: 900, y: 830, box: [110, 158, 88, 6], n: 7, play: { rest: [0, 0, 1, 1, 0, 2, 2, 0], fps: 2, enter: [3, 4], loop: [5, 5, 5, 6], leave: [4, 3], act: 7 }, draw: (b, i) => snail(b, 900, 830, 2.35, { look: [0, 2.4, -2.4, 0, 0, 0, 0][i], hide: [0, 0, 0, 0.4, 0.8, 1, 0.92][i] }) },
  bug(1310, 846, 1.5, 1), bug(1230, 866, 1.2, 2), bug(1372, 868, 1.7, 3),
  dog((b, x, y) => { limb(b, [x + 12, y - 12], [x + 2, y - 30], [x - 14, y - 30], (t) => 8 * Math.sin(Math.PI * (0.1 + 0.88 * t)), (t, s) => [FERN, 0.7 + 0.2 * s - (Math.abs(s) < 0.1 ? 0.3 : 0)]); }),
  cat((b, x, y) => { b.disc(x, y - 9, 15, 8, (u, v) => (v < 0.35 ? [CAP, 0.76 - 0.3 * u - 0.2 * v] : null)); for (const [a, c] of [[-6, -11], [3, -13], [8, -8]]) b.dot(x + a, y + c, 1.7, R.white, 0.95); }),
];
