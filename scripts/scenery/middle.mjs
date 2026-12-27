// Halfway to the table. Only seen for a moment while walking, so that no pixel is ever stretched.
import { Sheet } from "./paint.mjs";
import { view } from "./land.mjs";
import { R, settle, pixel as field } from "./world.mjs";
import { hill, cherry, resting, ALL } from "./valley.mjs";
import { MIDDLE, lens, glance, paint } from "./seat.mjs";
export { basePalette, overPalette } from "./world.mjs";

export const width = 1536, height = 864, regions = {};
Object.assign(view, MIDDLE);
const L = lens(MIDDLE), W = width, z = MIDDLE.z, near = (x, y) => { const u = MIDDLE.x + x / z, v = MIDDLE.y + y / z; return u > 1030 && u < 1316 && v > 606 && v < 772; };
export function pixel(x, y) {
  const h = near(x, y) ? glance(x, y, L, ALL, 0.014) : null;
  return h ? [paint(h, x, y), 0, 100] : [...field(x, y).slice(0, 2), 0];
}
export function finish(base, over, region) {
  const table = [];
  for (let k = 0; k < W * height; k++) if (region[k]) table.push([k, base[k]]);
  const s = new Sheet(W, height, base, over, region);
  settle(s); hill(s); cherry(s);
  for (const [k, c] of table) { base[k] = c; over[k] = 0; }
  resting(s);
  region.fill(0);
  return { sprites: [], white: R.white.lo + R.white.n - 1 };
}
