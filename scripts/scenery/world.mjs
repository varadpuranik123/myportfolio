// The first view. A whole valley, its exact mirror hanging above it, and a table for two.
import { clamp, smooth, fract, hash1, hash3, noise3, fbm, ridged, bayer, gradient, mixRgb, hex, pick, pickCycle, norm, dot } from "./lib.mjs";
import { WeatherPalette, Sheet, grade } from "./paint.mjs";
import { W, H, F, CX, HZ, PEAK, MEET, FAR, bend, river, rwide, lake, terrain, wild, cast, project, seen, view, MOUNDS } from "./land.mjs";

export const width = W, height = H;
export const regions = { table: 1, above: 2, dog: 3, horses: 4, cat: 5, ducks: 6, tree: 7 };

/* ---------- colours: clean, high-key, white wherever there is an excuse ---------- */
export const basePalette = new WeatherPalette(), overPalette = new WeatherPalette();
const B = basePalette, V = overPalette;
const SKY = {
  dawn: ["#fff6e2", "#ffdcc0", "#f8b4bc", "#b49cdc", "#6c80cc"], day: ["#ffffff", "#d4eefc", "#88c8f6", "#469cea", "#2474d0"],
  dusk: ["#fff4c4", "#ffc488", "#fb8494", "#b464bc", "#5c44ac"], night: ["#88b0ec", "#4c74cc", "#2850a8", "#173480", "#0e205c"],
};
const WETSKY = { dawn: ["#f4eeee", "#cfc8d4", "#9ca0bc"], day: ["#f8fcfc", "#cfe0e2", "#8cb0b8"], dusk: ["#f4dcd8", "#c4a4b8", "#8474a0"], night: ["#4c74a0", "#2c4c80", "#182c5c"] };
const HEAT = ["#c83c2c", "#ff7430", "#ffb454", "#ffe8a8", "#ffffff"];
const pulse = (i, n, p) => Math.pow(0.5 + 0.5 * Math.cos((i / n) * Math.PI * 2), p);
const skyAt = (time, t, w) => gradient(w === "rain" ? WETSKY[time] : SKY[time], t);

export const R = {
  sky: B.ramp(18, (time, t, _, w) => skyAt(time, t, w)),
  cloud: B.lit(14, ["#a4c0e0", "#d4e4f4", "#f6fafe", "#ffffff", "#ffffff"]),
  heat: B.ramp(8, (time, t, _, w) => mixRgb(gradient(HEAT, t), hex("#ffffff"), w === "rain" ? 0.12 : 0)),
  grass: B.lit(12, ["#2c6424", "#58a030", "#92d048", "#ccf074", "#f6ffc0"]),
  grassFar: B.lit(8, ["#5c9c60", "#96cc78", "#d0f0a4", "#f4ffd8"], 0.16, "#dcf0ff"),
  wood: B.lit(11, ["#0c3424", "#1c6438", "#3c9444", "#7cc850", "#c8f080"]),
  woodFar: B.lit(8, ["#2c6858", "#549c78", "#94cc94", "#d0f0b8"], 0.22, "#dcf0ff"),
  rock: B.lit(9, ["#40506c", "#7890ac", "#b8ccdc", "#f0f8ff", "#ffffff"]),
  rockFar: B.lit(8, ["#7494bc", "#a8c4e0", "#dcecf8", "#ffffff"], 0.14, "#e8f4ff"),
  water: B.ramp(10, (time, t, _, w) => mixRgb(skyAt(time, 1 - t, w), hex("#2c94c4"), time === "night" ? 0.12 : 0.2)),
  white: B.cosy(11, ["#8494b4", "#c0cce0", "#eef4fa", "#ffffff", "#ffffff"]),
  tileRed: B.lit(6, ["#8c2c28", "#dc5c44", "#ff9478", "#ffd0bc"]),
  tileBlue: B.lit(7, ["#28407c", "#4c70b0", "#8cb0dc", "#dcecfa"]),
  thatch: B.lit(5, ["#7c5c34", "#c49c5c", "#ecd090", "#fff4cc"]),
  oak: B.cosy(8, ["#54301c", "#a4683c", "#e0a464", "#ffe0ac"]),
  bark: B.lit(7, ["#28201f", "#5c4640", "#94786c", "#d4bcac"]),
  red: B.lit(8, ["#8c1818", "#e03c2c", "#ff7850", "#ffc4a4"]),
  gold: B.lit(7, ["#b07810", "#f0b41c", "#ffe04c", "#fffac4"]),
  soil: B.lit(7, ["#301c14", "#7c5438", "#c89c70", "#f4dcb4"]),
  bloom: B.lit(12, ["#b48cac", "#ecc0d4", "#fde8f0", "#ffffff", "#ffffff"]),
  hide: B.lit(6, ["#4c2418", "#8c4c2c", "#cc8450", "#f4c490"]),
  fur: B.cosy(7, ["#a05818", "#ec9434", "#ffc478", "#fffaf0"]),
  dark: B.cosy(5, ["#101018", "#2c2c38", "#646474"]),
  silver: B.cosy(10, ["#5c6c8c", "#a0b0c8", "#dce6f2", "#ffffff"]),
  bread: B.cosy(8, ["#7c3010", "#d07024", "#f8b04c", "#ffe4a4"]),
  toy: B.cosy(8, ["#8c1818", "#e03c2c", "#ff7850", "#ffc4a4"]),
  coffee: B.cosy(9, ["#1c0c06", "#4a2210", "#8a4c22", "#cc8c4c", "#f6dcb0"]),
  lamp: B.ramp(3, (time, _, i, w) => mixRgb(hex(["#ffe08c", "#ffc05c", "#fff4c8"][i]), hex("#7c8cac"), time === "day" && w === "sun" ? 0.8 : 0)),
};
// the handheld: clear violet plastic, and what shows through it
R.violet = B.cosy(9, ["#33206c", "#6c4cb0", "#a48cdc", "#d2c6f2", "#f6f2ff"]);
R.board = B.cosy(5, ["#241a38", "#2c5c64", "#4c9484", "#9cc8ac", "#f0dca0"]);
const EVENING = { dawn: 0.45, day: 0.1, dusk: 0.9, night: 1 };
export const O = {
  none: V.ramp(1, () => [0, 0, 0, 0]),
  star: V.ramp(8, (time, _, i, w) => [255, 255, 255, w === "rain" ? 0 : { dawn: 0.3, day: 0, dusk: 0.35, night: 1 }[time] * [1, 0.8, 0.5, 0.3, 0.45, 0.7, 1, 0.6][i]], 2),
  mist: V.ramp(14, (time, _, i, w) => [...grade([255, 255, 255], time, w), (w === "rain" ? 0.7 : 0.55) * (0.5 + 0.5 * pulse(i, 14, 1))], 1.2),
  glint: V.ramp(12, (_, __, i) => [255, 255, 255, 0.9 * pulse(i, 12, 3)], 5),
  steam: V.ramp(12, (_, __, i) => [255, 255, 255, 0.7 * pulse(i, 12, 1.4)], 4),
  steamMug: V.ramp(12, (_, __, i) => [255, 255, 255, 0.7 * pulse(i, 12, 1.4)], 4),
  bulb: V.ramp(8, (time, _, i, w) => [255, 232, 160, Math.max(EVENING[time], w === "rain" ? 0.6 : 0) * [1, 0.92, 0.85, 0.95, 1, 0.9, 0.96, 0.88][i]], 3),
  halo: V.ramp(4, (time, _, i, w) => [255, 208, 124, Math.max(EVENING[time] - 0.1, w === "rain" ? 0.35 : 0) * [0.1, 0.22, 0.36, 0.5][i]]),
  bolt: V.ramp(20, (_, __, i) => [...gradient(["#ff7a3c", "#ffffff"], pulse(i, 20, 5)), pulse(i, 20, 3)], 15),
  // rings of light closing in on the point of contact, for ever
  ring: V.ramp(16, (_, __, i) => [255, 244, 214, 0.62 * pulse(i, 16, 5)], 7),
  ringSoft: V.ramp(16, (_, __, i) => [255, 236, 200, 0.26 * pulse(i, 16, 4)], 7),
  pour: V.ramp(12, (time, _, i, w) => [...grade([255, 255, 255], time, w), 0.42 + 0.5 * [1, 0.8, 0.4, 0.2, 0.5, 0.9, 1, 0.6, 0.3, 0.7, 0.9, 0.5][i]], 11),
};

/* ---------- the land ---------- */
const SUN = norm([-0.55, 0.62, -0.5]);
/** Treetops packed over a hillside, by position on the ground. */
function canopy(X, z, g) {
  const cx = Math.floor(X / g), cz = Math.floor(z / g);
  let best = 0, tone = 0;
  for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
    const k = hash3(cx + i, cz + j, 3), dx = (cx + i + 0.5 + (k - 0.5) * 0.7) * g - X, dz = (cz + j + 0.5 + (hash3(cx + i, cz + j, 4) - 0.5) * 0.7) * g - z, q = 1 - (dx * dx + dz * dz) / (g * g * 0.62);
    if (q > best) { best = q; tone = 0.26 + 0.38 * Math.sqrt(q) + 0.018 * (dx * 6) / g + 0.05 * (dz * 4) / g + 0.24 * (k - 0.5); }
  }
  return best > 0 ? tone : 0.1;
}
/** Is this ground water, farmland, forest or rock? */
function ground(X, z, x, y, wx, wy) {
  const h = terrain(X, z), far = z > 760 || z > 520 && bayer(x, y) < (z - 520) / 240, fine = hash3(x, y, 12);
  if (h < -0.3) {
    // still water: the mountain and the sky upside down, broken by a breeze
    const yy = 2 * (HZ + bend(wx)) - wy + (noise3(wx * 0.02, wy * 0.7, 2) - 0.5) * 5, wob = wx + (noise3(wx * 0.02, wy * 0.6, 6) - 0.5) * 12;
    const breeze = noise3(X * 0.02, z * 0.012, 1), sun = Math.exp(-(((wob - PEAK) / (16 + 0.05 * Math.abs(wy - HZ))) ** 2));
    if (lake(X, z) && yy > fuji(wob)) return [pick(R.rockFar, 0.42 + 0.3 * smooth(fuji(wob), HZ, yy), x, y), breeze > 0.6 ? pickCycle(O.glint, z * 0.01 + breeze * 3, x, y) : 0];
    return [pick(R.water, 0.86 - 0.42 * clamp((HZ - yy) / 300) + 0.16 * sun + (view.near < 84 ? smooth(756, 960, wy) * (0.5 * smooth(0.5, 0.8, noise3(X * 0.35 + 3 * noise3(X * 0.1, z * 0.2, 8), z * 1.5, 3)) - 0.16 * smooth(0.5, 0.2, noise3(X * 0.12, z * 0.5, 5))) : 0), x, y), breeze > 0.66 && noise3(wx * 0.05, wy * 0.9, 9) > 0.45 || sun > bayer(x, y) * 1.6 ? pickCycle(O.glint, z * 0.013 + breeze * 3 + fine * 0.2, x, y) : 0];
  }
  const e = 0.7 + z * 0.0035, n = norm([terrain(X - e, z) - terrain(X + e, z), 2 * e, terrain(X, z - e) - terrain(X, z + e)]), lam = clamp(dot(n, SUN));
  const steep = Math.hypot(wild(X - 5, z) - wild(X + 5, z), wild(X, z - 5) - wild(X, z + 5)) / 10;
  const side = Math.abs(X - river(z)), moist = fbm(X * 0.0052 + 30, z * 0.0052, 8, 3) + 0.06, patch = fbm(X * 0.011, z * 0.011, 14, 4);
  if (steep > 1.05 + 0.5 * patch && h > 40) {
    const crack = ridged(X * 0.05, h * 0.03, z * 0.05, 3);
    return [pick(far ? R.rockFar : R.rock, 0.06 + 0.5 * lam + 0.5 * (crack - 0.5), x, y), 0];
  }
  if (z > FAR || (h > 60 && patch > 0.34) || (h > 10 && moist < 0.44) || patch > 0.63) return [pick(far ? R.woodFar : R.wood, canopy(X, z, 4.6 + z * 0.006) * (0.62 + 0.56 * lam) + 0.06 + (z < 420 ? 0.34 * (noise3(wx * 0.42, wy * 0.5, 7) - 0.5) : 0), x, y), 0];
  if (h > 3.6 && moist > 0.44) {
    // terraces: water on the flats, grass on the banks
    const plot = hash3(Math.floor(h / 3.6 + 0.02), Math.floor(X * 0.016 + z * 0.01), 5);
    if (n[1] > 0.975 && plot > 0.42) return [pick(R.water, 0.62 - 0.16 * fine + 0.12 * plot, x, y), fine > 0.93 ? pickCycle(O.glint, fine * 7, x, y) : 0];
    if (n[1] > 0.975 && plot > 0.3) return [pick(R.gold, 0.6 + 0.3 * fine, x, y), 0];
    return [pick(far ? R.grassFar : R.grass, 0.34 + 0.46 * lam + 0.16 * (fine - 0.5), x, y), 0];
  }
  // the valley floor: a quilt of paddies, tea, rape flowers and sunflowers
  const gx = X + 0.24 * z + 12 * Math.sin(z * 0.012), cu = Math.floor(gx / 34), cv = Math.floor(z / 27 + 0.3 * (cu & 1)), fu = fract(gx / 34), fv = fract(z / 27 + 0.3 * (cu & 1)), k = hash3(cu, cv, 9), G = far ? R.grassFar : R.grass;
  if (side < rwide(z) + 9) return [pick(G, 0.62 + 0.3 * lam * patch, x, y), 0];
  if (fu < 0.045 || fv < 0.06) return [pick(R.soil, 0.92, x, y), 0];
  if (k > 0.62) { const row = fract(gx * 0.42) < 0.35 && z < 420; return row ? [pick(G, 0.6 + 0.2 * fine, x, y), 0] : [pick(R.water, 0.84 - 0.16 * fine, x, y), fine > 0.9 ? pickCycle(O.glint, fine * 9, x, y) : 0]; }
  if (k > 0.46) return [pick(R.gold, (fract(gx * 0.3) < 0.7 ? 0.7 : 0.3) + 0.26 * (fine - 0.3), x, y), 0];
  if (k > 0.38) return [pick(R.bloom, (fract(gx * 0.3) < 0.75 ? 0.6 : 0.2) + 0.3 * fine, x, y), 0];
  return [pick(G, 0.5 + 0.3 * lam + (fract((k > 0.2 ? gx : z) * 0.32) < 0.5 ? 0.12 : -0.1) + 0.14 * (fine - 0.5), x, y), 0];
}

/* ---------- the mountain and the sky ---------- */
export const fuji = (x) => {
  const dx = Math.abs(x - PEAK) + 8 * (noise3(x * 0.022, 2, 2) - 0.5), h = 176 * Math.exp(-dx / 124) - 8;
  return HZ + bend(x) + 6 - Math.min(h, HZ - MEET + 8 + 2 * noise3(x * 0.4, 1, 1));
};
function mountain(x, y) {
  const dx = x - PEAK, run = y - MEET, gully = ridged(dx / (15 + run * 0.52), 3, 2, 3), rough = fbm(dx * 0.045 + 8 * Math.sign(dx), run * 0.02, 4, 5);
  const lit = 0.56 - 0.24 * Math.tanh(dx / 30) + (rough - 0.5) * 0.6 + (gully - 0.6) * 0.5, snow = run < 76 + 60 * (gully - 0.5) + 40 * (rough - 0.5);
  if (smooth(HZ - 46, HZ + 6, y) * 0.9 > bayer(x, y)) return pick(R.cloud, 0.62 + 0.3 * rough, x, y);
  return snow ? pick(R.cloud, 0.24 + 0.86 * lit, x, y) : pick(R.rockFar, 0.1 + 0.8 * lit, x, y);
}
/** Banks of white cloud filling the gap between the worlds. */
function clouds(x, y) {
  const m = MEET - 4 + 0.000055 * (x - PEAK) ** 2, off = Math.abs(x - PEAK), band = Math.exp(-(((y - m) / (46 + 0.075 * off)) ** 2)) * smooth(70, 420, off);
  const puff = 1 - ridged(x * 0.0072 + 3, y * 0.0135, 2, 5), n = 0.55 * fbm(x * 0.0062, y * 0.013, 5, 5) + 0.45 * puff, up = 0.55 * fbm(x * 0.0062 - 0.03, (y - 9) * 0.013, 5, 5) + 0.45 * (1 - ridged(x * 0.0072 + 2.97, (y - 9) * 0.0135, 2, 5));
  return { cover: smooth(0.62, 0.42, n / (0.35 + band * 1.1)) * smooth(0.05, 0.3, band), light: 0.66 + (up - n) * 3.4 };
}
export function sky(x, y) {
  const gap = Math.abs(y - MEET) / 160, r = Math.hypot(x - PEAK, (y - MEET) * 1.3), glow = Math.exp(-r / 44) + 0.3 * Math.exp(-r / 96), { cover, light } = clouds(x, y);
  if (cover > bayer(x, y) * 0.92 + 0.04) return [pick(R.cloud, light + 0.3 * glow, x, y, 1.1), 0];
  if (glow * 1.1 - 0.06 > bayer(x, y)) return [pick(R.heat, 0.5 + glow * 0.6, x, y), 0];
  return [pick(R.sky, 0.16 + 0.62 * smooth(0, 1.5, 1.35 - gap) - 0.2 * glow, x, y), hash3(x, y, 5) > 0.9965 ? O.star.lo + Math.floor(hash3(x, y, 6) * 8) : 0];
}

/** One pixel of the lower world. The third value marks land (1) against sky (0). */
export function pixel(x, y) {
  const wx = view.x + x / view.z, wy = view.y + y / view.z, z = wy > 40 ? cast(wx, wy) : -1;
  if (z > 0) {
    const X = ((wx - CX) * z) / F, [c, o] = ground(X, z, x, y, wx, wy), haze = 0.62 * (1 - Math.exp(-Math.max(0, z - 260) / 1700)), low = smooth(34, 0, terrain(X, z)) * smooth(0.5, 0.72, fbm(X * 0.004, z * 0.003, 21, 3)) * smooth(420, 700, z);
    if (haze > bayer(x + 2, y + 1) * 1.1 && terrain(X, z) > 0) return [pick(R.cloud, 0.55 + 0.2 * hash3(x, y, 3), x, y), o, 1];
    return [c, low * 0.9 > bayer(x + 1, y) ? pickCycle(O.mist, x * 0.004 + y * 0.03, x, y) : o, 1];
  }
  if (y >= fuji(x)) return [mountain(x, y), 0, 1];
  return [...sky(x, y), 0];
}

/* ---------- what people built ---------- */
const box = (s, x0, y0, x1, y1, ramp, v) => s.poly([[x0, y0], [x1, y0], [x1, y1], [x0, y1]], ramp, v);
/** A swept roof: wide eaves, curling corners. */
function eaves(s, x, y, half, rise, ramp, u) {
  for (let i = -half; i <= half; i++) {
    const k = Math.abs(i) / half, top = y - rise * Math.pow(1 - k, 1.5), low = y - rise * 0.26 * Math.pow(k, 5);
    for (let j = top; j <= low; j++) s.dab(x + i, j, ramp, 0.62 - 0.34 * ((j - top) / (rise + 1)) - 0.16 * (i / half) - (Math.abs(fract(i / Math.max(2, u * 0.8)) - 0.5) > 0.36 ? 0.14 : 0));
    s.dab(x + i, low + 1, R.white, 0.55 - 0.2 * k);
  }
}
function castle(s, x, y, u) {
  // stone base, then four white storeys, each a little smaller
  s.poly([[x - 21 * u, y], [x - 15.5 * u, y - 13 * u], [x + 15.5 * u, y - 13 * u], [x + 21 * u, y]], R.rock, (px, py) => 0.5 + 0.3 * hash3((px / Math.max(2, u)) | 0, (py / Math.max(2, u * 0.7)) | 0, 3) - 0.1 * ((px - x) / (20 * u)));
  let top = y - 13 * u;
  [[14.5, 8, 18.5], [11.4, 7.4, 15], [8.4, 7, 11.6], [5.6, 6.6, 8.6]].forEach(([hw, high, roof], i) => {
    box(s, x - hw * u, top - high * u, x + hw * u, top, R.white, (px, py) => 0.9 - 0.3 * clamp((px - x) / (hw * u)) - (py < top - high * u + 1.6 * u ? 0.3 : 0));
    for (let k = -2; k <= 2; k++) if (Math.abs(k) * 4.4 < hw - 1) box(s, x + (k * 4.4 - 0.8) * u, top - high * u * 0.62, x + (k * 4.4 + 0.8) * u, top - high * u * 0.26, R.lamp, 0.4);
    top -= high * u;
    eaves(s, x, top + 1.2 * u, roof * u, (i === 3 ? 7 : 4.2) * u, R.tileBlue, u);
    if (i < 3) s.poly([[x - 4.6 * u, top + 0.6 * u], [x, top - 4.6 * u], [x + 4.6 * u, top + 0.6 * u]], i % 2 ? R.tileBlue : R.white, 0.72);
    top -= (i === 3 ? 0 : 1.6) * u;
  });
  for (const k of [-1, 1]) s.branch(x + k * 5 * u, top - 5.4 * u, 0.5 * u + 0.4, x + k * 5.8 * u, top - 8.4 * u, 0.4, R.gold, 1);
}
function pagoda(s, x, y, u) {
  box(s, x - 8 * u, y - 2 * u, x + 8 * u, y, R.rock, 0.7);
  let top = y - 2 * u;
  for (let i = 0; i < 5; i++) {
    const hw = (5.6 - i * 0.6) * u, high = 4.6 * u;
    box(s, x - hw, top - high, x + hw, top, R.red, (px) => (Math.abs(fract((px - x) / (2.6 * u)) - 0.5) < 0.2 ? 0.72 : 0.36));
    box(s, x - hw * 0.3, top - high * 0.7, x + hw * 0.3, top, R.lamp, 0.4);
    top -= high;
    eaves(s, x, top + u, (10.6 - i) * u, 3.6 * u, R.tileBlue, u);
    top -= 1.4 * u;
  }
  s.branch(x, top - 1.4 * u, 0.6 * u, x, top - 12 * u, 0.3 * u + 0.3, R.gold, 1);
}
function torii(s, x, y, u, reflect) {
  for (const k of [-1, 1]) {
    s.branch(x + k * 9.4 * u, y + 1, 1.35 * u, x + k * 8.4 * u, y - 21 * u, 1.15 * u, R.red, k + 2);
    box(s, x + (k * 9.4 - 2) * u, y - 2 * u, x + (k * 9.4 + 2) * u, y + 1, R.dark, 0.4);
  }
  s.poly([[x - 15.6 * u, y - 25.8 * u], [x, y - 24 * u], [x + 15.6 * u, y - 25.8 * u], [x + 14.6 * u, y - 22 * u], [x, y - 20.6 * u], [x - 14.6 * u, y - 22 * u]], R.red, (_, py) => (py < y - 23.6 * u ? 0.15 : 0.74));
  box(s, x - 11.4 * u, y - 17 * u, x + 11.4 * u, y - 14.6 * u, R.red, 0.62);
  box(s, x - 1.2 * u, y - 21 * u, x + 1.2 * u, y - 16.6 * u, R.gold, 0.6);
  for (let j = 1; j < reflect; j++) if (j % 3) for (const k of [-1, 1]) for (let i = -1.2 * u; i <= 1.2 * u; i++) s.dab(x + k * 9.2 * u + i + 1.6 * Math.sin(j * 0.8), y + j, R.red, 0.5);
}
/** A small house: one of many. */
function house(s, x, y, u, kind, w, seed) {
  const hw = w * u, wall = 3.2 * u, rise = (kind === 2 ? 5.4 : 3.6) * u, roof = [R.tileRed, R.tileBlue, R.thatch][kind], top = y - wall - rise;
  if (u < 1.1) { box(s, x - hw, y - wall, x + hw, y, R.white, 0.85); s.poly([[x - hw - 1, y - wall + 1], [x - hw * 0.6, top], [x + hw * 0.6, top], [x + hw + 1, y - wall + 1]], roof, 0.6); return; }
  s.poly([[x + hw, y - wall], [x + hw * 1.36, y - wall - 0.2 * u], [x + hw * 1.36, y - 0.5 * u], [x + hw, y]], R.white, 0.4);
  box(s, x - hw, y - wall, x + hw, y, R.white, (px, py) => (Math.abs(fract((px - x) / (2.3 * u)) - 0.5) > 0.45 ? 0.3 : 0.92) - (py < y - wall + 0.9 * u ? 0.28 : 0));
  s.poly([[x - hw - 1.3 * u, y - wall + 0.6 * u], [x - hw * 0.72, top], [x + hw * 0.8, top], [x + hw + 0.6 * u, y - wall + 0.6 * u]], roof, (px, py) => 0.7 + 0.16 * hash3((px / 2) | 0, py | 0, seed) - (fract((py - top) / Math.max(2, 0.66 * u)) < 0.3 ? 0.2 : 0));
  s.poly([[x + hw * 0.8, top], [x + hw * 1.36 + 0.8 * u, y - wall + 0.3 * u], [x + hw + 0.6 * u, y - wall + 0.6 * u]], roof, 0.3);
  s.poly([[x - hw * 0.76, top - 0.4 * u], [x + hw * 0.84, top - 0.4 * u], [x + hw * 0.8, top + 0.4 * u], [x - hw * 0.72, top + 0.4 * u]], R.white, 0.95);
  for (const k of [-0.5, 0.45]) box(s, x + hw * k - 0.8 * u, y - wall * 0.68, x + hw * k + 0.8 * u, y - wall * 0.2, R.lamp, 0.4);
}

const TRACK = { z: 540, h: 33, x0: -470, x1: 520 };
/** Fills the valley, far things first. */
export function settle(s) {
  const wide = view.z === 1, far = view.z < 4; // far-off things are not in every view
  const things = [], add = (z, f) => things.push([z, f]);
  const place = (X, z, f, h = terrain(X, z)) => { const [x, y, u] = project(X, h, z); if (x > -14 * u && x < W + 14 * u && y > -9 * u && y < H + 30 * u && seen(X, h + 5, z)) add(z, () => f(x, y, u)); };
  const crown = (X, z, r, ramp, seed, tone = 0.55) => place(X, z, (x, y, u) => {
    const pr = r * u;
    if (pr > 3) s.branch(x, y, pr * 0.13, x, y - pr * 0.8, pr * 0.08, R.bark, seed);
    s.crown(x, y - pr * 1.25, pr, pr * 0.86, ramp, seed, { size: Math.max(1, Math.min(view.z > 1 ? 9 : 4, pr * 0.1)), tone, density: 1.5, gaps: 0.05 });
  });
  // towns: many small roofs, tight together, trees between them
  const town = (X, z, n, wide, seed) => { for (let i = 0; i < n; i++) { const a = hash1(seed + i * 3) * 6.283, q = Math.sqrt(hash1(seed + i * 3 + 1)), hx = X + Math.cos(a) * q * wide, hz = z + Math.sin(a) * q * wide * 0.8; if (lake(hx, hz) || Math.abs(hx - river(hz)) < rwide(hz) + 7) continue; if (i % 4 === 3) crown(hx, hz, 4 + 2 * hash1(i + seed), i % 8 === 3 ? R.bloom : R.wood, seed + i); else place(hx, hz, (x, y, u) => house(s, x, y, u, i % 5 === 0 ? 2 : i % 3 === 0 ? 1 : 0, 3.6 + 2.2 * hash1(seed + i * 3 + 2), i)); } };
  town(-128, 268, 13, 34, 100); town(104, 300, 16, 40, 200); town(-150, 430, 22, 52, 300); town(190, 610, 26, 80, 400); town(-190, 760, 40, 110, 500); town(60, 700, 26, 80, 600); town(330, 800, 40, 130, 700); town(-420, 860, 40, 120, 800); town(240, 370, 14, 36, 900); town(-60, 560, 18, 46, 1000);
  for (let i = 0; wide && i < 90; i++) { const X = (hash1(i + 60) - 0.5) * 3000, z = FAR + 40 + 260 * hash1(i + 160); place(X, z, (x, y) => { box(s, x - 1, y - 3, x + 2, y, R.white, 0.95); s.dab(x, y - 4, R.tileRed, 0.6); s.dab(x + 1, y - 4, R.tileRed, 0.6); }); }
  // cherry trees all along the river, and loose woods
  for (let z = 150; z < 880; z += 9 + z * 0.012) for (const k of [-1, 1]) { const j = hash3(z | 0, k, 1); if (j > 0.24) crown(river(z) + k * (rwide(z) + 7 + 7 * j), z + 5 * j, 4.4 + 2.6 * j, R.bloom, (z | 0) + k, 0.62); }
  for (let i = 0; i < 210; i++) { const z = 170 + 620 * Math.pow(hash1(i + 2000), 1.3), X = (hash1(i + 2300) - 0.5) * z * 1.6; if (!lake(X, z) && Math.abs(X - river(z)) > rwide(z) + 16) crown(X, z, 3.4 + 3.4 * hash1(i + 2600), i % 6 === 0 ? R.bloom : R.wood, i + 4000, 0.5); }
  // the near woods, tree by tree
  for (let i = 0; i < 1500; i++) { const z = 88 + 190 * Math.pow(hash1(i + 7000), 0.8), X = (hash1(i + 8600) - 0.5) * z * 1.75; if (fbm(X * 0.011, z * 0.011, 14, 4) > 0.6 && Math.abs(X - river(z)) > rwide(z) + 9 && terrain(X, z) < 60) crown(X, z, 2.6 + 1.6 * hash1(i + 9100), i % 23 === 0 ? R.bloom : R.wood, i + 6000, 0.5); }
  // nearer than we ever stand: only the world above shows this much of itself, once it is over our heads
  if (view.near < 84) {
    const free = (X, z, tall) => Math.abs(X - river(z)) > rwide(z) + 6 && project(X, terrain(X, z), z)[1] - tall * (F / z) > 8;
    for (let i = 0; i < 1500; i++) { const z = 40 + 62 * Math.pow(hash1(i + 17000), 0.7), X = (hash1(i + 18600) - 0.5) * z * 1.8, wood = fbm(X * 0.011, z * 0.011, 14, 4) > 0.56, r = 2.2 + 1.8 * hash1(i + 19100); if ((wood || i % 9 === 0) && free(X, z, r * 2.2)) crown(X, z, r, i % (wood ? 17 : 2) === 0 ? R.bloom : R.wood, i + 16000, 0.5); }
    for (let z = 44; z < 104; z += 3.4) for (const k of [-1, 1]) { const j = hash3(z | 0, k, 21), X = river(z) + k * (rwide(z) + 5 + 5 * j); if (free(X, z, 8)) crown(X, z, 2.4 + 1.4 * j, R.bloom, (z | 0) + k + 40, 0.62); }
    for (let i = 0; i < 60; i++) { const z = 48 + 50 * hash1(i + 21000), X = (hash1(i + 21600) - 0.5) * z * 1.8; if (terrain(X, z) < 14 && Math.abs(X - river(z)) > rwide(z) + 12 && free(X, z, 9)) place(X, z, (x, y, u) => house(s, x, y, u, i % 3, 3.2 + 1.6 * hash1(i + 22000), i)); }
  }
  const [cx, cz, ch] = MOUNDS.castle, [px, pz, ph] = MOUNDS.pagoda;
  add(cz, () => { const [x, y, u] = project(cx, ch, cz); castle(s, x, y + 2 * u, u * 1.62); });
  for (let i = 0; i < 26; i++) { const a = (i / 26) * 6.283; crown(cx + Math.cos(a) * 44, cz + Math.sin(a) * 30 - 8, 6 + 3 * hash1(i), i % 3 ? R.wood : R.bloom, 5000 + i); }
  add(pz, () => { const [x, y, u] = project(px, ph, pz); pagoda(s, x, y + u, u * 1.15); });
  for (let i = 0; i < 16; i++) { const a = (i / 16) * 6.283; crown(px + Math.cos(a) * 24, pz + Math.sin(a) * 18, 5 + 2 * hash1(i + 9), i % 2 ? R.bloom : R.wood, 5100 + i); }
  add(1080, () => { const [x, y, u] = project(-150, 0, 1080); torii(s, x, y, u * 2.3, 14); });
  // white sails
  for (let i = 0; wide && i < 26; i++) { const z = 960 + 1300 * hash1(i + 71), X = (hash1(i + 171) - 0.5) * 1500 - 60; if (lake(X, z)) add(z, () => { const [x, y, u] = project(X, 0, z), k = u * 13; s.poly([[x, y - k * 1.7], [x + k * 0.72, y - 1], [x, y - 1]], R.white, 1); s.poly([[x - 1, y - k * 1.4], [x - k * 0.5, y - 1], [x - 1, y - 1]], R.white, 0.75); box(s, x - k * 0.5, y - 1, x + k * 0.6, y, R.oak, 0.4); }); }
  // the viaduct: white arches from hill to hill
  if (far) add(TRACK.z, () => {
    const u = F / TRACK.z, k = view.z, x0 = (CX + TRACK.x0 * u - view.x) * k, x1 = (CX + TRACK.x1 * u - view.x) * k;
    for (let sx = Math.max(0, Math.floor(x0)); sx <= Math.min(W, x1); sx++) {
      const x = view.x + sx / k, X = (x - CX) / u, deck = HZ + bend(x) + (50 - TRACK.h) * u, base = HZ + bend(x) + (50 - terrain(X, TRACK.z)) * u;
      if (base < deck) continue;
      const bay = fract(X / 30) - 0.5, span = Math.abs(bay) * 30, arch = deck + 3.4 * u + (13.4 * u) * (1 - Math.sqrt(Math.max(0, 1 - (span / 12.4) ** 2)));
      for (let y = deck; y <= base + 1; y += 1 / k) if (span > 12.4 || y < arch) s.dab(sx, (y - view.y) * k, R.white, y < deck + 1.2 * u ? 1 : 0.86 - 0.3 * smooth(11, 15, span) * (bay > 0 ? 1 : 0) - (y > arch - 1.4 && span < 12.4 ? 0.3 : 0));
      s.dab(sx, (deck - 1 - view.y) * k, R.white, 0.5);
    }
  });
  // mist lying in the low ground, layer behind layer
  if (wide) for (const [z, dy, t] of [[880, 6, 10], [640, 4, 11], [440, 8, 13]]) add(z, () => { const yy = HZ + (50 * F) / z + dy; for (let x = 0; x < W; x++) for (let j = -t; j <= t; j++) { const f = fbm(x * 0.006 + z, j * 0.05, z, 4); if (smooth(0.46, 0.72, f) * (1 - Math.abs(j) / t) * 0.8 > bayer(x, j + 40)) s.glaze(x, yy + bend(x) + j, O.mist.lo + ((Math.floor(x * 0.05 + f * 30) % 14) + 14) % 14); } });
  // people on the lanes, the smallest things here
  for (let i = 0; far && i < 70; i++) { const z = 150 + 330 * hash1(i + 900), X = river(z) + (hash1(i + 950) > 0.5 ? 1 : -1) * (rwide(z) + 3 + 3 * hash1(i + 990)); place(X, z, (x, y, u) => { const h = Math.max(2, 1.9 * u); for (let j = 0; j < h; j++) for (let q = 0; q < view.z; q++) s.dab(x + q, y - j, j > h * 0.66 ? R.dark : [R.red, R.white, R.tileBlue][i % 3], 0.6); }); }
  things.sort((a, b) => b[0] - a[0]).forEach(([z, f], i) => { s.begin?.(z, i); f(); });
}

/* ---------- the other world: this one, upside down ---------- */
const CURVE = 0.00011;
export const mirrorRow = (x, y) => Math.round(2 * MEET - y + CURVE * (x - PEAK) ** 2);
/** Hangs a mirrored copy of the land above. It stays perfectly still. */
export function hang(land, base, over, region) {
  for (let y = 0; y < MEET + 60; y++) for (let x = 0; x < W; x++) {
    const from = mirrorRow(x, y), k = y * W + x;
    if (from < 0 || from >= H || !land.map[from * W + x]) continue;
    base[k] = land.base[from * W + x]; region[k] = 2; over[k] = 0;
  }
}
/** Light and its rings where they meet, and what falls from one world into the other. */
export function collide(base, over, region) {
  const free = (x, y) => x >= 0 && x < W && y >= 0 && y < H;
  for (let y = MEET - 250; y < MEET + 210; y++) for (let x = PEAK - 440; x < PEAK + 440; x++) {
    if (!free(x, y)) continue;
    const r = Math.hypot(x - PEAK, (y - MEET) * 1.55), k = y * W + x, strong = r < 170;
    if (r < 13 || r > 430) continue;
    const phase = -Math.log(r) * 1.7, band = fract(phase);
    if (band > 0.4 || (r > 170 && smooth(430, 150, r) < bayer(x, y))) continue;
    if (!strong && region[k] === 2) continue;
    over[k] = (strong ? O.ring : O.ringSoft).lo + Math.floor(fract(phase) * 16 + Math.floor(phase) * 5 + 160) % 16;
  }
  for (let y = -50; y <= 50; y++) for (let x = -76; x <= 76; x++) { const q = Math.hypot(x, y * 1.5) / 72, k = (MEET + y) * W + PEAK + x; if (1.2 - q * 1.2 > bayer(x + 96, y + 96)) { base[k] = pick(R.heat, 1.12 - q * 0.95, x + 96, y + 96); if (q < 0.5) over[k] = 0; region[k] = 0; } }
  // rivers of the world above, pouring into the lake below
  for (const [cx, w, land] of [[418, 9, 474], [884, 13, 470], [1010, 6, 476], [300, 5, 486]]) {
    let top = 0;
    for (let y = MEET; y > 0; y--) if (region[y * W + cx] === 2) { top = y; break; }
    for (let y = top - 3; y < land; y++) { const k = (y - top) / (land - top), wide = w * (0.7 + 0.9 * k); for (let i = -wide; i <= wide; i++) { const x = Math.round(cx + i + 2.4 * Math.sin(y * 0.03 + cx)); if (1.05 - Math.abs(i / wide) * 0.8 - 0.25 * k > bayer(x, y)) over[y * W + x] = O.pour.lo + ((Math.floor(-y * 0.42 + 6 * hash3(x, 1, 1) + 600) * 1) % 12 + 12) % 12; } }
    for (let j = -9; j < 7; j++) for (let i = -w * 5; i <= w * 5; i++) { const q = Math.hypot(i / (w * 5), j / 9); if (q < 1 && (1 - q) * 1.2 > bayer(cx + i | 0, land + j + 9)) over[(land + j) * W + Math.round(cx + i)] = O.mist.lo + (((i | 0) + 70) % 14); }
  }
}
/** The whole view without the near hill, ready to stand behind things. */
export function backdrop(base, over, region, split) {
  const land = { base: Uint8Array.from(base), over: Uint8Array.from(over), map: Uint8Array.from(region) }, s = new Sheet(W, H, land.base, land.over, land.map);
  s.tag = 1;
  split?.(s);
  settle(s);
  for (let k = 0; k < W * H; k++) if (land.map[k]) { base[k] = land.base[k]; over[k] = land.over[k]; }
  region.fill(0);
  const clear = { b: Uint8Array.from(base), o: Uint8Array.from(over) };
  hang(land, base, over, region);
  // our own mountain and hills stand in front of the world above
  for (let y = MEET - 2; y < H; y++) for (let x = 0; x < W; x++) { const k = y * W + x; if (land.map[k]) { base[k] = clear.b[k]; over[k] = clear.o[k]; region[k] = 0; } }
  collide(base, over, region);
  return land;
}
