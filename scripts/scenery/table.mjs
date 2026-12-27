// Sitting down: the valley's own table, eight times closer, with the hill and fields behind it.
import { noise3, bayer, pick, hash1 } from "./lib.mjs";
import { Sheet, frames } from "./paint.mjs";
import { view } from "./land.mjs";
import { R, O, basePalette, overPalette, settle, pixel as field } from "./world.mjs";
import { hill } from "./valley.mjs";
import { NEAR, SEAT, MOVE, STAY, SPOT, glance, paint, spot, eyeOn, seen, CENTRE } from "./seat.mjs";
import { look, mug } from "./still.mjs";
import { LEVELS } from "./levels.mjs";
import { FACES } from "./faces.mjs";

export { basePalette, overPalette };
export const width = 1536, height = 864;
/** One pass for the table as it stands, then one for each thing that can be picked up. */
const EATEN = ["croissant1", "croissant2", "croissant3"];
export const passes = 1 + MOVE.length + EATEN.length;
const W = width, H = height, FINE = 0.007, NAME = { laptop: "work", notebook: "about", console: "play", postcard: "hello", mug: "coffee", pot: "kettle", croissant: "croissant" };
export const regions = { work: 1, about: 2, play: 3, hello: 4, coffee: 5, kettle: 6, croissant: 7 };
Object.assign(view, NEAR);

const reach = { laptop: 3.6, notebook: 3.4, console: 2.6, postcard: 2.6, mug: 1.7, pot: 3.4, croissant: 2.2 };
/** The part of the picture a thing and its shadow can cover. */
function area(name) {
  const s = SPOT[name], r = reach[name], [x, y, k] = spot([s.x, 0.8, s.z], SEAT);
  return { x: Math.max(0, Math.floor(x - r * k)), y: Math.max(0, Math.floor(y - (r + 0.8) * k)), x1: Math.min(W, Math.ceil(x + (r + 1.6) * k)), y1: Math.min(H, Math.ceil(y + (r * 0.75 + 0.6) * k)) };
}
const AREAS = [...MOVE, ...EATEN].map((n) => area(n.startsWith("croissant") ? "croissant" : n));

export function pixel(x, y) {
  const pass = Math.floor(y / H), v = y % H;
  if (!pass) { const h = glance(x, v, SEAT, STAY, FINE); return h ? [paint(h, x, v), 0, 1] : [...field(x, v).slice(0, 2), 0]; }
  const name = [...MOVE, ...EATEN][pass - 1], food = name.startsWith("croissant"), a = AREAS[pass - 1];
  if (x < a.x || x >= a.x1 || v < a.y || v >= a.y1) return [0, 0, 0];
  const h = glance(x, v, SEAT, [...STAY, name], FINE);
  if (!h) return [0, 0, 0];
  if (h.id === (food ? 7 : regions[NAME[name]])) return [paint(h, x, v, true), 0, 1]; // screens and pages are left clear for the real ones
  // not the thing itself, but does it shade what is here?
  const bare = glance(x, v, SEAT, STAY, FINE);
  // clear violet plastic throws violet light, not grey shade
  if (name === "console") { const dim = bare?.mat === "cloth" ? 1.25 * (bare.sun - h.sun) + 0.7 * (bare.ao - h.ao) : 0; return dim > 0.05 && dim * 1.1 > bayer(x, v) ? [pick(R.violet, 0.86 - 0.24 * dim, x, v, 0.6), 0, 2] : [0, 0, 0]; }
  const c = paint(h, x, v);
  return bare && paint(bare, x, v) !== c ? [c, 0, food ? 1 : 2] : [0, 0, 0];
}

/** Steam off both cups. */
export function steam(over) {
  for (const [name, high, wide, ramp] of [["mug", 130, 12, O.steamMug], ["cup2", 80, 8, O.steam]]) {
    const [cx, cy] = spot([SPOT[name].x, 1.1, SPOT[name].z], SEAT);
    for (let j = 0; j < high; j++) for (let i = -wide; i <= wide; i++) { const x = Math.round(cx + i + 5 * Math.sin(j * 0.05) + 2 * Math.sin(j * 0.15)), y = Math.round(cy - 6 - j); if (y > 0 && noise3((i + 40) * 0.2, j * 0.05, cx) * (1.25 - Math.abs(i / wide) * 0.7) > 0.32 + 0.36 * (j / high) + 0.26 * bayer(x, y)) over[y * W + x] = ramp.lo + (((j >> 2) + 240) % 12); }
  }
}

export function finish(base, over, region) {
  const n = W * H, table = [];
  for (let k = 0; k < n; k++) if (region[k]) table.push([k, base[k]]);
  const s = new Sheet(W, H, base.subarray(0, n), over.subarray(0, n), region.subarray(0, n));
  settle(s); hill(s);
  for (const [k, c] of table) { base[k] = c; over[k] = 0; }
  region.fill(0, 0, n);
  const shadows = [], things = [];
  MOVE.forEach((name, i) => {
    for (const kind of [2, 1]) {
      let x0 = W, x1 = -1, y0 = H, y1 = -1;
      const at = (x, y) => (i + 1) * n + y * W + x;
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (region[at(x, y)] === kind) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
      if (x1 < 0) continue;
      const w = x1 - x0 + 1, h = y1 - y0 + 1, data = new Uint8Array(w * h);
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const k = at(x0 + x, y0 + y); data[y * w + x] = region[k] === kind ? base[k] : 255; }
      const id = regions[NAME[name]], q = { name: NAME[name], id: kind === 1 ? id : 0, x: x0, y: y0, w, h, n: 1, fps: 1, rest: [0], data };
      if (kind === 2) shadows.push({ ...q, name: `${q.name}-shadow` }); else things.push(q);
    }
  });
  // the cup again at every level, for the sips and for the refill
  const cup = things.find((q) => q.name === "coffee"), m = SPOT.mug, ray = eyeOn(CENTRE, seen(CENTRE, SEAT)), full = cup.data;
  const levels = frames("coffee", 5, cup, LEVELS.length, (sheet, i) => {
    const shape = (x, y, z) => { const far = Math.hypot(x - m.x, y - 0.6, z - m.z) - 1.7; return far > 0.4 ? [far, "air"] : mug(x - m.x, y, z - m.z, LEVELS[i]); };
    for (let y = 0; y < cup.h; y++) for (let x = 0; x < cup.w; x++) if (full[y * cup.w + x] !== 255) { const { o, d } = ray(cup.x + x, cup.y + y), h = look(o, d, shape, { from: 50, far: 80, fine: FINE }); sheet.put(cup.x + x, cup.y + y, h ? paint(h, cup.x + x, cup.y + y) : full[y * cup.w + x]); }
  }, { fps: 1, rest: [LEVELS.length - 1] });
  things[things.indexOf(cup)] = levels;
  // the croissant, whole and after each bite, then only crumbs
  const whole = things.find((q) => q.name === "croissant"), at = (i, x, y) => i * n + y * W + x, first = MOVE.indexOf("croissant") + 1, [px, py] = spot([SPOT.plate.x, 0.1, SPOT.plate.z + 0.1], SEAT);
  things[things.indexOf(whole)] = frames("croissant", 7, whole, 5, (sheet, i) => {
    if (i === 4) { for (let c = 0; c < 26; c++) { const a = hash1(c + 5) * 6.283, q = 74 * Math.sqrt(hash1(c + 45)), r = 1 + 2 * hash1(c + 85); for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) if (Math.hypot(x, y) <= r) sheet.dab(px + Math.cos(a) * q + x, py + Math.sin(a) * q * 0.45 + y, R.bread, 0.55 + 0.4 * hash1(c + 9) - 0.12 * y); } return; }
    const pass = i ? MOVE.length + i : first;
    for (let y = whole.y; y < whole.y + whole.h; y++) for (let x = whole.x; x < whole.x + whole.w; x++) if (region[at(pass, x, y)] === 1) sheet.put(x, y, base[at(pass, x, y)]);
  }, { fps: 1, rest: [0] });
  steam(over);
  return { quads: Object.fromEntries(Object.entries(FACES).map(([name, face]) => [name, face.flatMap((p) => spot(p, SEAT).slice(0, 2)).map((q) => Math.round(q * 100) / 100)])), sprites: [...shadows, ...things], steam: O.steamMug, white: R.white.lo + R.white.n - 1 };
}
