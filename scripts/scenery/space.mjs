// The sixth scenery: coffee on a small moon while three Earths fall into each other.
import { noise3 } from "./lib.mjs";
import { Sheet } from "./paint.mjs";
import { STAY, MOVE, SPOT, WIDE, glimpse, spot } from "./seat.mjs";
import { field, storm, ground, rocket, MEET, W, H, R, O } from "./cosmos.mjs";
import { crew } from "./crew.mjs";
export { regions } from "./crew.mjs";
export { basePalette, overPalette } from "./cosmos.mjs";

export const width = W, height = H;
const ALL = [...STAY, ...MOVE];
export function pixel(x, y) {
  const h = !process.env.BARE && x > 1030 && x < 1316 && y > 606 && y < 772 ? glimpse(x, y, WIDE, ALL) : null;
  return h ? [h.c, 0, 100] : [...field(x, y), 0];
}
export function finish(base, over, region) {
  const table = [];
  for (let k = 0; k < W * H; k++) if (region[k] === 100) { table.push([k, base[k]]); region[k] = 0; }
  const s = new Sheet(W, H, base, over, region);
  storm(s); ground(s); rocket(s);
  for (const [k, c] of table) { base[k] = c; over[k] = 0; region[k] = 1; }
  for (const name of ["mug", "cup2"]) { const [cx, cy] = spot([SPOT[name].x, 1.1, SPOT[name].z], WIDE); for (let j = 0; j < 40; j++) for (let i = -2; i <= 2; i++) if (noise3((i + 9) * 0.6, j * 0.13, cx) > 0.42 + 0.3 * (j / 40)) over[Math.round(cy - 3 - j) * W + Math.round(cx + i + 2 * Math.sin(j * 0.2))] = O.steam.lo + (((j >> 1) + 20) % 12); }
  return { sprites: crew(), white: R.white.lo + R.white.n - 1, mirror: { meet: MEET[1], peak: MEET[0], curve: 0, bend: 0 } };
}
