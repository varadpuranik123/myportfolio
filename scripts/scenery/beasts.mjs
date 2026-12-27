// Animals, drawn as frames so they can move when someone points at them.
import { clamp, hash3, smooth } from "./lib.mjs";

/** down 0..1 lowers the head to the grass; chew and tail are small movements. */
export function horse(s, R, x, y, k, { down = 0, chew = 0, tail = 0, flip = 1, coat = R.hide, mane = R.dark } = {}) {
  const M = coat, D = mane, a = down, hx = -17 - 3 * a, hy = -27 + 22 * a, nx = -20.5 - 1.5 * a, ny = -23.5 + 22.6 * a + chew;
  s.limbs([
    [-9.5, -12, 2, -10.4, -5.5, 1.25, M, -4, -0.14], [-10.4, -5.5, 1.2, -10, -0.6, 1, M, -4, -0.14], [-10, -0.8, 1.15, -10.4, 0, 1.1, D, -4], [9, -12, 2.5, 11.4, -6, 1.35, M, -4, -0.14], [11.4, -6, 1.2, 10, -0.6, 1, M, -4, -0.14], [10, -0.8, 1.15, 9.8, 0, 1.1, D, -4],
    [-7, -15, 5.2, 0, -14.4, 5, M], [0, -14.4, 5, 8.4, -15.2, 5.7, M],
    [-7.6, -12, 2.6, -7.2, -6, 1.4, M, 2], [-7.2, -6, 1.3, -7.4, -0.8, 1.05, M, 2], [-7.4, -0.8, 1.25, -7.8, 0, 1.2, D, 2], [8.4, -12.6, 3.4, 7.2, -6.4, 1.5, M, 2], [7.2, -6.4, 1.3, 7.8, -0.8, 1.05, M, 2], [7.8, -0.8, 1.25, 7.4, 0, 1.2, D, 2],
    [-10, -17, 4, hx, hy, 2.4, M, 1.4], [hx, hy, 2.5, nx, ny, 1.6, M, 2.4], [nx, ny, 1.5, nx - 0.6, ny + 0.6, 1.3, D, 2.6, 0.2],
    [-8.4, -20.4, 1.6, hx + 1.6, hy - 1.4, 1.2, D, 3], [hx + 0.6, hy - 2.4, 0.8, hx + 1, hy - 4.6, 0.35, M, 3.4],
    [13.4, -17, 1.4, 15.4 + tail * 1.4, -11, 1.5, D, 1], [15.4 + tail * 1.4, -11, 1.5, 15 + tail * 4, -4.6, 0.8, D, 1],
  ], x, y, k, { flip });
  for (let j = 0; j < Math.max(1, k * 0.7); j++) s.dab(x + flip * (hx - 0.6) * k, y + (hy - 0.4) * k + j, R.dark, 0);
}
/** tip 0..1 turns the duck tail-up to feed; wag moves the tail. */
export function duck(s, R, x, y, k, { tip = 0, wag = 0, flip = 1, head = R.wood } = {}) {
  const a = tip * 1.35, c = Math.cos(a), n = Math.sin(a), at = (u, v) => [u * c + v * n, v * c - u * n * -1 * -1];
  const pt = (u, v) => { const [X, Y] = at(u, v); return [X, Y - 3.2 + 1.6 * tip]; };
  const L = (u1, v1, r1, u2, v2, r2, ramp, z = 0, sh = 0) => [...pt(u1, v1), r1, ...pt(u2, v2), r2, ramp, z, sh];
  s.limbs([L(-3.4, 0, 3, 3.6, -0.4, 2.6, R.white), L(3.6, -0.8, 1.6, 6.4 + wag, -2.4 - Math.abs(wag) * 0.4, 0.6, R.white), L(-1.6, -0.8, 2, 3, -0.8, 1.5, R.bark, 1.6, 0.25), L(-4.6, -1, 1.6, -5, -4.6, 1.3, R.white, 0.6), L(-5.2, -5.6, 2.05, -5.2, -5.2, 2, head, 1.4), L(-6.8, -5.2, 0.8, -9, -4.7, 0.55, R.gold, 1.4)], x, y, k, { flip, clipY: y + 0.4 });
}
/** The cat on the chair: paw 0..1 lifts it to be licked, tail sways -1..1. */
export function cat(s, R, x, y, k, { paw = 0, lick = 0, tail = 0, blink = 0 } = {}) {
  const C = R.white, o = R.fur, hy = -21 + 2.2 * paw + lick;
  s.limbs([
    [6, -3.4, 2, 11 + tail, -1, 1.7, C, -1], [11 + tail, -1, 1.7, 14 + 2 * tail, 5, 1.5, C, -1], [14 + 2 * tail, 5, 1.5, 12.6 + 3.4 * tail, 10, 1.3, o, -1],
    [2, -6, 6.2, 0, -14, 4.6, C], [4, -9, 4.4, 3, -13, 3.2, o, 1.6, 0.1], [4, -3, 4, 7, -2.6, 3, C, 1], [-2.6, -9, 2.2, -3.4, -1.2, 1.7, C, 3], [1, -8, 2, 0.6, -1.2, 1.7, C, 3],
    [-1, hy, 5.2, 0.4, hy + 0.4, 5, C, 4], [2, hy - 2, 3.6, 3.4, hy - 0.6, 2.8, o, 5.6, 0.08], [-4.4, hy - 3.6, 1.9, -5.4, hy - 7, 0.6, C, 4], [3, hy - 3.8, 1.9, 4.4, hy - 7, 0.6, o, 4.4], [-3.4, hy + 2, 1.7, -1.6, hy + 2, 1.8, C, 7.4, 0.1],
    ...(paw ? [[-2.8, -9.4, 2.1, -6 * paw - 2.6 * (1 - paw), -11 - 1.6 * paw, 1.8, C, 7], [-6 * paw - 2.6 * (1 - paw), -11 - 1.6 * paw, 1.8, -4.4, -9 - 7.6 * paw + lick, 1.7, C, 9.4]] : []),
  ], x, y, k);
  const dot = (u, v, w, h, ramp, t) => { for (let j = 0; j < h * k; j++) for (let i = 0; i < w * k; i++) s.dab(x + u * k + i, y + v * k + j, ramp, t); };
  const eye = blink || paw > 0.6 ? 0.45 : 1.5;
  dot(-4.6, hy - 0.8, 1.1, eye, R.dark, 0.1); dot(-0.4, hy - 0.8, 1.1, eye, R.dark, 0.1); dot(-3, hy + 1, 1, 0.7, R.red, 0.6);
}
/** The shiba: up 0..1 lifts the head, wag swings the tail. */
export function dog(s, R, x, y, k, { up = 0, wag = 0, ear = 0 } = {}) {
  const hy = -9 - 9 * up, hx = -16 - up, F = R.fur, W = R.white;
  s.limbs([
    [-11, -7, 6.4, 10, -7.4, 7.2, F], [-9, -4.4, 4, 6, -4, 4, W, 2.4, 0.05], [-12, -9, 5, hx + 1, hy + 1, 4.6, F, 1.6], [-13, -7, 3.6, hx + 1, hy + 4, 3.2, W, 3, 0.05],
    [hx, hy, 5.4, hx - 1, hy + 1, 5, F, 4], [hx - 3, hy + 2.2, 3, hx - 6.6, hy + 2.6, 2, W, 6], [hx - 7.8, hy + 1.6, 1, hx - 7.6, hy + 1.8, 0.9, R.dark, 8.4],
    [hx + 2, hy - 4, 2, hx + 3 + ear, hy - 7.6, 0.7, F, 5], [hx - 2.6, hy - 4, 1.9, hx - 3 + ear, hy - 7.4, 0.7, F, 5],
    [-10, -2, 2.4, -19, -1.6, 2, W, 6], [9, -2, 2.8, 1, -1.5, 2.1, W, 6], [15, -10, 3.2, 14 + wag * 3, -16, 3, F, 3], [14 + wag * 3, -16, 3, 10 + wag * 5, -17.6, 2.3, W, 4],
  ], x, y, k);
  for (let i = 0; i < 1.5 * k; i++) for (let j = 0; j < (up > 0.4 ? 1.7 : 0.5) * k; j++) s.dab(x + (hx - 2.6) * k + i, y + (hy - 0.6) * k + j, R.dark, 0);
}
export { clamp, hash3, smooth };
