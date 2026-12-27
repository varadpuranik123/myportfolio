// A drink of coffee: the cup leaves its saucer, comes up to your mouth and tips over its
// near rim. Every frame is the solid cup seen again from your seat, at half size.
import { writeFileSync } from "node:fs";
import { clamp, mix, norm, dot, smooth, fbm } from "./lib.mjs";
import { png } from "./lib.mjs";
import { basePalette, overPalette } from "./world.mjs";
import { EYE, ray, paintThing } from "./table.mjs";
import { mug, SPOT, SUN } from "./still.mjs";

export { basePalette, overPalette };
export const reel = true;
const FW = 768, FH = 432, LIFT = 13, TIP = 11, DOWN = 14, N = LIFT + TIP + DOWN;
export const width = FW, height = FH * N;

const ease = (t) => t * t * (3 - 2 * t), P0 = [SPOT.mug.x, 0, SPOT.mug.z], P1 = [0.12, 4.12, 2.75], MOUTH = [0.05, 5.2, 1.36], RIM = [0, 1.12, -0.95], FULL = 1.12;
/** Where the cup is at a frame: the point it turns about, the turn, and the level of the coffee. */
function pose(i) {
  let k, tip, level = 0.92, drunk = 0;
  if (i < LIFT) { k = ease((i + 1) / LIFT); tip = 0; }
  else if (i < LIFT + TIP) { k = 1; tip = ease((i - LIFT + 1) / TIP); drunk = smooth(0.7, 1, (i - LIFT + 1) / TIP); }
  else { const t = (i - LIFT - TIP + 1) / DOWN; k = 1 - ease(smooth(0.22, 1, t)); tip = 1 - ease(smooth(0, 0.5, t)); level = 0.5; drunk = 1; }
  const base = P0.map((v, j) => mix(v, P1[j], k)); base[1] += 0.9 * Math.sin(k * Math.PI) * (1 - tip);
  const lip = base.map((v, j) => v + RIM[j]), at = lip.map((v, j) => mix(v, MOUTH[j], tip)), a = tip * FULL;
  const flat = base[1] + level, spill = at[1] - 0.05 - 0.3 * drunk;
  return { at, c: Math.cos(a), s: Math.sin(a), level: mix(flat, spill, smooth(0, 0.35, tip)) };
}
const POSES = Array.from({ length: N }, (_, i) => pose(i));
function local(P, x, y, z) {
  const dy = y - P.at[1], dz = z - P.at[2];
  return [x - P.at[0] + RIM[0], dy * P.c - dz * P.s + RIM[1], dy * P.s + dz * P.c + RIM[2]];
}
const shape = (P, x, y, z) => { const [u, v, w] = local(P, x, y, z), far = Math.hypot(u, v - 0.6, w) - 1.6; return far > 0.4 ? [far, "air"] : mug(u, v, w, 0, y - P.level); };

export function pixel(x, y) {
  const P = POSES[Math.floor(y / FH)], d = ray(x * 2 + 0.5, (y % FH) * 2 + 0.5);
  let t = 0.5, hit = null;
  for (let i = 0; i < 150 && t < 24; i++) { const h = shape(P, d[0] * t, EYE[1] + d[1] * t, d[2] * t); if (h[0] < 0.0012 * t && h[1] !== "air") { hit = h; break; } t += Math.max(h[0] * 0.8, 0.002); }
  if (!hit) return [0, 0, 0];
  const p = [d[0] * t, EYE[1] + d[1] * t, d[2] * t], e = 0.0018 * t, f = (a, b, c) => shape(P, a, b, c)[0], c0 = f(...p), n = norm([f(p[0] + e, p[1], p[2]) - c0, f(p[0], p[1] + e, p[2]) - c0, f(p[0], p[1], p[2] + e) - c0]);
  let shade = 1, s = 0.05;
  for (let i = 0; i < 30 && s < 4; i++) { const h = f(p[0] + n[0] * 0.03 + SUN[0] * s, p[1] + n[1] * 0.03 + SUN[1] * s, p[2] + n[2] * 0.03 + SUN[2] * s); if (h < 0.002) { shade = 0; break; } shade = Math.min(shade, (8 * h) / s); s += clamp(h, 0.04, 0.4); }
  let ao = 0;
  for (let i = 1; i <= 4; i++) { const h = 0.12 * i; ao += Math.max(0, h - f(p[0] + n[0] * h, p[1] + n[1] * h, p[2] + n[2] * h)) / h / (1 + i * 0.5); }
  const half = norm([SUN[0] - d[0], SUN[1] - d[1], SUN[2] - d[2]]);
  const h = { p, n, t, mat: hit[1], a: hit[2], b: 1, c: hit[4], sun: clamp(dot(n, SUN)) * clamp(shade) * (0.75 + 0.25 * fbm(p[0], p[2], 5, 2)), ao: clamp(1 - ao * 0.42), shine: clamp(dot(n, half)) ** 40 * shade };
  return [paintThing(h, x, y), 0, 1];
}
export function finish(base, over, region) {
  const sprites = [];
  for (let i = 0; i < N; i++) {
    let x0 = FW, x1 = 0, y0 = FH, y1 = 0;
    for (let y = 0; y < FH; y++) for (let x = 0; x < FW; x++) if (region[(i * FH + y) * FW + x]) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    const w = x1 - x0 + 1, h = y1 - y0 + 1, data = new Uint8Array(w * h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const k = (i * FH + y0 + y) * FW + x0 + x; data[y * w + x] = region[k] ? base[k] : 255; }
    sprites.push({ x: x0, y: y0, w, h, data });
  }
  if (process.env.SHEET) {
    const row = basePalette.rows[1], cols = 8, k = 4, sw = (FW / k) * cols, sh = (FH / k) * Math.ceil(N / cols), rgb = new Uint8Array(sw * sh * 3).fill(120);
    for (let i = 0; i < N; i++) for (let y = 0; y < FH / k; y++) for (let x = 0; x < FW / k; x++) { const q = (i * FH + y * k) * FW + x * k; if (region[q]) for (let j = 0; j < 3; j++) rgb[((Math.floor(i / cols) * (FH / k) + y) * sw + (i % cols) * (FW / k) + x) * 3 + j] = row[base[q] * 4 + j]; }
    writeFileSync(process.env.SHEET, png(rgb, sw, sh));
  }
  return { lift: LIFT, tip: TIP, down: DOWN, sprites };
}
