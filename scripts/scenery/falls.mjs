// World 1: islands adrift over a sea of cloud, spilling rivers into the sky.
import {
  W, H, Palette, clamp, mix, smooth, fract, hash1, hash3, noise3, fbm, ridged, bayer, gradient, mixRgb, hex,
  pick, pickCycle, march, normal, norm, dot, softShadow, occlusion,
} from "./lib.mjs";

const FOV = 1.25, HORIZON = 0.42 * H;
const EYE = [0, 13, 0], SUN = norm([0.62, 0.5, -0.45]);

/* ---------- colours ---------- */
const FOG = { dawn: "#f3b7a8", day: "#b4dcf2", dusk: "#e8788c", night: "#2c4488" };
const SKY = {
  dawn: ["#ffe9bc", "#fcbaa0", "#c480ae", "#6560a8", "#333f88"],
  day: ["#dcf5fa", "#9adaf4", "#3c98e0", "#1c68c4", "#123e90"],
  dusk: ["#ffd67c", "#ff8f5c", "#e2508a", "#7a3596", "#2a1b60"],
  night: ["#40609f", "#263c82", "#15235c", "#0c1440", "#060a26"],
};
const ROCK = {
  dawn: ["#22183a", "#553150", "#a0605c", "#e2a27c", "#ffe0b4"],
  day: ["#24172e", "#633036", "#b05c3a", "#e89a58", "#ffe0a4"],
  dusk: ["#170d30", "#481c50", "#94384e", "#e4694a", "#ffc074"],
  night: ["#060920", "#0f193c", "#1e3160", "#36568e", "#7098cc"],
};
const LEAF = {
  dawn: ["#14202e", "#24463c", "#4a7448", "#90aa5c", "#e8dc90"],
  day: ["#08201e", "#12462c", "#2a7a34", "#6cb43c", "#d0ec70"],
  dusk: ["#100d2a", "#2a2244", "#5a403c", "#9c6c3c", "#f0b054"],
  night: ["#04081c", "#081a30", "#103448", "#1e5660", "#50988f"],
};
const CLOUD = {
  dawn: ["#6a5a90", "#a87ca0", "#e0a0a4", "#fccab0", "#fff2d6"],
  day: ["#4c82be", "#7cb0de", "#b0d6f0", "#dff1fa", "#ffffff"],
  dusk: ["#38226a", "#703a84", "#c0548a", "#fa8f78", "#ffd696"],
  night: ["#0a1234", "#16245a", "#2a4080", "#4666a6", "#8cb0de"],
};
const STONE = {
  dawn: ["#3c2f54", "#b08c94", "#ffeccc"], day: ["#4c4058", "#aca09a", "#fff4d8"],
  dusk: ["#321a4c", "#a8546a", "#ffc894"], night: ["#0a1030", "#24386c", "#7ca0d4"],
};
const ROOF = {
  dawn: ["#2c2c5c", "#6c6ca0", "#f0b8b4"], day: ["#124a60", "#2490a0", "#84ead8"],
  dusk: ["#241a58", "#74408c", "#f490a0"], night: ["#081034", "#1a2c64", "#4470b0"],
};
const PLANET = {
  dawn: ["#b888b0", "#eab0a8", "#ffd8b8", "#fff0d4"], day: ["#62aee6", "#8ecaf0", "#b8e0f6", "#e4f5fb"],
  dusk: ["#7a3490", "#d85c84", "#ff9c78", "#ffe0a0"], night: ["#131a4e", "#4a58a4", "#b0a0dc", "#fff0dc"],
};
const WATER = {
  dawn: ["#8a7cae", "#dcb8c6", "#fff8ec"], day: ["#4c9acc", "#b0e0f6", "#ffffff"],
  dusk: ["#74479a", "#ee94a0", "#fff2cc"], night: ["#1c3c80", "#4c84c6", "#d0f0ff"],
};
const STREAK = [0.85, 1, 0.75, 0.45, 0.6, 0.9, 0.5, 0.25, 0.45, 0.8, 1, 0.55, 0.3, 0.65];

const base = new Palette(), over = new Palette();
export const basePalette = base, overPalette = over;

const plain = (keys) => (time, t) => gradient(keys[time], t);
const fogged = (keys, f) => (time, t) => mixRgb(gradient(keys[time], t), hex(FOG[time]), f);
const water = (f) => (time, _, i) => mixRgb(gradient(WATER[time], STREAK[i % STREAK.length]), hex(FOG[time]), f);

const R = {
  sky: base.ramp(30, plain(SKY)),
  planet: base.ramp(16, plain(PLANET)),
  rock: base.ramp(16, plain(ROCK)),
  rockMid: base.ramp(12, fogged(ROCK, 0.38)),
  rockFar: base.ramp(9, fogged(ROCK, 0.66)),
  leaf: base.ramp(12, plain(LEAF)),
  leafMid: base.ramp(9, fogged(LEAF, 0.38)),
  leafFar: base.ramp(7, fogged(LEAF, 0.66)),
  cloud: base.ramp(18, plain(CLOUD)),
  stone: base.ramp(9, plain(STONE)),
  roof: base.ramp(7, plain(ROOF)),
  fall: base.ramp(14, water(0), 9),
  fallMid: base.ramp(14, water(0.36), 6),
  fallFar: base.ramp(14, water(0.6), 4),
  fallDeep: base.ramp(14, (time, _, i) => mixRgb(gradient(WATER[time], STREAK[i] * 0.72), gradient(SKY[time], 0.7), 0.3), 9),
  window: base.ramp(6, (time, _, i) => {
    const lit = { dawn: "#ffc878", day: "#5a4450", dusk: "#ffd060", night: "#ffcf5c" }[time];
    return mixRgb(hex(lit), hex("#ff8a30"), time === "day" ? 0 : [0, 0.1, 0.3, 0.15, 0, 0.2][i]);
  }, 1.5),
  near: base.ramp(12, (time, t) => mixRgb(gradient(ROCK[time], t * 0.8), hex("#0a0820"), 0.5)),
  nearLeaf: base.ramp(10, (time, t) => mixRgb(gradient(LEAF[time], t * 0.95), hex("#060818"), 0.3)),
  figure: base.ramp(4, (time, _, i) => {
    const night = time === "night" ? 0.55 : time === "day" ? 0 : 0.2;
    return mixRgb(hex(["#1a1428", "#d8402c", "#f0b890", "#f4e4c0"][i]), hex("#0c1440"), night);
  }),
};
const CROWS = { cycle: 120, steps: 80, speed: 8 };
const STAR = { dawn: 0.35, day: 0, dusk: 0.45, night: 1 };
const O = {
  none: over.ramp(1, () => [0, 0, 0, 0]),
  star: over.ramp(12, (time, _, i) => [...hex(i % 3 ? "#dfeaff" : "#fff0c8"), STAR[time] * [1, 0.9, 0.6, 0.3, 0.15, 0.3, 0.7, 1, 0.8, 0.5, 0.35, 0.8][i]], 2),
  mist: over.ramp(16, (time, _, i) => [...gradient(CLOUD[time], 0.86), 0.12 + 0.5 * (0.5 + 0.5 * Math.cos((i / 16) * Math.PI * 2))], 1.6),
  // Entry 0 shows a crow; the entries past CROWS.steps are the quiet between flocks.
  crow: over.ramp(CROWS.cycle, (time, _, i) => [...hex({ dawn: "#241a34", day: "#10141e", dusk: "#1c0c2c", night: "#0a1030" }[time]), i === 0 && time !== "night" ? 1 : 0], CROWS.speed),
  meteor: over.ramp(64, (time, _, i) => [...hex("#e4f4ff"), STAR[time] * (i > 56 ? (i - 56) / 7 : 0)], 14),
};

/* ---------- islands ---------- */
const rimNoise = (I, a, b) => I.R * (0.74 + 0.5 * noise3(a * 1.9 + I.s, b * 1.9, I.s * 3.1));
const ISLANDS = [
  { x: 10, y: 3, z: 64, R: 25, H: 37, s: 3, band: 0, falls: [[-13, 2.1], [1.5, 4.6], [15, 1.6]] },
  { x: -36, y: 17, z: 98, R: 18, H: 30, s: 8, band: 1, falls: [[3, 2.4], [-8, 1.2]] },
  { x: 58, y: 25, z: 128, R: 21, H: 30, s: 14, band: 1, falls: [[-6, 2.4]] },
  { x: -16, y: 35, z: 215, R: 23, H: 34, s: 21, band: 2, falls: [[4, 2.6]] },
  { x: 120, y: 5, z: 235, R: 27, H: 38, s: 27, band: 2, falls: [[-7, 3]] },
  { x: 41, y: -7, z: 60, R: 6, H: 12, s: 33, band: 0, falls: [] },
  { x: -23, y: -6, z: 72, R: 5, H: 10, s: 41, band: 0, falls: [] },
  { x: -15.5, y: 3.4, z: 19, R: 10, H: 24, s: 52, band: -1, falls: [] },
];
const canopy = (x, z, s) => {
  // rounded tree crowns packed on a jittered grid
  const g = 1.9, cx = Math.floor(x / g), cz = Math.floor(z / g);
  let best = 0;
  for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
    const a = cx + i, b = cz + j, h = hash3(a, b, s);
    if (h < 0.28) continue;
    const dx = (a + 0.2 + 0.6 * hash3(a, b, s + 1)) * g - x, dz = (b + 0.2 + 0.6 * hash3(a, b, s + 2)) * g - z;
    const rr = 1.0 + 0.6 * h, q = 1 - (dx * dx + dz * dz) / (rr * rr);
    if (q > 0) best = Math.max(best, Math.sqrt(q) * (1.1 + 1.5 * h));
  }
  return best;
};
const onRiver = (I, lx, lz) => I.falls.some(([fx, fw]) => lz < 2 && Math.abs(lx - fx - 1.4 * Math.sin(lz * 0.35)) < fw * 0.9);
function islandTop(I, lx, lz) {
  const n = fbm(lx * 0.09 + I.s, lz * 0.09, 2, 3);
  let h = (n - 0.45) * I.R * 0.22;
  if (I.band >= 0) {
    const river = I.falls.length ? Math.min(...I.falls.map(([fx, fw]) => (lz < 2 ? Math.abs(lx - fx - 1.4 * Math.sin(lz * 0.35)) - fw : 9))) : 9;
    h = mix(0, h, clamp(river / 3));
    if (river > 0.6) h += canopy(lx, lz, I.s) * smooth(0.36, 0.5, fbm(lx * 0.14, lz * 0.14, I.s, 2)) * (I.R > 12 ? 1 : 0.8);
  }
  return h;
}
function islandDist(I, x, y, z) {
  const lx = x - I.x, ly = y - I.y, lz = z - I.z, r = Math.hypot(lx, lz);
  const bound = Math.max(r - I.R * 1.45, ly - 6, -ly - I.H * 1.25);
  if (bound > 4) return bound;
  const inv = 1 / (r || 1), rim = rimNoise(I, lx * inv, lz * inv);
  const k = -ly / I.H;
  const crag = ridged(lx * 0.16 + I.s, ly * 0.035, lz * 0.16, 4) - 0.5;
  const ledge = Math.abs(fract(ly * 0.21 + 0.35 * noise3(lx * 0.15, ly * 0.1, lz * 0.15)) - 0.5);
  const rad = k < 0 ? rim : k < 1 ? rim * Math.pow(1 - k, 0.72) : -(k - 1) * I.H * 0.5;
  const side = r - rad - crag * I.R * 0.42 * clamp(k * 5 + 0.25) - ledge * I.R * 0.045;
  return Math.max(side * 0.75, ly - (r < rim * 1.3 ? islandTop(I, lx, lz) : 0));
}

const TOWERS = [
  [4, 10, 1.5, 13], [7.6, 12, 1.15, 9.5], [1.2, 12.5, 1.1, 8.5], [10.6, 9, 0.95, 6.5], [-2.2, 9.5, 0.9, 5.6], [5.6, 6.5, 0.85, 5], [12.8, 12, 0.8, 5], [-5, 13, 0.8, 5.5],
].map(([x, z, r, h]) => ({ x: x + ISLANDS[0].x, z: z - 13 + ISLANDS[0].z, r, h, y: ISLANDS[0].y }));
function towerDist(x, y, z) {
  let d = 1e9;
  for (const T of TOWERS) {
    const lx = x - T.x, lz = z - T.z, ly = y - T.y, r = Math.hypot(lx, lz);
    if (r > T.r + 8 && r - T.r - 1 > d) continue;
    const flare = T.r * (1 + 0.28 * smooth(T.h - 1.6, T.h - 0.6, ly));
    d = Math.min(d, Math.max(r - flare, ly - T.h, -ly - 4));
    const c = ly - T.h;
    d = Math.min(d, Math.max((r - (T.r * 1.55) * (1 - c / (T.r * 4.6))) * 0.9, -c));
  }
  return d;
}
const world = (x, y, z) => {
  let d = towerDist(x, y, z);
  for (const I of ISLANDS) d = Math.min(d, islandDist(I, x, y, z));
  return d;
};

const FALLS = ISLANDS.flatMap((I) => I.falls.map(([fx, fw], n) => {
  let lz = -I.R;
  for (let i = 0; i < 12; i++) { const r = Math.hypot(fx, lz) || 1, rim = rimNoise(I, fx / r, lz / r); lz = -Math.sqrt(Math.max(1, rim * rim - fx * fx)); }
  return { x: I.x + fx + 1.4 * Math.sin(lz * 0.35), y: I.y + 0.25, z: I.z + lz - I.R * 0.075, w: fw, len: I.H * (0.94 + 0.22 * hash1(n + I.s)), band: I.band, s: I.s + n * 7 };
}));

const cloudTop = (x, z) => {
  const a = fbm(x * 0.017, z * 0.017, 4, 3), b = 1 - ridged(x * 0.045 + 7, z * 0.045, 1, 4);
  return -30 + 17 * a + 15 * b * (0.35 + a);
};

/* ---------- sky ---------- */
const PX = 232, PY = 92, PR = 84;
function ringAt(x, y) {
  const c = Math.cos(-0.32), s = Math.sin(-0.32), dx = x - PX, dy = y - PY;
  const u = dx * c - dy * s, v = (dx * s + dy * c) / 0.2, r = Math.hypot(u, v) / PR;
  if (r < 1.32 || r > 2.25 || (r > 1.86 && r < 1.92)) return null;
  return { front: v > 0, v: 0.5 + 0.42 * Math.sin(r * 46) * noise3(r * 30, 1, 1) + 0.22 * (u / (PR * 2)) };
}
function sky(x, y) {
  const h = clamp((HORIZON - y) / HORIZON);
  const wisps = fbm(x * 0.008 + 3, y * 0.045, 9, 5);
  const cloudy = smooth(0.52, 0.76, wisps) * smooth(1, 0.35, h);
  const haze = smooth(0.42, 0.0, h);
  const ring = ringAt(x, y), dx = (x - PX) / PR, dy = (y - PY) / PR, q = dx * dx + dy * dy;
  let c = null;
  if (ring && (ring.front || q > 1)) c = pick(R.planet, ring.v, x, y);
  else if (q < 1) {
    const n = [dx, -dy, -Math.sqrt(1 - q)];
    const lit = smooth(-0.25, 0.95, dot(n, norm([0.75, 0.45, -0.35])));
    const t = dx * 0.32 + dy, bands = fbm(t * 5 + 0.5 * fbm(dx * 3, dy * 3, 2, 3), dx * 0.6, 5, 4) - 0.5;
    const shade = ringAt(x, y - 26) ? 0.82 : 1;
    c = pick(R.planet, (lit * 0.92 + bands * 0.55 * lit + 0.04) * shade, x, y);
  }
  if (c !== null && bayer(x, y) > haze * 0.9 + cloudy * 0.6) return [c, O.none.lo];
  const v = Math.pow(h, 0.8) - cloudy * 0.22;
  let o = O.none.lo;
  if (c === null && hash3(x, y, 5) > 0.9962 - 0.004 * h && h > 0.12) o = O.star.lo + Math.floor(hash3(x, y, 6) * 12);
  return [pick(R.sky, v, x, y), o];
}

/* ---------- one pixel ---------- */
export function pixel(x, y) {
  const d = norm([((x + 0.5 - W / 2) / H) * FOV, (-(y + 0.5 - HORIZON) / H) * FOV, 1]);
  let t = march(world, EYE, d, 5, 330, 230, 0.62), kind = t > 0 ? "solid" : "sky";
  // sea of cloud
  if (d[1] < 0.02) {
    let s = 30;
    for (let i = 0; i < 150 && s < 900; i++) {
      const gap = EYE[1] + d[1] * s - cloudTop(d[0] * s, d[2] * s);
      if (gap < 0.02 * s * 0.1) break;
      s += Math.max(0.4, gap * 0.55);
    }
    if (s < 900 && (t < 0 || s < t)) { t = s; kind = "cloud"; }
  }
  // falling water: thin sheets, see-through where they break up
  for (const F of FALLS) {
    const s = F.z / d[2];
    if (t > 0 && s > t) continue;
    const px = d[0] * s, v = F.y - (EYE[1] + d[1] * s), k = v / F.len;
    if (k < 0 || k > 1) continue;
    const u = (px - F.x) / (F.w * (1 + 0.5 * k));
    const edge = Math.abs(u) + 0.34 * (fbm(px * 1.3, v * 0.12, F.s, 3) - 0.5) * (1 + 2 * k);
    const body = smooth(1.02, 0.72, edge) * (1 - smooth(0.5, 1, k + 0.3 * (fbm(px * 0.9, v * 0.25, F.s, 3) - 0.5)));
    if (body < bayer(x, y)) continue;
    const deep = smooth(0.45, 0.95, edge) * 0.75 + smooth(0.62, 0.35, noise3(px * 0.9, v * 0.05, F.s + 4)) * 0.45;
    t = s; kind = "fall";
    const col = noise3(px * 2.6, F.s, 0.5) * 1.7 + noise3(px * 7, F.s, v * 0.05) * 0.5;
    const phase = Math.sqrt(v + 1.2) * (0.62 + 0.12 * noise3(px * 1.4, F.s, 2)) + col;
    const ramp = F.band === 0 && deep > bayer(x + 1, y) ? R.fallDeep : [R.fall, R.fallMid, R.fallFar][F.band];
    return [pickCycle(ramp, phase, x, y, 1.6), mistAt(x, y, k > 0.35 ? (k - 0.35) * 0.9 : 0)];
  }
  if (kind === "sky") return sky(x, y);
  const p = [EYE[0] + d[0] * t, EYE[1] + d[1] * t, EYE[2] + d[2] * t];
  if (kind === "cloud") {
    const e = 0.5 + t * 0.004, c = cloudTop(p[0], p[2]);
    const n = norm([c - cloudTop(p[0] + e, p[2]), e, c - cloudTop(p[0], p[2] + e)]);
    const fog = 1 - Math.exp(-t * 0.0042);
    const lit = 0.1 + 0.62 * clamp(dot(n, SUN) * 0.75 + 0.25) + 0.36 * smooth(-26, -8, p[1]);
    return [pick(R.cloud, mix(lit, 0.8, fog), x, y, 1.3), mistAt(x, y, 0.16 * smooth(H * 0.5, H, y))];
  }
  return solid(p, t, x, y);
}
function mistAt(x, y, amount) {
  if (amount <= 0) return O.none.lo;
  const f = fbm(x * 0.012, y * 0.03, 3, 4);
  if (amount * (0.4 + 1.3 * f) < bayer(x + 1, y + 2)) return O.none.lo;
  return pickCycle(O.mist, x * 0.006 + f * 2.2, x, y);
}
function solid(p, t, x, y) {
  let I = ISLANDS[0], best = 1e9;
  for (const J of ISLANDS) { const v = islandDist(J, ...p); if (v < best) { best = v; I = J; } }
  const n = normal(world, p, 0.0016 * t + 0.03);
  const lam = clamp(dot(n, SUN)), sh = lam > 0.02 ? softShadow(world, [p[0] + n[0] * 0.3, p[1] + n[1] * 0.3, p[2] + n[2] * 0.3], SUN, 45, 9, 36) : 0;
  const ao = occlusion(world, p, n, 0.5 + t * 0.006);
  const lx = p[0] - I.x, ly = p[1] - I.y, lz = p[2] - I.z;
  if (towerDist(...p) < best) {
    const T = TOWERS.reduce((a, b) => (Math.hypot(p[0] - a.x, p[2] - a.z) < Math.hypot(p[0] - b.x, p[2] - b.z) ? a : b));
    const v = 0.16 + 0.78 * lam * sh + 0.16 * ao, hy = p[1] - T.y;
    if (hy > T.h + 0.02) return [pick(R.roof, v * 0.95, x, y), O.none.lo];
    const a = Math.atan2(p[2] - T.z, p[0] - T.x) * T.r * 1.5, cell = hash3(Math.floor(a), Math.floor(hy / 1.25), 4);
    if (hy > 1 && fract(a) > 0.3 && fract(a) < 0.72 && fract(hy / 1.25) > 0.3 && fract(hy / 1.25) < 0.8 && cell > 0.35) return [R.window.lo + Math.floor(cell * 97) % 6, O.none.lo];
    return [pick(R.stone, v, x, y), O.none.lo];
  }
  const top = n[1] > 0.32 && ly > -1.4;
  if (top && I.falls.length && onRiver(I, lx, lz)) return [pickCycle([R.fall, R.fallMid, R.fallFar][I.band], -lz * 0.11 + noise3(lx * 1.5, lz * 0.3, 1), x, y), O.none.lo];
  const grain = fbm(p[0] * 0.9, p[1] * 0.35, p[2] * 0.9, 3) - 0.5;
  const vines = smooth(0.56, 0.66, fbm(lx * 0.3 + I.s, ly * 0.09, lz * 0.3, 4) + 0.18 * smooth(-9, 0, ly) - 0.03);
  const green = top || (ly > -I.H * 0.42 && vines > bayer(x + 2, y + 1));
  const v = (green ? 0.08 : 0.05) + 0.74 * lam * sh + (0.12 + 0.12 * clamp(n[1] * 0.5 + 0.5)) * ao + grain * (green ? 0.42 : 0.3) + 0.08 * clamp(-n[0]) * ao;
  const under = smooth(-I.H * 1.05, -I.H * 0.55, ly);
  if (I.band < 0) return [pick(green ? R.nearLeaf : R.near, v * 0.95, x, y), O.none.lo];
  const ramp = green ? [R.leaf, R.leafMid, R.leafFar][I.band] : [R.rock, R.rockMid, R.rockFar][I.band];
  return [pick(ramp, v, x, y), mistAt(x, y, (1 - under) * 0.7)];
}

/* ---------- hand-placed details ---------- */
export function finish(b, o) {
  const put = (x, y, c) => { if (x >= 0 && y >= 0 && x < W && y < H) { b[y * W + x] = c; o[y * W + x] = O.none.lo; } };
  // a flock of crows crossing from right to left, one drawing per step of the cycle
  const POSES = [["#.......#", ".##...##.", "...###...", "...##...."], [".........", "####.####", "...####..", ".........."], [".........", "...###...", ".##.#.##.", "#.......#"], [".........", "####.####", "...####..", ".........."]];
  [[0, 0, 0], [-15, 9, 4], [-26, -7, 7], [-41, 13, 11], [-52, 2, 15]].forEach(([dx, dy, late], f) => {
    for (let i = 0; i < CROWS.steps; i++) {
      const px = Math.round(700 - dx - i * 8.4), py = Math.round(126 + dy + i * 0.75 + 6 * Math.sin(i * 0.11 + f)), glide = (i + f * 5) % 23 > 15;
      POSES[glide ? 1 : (i + f) % 4].forEach((row, j) => [...row].forEach((c, k) => {
        const X = px + k - 4, Y = py + j;
        if (c === "#" && X >= 0 && X < W) o[Y * W + X] = O.crow.lo + ((i + late) % CROWS.cycle);
      }));
    }
  });
  // a meteor every few seconds, at night
  for (let i = 0; i < 30; i++) for (let s = 0; s < 4; s++) {
    const px = 560 - i * 4 - s, py = 22 + Math.round((i * 4 + s) * 0.36), k = py * W + px;
    if (b[k] < R.planet.lo) o[k] = O.meteor.lo + i;
  }
  // meadow on the near ledge: overlapping tufts, a few flowers and stones
  const edge = new Int16Array(W).fill(H);
  for (let x = 0; x < W; x++) for (let y = 150; y < H; y++) if (b[y * W + x] >= R.near.lo && b[y * W + x] < R.figure.lo && x < 420) { edge[x] = y; break; }
  const turf = Uint8Array.from(b, (c) => (c >= R.nearLeaf.lo && c < R.nearLeaf.lo + R.nearLeaf.n ? 1 : 0));
  for (let y = 150; y < H; y++) for (let n = 0; n < 150; n++) {
    const x = Math.floor(hash3(n, y, 71) * 420);
    if (!turf[y * W + x]) continue;
    const near = clamp((y - edge[x]) / 110), len = Math.round(2 + 7 * near * (0.5 + hash3(n, y, 72)) + 2 * hash3(n, y, 73));
    const lean = (hash3(n, y, 74) - 0.35) * 1.3, tone = 0.2 + 0.5 * fbm(x * 0.03, y * 0.07, 5, 3) + 0.25 * smooth(40, 260, x) * (1 - near * 0.5);
    for (let k = 0; k < len; k++) put(Math.round(x + lean * k * k * 0.12), y - k, pick(R.nearLeaf, tone * (0.35 + 0.95 * (k / len)), x, y, 0.4));
    if (hash3(n, y, 75) > 1.03 - 0.16 * smooth(0.45, 0.75, fbm(x * 0.035, y * 0.07, 9, 3)) && near > 0.08) {
      const fx = Math.round(x + lean * len * len * 0.12), c = R.figure.lo + (hash3(n, y, 76) > 0.45 ? 3 : 1);
      for (const [i, j] of near > 0.45 ? [[0, 0], [1, 0], [-1, 0], [0, -1], [0, 1]] : [[0, 0], [1, 0]]) put(fx + i, y - len + j, c);
    }
  }
  // the traveller, on the lip of the ledge, coat in the wind
  const fx = 214, fy = edge[fx] + 1;
  ["....111....", "...11111...", "...1222....", "....22.....", "...3333....", "..111111...", "..1111111..", "..111111111", "..11111111.", "..1111111..", "..111111...", "...11111...", "...00.00...", "...00.00...", "...00.00...", "...00.000.."].forEach((row, j, all) =>
    [...row].forEach((c, i) => c !== "." && put(fx + i - 5, fy - all.length + j, R.figure.lo + +c)));
  // overhanging branches, top right
  const leaf = (cx, cy, v) => {
    const shape = [[0, 0, 1], [1, 0, 0.8], [2, 1, 0.45], [-1, 0, 0.9], [-2, 1, 0.5], [0, 1, 0.35], [1, 1, 0.25], [-1, 1, 0.3], [0, -1, 0.95]];
    for (const [ax, ay, s] of shape) put(cx + ax, cy + ay, pick(R.nearLeaf, v * s, cx + ax, cy + ay, 0.5));
  };
  const stamps = [];
  for (let n = 0; n < 5200; n++) {
    const u = hash1(n * 3 + 1), a = hash1(n * 3 + 2), r = Math.sqrt(hash1(n * 3 + 3));
    const k = Math.floor(u * 13), bx = [768, 742, 716, 690, 764, 748, 724, 768, 756, 768, 700, 668, 768][k], by = [8, 24, 14, 2, 60, 86, 50, 118, 142, 176, 34, 4, 214][k], br = [44, 38, 30, 26, 40, 30, 24, 34, 20, 26, 18, 18, 16][k];
    const cx = bx + Math.cos(a * 6.283) * r * br, cy = by + Math.sin(a * 6.283) * r * br * 0.72;
    stamps.push([Math.round(cx), Math.round(cy), clamp(0.5 - (cy - by) / br * 0.55 - (cx - bx) / br * 0.18 + (hash1(n + 9000) - 0.5) * 0.45)]);
  }
  stamps.sort((p, q) => p[2] - q[2]).forEach((s) => leaf(...s));
}
