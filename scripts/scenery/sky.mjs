// Islands in the sky. A city on a floating mountain, its rivers falling into the clouds,
// and the table on the edge of the next island over.
import { FREE, R, W, clamp, mix, smooth, fract, hash1, hash3, noise3, fbm, ridged, bayer, pick, mixRgb, hex, dye, pulse, ground as land, shade, lights, cat, dog, beasts, overPalette as V, finer } from "./kit.mjs";

/* ---------- colours ---------- */
const SKY = dye(FREE.air, {
  dawn: ["#5868c0", "#9c8cd4", "#f0a8b8", "#ffcca4", "#ffeed0"], day: ["#1c64d0", "#3c94ec", "#80c8fa", "#c8ecfe", "#ffffff"],
  dusk: ["#3c2c8c", "#8c44a4", "#f06888", "#ffac74", "#ffeab0"], night: ["#081244", "#142c7c", "#2c54ac", "#5c84d0", "#a4c4f0"],
}, (c, time, w) => (w === "rain" ? mixRgb(c, hex("#9cb8bc"), 0.5) : c));
const CLOUD = dye(FREE.e, {
  dawn: ["#8474b8", "#d49cc4", "#ffd0c4", "#fff4e4", "#ffffff"], day: ["#7ca4dc", "#b4d0f0", "#e4f0fc", "#ffffff", "#ffffff"],
  dusk: ["#6c3c8c", "#c8608c", "#ffa48c", "#ffe0b4", "#fffaec"], night: ["#1c2c70", "#3c58a4", "#7494d0", "#b4ccf0", "#e4f0ff"],
}, (c, _, w) => (w === "rain" ? mixRgb(c, hex("#8ca4ac"), 0.36) : c));
const ROCK = dye(FREE.stone, ["#3c2c4c", "#745870", "#ac8c90", "#dcc4b4", "#fff0dc"]);
const GRASS = dye(FREE.b, ["#1c5c38", "#48a03c", "#98d44c", "#e4f890"]);
const FAR = dye(FREE.c, ["#3c7c78", "#78bc84", "#c0e89c", "#f4ffd0"]);
const ROOF = dye(FREE.d, ["#1c4c84", "#3c8cc4", "#8cd0ec", "#e4f8ff"]);
const BLOOM = dye(FREE.a, ["#9c4c84", "#e480ac", "#ffb8cc", "#ffe8ec", "#ffffff"]);
const LAMP = dye(FREE.glow, { dawn: ["#7c6474", "#ffdc94", "#ffecb8"], day: ["#5c7894", "#7c98ac", "#a4bccc"], dusk: ["#a45c44", "#ffc868", "#fff0b8"], night: ["#c88434", "#ffd068", "#fff4c0"] }, null);
const L = {
  fall: V.ramp(14, (time, _, i, w) => [...mixRgb(hex({ dawn: "#ffe4ec", day: "#e4f8ff", dusk: "#ffd8d0", night: "#a4c8f4" }[time]), [255, 255, 255], pulse(i, 14, 1)), (w === "rain" ? 0.95 : 0.88) * (0.45 + 0.55 * pulse(i, 14, 1.3))], 12),
  mist: V.ramp(14, (time, _, i) => [...hex({ dawn: "#fff0ec", day: "#ffffff", dusk: "#ffe4d4", night: "#b4ccf0" }[time]), 0.3 + 0.36 * pulse(i, 14, 1)], 1.4),
  bow: V.ramp(6, (time, _, i, w) => [...hex(["#ff5c6c", "#ffa850", "#ffe860", "#74e084", "#60b0ff", "#a87cf0"][i]), { dawn: 0.26, day: 0.34, dusk: 0.2, night: 0 }[time] * (w === "rain" ? 1.5 : 1)]),
  star: V.ramp(8, (time, _, i, w) => [255, 255, 255, w === "rain" ? 0 : { dawn: 0.2, day: 0, dusk: 0.3, night: 1 }[time] * [1, 0.8, 0.5, 0.3, 0.45, 0.7, 1, 0.6][i]], 2),
};
const SOL = [1050, 176];

/* ---------- air ---------- */
/** One bank of cloud, piled up from round puffs, the nearest in front. Null where there is none. */
function bank(x, y, base, tall, grow, seed) {
  const g = grow * 0.3, rise = (u) => base - tall * (0.24 + 1.1 * smooth(0.3, 0.72, fbm(u / grow * 0.62 + seed, seed, 1, 3))), cx = Math.floor(x / g), cy = Math.floor(y / g);
  let best = null, order = -1e9;
  for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) {
    const k = hash3(cx + i, cy + j, seed), px = (cx + i + 0.5 + 0.8 * (k - 0.5)) * g, py = (cy + j + 0.5 + 0.8 * (hash3(cx + i, cy + j, seed + 1) - 0.5)) * g, r = g * (0.72 + 0.72 * hash3(cx + i, cy + j, seed + 2)), top = rise(px);
    if (py < top) continue;
    // puffs shrink towards the crown of the cloud
    const size = r * (0.42 + 0.58 * smooth(0, g * 2.2, py - top)), u = (x - px) / size, v = (y - py) / size, q = u * u + v * v;
    if (q < 1 && py + 0.3 * size > order) { order = py + 0.3 * size; best = [u, v, Math.sqrt(1 - q), y - top]; }
  }
  return best;
}
export function field(wx, wy, x, y) {
  const sx = wx - SOL[0], sy = wy - SOL[1], sr = Math.hypot(sx, sy);
  // the sea of cloud, bank before bank
  for (const [base, tall, grow, seed, pale] of [[880, 190, 330, 31, 0], [800, 200, 270, 23, 0.12], [720, 190, 210, 17, 0.24], [650, 150, 150, 11, 0.38], [606, 100, 100, 7, 0.52]]) {
    const wisp = fbm(wx * 0.05 + seed, wy * 0.05, seed, 3 + finer()) - 0.5, hit = bank(wx + 9 * wisp, wy + 12 * wisp, base, tall, grow, seed);
    if (hit) { const [u, v, n, deep] = hit, lit = 0.5 + 0.34 * u - 0.42 * v + 0.12 * n - deep / 520 + 0.34 * wisp; return [pick(CLOUD, clamp(mix(lit, 0.84, pale * 0.8) + 0.12 * Math.exp(-sr / 420), 0.1, 1), x, y), 0]; }
  }
  const glow = sr < 46 ? 1 : 0.62 * Math.exp(-(sr - 46) / 70) + 0.3 * Math.exp(-(sr - 46) / 260), high = fbm(wx * 0.0045 + 3, wy * 0.016, 4, 5 + finer()), streak = smooth(0.52, 0.72, high) * smooth(20, 160, wy + 60) * 0.55;
  const k = hash3(Math.floor(wx), Math.floor(wy), 5);
  if (sr < 46) return [pick(CLOUD, 1, x, y), 0];
  return [pick(SKY, clamp(0.06 + 0.78 * smooth(-60, 640, wy) + 0.5 * glow + 0.4 * streak), x, y), k > 0.9965 && wy < 480 ? L.star.lo + Math.floor(k * 9999) % 8 : 0];
}

/* ---------- islands ---------- */
/** Water leaving an edge and turning to mist long before it lands anywhere. */
function falls(b, x, y, w, h, seed = 1) {
  b.glaze(x - w * 3, y - 4, x + w * 3, y + h + 30, (u, v, X, Y) => { const t = (v - y) / h, half = w * (0.8 + 0.5 * t + 0.16 * Math.sin(v * 0.06 + seed)), q = (u - x - 3 * Math.sin(v * 0.02 + seed)) / half, g = bayer(X, Y); if (t > 1.05) return null; const thin = smooth(1.05, 0.45, t); return Math.abs(q) < 1 && thin * (1.15 - 0.5 * q * q) * (0.7 + 0.6 * noise3(u * 0.5, v * 0.02, seed)) > g ? L.fall.lo + ((Math.floor(-v * 0.32 + 7 * hash3(Math.floor(u * 1.3), seed, 1)) % 14) + 14) % 14 : null; });
  b.glaze(x - w * 7, y + h * 0.72, x + w * 7, y + h * 1.18, (u, v, X, Y) => { const q = Math.hypot((u - x) / (w * 7), (v - y - h * 0.96) / (h * 0.22)); return q < 1 && (1 - q) * 0.55 * (0.2 + fbm(u * 0.04, v * 0.05, seed, 3)) > bayer(X, Y) ? L.mist.lo + ((Math.floor(u * 0.12) % 14) + 14) % 14 : null; });
}
/** A piece of land with nothing under it. Returns the height of its ground at any x. */
function island(b, x, y, w, deep, seed, { pale = 0, hill = 0.08, grass = GRASS } = {}) {
  const top = (a) => { const u = (a - x) / w; return y - w * hill * (1 - u * u) - 5 * (noise3(a * 0.03, seed, 1) - 0.5) * (w / 200); };
  b.fill(x - w - 4, y - w * hill - 12, x + w + 4, y + deep * 1.3, (a, c) => {
    const u = (a - x) / w, t0 = top(a);
    if (Math.abs(u) > 1 || c < t0) return null;
    const spike = ridged(a * (4.4 / w) + seed, 2, 3, 3), low = y + deep * Math.pow(1 - Math.abs(u) ** 1.25, 1.15) * (0.4 + 0.86 * spike * spike) + 7 * (1 - Math.abs(u));
    if (c > low) return null;
    const run = c - t0, lip = (7 + 9 * noise3(a * 0.07, seed, 4)) * Math.min(1.6, w / 260 + 0.4);
    if (run < lip) return [grass, (0.8 - 0.5 * run / lip + 0.24 * (noise3(a * 0.3, c * 0.3, seed) - 0.5)) * (1 - 0.1 * pale) + 0.12 * pale];
    const crag = ridged(a * 0.021 + seed, c * 0.007, 5, 4 + finer()), layer = Math.sin(c * 0.11 + 3 * noise3(a * 0.02, c * 0.02, seed)) * 0.05, split = ridged(a * 0.05 + seed, c * 0.016, 9, 3 + finer()), v = 0.6 - 0.32 * u + 0.6 * (crag - 0.62) + layer - 0.3 * (run / (deep + 1)) - (split > 0.86 ? 0.2 : 0) + 0.14 * (noise3(a * 0.14, c * 0.1, seed) - 0.5);
    return [ROCK, mix(v, 0.8, pale)];
  });
  // roots and vines trailing from the edge
  for (let i = 0; i < w / 14; i++) { const a = x - w * 0.9 + w * 1.8 * hash1(seed * 50 + i), l = (10 + 38 * hash1(seed * 50 + i + 400)) * Math.min(1.5, w / 200), t0 = top(a) + 6; b.fill(a - 4, t0, a + 4, t0 + l, (p, c) => (Math.abs(p - a - 2 * Math.sin(c * 0.14 + i)) < 0.9 ? [grass, 0.36 + 0.3 * pale + 0.2 * hash3(c | 0, i, 3)] : null)); }
  return top;
}
const wood = (b, top, x0, x1, n, size, seed, pale = 0) => { for (let i = 0; i < n; i++) { const x = mix(x0, x1, hash1(seed + i)), r = size * (0.6 + 0.8 * hash1(seed + i + 90)), y = top(x) + 2; b.branch(x, y, r * 0.13, x, y - r * 0.9, r * 0.09, R.oak, i); b.crown(x, y - r * 1.3, r, r * 0.86, i % 4 === 0 ? BLOOM : pale > 0.3 ? FAR : i % 2 ? R.wood : GRASS, seed + i, { size: Math.max(1.4, r * 0.12), tone: 0.52 + 0.16 * pale, density: 1.5, gaps: 0.06 }); } };
/** A round white tower with a pointed blue roof. */
function tower(b, x, y, w, h, tip, i, ramp = ROOF) {
  b.fill(x - w * 1.5, y - h - tip, x + w * 1.5, y + 3, (a, c) => {
    const u = (a - x) / w, up = y - c;
    if (up > h) { const t = (up - h) / tip; return Math.abs(u) < 1.32 * (1 - t) * (1 + 0.16 * Math.sin(t * 3.1)) ? [ramp, 0.7 - 0.4 * (u / (1.35 * (1 - t) + 0.05)) + 0.14 * t] : null; }
    if (Math.abs(u) > (up > h - 3 ? 1.16 : 1)) return null;
    const row = fract(up / 11), col = fract((Math.asin(clamp(u, -1, 1)) / 1.57 + 1) * Math.max(1.5, w / 5)), win = up > 5 && up < h - 5 && row > 0.3 && row < 0.72 && col > 0.34 && col < 0.66 && hash3(Math.floor(up / 11), Math.floor((u + 1) * 4), i) > 0.3;
    return win ? [LAMP, 0.7] : [R.white, 0.72 - 0.36 * u - (up > h - 3 ? 0.16 : 0) - 0.05 * hash3(a | 0, c | 0, 2)];
  });
}
export function behind(b) {
  // a rainbow standing in the spray
  b.glaze(0, 60, 1100, 700, (x, y, X, Y) => { const q = Math.hypot(x - 560, (y - 640) * 0.98), i = Math.floor((512 - q) / 6.5); return i >= 0 && i < 6 && bayer(X, Y) < 0.95 ? L.bow.lo + i : null; });
  // small ones, a long way off
  for (const [x, y, w, d, s] of [[1352, 292, 74, 78, 61], [1216, 398, 46, 54, 67], [160, 150, 62, 60, 71], [1476, 156, 40, 40, 77], [842, 96, 44, 46, 83], [64, 452, 84, 96, 88]]) { const t = island(b, x, y, w, d, s, { pale: 0.5, grass: FAR }); wood(b, t, x - w * 0.7, x + w * 0.7, 9, w * 0.13, s * 7, 0.5); falls(b, x + w * 0.3, t(x + w * 0.3) + 4, w * 0.05, d * 2.6, s); if (s % 2) tower(b, x - w * 0.2, t(x - w * 0.2) + 2, w * 0.09, w * 0.42, w * 0.3, s); }
  // the great one: a mountain cut off at the roots
  const MX = 500, MY = 410, MW = 392, top = island(b, MX, MY, MW, 352, 5, { hill: 0.12 });
  for (const [x, w, h, s] of [[330, 11, 420, 3], [520, 17, 470, 5], [690, 9, 360, 7], [214, 7, 300, 9]]) falls(b, x, top(x) + 6, w, h, s);
  // terraces climbing to the palace
  const steps = [[0, 330, 0], [6, 262, 54], [12, 198, 104], [18, 138, 150], [22, 84, 192]], floor = (i) => { const [dx, , up] = steps[i]; return [MX + dx, MY - 40 - up]; };
  steps.forEach(([, w], i) => {
    const [cx, cy] = floor(i);
    if (i) b.fill(cx - w - 6, cy - 14, cx + w + 6, cy + 66, (x, y) => { const u = (x - cx) / w, arc = Math.sqrt(Math.max(0, 1 - u * u)) * 11, c0 = cy + arc; if (Math.abs(u) > 1) return null; if (y > cy - arc && y < c0) return [GRASS, 0.74 + 0.16 * (noise3(x * 0.2, y * 0.4, i) - 0.5)]; const t = (y - c0) / 50; if (t < 0 || t > 1) return null; const bay = Math.abs(fract(x / 15) - 0.5); return t < 0.1 ? [R.white, 0.86 - 0.3 * u] : bay < 0.27 && t > 0.3 + bay * 0.8 ? [ROCK, 0.24 + 0.2 * (1 - t)] : [R.white, 0.62 - 0.32 * u - 0.16 * t + (bay > 0.47 ? 0.14 : 0)]; });
    const n = [26, 20, 15, 9, 0][i];
    for (let k = 0; k < n; k++) { const x = cx - w * 0.94 + w * 1.88 * ((k + 0.5 + 0.6 * (hash1(i * 40 + k) - 0.5)) / n), u = (x - cx) / w, y = (i ? cy + Math.sqrt(1 - u * u) * 9 : top(x) + 4); if (k % 4 === 1) { b.crown(x, y - 13, 12, 11, k % 8 === 1 ? BLOOM : R.wood, i * 30 + k, { size: 1.8, tone: 0.56, density: 1.6 }); continue; } tower(b, x, y, 5 + 5 * hash1(i * 40 + k + 9), 16 + 32 * hash1(i * 40 + k + 19) + i * 3, 15 + 15 * hash1(i * 40 + k + 29), i * 40 + k, k % 5 === 0 ? BLOOM : ROOF); }
  });
  const [px, py] = floor(4);
  for (const [dx, w, h, t] of [[-58, 11, 74, 44], [58, 11, 74, 44], [-34, 13, 110, 56], [34, 13, 110, 56], [0, 22, 128, 84]]) tower(b, px + dx, py + 8, w, h, t, dx + 90);
  b.fill(px - 64, py - 46, px + 64, py + 9, (x, y) => (Math.abs(x - px) < 12 && y > py - 24 + Math.abs(x - px) ? [LAMP, 0.8] : [R.white, 0.74 - 0.004 * (x - px) - (Math.abs(fract(x / 12) - 0.5) > 0.4 ? 0.12 : 0)]));
  for (const x of [px - 58, px + 58, px]) b.fill(x, py - (x === px ? 236 : 128), x + 24, py - (x === px ? 214 : 112), (a, c) => { const t = (a - x) / 24; return t < 0.07 ? [R.oak, 0.4] : Math.abs(c - (py - (x === px ? 225 : 120)) - 2.4 * Math.sin(t * 6)) < 8 * (1 - t * 0.5) ? [BLOOM, 0.4 + 0.2 * Math.sin(t * 6)] : null; });
  // a bridge of planks to the next island, and that island
  const near = island(b, 1000, 520, 128, 150, 13, { hill: 0.1 });
  wood(b, near, 890, 1110, 22, 17, 400); falls(b, 1050, near(1050) + 5, 8, 300, 15);
  tower(b, 962, near(962) + 4, 11, 52, 30, 5); tower(b, 988, near(988) + 4, 8, 34, 24, 8, BLOOM);
}

/* ---------- the edge we are on ---------- */
const front = (x) => 706 + 16 * smooth(900, 700, x) ** 2 * 3 + 6 * Math.sin(x * 0.011) + 5 * noise3(x * 0.03, 5, 5);
const EDGE = 716;
const under = (x) => front(x) + 24 + Math.pow(Math.max(0, x - EDGE), 1.04) * 1.05 + 46 * (ridged(x * 0.02, 1, 7, 3) - 0.3) * smooth(EDGE, EDGE + 60, x);
export function ground(b) {
  b.fill(EDGE, 690, 1100, 912, (x, y) => { const c = front(x) + 8; if (y < c || y > under(x)) return null; const crag = ridged(x * 0.024, y * 0.009, 5, 4 + finer()); return [ROCK, 0.6 + 0.5 * (crag - 0.62) - 0.0016 * (y - c) - 0.16 * smooth(EDGE, EDGE + 200, x)]; });
  land(b, (x) => (x < EDGE ? 1e9 : front(x)), (x, y, run, X, Y) => {
    if (x < 1100 && y > Math.min(under(x), front(x) + 26 + (x - EDGE) * 0.62 + 12 * noise3(x * 0.1, 3, 3))) return null;
    const n = fbm(x * 0.03, y * 0.08, 6, 4), path = Math.abs(y - (front(x) + 96 + 0.16 * (1300 - x) + 10 * Math.sin(x * 0.02))) < 11 + 0.02 * (x - 700) && x > 1240;
    return path ? [ROCK, 0.84 + 0.2 * (n - 0.5) - (hash3(x / 7 | 0, y / 4 | 0, 2) > 0.8 ? 0.12 : 0)] : [GRASS, 0.56 + 0.26 * smooth(40, 0, run) + 0.4 * (n - 0.45) + 0.08 * (hash3(X, Y, 2) - 0.5) - 0.1 * smooth(1240, 1536, x)];
  }, EDGE);
  shade(b, front, GRASS, 0.12);
  falls(b, 742, front(742) + 12, 7, 260, 21);
  // grass and flowers, nodding over the edge
  for (let i = 0; i < 2600; i++) {
    const x = EDGE + 4 + (W - EDGE) * hash1(i + 200), y = front(x) + 1 + 214 * hash1(i + 4200) ** 1.5;
    if (x < 1100 && y > front(x) + 20 + (x - EDGE) * 0.6) continue;
    const h = 3 + 7 * clamp((y - front(x)) / 130) + 4 * hash1(i), l = (hash1(i + 9) - 0.5) * 3;
    b.fill(x - 4, y - h, x + 4, y, (a, c) => { const t = (y - c) / h; return Math.abs(a - x - l * t * t) < Math.max(0.5, 0.55 * (1 - t)) ? [GRASS, 0.38 + 0.5 * t] : null; });
    if (i % 6 === 0) { const r = h > 8 ? 2.1 : 1.3; b.disc(x + l, y - h, r, r, (u, v) => { const q = Math.hypot(u, v); return q < 0.4 ? [R.gold, 0.6] : q < 0.78 + 0.22 * Math.cos(Math.atan2(v, u) * 5) ? [i % 18 === 0 ? R.gold : i % 12 === 0 ? BLOOM : R.white, 0.95 - 0.2 * q] : null; }); }
  }
}
/** The windmill behind the table. Its sails turn, so they are painted on their own. */
const MILL = [1438, 470];
export function landmark(b) {
  const [cx, hub] = MILL, foot = 800, topY = hub - 34;
  b.fill(cx - 90, topY - 60, cx + 90, foot + 8, (x, y) => {
    const t = (y - topY) / (foot - topY), half = 38 + 34 * clamp(t), u = (x - cx) / half;
    if (y < topY) { const q = Math.hypot((x - cx) / 44, (topY - y) / 50); return q < 1 ? [ROOF, 0.76 - 0.4 * ((x - cx) / 44) - 0.1 * q] : null; }
    if (Math.abs(u) > 1) return null;
    const brick = hash3(Math.floor(x / 11 + (Math.floor(y / 6) & 1) * 0.5), Math.floor(y / 6), 4) > 0.86 && Math.abs(u) < 0.9 ? 0.1 : 0, band = Math.abs(t - 0.03) < 0.02 || Math.abs(t - 0.62) < 0.012;
    const door = Math.abs(x - cx + 6) < 17 && y > foot - 58 && (y > foot - 42 || Math.hypot(x - cx + 6, y - foot + 42) < 17), win = [[0.3, 9], [0.5, 9]].some(([w, r]) => Math.hypot((x - cx + 5) / r, (y - (topY + w * (foot - topY))) / (r * 1.25)) < 1);
    return door ? [R.oak, 0.36 + (Math.abs(fract(x / 6) - 0.5) < 0.08 ? -0.2 : 0)] : win ? [LAMP, 0.85] : band ? [ROOF, 0.5 - 0.3 * u] : [R.white, 0.86 - 0.4 * u - brick - 0.06 * t];
  });
  for (let i = 0; i < 26; i++) { const x = 1330 + 206 * hash1(i + 40), y = 802 + 26 * hash1(i + 80); if (Math.abs(x - cx) < 40) continue; b.crown(x, y - 9, 14, 12, i % 3 ? GRASS : BLOOM, i + 40, { size: 2.4, tone: 0.56, density: 1.6 }); }
  b.branch(996, 806, 2, 996, 604, 1.4, R.oak, 3);
  lights(b, [[996, 606], [1110, 612], [1250, 592], [1386, 556]], 18);
}

/* ---------- company ---------- */
/** A horse that can leave the ground. */
function pegasus(b, x, y, k, flap, up, coat) {
  const wing = (dz, sh) => b.limbs([[-3, -19, 2.4, 4, -26 - 9 * flap, 2.2, R.white, dz, sh], ...[0, 1, 2, 3].map((i) => [2 + i * 0.6, -23 - 7 * flap, 1.9, 9 + i * 3.4, -31 - 13 * flap + i * (3.4 + 1.6 * flap), 1.4, R.white, dz + i * 0.2, sh - i * 0.03])], x, y - up, k);
  wing(-6, -0.12);
  b.at(x, y - up, k, (s, X, Y, K) => beasts.horse(s, R, X, Y, K, { coat, mane: BLOOM, tail: flap }));
  wing(6, 0.1);
}
/** Wool that forgot to come down. */
function sheep(b, x, y, k, { puff = 0, blink = 0 } = {}) {
  const w = [[-7, -8, 5.4], [0, -11, 6.2], [7, -9, 5.4], [3, -6, 5.6], [-4, -5, 5.2], [10, -6, 4]].map(([a, c, r]) => [a, c, r + puff, a, c, r + puff, R.white, 1]);
  b.limbs([[-6, -3, 1.3, -6.6, 3, 1, R.dark, -1], [5, -3, 1.3, 5.4, 3, 1, R.dark, -1], ...w, [-12, -9, 3.4, -14.4, -7.6, 2.6, R.dark, 6, 0.1], [-11, -12.4, 1, -8.6, -13.4, 0.8, R.dark, 7], [-9.6, -13, 2.6, -8, -13.4, 2.4, R.white, 6]], x, y, k);
  b.dot(x - 14 * k, y - 9.4 * k, 0.9 * k, R.white, blink ? 0.2 : 1);
}
const lamb = (x, y, k, n) => ({ name: `sheep-${n}`, kind: "sheep", id: 6, x, y, box: [22 * k, 22 * k, 20 * k, 6 * k], n: 5, play: { rest: [0, 0, 0, 4, 0, 0], enter: [1], loop: [2, 3, 2, 1], leave: [1], act: 7 }, drift: { x: 7, y: 6, secs: 12 + n * 3 }, draw: (b, i) => sheep(b, x, y, k, { puff: [0, 0.7, 1.5, 2.2, 0][i], blink: i === 4 }) });
const steed = (name, x, y, k, coat) => ({ name, kind: "horses", id: 4, x, y, box: [27 * k, 78 * k, 30 * k, 6], n: 7, play: { rest: [0, 0, 0, 0, 1, 0, 0], enter: [2], loop: [3, 4, 5, 6], leave: [2], act: 9 }, draw: (b, i) => pegasus(b, x, y, k, [0, 0.1, 0.5, 1, 0.1, -0.7, 0.2][i], [0, 0, 3, 9, 15, 14, 10][i] * k * 0.5, coat) });
/** A long airship with fins and a cabin. */
function airship(b, x, y, k, i) {
  b.limbs([[34, -9, 3, 46, -18, 2, ROOF, -4], [34, 9, 3, 46, 18, 2, ROOF, -4], [-30, 0, 12, 0, 0, 16, R.white], [0, 0, 16, 34, 0, 8, R.white], [34, 0, 8, 44, 0, 4, R.white], [34, 0, 3, 48, 0, 2.4, ROOF, 9]], x, y, k);
  b.fill(x - 44 * k, y - 17 * k, x + 46 * k, y + 17 * k, (a, c) => { const u = (a - x) / k, v = (c - y) / k, q = u < 0 ? 16 - ((u / 42) ** 2) * 12 : 16 - (u / 44) ** 1.4 * 12; return Math.abs(v) < q - 1 && (Math.abs(v / q) < 0.16 || Math.abs(Math.abs(v / q) - 0.72) < 0.06) ? [Math.abs(v / q) < 0.16 ? BLOOM : ROOF, 0.6 - 0.3 * (v / 16)] : null; });
  b.poly([[-16, 18], [14, 18], [10, 26], [-12, 26]].map(([a, c]) => [x + a * k, y + c * k]), R.oak, (_, c) => 0.72 - 0.04 * ((c - y) / k - 18));
  for (let j = 0; j < 4; j++) b.disc(x + (-9.5 + j * 6) * k, y + 21.4 * k, 1.7 * k, 1.7 * k, () => [LAMP, 0.9]);
  b.fill(x + 15 * k, y + 15 * k, x + 17 * k, y + 29 * k, (_, c) => (Math.abs((c - y) / k - 22) < [7, 4, 1.5, 4][i] ? [R.dark, 0.6] : null));
}
export const crew = [
  // the sails of the mill
  { name: "sails", x: MILL[0], y: MILL[1], box: [172, 172, 172, 172], n: 8, play: { rest: [0, 1, 2, 3, 4, 5, 6, 7], fps: 7 }, draw(b, i) {
    const [cx, cy] = MILL, a0 = (i / 8) * (Math.PI / 2);
    b.disc(cx, cy, 168, 168, (u, v) => { const x = u * 168, y = v * 168; for (let k = 0; k < 4; k++) { const a = a0 + k * Math.PI / 2 + 0.3, p = x * Math.cos(a) + y * Math.sin(a), q = y * Math.cos(a) - x * Math.sin(a); if (p < 0) continue; if (Math.abs(q) < 2.2) return [R.oak, 0.6]; if (p > 34 && p < 164 && q > 0 && q < 27) { const bar = Math.abs(fract(p / 13) - 0.5) > 0.43 || q > 24.6 || Math.abs(q - 13) < 0.9; return bar ? [R.oak, 0.5] : [R.white, 0.9 - 0.1 * (q / 27) - (k & 1 ? 0.08 : 0)]; } } return Math.hypot(x, y) < 9 ? [R.gold, 0.7 - 0.3 * (u + v) * 10] : null; });
  } },
  steed("horse-1", 938, 786, 1.9, R.white), steed("horse-2", 862, 776, 1.4, R.white),
  lamb(640, 706, 1.7, 1), lamb(566, 760, 2.1, 2), lamb(604, 640, 1.2, 3),
  dog(), cat(),
  { name: "airship", far: true, x: 100, y: 100, box: [84, 36, 90, 56], n: 4, play: { rest: [0, 1, 2, 3], fps: 9 }, cross: { from: W, to: 0, secs: 74, wait: 4 }, draw: (b, i) => airship(b, 100, 100, 1.8, i) },
  ...[[1130, 300, 20, 0, 41], [800, 214, 12, 1, 53], [300, 560, 16, 2, 37]].map(([x, y, r, c, secs], n) => ({ name: `balloon-${n}`, far: true, x, y, box: [r + 3, r + 3, r + 3, r * 2.2], n: 1, play: { rest: [0], fps: 1 }, drift: { x: 24, y: 8, secs }, draw(b) {
    const A = [BLOOM, R.gold, ROOF][c];
    b.fill(x - r, y - r, x + r, y + r * 1.36, (a, d) => { const v = d - y, hw = v < 0 ? Math.sqrt(Math.max(0, r * r - v * v)) : r * Math.cos((v / (r * 1.35)) * 1.36), u = (a - x) / (hw || 1); return Math.abs(u) > 1 ? null : [Math.floor((Math.asin(clamp(u, -1, 1)) / Math.PI + 0.5) * 7) % 2 ? A : R.white, 0.84 - 0.4 * u - 0.16 * (v / r)]; });
    for (const k of [-1, 1]) b.branch(x + k * r * 0.2, y + r * 1.35, 0.5, x + k * r * 0.16, y + r * 1.75, 0.5, R.oak, 1);
    b.fill(x - r * 0.19, y + r * 1.72, x + r * 0.19, y + r * 2.04, () => [R.oak, 0.5]);
  } })),
];
