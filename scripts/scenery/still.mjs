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

export const TABLE = { z: 15.4, r: 9.6 };
export const SPOT = {
  laptop: { x: -4.5, z: 16.4, a: -0.24 }, notebook: { x: 0.35, z: 13.2, a: 0.1 }, console: { x: 4.05, z: 13.0, a: -0.3 }, postcard: { x: 3.0, z: 17.6, a: -0.2 },
  cup: { x: -3.1, z: 12.0 }, bread: { x: 6.7, z: 15.6 }, pot: { x: -0.5, z: 19.2 }, jar: { x: 5.9, z: 19.6 }, cup2: { x: 7.4, z: 18.6 },
  dish: { x: -3.1, z: 12.0 }, mug: { x: -3.1, z: 12.0 },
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
const cup = (x, y, z) => near(mug(x, y, z), dish(x, y, z));
function pot(x, y, z) {
  const q = len(x, z), r = 1.05 * (0.62 + 0.42 * Math.sin(clamp(y / 2.6) * 2.5 + 0.35)) * (y > 2.3 ? 1 - 0.55 * smooth(2.3, 2.75, y) : 1);
  let d = Math.max(q - r, -y, y - 2.8) * 0.8;
  d = Math.min(d, len(x, y - 2.98, z) - 0.17, rod(x, y, z, [-0.85, 1.0, 0], [-1.7, 2.2, 0], 0.17), Math.max(ring(x - 0.95, y - 1.5, z, 0.72, 0.09), -(q - r)), can(x, y - 0.1, z, 0.95, 0.1));
  return [d, "silver", x, y, z];
}
function bread(x, y, z) {
  let d = 9;
  for (let i = -3; i <= 3; i++) { const a = i * 0.36, r = 0.62 * Math.cos(i * 0.4), cx = Math.sin(a) * 1.25, cz = (1 - Math.cos(a)) * 1.9; const [u, w] = turn(x - cx, z - cz, a); d = Math.min(d, egg(u, y - 0.16 - r * 0.72, w, 0.3, r * 0.8, r)); }
  const plate = Math.max(len(x, z - 0.2) - 1.95, Math.abs(y - 0.05 - 0.13 * smooth(1.2, 1.95, len(x, z - 0.2))) - 0.045);
  return near([d * 0.8, "bread", x, y, z], [plate, "china", x, y, z]);
}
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
export function notebook(x, y, z) {
  const side = Math.abs(x), swell = 0.1 + 0.13 * Math.sin(clamp(side / 2.1) * 2.6);
  let hit = [box(x, y - 0.05, z, 2.28, 0.05, 1.62, 0.04), "cover", x, z, 0];
  hit = near(hit, [Math.max(side - 2.12, Math.abs(z) - 1.5, y - 0.08 - swell, -y) * 0.8, "page", x, z, y]);
  return near(hit, [rod(x, y, z, [1.0, 0.36, -1.75], [2.5, 0.3, -0.5], 0.085), "pen", x, z, y]);
}
export function gameboy(x, y, z) {
  let hit = [box(x, y - 0.2, z, 1.12, 0.2, 1.75, 0.16), "case", x, z, y];
  hit = near(hit, [box(x, y - 0.4, z - 0.72, 0.92, 0.03, 0.78, 0.03), Math.abs(x) < 0.74 && Math.abs(z - 0.74) < 0.6 ? "lcd" : "bezel", x, z, y]);
  hit = near(hit, [Math.min(box(x + 0.55, y - 0.44, z + 0.62, 0.34, 0.07, 0.115, 0.03), box(x + 0.55, y - 0.44, z + 0.62, 0.115, 0.07, 0.34, 0.03)), "pad", x, z, y]);
  hit = near(hit, [Math.min(can(x - 0.78, y - 0.44, z + 0.46, 0.19, 0.07), can(x - 0.36, y - 0.44, z + 0.72, 0.19, 0.07)), "button", x, z, y]);
  return near(hit, [Math.min(box(x + 0.16, y - 0.42, z + 1.24, 0.17, 0.05, 0.05, 0.03), box(x - 0.24, y - 0.42, z + 1.24, 0.17, 0.05, 0.05, 0.03)), "pad", x, z, y]);
}
export function postcard(x, y, z) {
  const lean = 0.42, u = y * Math.cos(lean) + z * Math.sin(lean), w = -y * Math.sin(lean) + z * Math.cos(lean);
  return near([box(x, u - 1.1, w, 1.6, 1.1, 0.035, 0.02), w < 0 ? "card" : "paper", x, u, w], [box(x, y - 0.14, z - 0.2, 0.55, 0.14, 0.16, 0.04), "block", x, y, z]);
}

const THINGS = [
  ["laptop", laptop, 1, 3.6, 1.6], ["notebook", notebook, 2, 3.1, 0.3], ["console", gameboy, 3, 2.3, 0.3], ["postcard", postcard, 4, 2.1, 1.1],
  ["cup", cup, 5, 1.9, 0.6], ["dish", dish, 0, 1.9, 0.1], ["mug", mug, 5, 1.7, 0.6], ["bread", bread, 0, 2.3, 0.4], ["pot", pot, 0, 2.6, 1.5], ["jar", jar, 0, 3.4, 2], ["cup2", cup, 0, 1.9, 0.6],
];
/** Nearest thing on the table to a point: [distance, material, a, b, c, region]. */
export function scene(x, y, z, only) {
  let hit = [y, "cloth", x, z, 0, 0];
  const q = len(x, z - TABLE.z);
  if (q > TABLE.r - 1) hit = [Math.max(y, q - TABLE.r), "cloth", x, z, 0, 0];
  for (const [name, shape, id, bound, mid] of THINGS) {
    if (only ? !only.includes(name) : name === "dish" || name === "mug") continue;
    const s = SPOT[name], dx = x - s.x, dz = z - s.z, far = len(dx, y - mid, dz) - bound;
    if (far > 0.6) { if (far < hit[0]) hit = [far, "air", 0, 0, 0, 0]; continue; }
    const [lx, lz] = s.a ? turn(dx, dz, s.a) : [dx, dz], h = shape(lx, y, lz);
    if (h[0] < hit[0]) hit = [...h, id];
  }
  return hit;
}

export const SUN = norm([-0.5, 0.76, -0.42]);
/** Follows a ray to the table; returns what it met and how it is lit, or null. */
export function look(o, d, tMax, { only, floor = -0.02 } = {}) {
  let t = 1, hit = null;
  for (let i = 0; i < 170 && t < tMax; i++) {
    const p = [o[0] + d[0] * t, o[1] + d[1] * t, o[2] + d[2] * t];
    if (p[1] < floor) return null;
    const h = scene(...p, only);
    if (h[0] < 0.0011 * t && h[1] !== "air") { hit = h; break; }
    t += Math.max(h[0] * 0.82, 0.003);
  }
  if (!hit) return null;
  const p = [o[0] + d[0] * t, o[1] + d[1] * t, o[2] + d[2] * t], e = 0.0016 * t, f = (a, b, c) => scene(a, b, c, only)[0], c0 = f(...p);
  const n = norm([f(p[0] + e, p[1], p[2]) - c0, f(p[0], p[1] + e, p[2]) - c0, f(p[0], p[1], p[2] + e) - c0]);
  let shade = 1, s = 0.06;
  for (let i = 0; i < 40 && s < 9; i++) { const h = f(p[0] + n[0] * 0.03 + SUN[0] * s, p[1] + n[1] * 0.03 + SUN[1] * s, p[2] + n[2] * 0.03 + SUN[2] * s); if (h < 0.002) { shade = 0; break; } shade = Math.min(shade, (9 * h) / s); s += clamp(h, 0.04, 0.6); }
  let ao = 0;
  for (let i = 1; i <= 4; i++) { const h = 0.13 * i; ao += Math.max(0, h - f(p[0] + n[0] * h, p[1] + n[1] * h, p[2] + n[2] * h)) / h / (1 + i * 0.5); }
  // sunlight arrives in patches, through the oak
  const leaf = smooth(0.4, 0.56, fbm(p[0] * 0.42 + 3, p[2] * 0.42, 5, 3)), sun = clamp(dot(n, SUN)) * clamp(shade) * (0.3 + 0.7 * leaf);
  const half = norm([SUN[0] - d[0], SUN[1] - d[1], SUN[2] - d[2]]);
  return { p, n, t, mat: hit[1], a: hit[2], b: hit[3], c: hit[4], id: hit[5], sun, ao: clamp(1 - ao * 0.42), shine: Math.pow(clamp(dot(n, half)), 40) * shade };
}

/** The tablecloth's weave and hem, 0..1. */
export const weave = (x, z) => 0.035 * (noise3(x * 9, z * 9, 1) - 0.5) + 0.05 * (noise3(x * 0.7, z * 1.4, 4) - 0.5) + (Math.abs(fract(x * 0.5 + z * 0.5) - 0.5) > 0.485 || Math.abs(fract(x * 0.5 - z * 0.5) - 0.5) > 0.485 ? -0.05 : 0);
export { mix };
