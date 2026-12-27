// Picking something up. The thing itself comes off the table and up to you, one frame after
// another, and stays: there is no second picture to change to.
import { mix, norm } from "./lib.mjs";
import { basePalette, overPalette } from "./world.mjs";
import { look, scene, props, SUN, LEAN } from "./still.mjs";
import { seen, blend, eyeOn, paint } from "./seat.mjs";
import { FACES, out } from "./faces.mjs";

const W = 1536, H = 864, FW = W / 2, FH = H / 2, N = 24, ROWS = N / 2;
const ease = (t) => t * t * t * (t * (6 * t - 15) + 10);
/** The camera that ends up square on to something: its axes, size and place in the picture. */
const square = (right, up, per, sx, sy) => ({ right, up, back: [right[2] * up[1] - right[1] * up[2], right[0] * up[2] - right[2] * up[0], right[1] * up[0] - right[0] * up[1]], per, sx, sy, px: sx, py: sy, far: 16 });
/** Where a point lands in a camera described by eyeOn. */
export function onto(p, anchor, c) {
  const eye = [0, 1, 2].map((i) => anchor[i] + c.back[i] * c.far - (c.right[i] * (c.sx - c.px)) / c.per - (c.up[i] * (c.py - c.sy)) / c.per), v = p.map((q, i) => q - eye[i]), depth = -dotp(v, c.back), k = (c.per * c.far) / depth;
  return [c.px + dotp(v, c.right) * k, c.py - dotp(v, c.up) * k];
}
export { square, out, LEAN };

/** name = the thing; anchor = the point on it that is followed; end = the last camera; face = the real page it carries. */
export function lift({ name, anchor, end, face, rise = 46, frames = {} }) {
  const set = props([name], false), field = (x, y, z) => scene(x, y, z, set), start = seen(anchor), sunEnd = norm([0, 1, 2].map((i) => -0.5 * end.right[i] + 0.62 * end.up[i] + 0.6 * end.back[i]));
  const shots = Array.from({ length: N + 1 }, (_, i) => {
    const t = Math.min(1, (i + 1) / N), k = ease(t), cam = blend(start, end, k, { rise });
    return { cam, ray: eyeOn(anchor, cam), from: Math.max(0.3, cam.far - 7), far: cam.far + 9, fine: 0.5 / cam.per, sun: norm(SUN.map((v, j) => mix(v, sunEnd[j], k))), leaves: 1 - k, sharp: t > 0.5 };
  });
  /** The page's corners in the picture, frame by frame: x, y, four times. */
  const quads = shots.map(({ cam }) => FACES[face].flatMap((p) => onto(p, anchor, cam)).map((v) => Math.round(v * 100) / 100));
  const place = (x, y) => (y >= ROWS * FH ? { i: N, x, y: y - ROWS * FH, k: 1 } : { i: Math.floor(y / FH) * 2 + (x >= FW ? 1 : 0), x: x % FW, y: y % FH, k: 2 });
  return {
    basePalette, overPalette, reel: true, width: W, height: ROWS * FH + H,
    pixel(X, Y) {
      const { i, x, y, k } = place(X, Y), q = shots[i], { o, d } = q.ray(x * k + (k - 1) * 0.5, y * k + (k - 1) * 0.5), h = look(o, d, field, q);
      if (!h) return [0, 0, 0];
      h.sharp = q.sharp;
      return [paint(h, x, y, true), 0, 1];
    },
    finish(base, over, region) {
      const sprites = Array.from({ length: N + 1 }, (_, i) => (i === N ? cut(base, region, W, 0, ROWS * FH, W, H, 1) : cut(base, region, W, (i % 2) * FW, (i >> 1) * FH, FW, FH, 2)));
      return { frames, quads, sprites };
    },
  };
}
/** Cuts one frame out of a sheet of them, close around whatever is on it. k = how much the page enlarges it. */
export function cut(base, region, wide, ox, oy, w0, h0, k) {
  const at = (x, y) => (oy + y) * wide + ox + x;
  let x0 = w0, x1 = 0, y0 = h0, y1 = 0;
  for (let y = 0; y < h0; y++) for (let x = 0; x < w0; x++) if (region[at(x, y)]) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  const w = x1 - x0 + 1, h = y1 - y0 + 1, data = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) data[y * w + x] = region[at(x0 + x, y0 + y)] ? base[at(x0 + x, y0 + y)] : 255;
  return { x: x0, y: y0, w, h, k, data };
}
const dotp = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
