// World 3: crystals the height of towers, humming over a frozen lake.
import {
  W, H, Palette, clamp, smooth, fract, hash1, hash3, noise3, fbm, ridged, bayer, gradient, mixRgb, hex,
  pick, pickCycle, march, normal, norm, dot, softShadow, occlusion,
} from "./lib.mjs";

const FOV = 1.25, HORIZON = 0.6 * H, EYE = [0, 7, 0], SUN = norm([0.7, 0.46, -0.42]);
const FOG = { dawn: "#e8b4c4", day: "#c0dcf0", dusk: "#d8708c", night: "#1c3a70" };
const SKY = {
  dawn: ["#ffe8d0", "#fcc0b8", "#cc94bc", "#7c78b8", "#38488c"], day: ["#eaf6fc", "#b4dcf4", "#6cb0e8", "#3a80cc", "#205098"],
  dusk: ["#ffc890", "#f88474", "#c04c88", "#643084", "#241850"], night: ["#1f4a7c", "#17356c", "#0e2152", "#081238", "#030720"],
};
const SNOW = {
  dawn: ["#54508c", "#9484b4", "#dcacc0", "#ffd8c8", "#fff8ec"], day: ["#5c8cc4", "#94bce4", "#c8e0f4", "#ecf6fc", "#ffffff"],
  dusk: ["#38246c", "#74408c", "#c06490", "#fca088", "#ffe4b8"], night: ["#0a1440", "#162c64", "#28508c", "#5084bc", "#b0e0f8"],
};
const ROCK = {
  dawn: ["#2c2850", "#64507c", "#a88098", "#e8b4a8"], day: ["#2c3c5c", "#54688c", "#8ca0b8", "#ccd8e0"],
  dusk: ["#1c1244", "#48286c", "#8c4478", "#e07c74"], night: ["#050a26", "#0c1a44", "#1a346c", "#3c689c"],
};
const GEM = {
  dawn: ["#4c2c7c", "#8c4ca8", "#d87cc0", "#ffb8d0", "#fff4f4"], day: ["#0c4c90", "#1c84c0", "#4cc4e0", "#a8f0f0", "#ffffff"],
  dusk: ["#3c1064", "#84208c", "#e04494", "#ff9c80", "#fff0b8"], night: ["#0c1c6c", "#2044b0", "#3c90e0", "#78e4f4", "#f0ffff"],
};
const PINE = {
  dawn: ["#141834", "#243850", "#486470"], day: ["#0c2430", "#184440", "#3c7058"],
  dusk: ["#0e0a28", "#281c44", "#503860"], night: ["#02061a", "#06142e", "#103048"],
};
export const basePalette = new Palette(), overPalette = new Palette();
const base = basePalette, over = overPalette;
const plain = (k) => (time, t) => gradient(k[time], t);
const fogged = (k, f) => (time, t) => mixRgb(gradient(k[time], t), hex(FOG[time]), f);
const deep = { dawn: "#5c5c98", day: "#3c84bc", dusk: "#4c2474", night: "#081c4c" };
const mirrored = (k, f = 0.34) => (time, t) => mixRgb(gradient(k[time], t), hex(deep[time]), f);
const pulse = (i, n, p = 5) => Math.pow(0.5 + 0.5 * Math.cos((i / n) * Math.PI * 2), p);

const R = {
  sky: base.ramp(28, plain(SKY)),
  snow: base.ramp(16, plain(SNOW)),
  peak: base.ramp(12, fogged(SNOW, 0.3)),
  cliff: base.ramp(10, fogged(ROCK, 0.3)),
  gem: base.ramp(18, plain(GEM)),
  gemFar: base.ramp(12, fogged(GEM, 0.42)),
  core: base.ramp(24, (time, _, i) => gradient(GEM[time], 0.42 + 0.58 * pulse(i, 24, 4)), 8),
  coreFar: base.ramp(16, (time, _, i) => mixRgb(gradient(GEM[time], 0.42 + 0.58 * pulse(i, 16, 4)), hex(FOG[time]), 0.36), 5),
  skyR: base.ramp(16, mirrored(SKY)),
  gemR: base.ramp(14, mirrored(GEM, 0.3)),
  coreR: base.ramp(16, (time, _, i) => mixRgb(gradient(GEM[time], 0.36 + 0.5 * pulse(i, 16, 4)), hex(deep[time]), 0.26), 5),
  peakR: base.ramp(9, mirrored(SNOW, 0.5)),
  glint: base.ramp(16, (time, _, i) => mixRgb(gradient(SKY[time], 0.25), gradient(SNOW[time], 1), 0.1 + 0.75 * pulse(i, 16, 3)), 5),
  pine: base.ramp(7, plain(PINE)),
  hut: base.ramp(4, (time, _, i) => mixRgb(hex(["#1c1420", "#5c3424", "#a46438", "#d8a068"][i]), hex(FOG[time]), time === "night" ? 0.5 : 0.12)),
  fire: base.ramp(6, (time, _, i) => mixRgb(hex(time === "day" ? "#c88c4c" : "#ffce58"), hex("#ff8428"), [0, 0.2, 0.45, 0.25, 0.05, 0.3][i]), 3),
};
const DARK = { dawn: 0.4, day: 0.1, dusk: 0.6, night: 1 };
const O = {
  none: over.ramp(1, () => [0, 0, 0, 0]),
  star: over.ramp(12, (time, _, i) => [...hex(i % 4 ? "#dfeaff" : "#ffe8c0"), (time === "day" ? 0 : DARK[time]) * [1, 0.9, 0.6, 0.3, 0.15, 0.3, 0.7, 1, 0.8, 0.5, 0.35, 0.8][i]], 2),
  aurora: [0, 1, 2, 3].map((l) => over.ramp(20, (time, _, i) => [
    ...gradient(["#7c4cf0", "#4c8cf4", "#38e8b8", "#a4ffc8"], l / 3), DARK[time] * (0.16 + l * 0.2) * (0.42 + 0.58 * pulse(i, 20, 1.5))], 2.2)),
  flake: over.ramp(32, (time, _, i) => [255, 255, 255, [0.95, 0, 0, 0][i] ?? (i === 31 ? 0.25 : 0)], 9),
  flakeSlow: over.ramp(32, (time, _, i) => [235, 244, 255, i === 0 ? 0.75 : 0], 5),
  smoke: over.ramp(12, (time, _, i) => [...gradient(SNOW[time], 0.7), 0.5 * pulse(i, 12, 1.5)], 3),
};

/* ---------- crystals ---------- */
const make = (x, z, r, len, lean, tip, band) => {
  const up = norm([Math.sin(lean), Math.cos(lean), Math.sin(lean * 2.7 + x) * 0.18]);
  const side = norm([up[1], -up[0], 0]), fwd = norm([side[1] * up[2] - side[2] * up[1], side[2] * up[0] - side[0] * up[2], side[0] * up[1] - side[1] * up[0]]);
  return { x, z, r, len, up, side, fwd, tip, band, turn: hash3(x | 0, z | 0, 5) * 1.05 };
};
const GEMS = [
  make(6, 98, 8.6, 66, 0.05, 2.1, 0), make(-9, 95, 6.2, 47, -0.24, 2.3, 0), make(21, 96, 5.6, 40, 0.33, 2.2, 0),
  make(-20, 97, 4.2, 28, -0.5, 2, 0), make(33, 98, 3.8, 24, 0.62, 2.1, 0), make(-1, 88, 3.4, 23, -0.1, 2, 0), make(13, 87, 3, 18, 0.2, 2, 0), make(-13, 88, 2.4, 13, -0.42, 2, 0), make(25, 89, 2.2, 12, 0.5, 2, 0),
  make(-88, 190, 8, 62, -0.12, 2.2, 1), make(-72, 188, 5.6, 40, 0.22, 2, 1), make(-104, 192, 5, 34, -0.36, 2, 1),
  make(112, 215, 9, 56, 0.16, 2.1, 1), make(96, 212, 5.6, 36, -0.2, 2, 1),
];
function gemOne(G, x, y, z) {
  const px = x - G.x, py = y + 3, pz = z - G.z;
  const h = px * G.up[0] + py * G.up[1] + pz * G.up[2], u = px * G.side[0] + py * G.side[1] + pz * G.side[2], w = px * G.fwd[0] + py * G.fwd[1] + pz * G.fwd[2];
  let m = -1e9, m2 = -1e9, k = 0;
  for (let i = 0; i < 6; i++) {
    const a = G.turn + (i * Math.PI) / 3 + (hash3(i, G.x | 0, 3) - 0.5) * 0.35, v = u * Math.cos(a) + w * Math.sin(a) - G.r * (0.82 + 0.2 * hash3(i, G.x | 0, 8));
    const tip = v + (h - G.len + G.r * G.tip * (0.8 + 0.5 * hash3(i, G.x | 0, 9))) / G.tip, q = Math.max(v, tip * 0.9);
    if (q > m) { m2 = m; m = q; k = i + (tip * 0.9 > v ? 6 : 0); } else if (q > m2) m2 = q;
  }
  return { d: Math.max(m, -h), edge: m - m2, h, u, w, k };
}
function gemDist(x, y, z) {
  let d = 1e9;
  for (const G of GEMS) {
    const b = Math.hypot(x - G.x - G.up[0] * G.len * 0.5, y + 3 - G.up[1] * G.len * 0.5, z - G.z) - G.len * 0.5 - G.r * 1.2;
    if (b > Math.min(d, 5)) d = Math.min(d, b); else d = Math.min(d, gemOne(G, x, y, z).d);
  }
  return d;
}
/* ---------- land ---------- */
function land(x, z) {
  const e = Math.hypot(x / 66, (z - 68) / 60);
  let h = (e - 1) * 15 + 3.4 * (fbm(x * 0.07, z * 0.07, 3, 4) - 0.5) * smooth(0.85, 1.1, e);
  if (z > 110) {
    const k = smooth(150, 380, z), side = 0.45 + 0.55 * smooth(10, 230, Math.abs(x + 20));
    h = Math.min(h, 8 + (z - 110) * 0.03) + k * 215 * Math.pow(ridged(x * 0.0062 + 2.2, z * 0.0062, 6, 5), 2.6) * side;
  }
  return h;
}
const landDist = (x, y, z) => (y - land(x, z)) * (z > 140 ? 0.42 : 0.7);
const world = (x, y, z) => Math.min(landDist(x, y, z), gemDist(x, y, z));

/* ---------- sky ---------- */
function sky(d, x, y, mirror) {
  const h = clamp(d[1] / 0.72), sx = d[0] / d[2];
  const wisps = fbm(sx * 3.2, h * 9, 3, 5), cloud = smooth(0.52, 0.74, wisps) * smooth(0.75, 0.2, h);
  const c = pick(mirror ? R.skyR : R.sky, Math.pow(h, 0.72) - cloud * 0.16, x, y);
  let o = 0;
  let glow = 0, ph = 0;
  for (let b = 0; b < 3; b++) {
    const foot = 0.2 + b * 0.17 + 0.2 * (fbm(sx * 1.5 + b * 9, 2, b, 3) - 0.5) + 0.05 * Math.sin(sx * 6 + b * 2);
    const up = h - foot, rays = 0.45 + 0.75 * noise3(sx * 34 + b * 20, up * 1.2, b) * (0.5 + noise3(sx * 9, 1, b));
    const g = smooth(-0.022, 0.012, up) * Math.exp(-Math.max(0, up) / (0.1 + 0.16 * noise3(sx * 4, 3, b))) * rays * smooth(0.25, 0.55, noise3(sx * 1.4 + b * 5, 7, b) + 0.12);
    if (g > glow) { glow = g; ph = sx * 1.3 + b * 0.37 + up * 0.7 + noise3(sx * 5, b, 1) * 0.6; }
  }
  const l = glow * 4.4 - 0.55 + (bayer(x + 1, y + 3) - 0.5) * 1.1;
  if (l > 0) o = pickCycle(O.aurora[Math.min(3, Math.floor(l))], ph, x, y);
  else if (!mirror && hash3(x, y, 5) > 0.9955 && h > 0.1) o = O.star.lo + Math.floor(hash3(x, y, 6) * 12);
  return [c, o];
}

/* ---------- one pixel ---------- */
export function pixel(x, y) {
  const d = norm([((x + 0.5 - W / 2) / H) * FOV, (-(y + 0.5 - HORIZON) / H) * FOV, 1]);
  const t = march(world, EYE, d, 3, 620, 260, 0.8), s = d[1] < -0.0006 ? EYE[1] / -d[1] : -1;
  if (s > 0 && (t < 0 || s < t)) return ice(d, s, x, y);
  if (t < 0) return sky(d, x, y, false);
  return solid([d[0] * t, EYE[1] + d[1] * t, d[2] * t], d, t, x, y, false);
}
function ice(d, s, x, y) {
  const X = d[0] * s, Z = d[2] * s, near = clamp(20 / Z), row = noise3(x * 0.012, y * 0.85, 3) - 0.5;
  const crack = ridged(X * 0.09 + 4, Z * 0.09, 2, 4);
  if (crack > 0.905 - 0.02 * near && Z < 62) return [pick(R.peakR, 0.75 + 0.2 * bayer(x, y), x, y), 0];
  const drift = fbm(X * 0.05, Z * 0.11, 8, 4), powder = smooth(0.62, 0.74, drift) * smooth(110, 30, Z);
  if (powder > bayer(x, y)) return [pick(R.snow, 0.42 + 0.5 * (drift - 0.5) * 2, x, y), 0];
  const g = noise3(x * 0.035 + 5, y * 0.9, 9);
  if (g > 0.8 && noise3(x * 0.2, y * 0.9, 4) > 0.42) return [pickCycle(R.glint, x * 0.012 + hash1(y) * 3, x, y), 0];
  const r = norm([d[0] + row * 0.045 + (noise3(X * 0.6, Z * 0.6, 1) - 0.5) * 0.02, -d[1] + (noise3(X * 0.4, Z * 0.7, 5) - 0.5) * 0.03, d[2]]);
  const o = [X, 0.05, Z], t = march(world, o, r, 0.6, 560, 130, 0.9);
  if (t < 0) return sky(r, x, y, true);
  return solid([o[0] + r[0] * t, o[1] + r[1] * t, o[2] + r[2] * t], r, t + s, x, y, true);
}
function solid(p, d, t, x, y, mirror) {
  const n = normal(world, p, 0.0012 * t + 0.015), lam = clamp(dot(n, SUN));
  const o = [p[0] + n[0] * 0.35, p[1] + n[1] * 0.35, p[2] + n[2] * 0.35];
  if (gemDist(...p) < landDist(...p)) {
    let G = GEMS[0], g = null;
    for (const J of GEMS) { const q = gemOne(J, ...p); if (!g || q.d < g.d) { g = q; G = J; } }
    const rim = Math.pow(1 - clamp(-dot(n, d)), 2), along = clamp(g.h / G.len), scale = G.r;
    const inner = ridged((g.u / scale) * 1.6 + G.x, g.h / scale * 0.55, (g.w / scale) * 1.6, 4), clouding = fbm((g.u / scale) * 1.4, g.h / scale * 0.5, g.w / scale + G.x, 4);
    const facet = hash3(g.k, G.x | 0, 21) - 0.5, phase = -g.h / (scale * 5.2) + clouding * 0.5;
    const vein = inner > 0.885 || (g.k < 6 && Math.abs(fract(g.h / (scale * 2.4) + facet) - 0.5) < 0.012);
    if (vein) return [pickCycle(mirror ? R.coreR : G.band ? R.coreFar : R.core, phase, x, y), 0];
    const v = 0.13 + 0.42 * lam + facet * 0.3 + 0.3 * rim + (clouding - 0.5) * 0.75 + 0.2 * (1 - along) * (1 - along) + (g.edge < 0.05 * scale ? 0.32 : 0) + (g.k > 5 ? 0.12 : 0);
    return [pick(mirror ? R.gemR : G.band ? R.gemFar : R.gem, v, x, y), 0];
  }
  const sh = lam > 0.02 ? softShadow(world, o, SUN, t > 140 ? 120 : 50, 8, 34) : 0, ao = occlusion(world, p, n, 0.4 + t * 0.005);
  const far = t > 135, steep = n[1] < (far ? 0.5 : 0.5) + 0.05 * (bayer(x + 2, y) - 0.5) + 0.16 * (ridged(p[0] * (far ? 0.03 : 0.5), p[1] * 0.02, p[2] * 0.03, 3) - 0.6);
  const v = 0.12 + 0.62 * lam * sh + 0.24 * ao * (0.5 + 0.5 * n[1]) + (fbm(p[0] * (far ? 0.08 : 0.7), p[2] * (far ? 0.08 : 0.7), 3, 3) - 0.5) * 0.16;
  if (mirror) return [pick(R.peakR, steep ? v * 0.55 : v, x, y), 0];
  if (steep && far) return [pick(R.cliff, v * 0.9, x, y), 0];
  return [pick(far ? R.peak : R.snow, v + (far ? 0 : 0.05), x, y), 0];
}

/* ---------- trees, a hut, falling snow ---------- */
export function finish(b, o) {
  const put = (x, y, c) => { if (x >= 0 && y >= 0 && x < W && y < H) { b[y * W + x] = c; o[y * W + x] = 0; } };
  const pine = (cx, foot, h, seed, dark) => {
    const tiers = clamp(Math.round(h / 9), 3, 15), wide = h * (0.2 + 0.05 * hash1(seed));
    for (let j = 0; j < h; j++) {
      const y = Math.round(foot - h + j), most = Math.ceil(wide * (0.1 + 0.9 * (j / h)));
      if (j / h > 0.94) { for (let i = -Math.ceil(h * 0.012); i <= h * 0.012; i++) put(cx + i, y, R.pine.lo); continue; }
      for (let i = -most; i <= most; i++) {
        // boughs droop, so each tier bends down away from the trunk
        const droop = Math.max(0, j - Math.abs(i) * 0.42 + 1.6 * Math.sin(i * 0.5 + seed + j * 0.05)), k = droop / h, tk = k * tiers, f = fract(tk);
        const half = Math.max(0.4, wide * (0.1 + 0.9 * k) * (0.36 + 0.64 * f));
        const jag = half * (0.82 + 0.3 * hash3(i, y, seed));
        if (Math.abs(i) > jag) continue;
        const edge = i / half, snow = f < 0.5 + 0.28 * hash3(i >> 1, Math.floor(tk), seed) - 0.3 * Math.abs(edge) && hash3(i, y, seed + 1) > 0.18 && Math.abs(edge) > 0.12;
        const tone = 0.42 + 0.34 * edge - 0.5 * f + 0.3 * hash3(i, y, seed + 2);
        put(cx + i, y, snow ? pick(R.snow, dark * (0.34 + 0.42 * clamp(edge * 0.9 + 0.45)), cx + i, y) : pick(R.pine, tone, cx + i, y));
      }
    }
  };
  const trees = [];
  for (let n = 0; n < 2600; n++) {
    const z = 12 + 210 * Math.pow(hash1(n * 5 + 1), 0.8), x = (hash1(n * 5 + 2) - 0.5) * z * 2.4, h = land(x, z);
    if (h < 1.2 || h > 30 || fbm(x * 0.03, z * 0.03, 12, 3) < 0.47) continue;
    const sx = W / 2 + (x / z / FOV) * H, sy = HORIZON + ((EYE[1] - h) / z / FOV) * H, l = Math.hypot(x, h + 1 - EYE[1], z);
    if (z < 34 && Math.abs(sx - W / 2) < 250) continue;
    if (march(world, EYE, [x / l, (h + 1.5 - EYE[1]) / l, z / l], 3, l - 3, 200, 0.8) > 0) continue;
    trees.push([z, Math.round(sx), sy, ((7 + 7 * hash1(n * 5 + 3)) / z / FOV) * H, n]);
  }
  trees.sort((p, q) => q[0] - p[0]).forEach(([z, sx, sy, h, n]) => pine(sx, sy, h, n, z > 90 ? 0.85 : 1));
  // a hut on the far bank, still lit
  const hx = 172, hy = 284;
  ["..............11...", "..............11...", "......sssssssss11..", "....sssssssssssss..", "..sssssssssssssssss", ".sssssssssssssssssss", "ss00000000000000000s", "..2222222222222222.", "..1222ff22221ff122.", "..1222ff22221ff122.", "..12220022221ff122.", "..1222222222111122.", "..1111111111111111."].forEach((row, j, all) => [...row].forEach((c, i) => {
    if (c === ".") return;
    put(hx + i, Math.round(hy) - all.length + j, c === "s" ? pick(R.snow, 0.86 - j * 0.03 - (i < 8 ? 0.12 : 0), hx + i, j) : c === "f" ? R.fire.lo + ((i + j) % 6) : R.hut.lo + +c);
  }));
  for (let j = 0; j < 44; j++) for (let i = -1 - (j >> 4); i <= 1 + (j >> 4); i++) {
    const sx = Math.round(hx + 15 + i + j * 0.22 + 2 * Math.sin(j * 0.22)), sy = Math.round(hy) - 14 - j;
    if (hash3(i, j, 60) > 0.2 + j * 0.014) o[sy * W + sx] = O.smoke.lo + (((j >> 1) + (Math.abs(i) >> 1)) % 12);
  }
  // framing pines
  [[42, 452, 300, 1], [-6, 470, 380, 2], [96, 440, 176, 3], [726, 462, 330, 4], [776, 470, 400, 5], [676, 444, 190, 6], [128, 446, 104, 7], [646, 448, 112, 8]]
    .sort((p, q) => p[2] - q[2]).forEach(([x, y, h, s]) => pine(x, y, h, 5000 + s, 0.8));
  // each flake is a dotted path; the palette lights one dot at a time
  for (let n = 0; n < 1250; n++) {
    const close = n % 5 === 0, ramp = close || n % 2 ? O.flake : O.flakeSlow, step = close ? 5.5 : ramp === O.flake ? 3.4 : 2;
    let px = hash1(n + 700) * (W + 120) - 60, py = hash1(n + 4700) * (H + 100) - 100;
    const start = Math.floor(hash1(n + 8700) * 32), sway = hash1(n + 12000) * 6;
    for (let i = 0; i < 32; i++) {
      px += -0.55 * step * 0.45 + 0.8 * Math.sin(i * 0.4 + sway); py += step;
      const x = Math.round(px), y = Math.round(py);
      for (const [ax, ay] of close ? [[0, 0], [1, 0], [0, 1], [1, 1]] : [[0, 0]]) {
        const k = (y + ay) * W + x + ax;
        if (x + ax < 0 || x + ax >= W || y + ay < 0 || y + ay >= H || o[k] >= O.aurora[2].lo) continue;
        o[k] = ramp.lo + ((start + i) % 32);
      }
    }
  }
}
