// The things on the table, as solid shapes (1 unit is about 10 cm). The seat view and
// every close-up look at these same shapes, so stepping closer shows more, never a blur.
import { clamp, mix, smooth, fract, hash1, noise3, fbm, norm, dot } from "./lib.mjs";

const len = Math.hypot;
const box = (x, y, z, a, b, c, r = 0) => { const p = Math.abs(x) - a + r, q = Math.abs(y) - b + r, s = Math.abs(z) - c + r; return len(Math.max(p, 0), Math.max(q, 0), Math.max(s, 0)) + Math.min(Math.max(p, q, s), 0) - r; };
const can = (x, y, z, r, h, e = 0.04) => { const p = len(x, z) - r + e, q = Math.abs(y) - h + e; return Math.min(Math.max(p, q), 0) + len(Math.max(p, 0), Math.max(q, 0)) - e; };
const ring = (x, y, z, R, r) => len(len(x, y) - R, z) - r;
const egg = (x, y, z, a, b, c) => { const k = len(x / a, y / b, z / c); return ((k - 1) * Math.min(a, b, c)) * (k > 1 ? 1 : 1); };
const rod = (x, y, z, a, b, r) => { const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], t = clamp(((x - a[0]) * dx + (y - a[1]) * dy + (z - a[2]) * dz) / (dx * dx + dy * dy + dz * dz)); return len(x - a[0] - dx * t, y - a[1] - dy * t, z - a[2] - dz * t) - r; };
const turn = (x, z, a) => [x * Math.cos(a) - z * Math.sin(a), x * Math.sin(a) + z * Math.cos(a)];

export const TABLE = { x: 0.9, z: 14.9, r: 8.8, hem: 5.8, floor: 6.7 };
export const SPOT = {
  laptop: { x: -4.1, z: 15.7, a: -0.2 }, notebook: { x: 0.35, z: 11.5, a: 0.12 }, spread: { x: 0.35, z: 11.5, a: 0.12 }, console: { x: 4.6, z: 11.3, a: -0.28 }, postcard: { x: 3.0, z: 16.3, a: -0.16 }, stand: { x: 3.0, z: 16.3, a: -0.16 },
  mug: { x: -3.7, z: 10.9 }, dish: { x: -3.7, z: 10.9 }, pot: { x: -0.2, z: 18.4 }, plate: { x: 6.9, z: 14.7 }, croissant: { x: 6.9, z: 14.7 }, croissant1: { x: 6.9, z: 14.7 }, croissant2: { x: 6.9, z: 14.7 }, croissant3: { x: 6.9, z: 14.7 }, jar: { x: 5.2, z: 19.9 }, cup2: { x: 7.2, z: 18.2 },
  chairL: { x: -12.4, z: 14.9, a: 0 }, chairR: { x: 14.2, z: 14.9, a: Math.PI },
};
/** Each returns [distance, material, local coordinates]. */
const near = (a, b) => (b[0] < a[0] ? b : a);
export const unit = norm;
/** level is how full it is; tilt it with the caller's own coordinates. */
export function mug(x, y, z, level = 0.92, surface = null) {
  const r = 0.62 + 0.34 * Math.sqrt(clamp(y / 1.12)), q = len(x, z), wall = Math.max(Math.abs(q - r) - 0.05, y - 1.12, -y + 0.1) * 0.86;
  const lipped = Math.min(wall, len(q - r, y - 1.12) - 0.055), foot = Math.max(q - r + 0.01, Math.abs(y - 0.12) - 0.07), ear = Math.max(ring(x - 1.0, y - 0.62, z, 0.3, 0.078), -(q - r));
  const inside = Math.max(q - r + 0.045, -y + 0.18), hit = [Math.min(lipped, foot, ear), "china", x, y, z];
  return near(hit, [Math.max(inside, surface === null ? y - level : surface), "coffee", x, y, z]);
}
export function dish(x, y, z) {
  const q = len(x, z), lip = 0.05 + 0.13 * smooth(0.7, 1.6, q);
  return [Math.max(q - 1.62, Math.abs(y - lip) - 0.045), "china", x, y, z];
}
export const cup = (x, y, z) => near(mug(x, y, z), dish(x, y, z));
export function pot(x, y, z) {
  const q = len(x, z), r = 1.05 * (0.62 + 0.42 * Math.sin(clamp(y / 2.6) * 2.5 + 0.35)) * (y > 2.3 ? 1 - 0.55 * smooth(2.3, 2.75, y) : 1);
  let d = Math.max(q - r, -y, y - 2.8) * 0.8;
  d = Math.min(d, len(x, y - 2.98, z) - 0.17, rod(x, y, z, [-0.85, 1.0, 0], [-1.7, 2.2, 0], 0.17), Math.max(ring(x - 0.95, y - 1.5, z, 0.72, 0.09), -(q - r)), can(x, y - 0.1, z, 0.95, 0.1));
  return [d, "silver", x, y, z];
}
/** Where the croissant ends after each bite, along its length. */
export const BITES = [-9, -0.8, -0.06, 0.66];
/** Its tip after each bite: the end that goes into the coffee. */
export const TIPS = [[-1.3, 0.42, 0.95], [-0.86, 0.5, 0.42], [-0.16, 0.62, 0.06], [0.56, 0.56, 0.28]];
export function croissant(x, y, z, eaten = 0, wet = false) {
  let d = 9;
  for (let i = -3; i <= 3; i++) { const a = i * 0.36, r = 0.62 * Math.cos(i * 0.4), cx = Math.sin(a) * 1.25, cz = (1 - Math.cos(a)) * 1.9; const [u, w] = turn(x - cx, z - cz, a); const q = egg(u, y - 0.16 - r * 0.72, w, 0.34, r * 0.8, r), h = clamp(0.5 + (d - q) / 0.2); d = mix(d, q, h) - 0.1 * h * (1 - h); } // rolls that run into each other
  d *= 0.8;
  if (!eaten) return [d, wet && x < -0.62 ? "soaked" : "bread", x, y, z];
  // a bite taken from the near side, so the soft inside shows; teeth leave round marks along it
  const c = BITES[eaten], cut = (x + 0.55 * (z - 0.3) - c) / 1.14, along = (z - 0.3 - 0.55 * (x - c)) / 1.14;
  let gone = Math.min(cut + 0.1, x - c + 0.12);
  for (const k of [-0.66, -0.22, 0.22, 0.66]) gone = Math.min(gone, len(cut + 0.12, along - k, (y - 0.6) * 0.3) - 0.25);
  return -gone > d ? [-gone, wet ? "soakedcrumb" : "crumb", x, y, z] : [d, wet && x < c + 0.74 ? "soaked" : "bread", x, y, z];
}
const plate = (x, y, z) => [Math.max(len(x, z - 0.2) - 1.95, Math.abs(y - 0.05 - 0.13 * smooth(1.2, 1.95, len(x, z - 0.2))) - 0.045), "china", x, y, z];
const STEMS = Array.from({ length: 17 }, (_, i) => { const a = hash1(i + 11) * 6.283, r = 1.25 * Math.sqrt(hash1(i + 41)); return { x: Math.cos(a) * r, z: Math.sin(a) * r * 0.7, y: 2.5 + 1.1 * hash1(i + 71), r: 0.27 + 0.13 * hash1(i + 91), kind: i % 5 === 0 ? "red" : i % 2 ? "gold" : "white" }; });
function jar(x, y, z) {
  const q = len(x, z);
  let hit = [Math.max(q - (0.62 - 0.12 * smooth(1.1, 1.5, y)), -y, y - 1.6), "glass", x, y, z];
  if (len(x, y - 2.6, z) > 3) return hit[0] > 2 ? [len(x, y - 1.8, z) - 2.4, "glass", x, y, z] : hit;
  for (const f of STEMS) {
    hit = near(hit, [rod(x, y, z, [f.x * 0.2, 1.3, f.z * 0.2], [f.x, f.y, f.z], 0.045), "stem", x, y, z]);
    const lx = x - f.x, ly = y - f.y, lz = z - f.z, a = Math.atan2(ly, lx), petal = f.r * (0.8 + 0.28 * Math.cos(a * 7));
    hit = near(hit, [egg(lx, ly, lz, petal, petal, f.r * 0.5) * 0.7, len(lx, ly) < f.r * 0.36 ? "seed" : f.kind, x, y, z]);
  }
  return hit;
}
/** The laptop's own space: x across, y up, z away from you; the screen leans back. */
export const LEAN = 0.42;
const UNIT = 4.04 / 14.5;
/** A real keyboard: [name, width] in key units, from the screen towards you. */
const ROWS = [
  [["ESC", 1.05], ..."1234567".split("").map((n) => ["F" + n, 1.034]), ["F8", 1.034], ["F9", 1.034], ["F10", 1.034], ["F11", 1.034], ["F12", 1.034], ["", 1.042]],
  [..."`1234567890-=".split("").map((k) => [k, 1]), ["DEL", 1.5]],
  [["TAB", 1.5], ..."QWERTYUIOP[]".split("").map((k) => [k, 1]), ["\\", 1]],
  [["CAPS", 1.8], ..."ASDFGHJKL;'".split("").map((k) => [k, 1]), ["RET", 1.7]],
  [["SHIFT", 2.3], ..."ZXCVBNM,./".split("").map((k) => [k, 1]), ["SHIFT", 2.2]],
  [["FN", 1], ["CTL", 1], ["OPT", 1], ["CMD", 1.25], ["", 5], ["CMD", 1.25], ["OPT", 1], ["<", 1], ["^", 1], [">", 1]],
];
const TOPS = [1.24, 1.06, 0.78, 0.5, 0.22, -0.06], DEEP = [0.18, 0.28, 0.28, 0.28, 0.28, 0.28];
/** Where a key is, on the laptop's own top: left, right, near, far. */
export function keyBox(name) {
  for (let r = 0; r < ROWS.length; r++) { let u = 0; for (const [k, wide] of ROWS[r]) { if (k === name) return [-2.02 + u * UNIT, -2.02 + (u + wide) * UNIT, TOPS[r] - DEEP[r], TOPS[r]]; u += wide; } }
}
/** Which key is under this spot: its name and the place on its face, 0..1 each way. */
export function keyAt(x, z) {
  const row = TOPS.findIndex((t, i) => z <= t && z > t - DEEP[i]);
  if (row < 0 || Math.abs(x) >= 2.02) return null;
  let u = (x + 2.02) / UNIT, i = 0;
  while (i < ROWS[row].length - 1 && u > ROWS[row][i][1]) u -= ROWS[row][i++][1];
  const [name, wide] = ROWS[row][i], v = (TOPS[row] - z) / DEEP[row], gap = 0.07;
  if (u < gap || u > wide - gap || v < gap || v > 1 - gap) return null;
  return { name, u: (u - gap) / (wide - 2 * gap), v: (v - gap) / (1 - 2 * gap), wide: wide - 2 * gap, tall: DEEP[row] / UNIT, row };
}
export function laptop(x, y, z) {
  let hit = [box(x, y - 0.09, z + 0.12, 2.35, 0.09, 1.62, 0.075), "shell", x, z, 0];
  if (y > 0.1 && y < 0.4 && Math.abs(x) < 2.1) {
    if (z > -0.38 && z < 1.28) hit = near(hit, keyAt(x, z) ? [(y - 0.212) * 0.7, "key", x, z, 0] : [(y - 0.181) * 0.7, "well", x, z, 0]);
    else if (Math.abs(x) < 0.86 && z > -1.6 && z < -0.48) hit = near(hit, [y - 0.186, "pad2", x, z, 0]);
  }
  const oz = z - 1.46, oy = y - 0.16, u = oy * Math.cos(LEAN) + oz * Math.sin(LEAN), w = -oy * Math.sin(LEAN) + oz * Math.cos(LEAN);
  hit = near(hit, [rod(x, y, z, [-1.7, 0.17, 1.5], [1.7, 0.17, 1.5], 0.075), "hinge", x, z, 0]);
  const lid = box(x, u - 1.55, w, 2.35, 1.55, 0.06, 0.055);
  return near(hit, [lid, w < 0 && Math.abs(x) < 2.27 && u > 0.1 && u < 3.03 ? "screen" : "shell", x, u, w]);
}
/** The notebook as it lies there: closed, its pen in two loops along the edge. The cover's picture is laid onto it by the page. */
export function notebook(x, y, z) {
  let hit = [box(x, y - 0.05, z, 1.14, 0.05, 1.62, 0.04), "cover", x, z, 0];
  hit = near(hit, [box(x, y - 0.24, z, 1.08, 0.16, 1.54, 0.02), "leaves", y, z, x]);
  hit = near(hit, [Math.min(box(x, y - 0.42, z, 1.14, 0.045, 1.62, 0.04), box(x + 1.09, y - 0.235, z, 0.05, 0.23, 1.62, 0.04)), "cover", x, z, 0]);
  for (const at of [-0.62, 0.62]) hit = near(hit, [box(x - 1.25, y - 0.2, z - at, 0.13, 0.13, 0.13, 0.06), "cover", x, z, 0]);
  return near(hit, [rod(x, y, z, [1.27, 0.21, -1.18], [1.27, 0.21, 1.18], 0.085), "pen", x, z, y]);
}
/** And open, the way it is once it has been opened in your hands. */
function spread(x, y, z) {
  const side = Math.abs(x), swell = 0.1 + 0.13 * Math.sin(clamp(side / 2.1) * 2.6);
  let hit = [box(x, y - 0.05, z, 2.28, 0.05, 1.62, 0.04), "cover", x, z, 0];
  hit = near(hit, [Math.max(side - 2.12, Math.abs(z) - 1.5, y - 0.08 - swell, -y) * 0.8, "page", x, z, y]);
  // the pen is kept in two loops along the edge, clear of the pages
  for (const at of [-0.62, 0.62]) hit = near(hit, [box(x - 2.39, y - 0.11, z - at, 0.13, 0.115, 0.13, 0.06), "cover", x, z, 0]);
  return near(hit, [rod(x, y, z, [2.4, 0.13, -1.18], [2.4, 0.13, 1.18], 0.085), "pen", x, z, y]);
}
/** The handheld's screen: half its width and height, and its middle. */
export const LCD = { w: 0.86, h: 0.7, z: 0.9 };
/** The shell's outline from above: how far in from its edge a spot is. */
export const rim = (x, z) => { const p = Math.abs(x) - 0.96, q = Math.abs(z) - 1.59; return 0.16 - (len(Math.max(p, 0), Math.max(q, 0)) + Math.min(Math.max(p, q), 0)); };
const line = (x, z, ax, az, bx, bz) => { const dx = bx - ax, dz = bz - az, t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)); return len(x - ax - dx * t, z - az - dz * t); };
/** Everything inside the handheld, seen through its shell: [distance, what it is]. */
function works(x, y, z) {
  const a = Math.abs(x), slab = (d, y0, half) => Math.max(d, Math.abs(y - y0) - half);
  let hit = [box(x, y - 0.1, z, 1.02, 0.02, 1.64, 0.02), "board"];
  const put = (d, what) => { if (d < hit[0]) hit = [d, what]; };
  // the pale metal shield covers the board, but for a window at the bottom left
  put(Math.max(box(x, y - 0.17, z, 1.0, 0.015, 1.62, 0.02), -box(x + 0.62, y - 0.17, z + 1.32, 0.31, 0.1, 0.26, 0.03)), "shield");
  // milky pads under the buttons
  put(slab(len(x + 0.56, z + 0.62) - 0.45, 0.26, 0.03), "rubber");
  put(slab(line(x, z, 0.78, -0.5, 0.34, -0.72) - 0.26, 0.26, 0.03), "rubber");
  put(slab(line(x, z, -0.2, -1.2, 0.22, -1.2) - 0.13, 0.26, 0.03), "rubber");
  // small parts in the window, and the speaker
  put(box(x + 0.7, y - 0.15, z + 1.36, 0.1, 0.03, 0.1, 0.01), "chip"); put(box(x + 0.45, y - 0.14, z + 1.24, 0.05, 0.02, 0.1, 0.01), "chip"); put(can(x + 0.46, y - 0.14, z + 1.46, 0.045, 0.03), "metal");
  put(can(x - 0.68, y - 0.21, z + 1.3, 0.34, 0.05), "speaker");
  // posts that hold the two halves together
  let post = Math.min(len(a - 0.95, z + 1.6), len(a - 0.98, z + 0.12), len(x - 0.02, z + 0.92), len(x - 0.14, z + 1.52), len(x + 0.02, z + 0.36));
  put(slab(post - 0.07, 0.2, 0.12), post < 0.034 ? "metal" : "post");
  return hit;
}
/** Looks on through the shell from a point on it. n is the way the shell faces there; the plastic bends the view. */
export function through(p, d, n) {
  const { x: X, z: Z, a } = SPOT.console, c = Math.cos(a), s = Math.sin(a), own = (v, o = 0, u = 0) => [(v[0] - o) * c - (v[2] - u) * s, v[1], (v[0] - o) * s + (v[2] - u) * c];
  const cosi = -dot(d, n), k = 1 - 0.55 * (1 - cosi * cosi), bent = norm(d.map((v, i) => 0.74 * v + (0.74 * cosi - Math.sqrt(k)) * n[i])), q = own(p, X, Z), e = own(bent);
  let t = 0.035;
  for (let i = 0; i < 60; i++) {
    const u = [q[0] + e[0] * t, q[1] + e[1] * t, q[2] + e[2] * t];
    if (u[1] < 0.03 || rim(u[0], u[2]) < 0.02 || u[1] > 0.42) return { what: "back", at: u, lit: 1, t };
    const h = works(...u);
    if (h[0] < 0.004) { const f = (x, y, z) => works(x, y, z)[0], b = f(...u), g = norm([f(u[0] + 0.006, u[1], u[2]) - b, f(u[0], u[1] + 0.006, u[2]) - b, f(u[0], u[1], u[2] + 0.006) - b]); return { what: h[1], at: u, lit: clamp(0.35 + 0.65 * g[1] - 0.25 * g[0] + 0.2 * g[2]), t }; }
    t += Math.max(h[0] * 0.8, 0.004);
  }
  return { what: "back", at: q, lit: 1, t };
}
export function gameboy(x, y, z) {
  let hit = [box(x, y - 0.2, z, 1.12, 0.2, 1.75, 0.16), "case", x, z, y];
  // a black glass front with a softly curved chin, and as much screen as will fit
  const chin = Math.max(box(x, y - 0.4, z - 0.82, 0.985, 0.03, 0.87, 0.028), 0.0 - z - 0.05 * (1 - (x / 0.985) ** 2) + 0.0);
  hit = near(hit, [chin, Math.abs(x) < LCD.w && Math.abs(z - LCD.z) < LCD.h ? "lcd" : "bezel", x, z, y]);
  hit = near(hit, [Math.min(box(x + 0.56, y - 0.44, z + 0.62, 0.34, 0.07, 0.115, 0.03), box(x + 0.56, y - 0.44, z + 0.62, 0.115, 0.07, 0.34, 0.03)), "pad", x, z, y]);
  hit = near(hit, [Math.min(can(x - 0.78, y - 0.44, z + 0.5, 0.17, 0.07), can(x - 0.34, y - 0.44, z + 0.72, 0.17, 0.07)), "button", x, z, y]);
  return near(hit, [Math.min(box(x + 0.2, y - 0.42, z + 1.2, 0.15, 0.05, 0.055, 0.03), box(x - 0.22, y - 0.42, z + 1.2, 0.15, 0.05, 0.055, 0.03)), "pad", x, z, y]);
}
export function postcard(x, y, z) {
  const lean = 0.42, u = y * Math.cos(lean) + z * Math.sin(lean), w = -y * Math.sin(lean) + z * Math.cos(lean);
  return [box(x, u - 1.1, w, 1.6, 1.1, 0.035, 0.02), w < 0 ? "back" : "card", x, u, w];
}
/** The block of wood the postcard leans in. It stays when the card is picked up. */
const stand = (x, y, z) => [box(x, y - 0.14, z - 0.2, 0.55, 0.14, 0.16, 0.04), "block", x, y, z];
/** A plain wooden chair with a cushion, facing +x. */
function chair(x, y0, z) {
  const y = y0 + TABLE.floor, s = Math.abs(z);
  let d = box(x, y - 4.5, z, 2.1, 0.16, 2.05, 0.1);
  d = Math.min(d, rod(x, y, s, [1.8, 0, 1.75], [1.8, 4.4, 1.75], 0.18), rod(x, y, s, [-1.8, 0, 1.75], [-1.9, 4.5, 1.75], 0.18), rod(x, y, s, [-1.9, 4.5, 1.75], [-2.7, 10.2, 1.75], 0.18), rod(x, y, s, [1.8, 1.7, 1.75], [-1.8, 1.7, 1.75], 0.11));
  for (const h of [6.4, 7.8, 9.2]) d = Math.min(d, box(x + 1.9 + (h - 4.5) * 0.14, y - h, z, 0.09, 0.36, 1.7, 0.06));
  return near([d, "cover", x, y, z], [box(x - 0.1, y - 4.86, z, 1.85, 0.2, 1.85, 0.18), "white", x, y, z]);
}

const THINGS = [
  ["laptop", laptop, 1, 3.6, 1.6], ["notebook", notebook, 2, 2.3, 0.3], ["spread", spread, 2, 3.1, 0.3], ["console", gameboy, 3, 2.3, 0.3], ["postcard", postcard, 4, 2.1, 1.1], ["mug", mug, 5, 1.7, 0.6], ["pot", pot, 6, 2.6, 1.5],
  ["dish", dish, 0, 1.9, 0.1], ["plate", plate, 0, 2.3, 0.1], ["croissant", croissant, 7, 2.1, 0.6], ...[1, 2, 3].map((n) => [`croissant${n}`, (x, y, z) => croissant(x, y, z, n), 7, 2.1, 0.6]), ["jar", jar, 0, 3.4, 2], ["cup2", cup, 0, 1.9, 0.6], ["stand", stand, 0, 0.8, 0.1], ["chairL", chair, 0, 6.4, -2.6], ["chairR", chair, 0, 6.4, -2.6],
];
/** Which things are there, and whether the table is too. */
export const props = (names, cloth = true) => ({ list: THINGS.filter(([name]) => names.includes(name)).map(([name, shape, id, bound, mid]) => { const { x, z, a = 0 } = SPOT[name]; return { shape, id, bound, mid, x, z, a, c: Math.cos(a), n: Math.sin(a) }; }), cloth });
/** Nearest thing to a point: [distance, material, a, b, c, region]. */
export function scene(x, y, z, set) {
  let hit = [99, "air", 0, 0, 0, 0];
  if (set.cloth) {
    const dx = x - TABLE.x, dz = z - TABLE.z, q = len(dx, dz);
    if (q < TABLE.r - 0.5 && y > -0.1) hit = [y, "cloth", x, z, 0, 0];
    else if (q > TABLE.r + 3 || y > 2) hit = [Math.max(q - TABLE.r - 1, y) * 0.9, "air", 0, 0, 0, 0];
    else {
    const down = clamp(-y / TABLE.hem), a = Math.atan2(dz, dx);
    const r = TABLE.r + down * (0.4 + 0.42 * Math.sin(a * 17 + 1.4 * Math.sin(a * 5))), p = q - r + 0.16, u = y + 0.16;
    const drum = Math.max(Math.min(Math.max(p, u), 0) + len(Math.max(p, 0), Math.max(u, 0)) - 0.16, -TABLE.hem - y - 0.14 * Math.sin(a * 17 + 2));
    hit = [y < -0.1 ? drum * 0.75 : drum, "cloth", x, z, y < -0.12 ? 1 : 0, 0];
    }
  }
  for (const s of set.list) {
    const dx = x - s.x, dz = z - s.z, far = len(dx, y - s.mid, dz) - s.bound;
    if (far > 0.6) { if (far < hit[0]) hit = [far, "air", 0, 0, 0, 0]; continue; }
    const h = s.shape(dx * s.c - dz * s.n, y, dx * s.n + dz * s.c);
    if (h[0] < hit[0]) hit = [h[0], h[1], h[2], h[3], h[4], s.id];
  }
  return hit;
}

export const SUN = norm([-0.5, 0.76, -0.42]);
/**
 * Follows a ray to whatever it meets, and says how that is lit; null if it meets nothing.
 * from = where to start looking, fine = the size of the smallest detail that matters.
 */
export function look(o, d, at, { from = 1, far = 40, fine = 0.02, floor = -99, sun: S = SUN, leaves = 1 } = {}) {
  let t = from, hit = null;
  for (let i = 0; i < 190 && t < far; i++) {
    const y = o[1] + d[1] * t;
    if (y < floor) return null;
    const h = at(o[0] + d[0] * t, y, o[2] + d[2] * t);
    if (h[0] < fine && h[1] !== "air") { hit = h; break; }
    t += Math.max(h[0] * 0.82, fine * 0.3);
  }
  if (!hit) return null;
  const p = [o[0] + d[0] * t, o[1] + d[1] * t, o[2] + d[2] * t], e = Math.max(0.006, fine * 1.4), f = (a, b, c) => at(a, b, c)[0], c0 = f(...p), lift = 0.02 + fine;
  const n = norm([f(p[0] + e, p[1], p[2]) - c0, f(p[0], p[1] + e, p[2]) - c0, f(p[0], p[1], p[2] + e) - c0]);
  let shade = 1, s = 0.06;
  for (let i = 0; i < 40 && s < 9; i++) { const h = f(p[0] + n[0] * lift + S[0] * s, p[1] + n[1] * lift + S[1] * s, p[2] + n[2] * lift + S[2] * s); if (h < 0.002) { shade = 0; break; } shade = Math.min(shade, (9 * h) / s); s += clamp(h, 0.04, 0.6); }
  let ao = 0;
  for (let i = 1; i <= 4; i++) { const h = 0.13 * i; ao += Math.max(0, h - f(p[0] + n[0] * h, p[1] + n[1] * h, p[2] + n[2] * h)) / h / (1 + i * 0.5); }
  // sunlight arrives in patches, through the leaves
  const leaf = 1 - 0.7 * leaves * (1 - smooth(0.4, 0.56, fbm(p[0] * 0.42 + 3, p[2] * 0.42, 5, 3))), sun = clamp(dot(n, S)) * clamp(shade) * leaf;
  const half = norm([S[0] - d[0], S[1] - d[1], S[2] - d[2]]);
  const inside = hit[1] === "case" ? through(p, d, n) : null;
  return { inside, face: clamp(-dot(d, n)), bounce: dot(norm(d.map((v, i) => v - 2 * dot(d, n) * n[i])), norm([-0.3, 0.86, 0.42])), p, n, t, mat: hit[1], a: hit[2], b: hit[3], c: hit[4], id: hit[5] ?? 0, sun, ao: clamp(1 - ao * 0.42), shine: Math.pow(clamp(dot(n, half)), 40) * shade };
}

/** The tablecloth's weave and hem, 0..1. */
export const weave = (x, z) => 0.035 * (noise3(x * 9, z * 9, 1) - 0.5) + 0.05 * (noise3(x * 0.7, z * 1.4, 4) - 0.5) + (Math.abs(fract(x * 0.5 + z * 0.5) - 0.5) > 0.485 || Math.abs(fract(x * 0.5 - z * 0.5) - 0.5) > 0.485 ? -0.05 : 0);
export { mix };
