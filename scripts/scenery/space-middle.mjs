// Halfway to the table on the moon, for the walk.
import { Sheet } from "./paint.mjs";
import { view } from "./land.mjs";
import { field, storm, ground, rocket, W, H, R } from "./cosmos.mjs";
import { resting } from "./crew.mjs";
import { MIDDLE, STAY, MOVE, lens, glance, paint } from "./seat.mjs";
export { basePalette, overPalette } from "./cosmos.mjs";

export const width = W, height = H, regions = {};
Object.assign(view, MIDDLE);
const L = lens(MIDDLE), z = MIDDLE.z, ALL = [...STAY, ...MOVE], near = (x, y) => { const u = MIDDLE.x + x / z, v = MIDDLE.y + y / z; return u > 1030 && u < 1316 && v > 606 && v < 772; };
export function pixel(x, y) { const h = near(x, y) ? glance(x, y, L, ALL, 0.014) : null; return h ? [paint(h, x, y), 0, 100] : [...field(x, y), 0]; }
export function finish(base, over, region) {
  const table = [];
  for (let k = 0; k < W * H; k++) if (region[k]) table.push([k, base[k]]);
  const s = new Sheet(W, H, base, over, region);
  storm(s); ground(s); rocket(s);
  for (const [k, c] of table) { base[k] = c; over[k] = 0; }
  resting(s, view);
  region.fill(0);
  return { sprites: [], white: R.white.lo + R.white.n - 1 };
}
