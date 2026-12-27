// A refill. The kettle comes over from the back of the table, tips, and pours.
import { mix, smooth } from "./lib.mjs";
import { frames } from "./paint.mjs";
import { R, basePalette, overPalette } from "./world.mjs";
import { pot, look, SPOT } from "./still.mjs";
import { SEAT, CENTRE, seen, eyeOn, spot, paint } from "./seat.mjs";
import { LEVELS } from "./levels.mjs";
import { cut } from "./lift.mjs";

export { basePalette, overPalette };
export const reel = true;
const W = 1536, H = 864, MOVE = 15, TIP = 9, N = MOVE + TIP, LEAN = 0.75, SPOUT = [-1.8, 0.8];
export const width = W, height = H * N;
const ease = (t) => t * t * (3 - 2 * t), m = SPOT.mug, OUT = 2.45; // how high above the cloth the spout pours from
const home = [SPOT.pot.x, 1.4, SPOT.pot.z], over = [m.x - (SPOUT[0] * Math.cos(LEAN) - SPOUT[1] * Math.sin(LEAN)), OUT - (SPOUT[0] * Math.sin(LEAN) + SPOUT[1] * Math.cos(LEAN)), m.z];
const ray = eyeOn(CENTRE, seen(CENTRE, SEAT));
const POSES = Array.from({ length: N }, (_, i) => {
  const k = ease(Math.min(1, (i + 1) / MOVE)), a = LEAN * ease(Math.max(0, (i + 1 - MOVE) / TIP)), at = home.map((v, j) => mix(v, over[j], k)), c = Math.cos(a), s = Math.sin(a);
  at[1] += 1.5 * Math.sin(k * Math.PI);
  const [x, y, per, far] = spot(at, SEAT);
  return { x, y, r: 2.75 * per, far, shape(X, Y, Z) { const u = X - at[0], v = Y - at[1], w = Z - at[2], gap = Math.hypot(u, v, w) - 2.3; return gap > 0.4 ? [gap, "air"] : pot(u * c + v * s, v * c - u * s + 1.4, w); } };
});
export function pixel(x, y) {
  const P = POSES[Math.floor(y / H)], v = y % H;
  if (Math.abs(x - P.x) > P.r || Math.abs(v - P.y) > P.r) return [0, 0, 0];
  const { o, d } = ray(x, v), h = look(o, d, P.shape, { from: P.far - 6, far: P.far + 6, fine: 0.007, leaves: 0.4 });
  return h ? [paint(h, x, v), 0, 1] : [0, 0, 0];
}
export function finish(base, _, region) {
  const [x, top] = spot([m.x, OUT, m.z], SEAT), end = LEVELS.map((l) => spot([m.x, Math.max(l, 0.66), m.z], SEAT)[1]), box = { x: Math.round(x) - 12, y: Math.round(top) - 2, w: 25, h: Math.ceil(end[0] - top) + 8 };
  // the falling coffee, a little shorter as the cup fills
  const stream = frames("stream", 0, box, LEVELS.length, (s, i) => {
    for (let y = top; y <= end[i]; y++) { const t = (y - top) / (end[0] - top), half = 4.6 - 1.5 * smooth(0, 0.5, t) + 0.7 * Math.sin(t * 13 + i * 2.2), mid = x + 0.9 * Math.sin(t * 7 + i * 1.7); for (let k = -half; k <= half; k++) s.dab(mid + k, y, R.coffee, 0.42 - 0.28 * (k / half) + (Math.abs(k + half * 0.4) < 0.8 ? 0.26 : 0), 0.6); }
    for (let k = -8; k <= 8; k++) for (let j = -1; j <= 1; j++) if (Math.abs(j) < 1 || Math.abs(k) < 6) s.dab(x + k, end[i] + j, R.coffee, 0.74 - 0.05 * Math.abs(k), 0.6);
  }, {});
  const cells = Array.from({ length: LEVELS.length }, (_, i) => ({ ...box, k: 1, data: stream.data.subarray(i * box.w * box.h, (i + 1) * box.w * box.h) }));
  return { move: MOVE, tip: TIP, sprites: [...POSES.map((_, i) => cut(base, region, W, 0, i * H, W, H, 1)), ...cells] };
}
