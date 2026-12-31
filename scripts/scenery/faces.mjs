// Where real pages sit on real things: the corners of each screen, page and card, so the
// same content can lie on the table, come up with its object, and end square in front of you.
import { SPOT, LCD } from "./still.mjs";

/** From a thing's own space to the table's. */
export const out = (name) => { const s = SPOT[name], c = Math.cos(s.a ?? 0), n = Math.sin(s.a ?? 0); return { dir: (x, y, z) => [x * c + z * n, y, -x * n + z * c], at: (x, y, z) => [s.x + x * c + z * n, y, s.z - x * n + z * c] }; };
const L = 0.42, C = Math.cos(L), S = Math.sin(L), leaning = (name, y0, z0, w) => { const o = out(name); return (x, u) => o.at(x, y0 + u * C - w * S, z0 + u * S + w * C); }, flat = (name, y) => { const o = out(name); return (x, z) => o.at(x, y, z); };
const box = (f, x, lo, hi) => [f(-x, hi), f(x, hi), f(x, lo), f(-x, lo)];
/** Top left, top right, bottom right, bottom left. */
export const FACES = {
  work: box(leaning("laptop", 0.16, 1.46, -0.06), 2.2, 0.16, 2.98),
  about: box(flat("notebook", 0.466), 1.13, -1.61, 1.61),
  spread: box(flat("spread", 0.2), 1.98, -1.3, 1.3),
  play: box(flat("console", 0.43), LCD.w, LCD.z - LCD.h, LCD.z + LCD.h),
  hello: box(leaning("postcard", 0, 0, -0.035), 1.6, 0, 2.2),
};
