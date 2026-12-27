// Inside the castle: one bay of a flooded hall. It repeats sideways without a seam,
// and the great window (see OPENING) is where a project hangs.
import { Palette, clamp, smooth, fract, hash3, noise3, bayer, gradient, mixRgb, hex, pick, pickCycle, norm } from "./lib.mjs";

export const width = 420, height = 860;
export const OPENING = { x: 40, y: 330, w: 340, h: 212 };
const FOOT = 606; // the water line
const SQUASH = 0.3; // how flat the reflection lies

const STONE = {
  dawn: ["#17142e", "#3e3456", "#806884", "#d0a29e", "#ffe2c8"], day: ["#1c2436", "#465466", "#848e94", "#c8c6b4", "#fffae4"],
  dusk: ["#150c2c", "#3a1f4a", "#78405c", "#c66e5e", "#ffc890"], night: ["#050818", "#0c1530", "#1a2a54", "#325088", "#6c98cc"],
};
const FIRE = {
  dawn: ["#24182c", "#643a40", "#b46e54", "#f0b07a", "#ffecc4"], day: ["#262632", "#60564c", "#a49278", "#dccaa0", "#fff8da"],
  dusk: ["#200c24", "#642a34", "#bc5a38", "#f8a052", "#ffe8a4"], night: ["#160a18", "#522420", "#ac542c", "#f09a48", "#ffe6a4"],
};
const SKY = {
  dawn: ["#ffe9bc", "#f4b4a4", "#a98cb8", "#4f5c9c"], day: ["#dcf5fa", "#94d4f2", "#4aa4e6", "#1f62bc"],
  dusk: ["#ffd67c", "#ff8258", "#c04488", "#4c2674"], night: ["#3a5a9c", "#20357a", "#101c4c", "#070c2c"],
};
const LEAF = { dawn: ["#141c2c", "#2c4c40", "#6c8c54", "#dcd488"], day: ["#0c241c", "#1c5430", "#4c983c", "#bce468"], dusk: ["#120e2a", "#342840", "#745040", "#e09c54"], night: ["#04081a", "#0a2034", "#1a4c54", "#4c9490"] };
const SLATE = { dawn: ["#120f26", "#241d3c", "#4c3f62"], day: ["#101826", "#1e2a3c", "#445468"], dusk: ["#120926", "#261438", "#542c50"], night: ["#030614", "#080f26", "#1a2a50"] };
const DEEP = { dawn: "#3c3664", day: "#1c5478", dusk: "#341a50", night: "#060e2c" };

export const basePalette = new Palette(), overPalette = new Palette();
const base = basePalette, over = overPalette, plain = (k) => (time, t) => gradient(k[time], t);
const wet = (k, f) => (time, t) => mixRgb(gradient(k[time], t), hex(DEEP[time]), f);
const pulse = (i, n, p) => Math.pow(0.5 + 0.5 * Math.cos((i / n) * Math.PI * 2), p);
const R = {
  stone: base.ramp(22, plain(STONE)), fire: base.ramp(22, plain(FIRE)), sky: base.ramp(18, plain(SKY)), leaf: base.ramp(10, plain(LEAF)), slate: base.ramp(8, plain(SLATE)),
  wetStone: base.ramp(14, wet(STONE, 0.42)), wetFire: base.ramp(14, wet(FIRE, 0.34)), wetSky: base.ramp(10, wet(SKY, 0.3)),
  glint: base.ramp(20, (time, _, i) => mixRgb(hex(DEEP[time]), gradient(SKY[time], 0.12), 0.16 + 0.6 * pulse(i, 20, 3)), 6),
  warm: base.ramp(20, (time, _, i) => mixRgb(hex(DEEP[time]), gradient(FIRE[time], 0.85), 0.18 + 0.7 * pulse(i, 20, 3)), 7),
  flame: base.ramp(14, (_, __, i) => gradient(["#c83c18", "#ff7c1c", "#ffc040", "#fff4b8"], [0.2, 0.45, 0.7, 0.95, 1, 0.85, 0.6, 0.4, 0.55, 0.8, 1, 0.75, 0.5, 0.3][i]), 11),
  iron: base.ramp(5, (time, t) => mixRgb(gradient(["#0c0c14", "#34343c", "#8c8078"], t), hex(FIRE[time][2]), 0.2)),
};
const GLOW = { dawn: 0.6, day: 0.3, dusk: 0.9, night: 1 };
const O = {
  none: over.ramp(1, () => [0, 0, 0, 0]),
  glow: over.ramp(16, (time, _, i) => [255, 168, 72, GLOW[time] * (0.12 + 0.2 * [0.4, 0.7, 1, 0.8, 0.5, 0.65, 0.9, 0.6, 0.3, 0.5, 0.85, 1, 0.7, 0.45, 0.6, 0.35][i])], 9),
  spark: over.ramp(48, (_, __, i) => [255, 190, 90, i === 0 ? 1 : 0], 9),
  star: over.ramp(12, (time, _, i) => [235, 240, 255, { dawn: 0.2, day: 0, dusk: 0.4, night: 1 }[time] * [1, 0.9, 0.6, 0.3, 0.15, 0.3, 0.7, 1, 0.8, 0.5, 0.35, 0.8][i]], 2),
};

/** Noise that meets itself at the sides of the bay. */
const wrap = (x, y, s, seed = 0, ys = s) => {
  const a = (x / width) * Math.PI * 2, r = width / (Math.PI * 2 * s);
  return noise3(Math.cos(a) * r + 40, Math.sin(a) * r + 40, y / ys + seed * 17.3);
};
const wfbm = (x, y, s, seed) => (wrap(x, y, s, seed) * 4 + wrap(x, y, s / 2, seed + 1) * 2 + wrap(x, y, s / 4, seed + 2)) / 7;

/* ---------- the wall, as depth (towards you) and material ---------- */
const box = (u, v, hw, hh) => Math.max(Math.abs(u) - hw, Math.abs(v) - hh);
const mould = (d, w, high) => (d < 0 || d > w ? -1 : high * (0.55 + 0.45 * Math.abs(Math.sin((d / w) * Math.PI * 2.5))));
const FAN = 318, ROSE = 158;
function tracery(u, y) {
  // stone bars that divide the upper windows
  const v = FAN - y, a = Math.atan2(v, u), r = Math.hypot(u / 170, v / 80);
  const spoke = Math.abs(fract((a / Math.PI) * 7) - 0.5) * 2;
  return (1 - spoke) * r * 60 < 4.5 || Math.abs(r - 0.46) < 0.035 || r < 0.12;
}
function rose(u, y) {
  const v = ROSE - y, r = Math.hypot(u, v), a = Math.atan2(v, u) / (Math.PI * 2), petal = Math.abs(fract(a * 8) - 0.5) * 2;
  return (1 - petal) * r < 3.6 || Math.abs(r - 26) < 2.4 || r < 9 || (r > 44 && Math.abs(Math.hypot(r - 50, (0.5 - Math.abs(fract(a * 16) - 0.5)) * 40 - 10)) > 8.5);
}
function wall(x, y) {
  const X = ((x % width) + width) % width, u = X - width / 2, side = 210 - Math.abs(u); // side: distance from the pillar's middle
  const gap = box(u, y - (OPENING.y + OPENING.h / 2), OPENING.w / 2, OPENING.h / 2);
  if (gap < 0) return { d: -26, m: "sky" };
  // courses of block
  const row = Math.floor(y / 19), shift = row % 2 ? 0 : 21, col = Math.floor((X + shift) / 42), bx = fract((X + shift) / 42) * 42, by = fract(y / 19) * 19;
  const seam = Math.min(bx, 42 - bx, by, 19 - by), cell = hash3(((col % 10) + 10) % 10, row, 5);
  let d = (cell - 0.5) * 3 + 2.4 * smooth(0, 2.6, seam) + 3.2 * (wfbm(x, y, 11, 3) - 0.5), m = "stone";
  const lift = (v) => { if (v > d) d = v; };
  // fanlight over the great window
  const v = FAN - y;
  if (v > 0) {
    const e = (Math.hypot(u / 170, v / 80) - 1) * 80;
    if (e < 0) { if (tracery(u, y)) return { d: -4 + 3 * noise3(x * 0.3, y * 0.3, 2), m: "stone" }; return { d: -26, m: "sky" }; }
    lift(mould(e, 13, 11));
  }
  // rose window, high up
  const q = Math.hypot(u, ROSE - y);
  if (q < 60) { if (rose(u, y)) return { d: -3, m: "stone" }; return { d: -26, m: "sky" }; }
  lift(mould(q - 60, 10, 10));
  lift(mould(gap, 10, 11));
  if (y > FAN - 1 && y < OPENING.y && Math.abs(u) < 181) lift(10);
  // the slate under the window, where the name goes
  const slab = box(u, y - 572, 168, 18);
  if (slab < 0) return { d: slab > -3 ? 12 : 7 + 0.8 * wfbm(x, y, 8, 9), m: "slate" };
  if (y > 592) lift(9 + 3 * smooth(592, 597, y));
  // vault: a pointed arch between pillars, everything outside it leans forward
  if (y < 300) {
    const reach = -145 + Math.sqrt(Math.max(0, 330 * 330 - (300 - y) ** 2)), over = Math.abs(u) - reach;
    if (over > 0) lift(over < 15 ? 20 + 12 * Math.sin((over / 15) * Math.PI) : 16 + 2 * (cell - 0.5) + 1.6 * smooth(0, 2, seam));
  }
  // clustered pillar
  const capital = y > 290 && y < 326 ? 10 * smooth(326, 292, y) + (y < 297 ? 3 : 0) : 0, foot = y > 572 ? 9 * smooth(572, 590, y) : 0;
  const rad = 21 + capital + foot;
  if (y > 288 && side < rad) {
    const k = side / rad, flute = capital || foot ? 1.4 * Math.sin(y * 0.9) : 2.6 * Math.abs(Math.sin((X - 210) * 0.42));
    lift(34 * Math.sqrt(1 - k * k) + flute + capital * 0.5);
  }
  // ivy
  const hang = smooth(0.5, 0.62, wfbm(x, y * 0.35, 30, 20)) * smooth(-10, 60, y) * smooth(520, 250, y + 120 * wrap(x, 0, 24, 31));
  if (hang > 0.35 + 0.4 * hash3(X >> 1, y >> 1, 8) && q > 66) { d += 5 + 4 * hash3(X >> 1, y >> 1, 9); m = "leaf"; }
  return { d, m };
}

/* ---------- light ---------- */
const SUN = norm([-0.5, 0.62, 0.62]), TORCH_Y = 408;
function lit(x, y) {
  const w = wall(x, y);
  if (w.m === "sky") return w;
  const e = 1.2, n = norm([(wall(x - e, y).d - wall(x + e, y).d) / (2 * e), (wall(x, y + e).d - wall(x, y - e).d) / (2 * e), 1.1]);
  let shade = 1, hollow = 0;
  for (let i = 1; i <= 9; i++) {
    const s = i * 3.4, h = wall(x + SUN[0] * s, y - SUN[1] * s).d - (w.d + SUN[2] * s);
    if (h > 0) shade = Math.min(shade, 1 - clamp(h / 6));
  }
  for (const [ax, ay] of [[5, 0], [-5, 0], [0, 5], [0, -5], [11, 4], [-11, -4], [4, -11], [-4, 11]]) hollow += clamp((wall(x + ax, y + ay).d - w.d) / 16);
  const ao = 1 - 0.1 * hollow, high = smooth(-60, 420, y);
  const day = (0.1 + 0.5 * Math.max(0, n[0] * SUN[0] + n[1] * SUN[1] + n[2] * SUN[2]) * (0.35 + 0.65 * shade) + 0.1 * n[1]) * ao * (0.5 + 0.55 * high);
  let fire = 0;
  for (const tx of [0, width]) {
    const l = [tx - x, y - TORCH_Y, 52 - w.d], far = Math.hypot(...l), c = Math.max(0, (l[0] * n[0] + l[1] * n[1] + l[2] * n[2]) / far);
    fire += ((0.25 + c) * 1.35) / (1 + (far / 74) ** 2);
  }
  return { ...w, day, fire: fire * ao, n };
}
function skyValue(x, y) {
  return clamp((430 - y) / 420) * 0.9 + 0.1 - 0.3 * smooth(0.5, 0.72, wfbm(x, y * 2.4, 60, 40));
}

export function pixel(x, y) {
  if (y >= FOOT) return water(x, y);
  const s = lit(x, y);
  if (s.m === "sky") return [pick(R.sky, skyValue(x, y), x, y), hash3(x, y, 77) > 0.985 ? O.star.lo + Math.floor(hash3(x, y, 78) * 12) : 0];
  const wetness = smooth(FOOT - 26, FOOT, y) * 0.35, warm = s.fire / (s.fire + s.day * 1.1 + 0.03);
  if (s.m === "leaf") return [pick(R.leaf, 0.08 + s.day * 1.1 + s.fire * 0.4 + 0.3 * (hash3(x >> 1, y >> 1, 9) - 0.4), x, y), glow(x, y)];
  if (s.m === "slate") return [pick(R.slate, 0.1 + s.day * 0.7 + s.fire * 0.3, x, y), 0];
  const v = (s.day + s.fire * 0.85) * (1 - wetness);
  return [pick(warm > bayer(x + 1, y + 2) ? R.fire : R.stone, v, x, y), glow(x, y)];
}
const torchGap = (x, y) => Math.hypot(Math.min(x, width - x), (y - TORCH_Y + 6) * 0.9);
function glow(x, y) {
  const r = torchGap(x, y), k = smooth(96, 12, r);
  return k * 0.9 > bayer(x + 3, y + 1) ? pickCycle(O.glow, r * 0.012 + hash3(x >> 2, y >> 2, 3) * 0.12, x, y) : 0;
}
function water(x, y) {
  const near = (y - FOOT) / (height - FOOT), sway = (wrap(x, y, 34, 50, 2.2) - 0.5) * (5 + 26 * near), lift = (wrap(x, y, 22, 60, 1.7) - 0.5) * 16;
  if (y < FOOT + 2) return [pickCycle(R.glint, x / width + 0.3 * wrap(x, 0, 20, 70), x, y), 0];
  const yy = Math.min(FOOT - 2, FOOT - (y - FOOT) / SQUASH + lift), s = yy > 0 ? lit(((x + sway) % width + width) % width, yy) : { m: "stone", day: 0.05, fire: 0 };
  // broken highlights that slide along the surface; the phase closes on itself across the bay
  const crest = wrap(x, y, 26, 80, 1.5), torch = smooth(120, 0, Math.min(x, width - x)) * smooth(0.75, 0.05, near);
  if (crest > 0.665 - 0.07 * torch) return [pickCycle(torch > bayer(x, y) ? R.warm : R.glint, (x / width) * 3 + (y - FOOT) * 0.043 + crest, x, y), 0];
  if (s.m === "sky") return [pick(R.wetSky, 0.75 - 0.4 * near, x, y), 0];
  const warm = s.fire / (s.fire + s.day + 0.03), v = (s.day * 0.95 + s.fire * 0.9) * (1 - 0.45 * near) + 0.04;
  return [pick(warm > bayer(x + 1, y + 2) ? R.wetFire : R.wetStone, v, x, y), 0];
}

export function finish(b, o) {
  const put = (x, y, c) => { const k = y * width + (((x % width) + width) % width); b[k] = c; o[k] = 0; };
  // torch on each pillar, drawn across the seam
  for (let y = -16; y < 40; y++) for (let x = -13; x <= 13; x++) {
    const Y = TORCH_Y + y;
    if (y < 4) {
      const k = (y + 16) / 20, w = 6.6 * Math.sin(Math.PI * Math.pow(k, 0.62)) + 0.8, sway = 1.7 * Math.sin(y * 0.45);
      if (Math.abs(x - sway) < w) put(x, Y - 8, R.flame.lo + ((Math.floor(-y * 0.55 + Math.abs(x) * 0.8 + 40) % 14)));
    }
    const cup = y >= -5 && y < 5 && Math.abs(x) <= 9 - (y + 5) * 0.45, stem = y >= 5 && y < 34 && Math.abs(x) <= (y > 29 ? 5 : y % 9 === 0 ? 4 : 2);
    if (cup || stem) put(x, Y, R.iron.lo + Math.round(clamp(2.4 - x * 0.28 + (cup && y < -3 ? 2 : 0), 0, 4)));
  }
  for (let n = 0; n < 7; n++) for (let i = 0; i < 26; i++) {
    const x = Math.round((n % 2 ? 0 : 1) + (n - 3) * 1.6 + 5 * Math.sin(i * 0.3 + n * 2)), y = TORCH_Y - 26 - Math.round(i * 2.6), k = y * width + ((x + width) % width);
    o[k] = O.spark.lo + ((i + n * 7) % 48);
  }
}
