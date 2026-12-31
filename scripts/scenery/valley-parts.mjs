// The valley in parts, for when the two worlds are pulled into each other: the bare ground, what
// stands on it, the open sky behind, and which piece every dot will break off with.
import { hash3, noise3 } from "./lib.mjs";
import { W, H, PEAK, cast, view } from "./land.mjs";
import { Sheet } from "./paint.mjs";
import { basePalette, overPalette, pixel as field, sky, fuji, backdrop, settle } from "./world.mjs";
export { basePalette, overPalette };

export const width = W, height = H, passes = 4;
/** The world above goes on past the bottom of our picture: this many more rows of it, from this one on. */
const ON = 752, MORE = 512;
const closer = (f) => { Object.assign(view, { y: ON, near: 30 }); try { return f(); } finally { Object.assign(view, { y: 0, near: 84 }); } };
/** The nearest of the scattered points around (u, v): a cracked pattern, the same wherever it is asked for. */
function shard(u, v, seed) {
  let best = 9, at = [0, 0];
  const cu = Math.floor(u), cv = Math.floor(v);
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const a = cu + i, b = cv + j, d = Math.hypot(a + 0.15 + 0.7 * hash3(a, b, seed) - u, b + 0.15 + 0.7 * hash3(a, b, seed + 1) - v); if (d < best) { best = d; at = [a, b]; } }
  return at;
}
/** Four goes: the ground, its pieces, the sky with nothing in front of it, and the land nearer than ours. */
export function pixel(x, row) {
  const pass = Math.floor(row / H), y = row % H;
  if (pass === 0) return field(x, y);
  if (pass === 2) return y < 620 ? sky(x, y) : [0, 0];
  if (pass === 3) return y < MORE ? closer(() => field(x, y)) : [0, 0];
  const z = y > 40 ? cast(x, y) : -1, wob = 0.5 * noise3(x * 0.07, y * 0.09, 3);
  // chunks, larger the nearer they are
  if (z > 0) { const near = y < 500 ? 0 : y < 575 ? 1 : 2, [w, h] = [[15, 9], [23, 15], [36, 25]][near], [a, b] = shard(x / w + wob, y / h + wob, 40 + near); return [(a + 64) & 255, (b + 128) & 255, [1, 3, 4][near]]; }
  if (y >= fuji(x)) { const [a, b] = shard(x / 25 + wob, y / 19 + wob, 80); return [(a + 64) & 255, (b + 128) & 255, 2]; }
  return [0, 0, 0];
}

export function finish(base, over, region) {
  const n = W * H, part = (p, i) => p.subarray(i * n, (i + 1) * n), whole = new Uint16Array(n);
  const ground = { base: Uint8Array.from(part(base, 0)), over: Uint8Array.from(part(over, 0)), map: Uint8Array.from(part(region, 0)) };
  let thing = 0;
  const deep = [0];
  // every house, tree and arch is a piece of its own; the large ones come apart
  const land = backdrop(part(base, 0), part(over, 0), part(region, 0), (s) => {
    const put = s.put.bind(s);
    s.begin = (z) => { thing++; deep[thing] = z; };
    s.put = (x, y, c) => { put(x, y, c); if (x >= 0 && y >= 0 && x < W && y < H) whole[(y | 0) * W + (x | 0)] = thing; };
  });
  const falls = part(over, 0); // what is left on top of everything is the falling water
  const pour = new Uint8Array(n);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const k = y * W + x, from = Math.round(2 * 290 - y + 0.00011 * (x - PEAK) ** 2), above = y < 350 && from >= 0 && from < H && land.map[from * W + x], own = y >= 288 && land.map[k]; if (falls[k] !== (own ? land.over[k] : above ? 0 : ground.over[k])) pour[k] = falls[k]; }
  /* number the pieces from 1, and note where each one is */
  const box = [];
  for (let k = 0; k < n; k++) if (whole[k]) { const b = (box[whole[k]] ??= { x0: W, x1: 0, y0: H, y1: 0, c: 0 }), x = k % W, y = (k / W) | 0; b.x0 = Math.min(b.x0, x); b.x1 = Math.max(b.x1, x); b.y0 = Math.min(b.y0, y); b.y1 = Math.max(b.y1, y); b.c++; }
  const names = new Map(), cells = [[0, 0, 0, 0, 0, 0, 0, 0]], sums = [[0, 0, 0, 0]];
  const id = (key, kind) => { let i = names.get(key); if (i === undefined) { names.set(key, (i = cells.length)); cells.push([W, H, 0, 0, 0, 0, 0, kind]); sums.push([0, 0, 0, 0]); } return i; };
  const count = (i, x, y, z) => { const c = cells[i], s = sums[i]; c[0] = Math.min(c[0], x); c[1] = Math.min(c[1], y); c[2] = Math.max(c[2], x); c[3] = Math.max(c[3], y); s[0]++; s[1] += x; s[2] += y; s[3] += z; };
  const ids = [new Uint16Array(n), new Uint16Array(n)], a = part(base, 1), b = part(over, 1), kind = part(region, 1);
  for (let k = 0; k < n; k++) {
    const x = k % W, y = (k / W) | 0;
    if (ground.map[k]) { const i = id(`g${kind[k]},${a[k]},${b[k]}`, kind[k] === 2 ? 1 : 0); ids[0][k] = i; count(i, x, y, kind[k] === 2 ? 2500 : 900 * 50 / Math.max(14, y - 400)); }
    const t = whole[k];
    if (t) { const q = box[t], large = q.x1 - q.x0 > 70 || q.y1 - q.y0 > 64, [u, v] = large ? shard(x / 19, y / 17, 120) : [0, 0], i = id(large ? `t${t},${u},${v}` : `t${t}`, large ? 3 : 2); ids[1][k] = i; count(i, x, y, deep[t]); }
  }
  cells.forEach((c, i) => { const s = sums[i]; if (s[0]) { c[4] = Math.round(s[1] / s[0]); c[5] = Math.round(s[2] / s[0]); c[6] = Math.min(32000, Math.round(s[3] / s[0])); } });
  const nearer = { base: Uint8Array.from(part(base, 3)), over: new Uint8Array(n), map: new Uint8Array(n) }, sheet = new Sheet(W, H, nearer.base, nearer.over, nearer.map);
  sheet.tag = 1;
  closer(() => settle(sheet));
  const lo = (p) => Uint8Array.from(p, (v) => v & 255), hi = (p) => Uint8Array.from(p, (v) => v >> 8), under = Uint8Array.from(ground.over, (v, k) => (whole[k] ? v : land.over[k]));
  const table = Int16Array.from(cells.flat()), head = Uint32Array.from([cells.length]);
  const things = Uint8Array.from(land.base, (v, k) => (whole[k] ? v : 0)), shine = Uint8Array.from(land.over, (v, k) => (whole[k] ? v : 0));
  return { note: `${cells.length} pieces`, file: Buffer.concat([Buffer.from(head.buffer), Buffer.from(table.buffer), ...[ground.base, under, lo(ids[0]), hi(ids[0]), things, shine, lo(ids[1]), hi(ids[1]), part(base, 2), part(over, 2), pour, ground.map, nearer.base.subarray(0, W * MORE)].map((p) => Buffer.from(p))]) };
}
