// World 2: a broken ring the size of a mountain, standing in the tide.
import {
  W, H, Palette, clamp, smooth, fract, hash3, noise3, fbm, ridged, bayer, gradient, mixRgb, hex,
  pick, pickCycle, march, normal, norm, dot, softShadow, occlusion,
} from "./lib.mjs";

const FOV = 1.25, HORIZON = 0.56 * H, EYE = [0, 6, 0], SUN = norm([-0.78, 0.5, -0.16]);
const FOG = { dawn: "#f6bfa8", day: "#bfe0ee", dusk: "#ff9a6e", night: "#26407c" };
const SKY = {
  dawn: ["#fff0c4", "#ffc8a0", "#e898a8", "#9484bc", "#4c5ca4"],
  day: ["#e8f6f4", "#aee0f0", "#66b8e8", "#3488d4", "#1c58ac"],
  dusk: ["#ffe28c", "#ff9c54", "#f05c64", "#9c3c8c", "#38205c"],
  night: ["#3c64a0", "#243f84", "#142660", "#0b1442", "#050822"],
};
const CLOUD = {
  dawn: ["#7c6c9c", "#c088a4", "#f8b0a0", "#ffdcb4", "#fff6dc"],
  day: ["#7cb4dc", "#a8d2ec", "#d4eaf6", "#f4fafc", "#ffffff"],
  dusk: ["#5a2c74", "#a83c7c", "#f05e6c", "#ff9c60", "#ffe094"],
  night: ["#0a1236", "#14215a", "#243a7c", "#3c5ca0", "#7c9cd0"],
};
const STONE = {
  dawn: ["#2c2444", "#5c4864", "#a47c84", "#e8b498", "#fff0cc"],
  day: ["#2c3044", "#5c6470", "#9ca098", "#dcd4b8", "#fffcec"],
  dusk: ["#1c1034", "#4c2450", "#944058", "#f07c54", "#ffd484"],
  night: ["#060a22", "#101c42", "#223a6c", "#4468a0", "#94c0ec"],
};
const CLIFF = {
  dawn: ["#241c38", "#54384c", "#986058", "#d89c78", "#ffdcac"],
  day: ["#1c2028", "#4c4440", "#8c7458", "#ccb080", "#f8e8b8"],
  dusk: ["#140c28", "#401c44", "#843850", "#d86448", "#ffb86c"],
  night: ["#040818", "#0c1634", "#1a2c58", "#305088", "#6c94c8"],
};
const MOSS = {
  dawn: ["#1c2834", "#3c5444", "#7c8c54", "#d8cc80"], day: ["#0c2820", "#205430", "#58943c", "#b8dc64"],
  dusk: ["#140f2c", "#382c40", "#7c5440", "#e09c54"], night: ["#040a1c", "#0a2034", "#184450", "#3c8084"],
};
const SEA = {
  dawn: ["#3c3c74", "#6c6498", "#b88ca8", "#f8c0a8", "#fff4d8"],
  day: ["#0c4c80", "#1c7cac", "#48acc8", "#98dce0", "#ffffff"],
  dusk: ["#2a1650", "#5c2868", "#a84070", "#f88058", "#ffe48c"],
  night: ["#040a28", "#0c1c4c", "#1c3c78", "#3c70ac", "#b8e4ff"],
};
const SAND = {
  dawn: ["#6c5070", "#b08484", "#e8b498", "#ffe0b8"], day: ["#8c7458", "#c8ac7c", "#ecd8a4", "#fff8d8"],
  dusk: ["#4c2450", "#944458", "#dc7050", "#ffc074"], night: ["#0a1434", "#182c58", "#30508a", "#6c98cc"],
};

export const basePalette = new Palette(), overPalette = new Palette();
const base = basePalette, over = overPalette;
const plain = (k) => (time, t) => gradient(k[time], t);
const fogged = (k, f) => (time, t) => mixRgb(gradient(k[time], t), hex(FOG[time]), f);
/** A travelling swell: mostly one tone, a trough, then a bright crest. */
const SWELL = [0, 0.02, -0.03, -0.07, -0.12, -0.14, -0.1, -0.02, 0.1, 0.24, 0.3, 0.16, 0.05, 0, -0.03, 0.02];
const sea = (tone, amp, f = 0) => (time, _, i) => mixRgb(gradient(SEA[time], tone + SWELL[i] * amp), hex(FOG[time]), f);
const pulse = (i, n) => Math.pow(0.5 + 0.5 * Math.cos((i / n) * Math.PI * 2), 5);

const R = {
  sky: base.ramp(28, plain(SKY)),
  cloud: base.ramp(16, plain(CLOUD)),
  sun: base.ramp(5, (time, t) => mixRgb(gradient({ dawn: ["#ffe0a8", "#fffbe8"], day: ["#fff8dc", "#ffffff"], dusk: ["#ffc860", "#fff8c8"], night: ["#c8dcf8", "#ffffff"] }[time], t), hex("#ffffff"), 0)),
  stone: base.ramp(18, fogged(STONE, 0.1)),
  cliff: base.ramp(14, plain(CLIFF)),
  cliffFar: base.ramp(9, fogged(CLIFF, 0.5)),
  moss: base.ramp(10, plain(MOSS)),
  mossFar: base.ramp(6, fogged(MOSS, 0.5)),
  glyph: base.ramp(24, (time, _, i) => {
    const on = { dawn: 0.8, day: 0.65, dusk: 0.95, night: 1 }[time], p = 0.22 + 0.78 * pulse(i, 24);
    return mixRgb(gradient(STONE[time], 0.12), gradient(["#1ca4b4", "#5cf4dc", "#f4fff0"], p), clamp(p * 1.3) * on);
  }, 7),
  seaDark: base.ramp(16, sea(0.13, 0.55), 6),
  sea: base.ramp(16, sea(0.36, 1), 6),
  seaLit: base.ramp(16, sea(0.62, 1.1), 6),
  glitter: base.ramp(16, sea(0.84, 1.6), 9),
  foam: base.ramp(16, (time, _, i) => gradient(SEA[time], [1, 0.98, 0.9, 0.78, 0.66, 0.58, 0.5, 0.46, 0.42, 0.4, 0.38, 0.38, 0.4, 0.46, 0.62, 0.86][i]), 4),
  sand: base.ramp(10, plain(SAND)),
  boat: base.ramp(4, (time, _, i) => mixRgb(hex(["#1c1424", "#6c3c2c", "#fff0dc", "#ffc04c"][i]), hex(FOG[time]), i === 3 ? 0 : time === "night" ? 0.6 : 0.15)),
};
const STAR = { dawn: 0.3, day: 0, dusk: 0.4, night: 1 };
const O = {
  none: over.ramp(1, () => [0, 0, 0, 0]),
  star: over.ramp(12, (time, _, i) => [...hex(i % 4 ? "#dfeaff" : "#ffe8c0"), STAR[time] * [1, 0.9, 0.6, 0.3, 0.15, 0.3, 0.7, 1, 0.8, 0.5, 0.35, 0.8][i]], 2),
  spray: over.ramp(16, (time, _, i) => [...gradient(SEA[time], 1), 0.55 * pulse(i, 16)], 3),
  gull: over.ramp(48, (time, _, i) => [...hex({ dawn: "#54385c", day: "#ffffff", dusk: "#2c1440", night: "#0a1030" }[time]), i === 0 ? 1 : 0], 5),
  drift: over.ramp(16, (time, _, i) => [...gradient(CLOUD[time], 0.75), 0.34 * pulse(i, 16)], 1),
};

/* ---------- the ring ---------- */
const C = [16, 13, 118], RR = 48;
const sdBox = (x, y, z, a, b, c) => {
  const qx = Math.abs(x) - a, qy = Math.abs(y) - b, qz = Math.abs(z) - c;
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qy, qz), 0);
};
const GAP0 = 0.42, GAP1 = 1.12; // radians, upper right
function ringLocal(x, y, z) {
  const dx = x - C[0], dy = y - C[1], dz = z - C[2];
  return [Math.atan2(dy, dx), Math.hypot(dx, dy) - RR, dz, dx, dy];
}
const CHUNKS = [[0.5, 3, -2, 4.2, 0.5], [0.66, 9, 3, 3.4, 1.2], [0.8, 4, -4, 5, 0.25], [0.95, 12, 1, 2.6, 2.1], [1.04, 5, 2, 3, 0.8], [0.72, 17, -3, 1.7, 0.3], [0.58, 14, 2, 1.4, 1.7], [0.88, 20, 0, 1.2, 0.9]]
  .map(([a, out, dz, s, r]) => ({ x: C[0] + Math.cos(a) * (RR + out), y: C[1] + Math.sin(a) * (RR + out), z: C[2] + dz, s, r }));
function ringDist(x, y, z) {
  const [a, r, dz] = ringLocal(x, y, z);
  const rough = Math.max(Math.abs(r) - 8, Math.abs(dz) - 9);
  let d = rough;
  if (rough < 5) {
    const seg = 34 / Math.PI, joint = Math.abs(fract(a * seg) - 0.5) * 2;
    const wear = (fbm(x * 0.22, y * 0.22, z * 0.22, 4) - 0.5) * 2.4, block = (hash3(Math.floor(a * seg), 3, 7) - 0.5) * 0.9;
    d = sdBox(r, 0, dz, 5.4 + block, 1, 5.6 + block * 0.6) - 0.5 + wear * 0.8;
    d += 0.55 * smooth(0.84, 1, joint);
    d = Math.max(d, -(sdBox(Math.abs(r) - 3.7, 0, dz + 6.2, 0.45, 9, 0.9)));   // carved channels
    const ga = GAP0 + 0.05 * Math.sin(r * 1.3), gb = GAP1 + 0.05 * Math.sin(r * 1.7 + 2);
    d = Math.max(d, Math.min(a - ga, gb - a) * RR * 0.8);
  }
  for (const K of CHUNKS) {
    const px = x - K.x, py = y - K.y, pz = z - K.z, far = Math.hypot(px, py, pz) - K.s * 2;
    if (far > d) continue;
    if (far > 3) { d = Math.min(d, far); continue; }
    const c = Math.cos(K.r), s = Math.sin(K.r), qx = px * c - py * s, qy = px * s + py * c;
    d = Math.min(d, sdBox(qx, qy, pz * c + qx * 0.3, K.s, K.s * 0.66, K.s * 0.8) + (fbm(x * 0.3, y * 0.3, z * 0.3, 3) - 0.5) * 2.4);
  }
  return d;
}
/* ---------- coast ---------- */
const STACKS = [[-58, 92, 13, 38], [-78, 100, 22, 56], [-41, 84, 5.5, 17], [92, 170, 22, 34], [118, 176, 26, 48], [70, 150, 7, 13], [-128, 230, 40, 60], [-17, 31, 3.6, 3.3], [-22, 29, 5.6, 7.6], [-26, 25, 5, 5], [9.5, 17.5, 1.5, 0.9], [-7.6, 20, 1.7, 1.3], [48, 92, 4.6, 6], [-33, 66, 3.5, 5]];
function coastDist(x, y, z) {
  let d = 1e9;
  for (const [cx, cz, r, h] of STACKS) {
    const dx = x - cx, dz = z - cz, rr = Math.hypot(dx, dz), bound = Math.max(rr - r * 1.6, y - h * 1.4);
    if (bound > Math.min(d, 4)) { d = Math.min(d, bound); continue; }
    const crag = ridged(x * (1.6 / r) + cx, y * (0.6 / r), z * (1.6 / r), 5) - 0.5, k = clamp(y / h);
    const rad = r * (1.12 - 0.5 * k * k + 0.55 * crag + 0.28 * (noise3(dx / r + cx, 1, dz / r) - 0.5));
    d = Math.min(d, Math.max((rr - rad) * 0.62, (y - h * (0.8 + 0.42 * fbm(x * (1.2 / r) + cx, z * (1.2 / r), 1, 3))) * 0.8));
  }
  return d;
}
const world = (x, y, z) => Math.min(ringDist(x, y, z), coastDist(x, y, z));
const shore = (x) => 15.5 - x * 0.55 + 1.6 * Math.sin(x * 0.42) + 1.2 * noise3(x * 0.5, 2, 2); // beach begins nearer than this

/* ---------- sky ---------- */
const SX = 398, SY = HORIZON - 40, MX = 652, MY = 72, MR = 46;
function sky(x, y, d) {
  const h = clamp((HORIZON - y) / HORIZON), glow = Math.exp(-Math.hypot((x - SX) * 0.8, (y - SY) * 1.25) / 90);
  const sr = Math.hypot(x - SX, y - SY);
  const s = 1 / (d[1] + 0.13), u = d[0] * s * 2.1, v = d[2] * s * 1.5;
  const warp = fbm(u * 0.9, v * 0.9, 7, 3) * 0.9;
  const n = fbm(u * 0.7 + 3 + warp, v * 1.25, 2, 6), n2 = fbm(u * 0.7 + 3.06 + warp, v * 1.25 - 0.09, 2, 6);
  const cover = smooth(0.5, 0.6, n) * smooth(0.02, 0.12, h) * smooth(1.05, 0.72, h)
    * smooth(20, 44, sr);
  if (sr < 22) return [pick(R.sun, 1.1 - sr / 30, x, y), O.none.lo];
  const mx = (x - MX) / MR, my = (y - MY) / MR, q = mx * mx + my * my;
  if (q < 1) {
    const l = smooth(0, 0.6, dot([mx, -my, -Math.sqrt(1 - q)], norm([0.8, -0.25, -0.12])));
    const crater = fbm(mx * 3.2, my * 3.2, 8, 4) - 0.5;
    if (l > bayer(x, y) * 0.8) return [pick(R.cloud, 0.62 + 0.4 * l + crater * 0.7, x, y), O.none.lo];
  }
  if (cover > bayer(x, y) * 0.9 + 0.04) {
    const lit = 0.42 + (n2 - n) * -4.2 + glow * 0.55 - cover * 0.2 + 0.18 * (1 - h);
    return [pick(R.cloud, lit, x, y, 1.4), O.none.lo];
  }
  const tone = Math.pow(h, 0.75) - glow * 0.55;
  const star = hash3(x, y, 5) > 0.9966 - 0.003 * h && h > 0.15 && q >= 1;
  return [pick(R.sky, tone, x, y), star ? O.star.lo + Math.floor(hash3(x, y, 6) * 12) : drift(x, y, h)];
}
const drift = (x, y, h) => {
  const f = fbm(x * 0.01, y * 0.05, 3, 4);
  return f * smooth(0.5, 0.1, h) > 0.35 + 0.4 * bayer(x + 1, y + 2) ? pickCycle(O.drift, x * 0.004 + f * 2, x, y) : O.none.lo;
};

/* ---------- one pixel ---------- */
export function pixel(x, y) {
  const d = norm([((x + 0.5 - W / 2) / H) * FOV, (-(y + 0.5 - HORIZON) / H) * FOV, 1]);
  const t = march(world, EYE, d, 4, 330, 220, 0.75);
  const s = d[1] < -0.0006 ? EYE[1] / -d[1] : -1;
  if (s > 0 && (t < 0 || s < t)) return water(d, s, x, y);
  if (t < 0) return sky(x, y, d);
  return solid([d[0] * t, EYE[1] + d[1] * t, d[2] * t], t, x, y);
}
function water(d, s, x, y) {
  const X = d[0] * s, Z = d[2] * s, lz = Math.log(Z), u = X / Math.pow(Z, 0.7);
  const land = shore(X) - Z;
  const lap = land + 1.1 * noise3(X * 0.9, 4, Z * 0.2);
  if (lap > 0) {
    const wet = smooth(3.2, 0, lap), g = fbm(X * 2.2, Z * 2.2, 2, 3);
    if (land > 0.4 && hash3(x, y, 40) > 0.9985) return [pick(R.cliff, 0.15 + 0.3 * hash3(x, y, 41), x, y), O.none.lo];
    return [pick(R.sand, 0.72 - 0.46 * wet + (g - 0.5) * 0.5 + 0.12 * Math.sin(Z * 5 + 3 * noise3(X * 0.6, 1, Z)), x, y), O.none.lo];
  }
  const ripple = fbm(u * 9, lz * 26, 1, 4) - 0.5, side = fbm(u * 7 + 40, lz * 20, 3, 3) - 0.5;
  const swell = fbm(u * 2.4, lz * 5, 2, 3);
  const near = clamp(28 / Z);
  // surf rolling onto the beach
  if (lap > -7.5) {
    const k = -lap / 7.5, phase = -k * 1.9 + (fbm(X * 0.35, Z * 0.35, 6, 4) - 0.5) * 1.5;
    if (1 - k * 0.72 > bayer(x, y) * 0.75 + 0.25 * noise3(X * 2.4, Z * 2.4, 1)) return [pickCycle(R.foam, phase, x, y, 2), O.none.lo];
  }
  // foam collar round the rocks
  const solidGap = Z < 200 ? world(X, 0.1, Z) : 99, reach = 0.7 + Z * 0.022;
  if (solidGap < reach && 1 - solidGap / reach > 0.8 * noise3(X * 1.2, 2, Z * 1.2)) return [pickCycle(R.foam, -solidGap / reach + noise3(X * 0.7, 1, Z * 0.7) * 1.4, x, y, 2), solidGap < reach * 0.5 && noise3(x * 0.3, y * 0.3, 4) > 0.55 ? pickCycle(O.spray, hash3(x, y, 9), x, y) : O.none.lo];
  // mirror the world, broken up by the swell
  const r = norm([d[0] + side * 0.1, -d[1] + 0.012 + Math.abs(ripple) * 0.16, d[2]]);
  const hit = march(world, [X, 0.2, Z], r, 1, 260, 70, 0.95) > 0;
  const sx = W / 2 + (X / Z / FOV) * H + side * 70, path = Math.exp(-Math.pow((sx - SX) / (20 + 90 * near), 2)) * (0.6 + 0.9 * swell);
  const phase = -lz * 7.5 + swell * 3.4 + ripple * 1.1;
  const tone = (hit ? 0.12 : 0.46) + path * 0.62 + ripple * 0.5 + 0.22 * smooth(60, 500, Z) - 0.16 * near;
  const q = tone * 3 + (bayer(x, y) - 0.5) * 0.9, ramp = q < 0.75 ? R.seaDark : q < 1.6 ? R.sea : q < 2.4 ? R.seaLit : R.glitter;
  return [pickCycle(ramp, phase, x, y, 1.4), O.none.lo];
}
function solid(p, t, x, y) {
  const e = 0.0015 * t + 0.02, n = normal(world, p, e), lam = clamp(dot(n, SUN));
  const o = [p[0] + n[0] * 0.4, p[1] + n[1] * 0.4, p[2] + n[2] * 0.4];
  const sh = lam > 0.02 ? softShadow(world, o, SUN, 60, 9, 36) : 0, ao = occlusion(world, p, n, 0.4 + t * 0.006);
  const grain = fbm(p[0] * 0.8, p[1] * 0.8, p[2] * 0.8, 3) - 0.5, sky = 0.5 + 0.5 * n[1], front = clamp(-n[2]);
  let v = 0.04 + 0.72 * lam * sh + 0.12 * sky * ao + 0.1 * front * ao + grain * 0.26;
  if (ringDist(...p) < coastDist(...p)) {
    const [a, r, dz] = ringLocal(...p), intact = a < GAP0 || a > GAP1;
    if (intact && dz < -4.4 && Math.abs(r) < 2.3 && n[2] < -0.5) {
      // glyphs: light runs round the ring
      const cu = (a * RR) / 0.62, cv = (r + 2.3) / 0.62, gx = Math.floor(cu / 6), ix = Math.floor(cu) - gx * 6, iy = Math.floor(cv);
      if (ix < 5 && ix >= 0 && iy > 0 && iy < 7 && hash3(gx * 7 + Math.abs(ix - 2), iy, 12) > 0.47 && grain > -0.24) return [pickCycle(R.glyph, a * 1.6 + r * 0.02, x, y), O.none.lo];
      v -= 0.07;
    }
    const damp = smooth(9, 0, p[1]);
    if (damp > bayer(x, y) * 1.4 || (n[1] > 0.45 && fbm(p[0] * 0.2, p[2] * 0.2, p[1] * 0.2, 3) > 0.5)) return [pick(R.moss, v * 0.9, x, y), O.none.lo];
    return [pick(R.stone, v + 0.03, x, y), O.none.lo];
  }
  const far = t > 130, green = n[1] > 0.42 && p[1] > 2.2 && fbm(p[0] * 0.25, p[2] * 0.25, 4, 3) > 0.42;
  if (green) return [pick(far ? R.mossFar : R.moss, v + 0.04, x, y), O.none.lo];
  const strata = 0.05 * Math.sin(p[1] * (t < 45 ? 4 : 0.8) + 9 * fbm(p[0] * 0.09, p[1] * 0.12, p[2] * 0.09, 3)) + 0.16 * (ridged(p[0] * 0.3, p[1] * 0.12, p[2] * 0.3, 4) - 0.6);
  return [pick(far ? R.cliffFar : R.cliff, (v + strata) * (p[1] < 0.8 ? 0.6 : 1), x, y), O.none.lo];
}

export function finish(b, o) {
  const put = (x, y, c) => { b[y * W + x] = c; o[y * W + x] = 0; };
  // a small boat with a lantern, for scale
  const bx = 436, by = Math.round(HORIZON + 19);
  ["......2......", "......22.....", ".....222.....", ".....2222....", "....22222....", "....222222...", "...2222222...", "......0......", "3.....0......", "0111111111110", ".00000000000.", "..000000000.."].forEach((row, j, all) =>
    [...row].forEach((c, i) => c !== "." && put(bx + i, by - all.length + j, R.boat.lo + +c)));
  for (let k = 0; k < 9; k++) if (k % 2 === 0) put(bx + (k % 4 ? 1 : 0), by + 1 + k, R.boat.lo + 3);
  for (let f = 0; f < 4; f++) for (let i = 0; i < 48; i++) {
    const px = 210 + i * 7 + f * 11, py = Math.round(150 - f * 8 + 12 * Math.sin(i * 0.17 + f * 0.6)), up = (i >> 1) & 1;
    for (const [ax, ay] of [[0, 0], [-1, up ? -1 : 0], [1, up ? -1 : 0], [-2, up ? -1 : 1], [2, up ? -1 : 1]]) { const k = (py + ay) * W + px + ax; if (px < W - 3 && o[k] === 0) o[k] = O.gull.lo + ((i + f * 5) % 48); }
  }
}
