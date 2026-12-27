// The back of the postcard, lying on the cloth.
import { palettes, camera, shoot, blur, card, Sheet, pick, hash3, W, H } from "./near.mjs";
const P = palettes();
export const basePalette = P.base, overPalette = P.over, width = W, height = H;
const ray = camera({ at: [-0.6, 0, 14.4], right: [0.99, 0, -0.14], up: [0.14, 0, 0.99], per: 176, sx: 700, sy: 440 });
export const pixel = shoot(ray, ["cup", "bread", "jar", "console"], P, blur(P.R));
export function finish(base, over, region) {
  const s = new Sheet(W, H, base, over, region), { R } = P, x = 330, y = 160, w = 876, h = 544;
  card(s, R, x, y, w, h);
  for (let j = 60; j < h - 40; j++) s.dab(x + w * 0.53, y + j, R.paper, 0.1, 0);
  // stamp: Fuji, with a perforated edge, and a wavy postmark
  const sx = x + w - 134, sy = y + 26, sw = 108, sh = 128;
  for (let j = 0; j < sh; j++) for (let i = 0; i < sw; i++) {
    const e = Math.min(i, j, sw - 1 - i, sh - 1 - j), hole = Math.hypot(((i + 4.5) % 9) - 4.5, Math.min(j, sh - 1 - j)) < 3 || Math.hypot(((j + 4.5) % 9) - 4.5, Math.min(i, sw - 1 - i)) < 3;
    if (hole) continue;
    if (e < 8) { s.dab(sx + i, sy + j, R.white, 0.95); continue; }
    const u = (i - sw / 2) / (sw / 2), v = j / sh, top = 0.74 - 0.42 * Math.exp(-Math.abs(u) * 2.6), sun = Math.hypot(i - 78, j - 34) < 12;
    if (v > 0.84) s.dab(sx + i, sy + j, R.grass, 0.4 + 0.3 * hash3(i >> 1, j >> 1, 1)); else if (v > top) s.dab(sx + i, sy + j, v < top + 0.13 + 0.05 * Math.sin(i * 0.5) ? R.white : R.sky, v < top + 0.13 + 0.05 * Math.sin(i * 0.5) ? 0.95 : 0.72 - 0.2 * u);
    else s.dab(sx + i, sy + j, sun ? R.red : R.heat, sun ? 0.62 : 0.95 - 0.5 * v);
  }
  for (let k = 0; k < 5; k++) for (let i = 0; i < 150; i++) for (const t of [0, 1]) if (hash3(i, k, 6) > 0.12) s.put(sx - 104 + i, Math.round(sy + 54 + k * 11 + 4 * Math.sin(i * 0.16)) + t, pick(R.dark, 0.75, i, k, 0));
  for (let a = 0; a < 900; a++) { const q = (a / 900) * 6.283, r = 38 - (a % 2) * 7; s.put(Math.round(sx - 72 + r * Math.cos(q)), Math.round(sy + 76 + r * Math.sin(q)), pick(R.dark, 0.7, a, 0, 0)); }
  return { frames: { card: { x, y, w, h }, message: { x: x + 40, y: y + 44, w: w * 0.53 - 74, h: h - 88 }, address: { x: x + w * 0.53 + 34, y: y + 186, w: w * 0.47 - 70, h: h - 222 } } };
}
