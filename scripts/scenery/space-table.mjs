// Sitting down on the moon. The table and everything on it are the very same ones as in the
// valley; only what lies behind them is painted here. Build table first.
import { readFileSync } from "node:fs";
import { inflateSync } from "node:zlib";
import { Sheet } from "./paint.mjs";
import { steam, regions } from "./table.mjs"; // also takes the seat's own view
import { field, storm, ground, W, H, R, O } from "./cosmos.mjs";
import { SEAT, STAY, glance, paint } from "./seat.mjs";
export { basePalette, overPalette } from "./cosmos.mjs";
export { regions };

export const width = W, height = H;
export function pixel(x, y) { const h = glance(x, y, SEAT, STAY, 0.007); return h ? [paint(h, x, y), 0, 1] : [...field(x, y), 0]; }
export function finish(base, over, region) {
  const table = [];
  for (let k = 0; k < W * H; k++) if (region[k]) table.push([k, base[k]]);
  const s = new Sheet(W, H, base, over, region);
  storm(s); ground(s);
  for (const [k, c] of table) { base[k] = c; over[k] = 0; }
  region.fill(0);
  steam(over);
  const from = (f) => readFileSync(new URL(`../../public/scenery/${f}`, import.meta.url)), old = JSON.parse(from("table.json")), all = inflateSync(from("table-sprites.bin"));
  return { dark: true, quads: old.quads, sprites: old.sprites.map((q) => ({ ...q, data: new Uint8Array(all.subarray(q.at, q.at + q.w * q.h * q.n)) })), steam: O.steamMug, white: R.white.lo + R.white.n - 1 };
}
