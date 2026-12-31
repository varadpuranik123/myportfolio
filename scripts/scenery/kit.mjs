// Everything the sceneries share. A world says what is far away, what the ground is, what
// stands on it and who came along; the kit puts the same table in it at three distances.
import { readFileSync } from "node:fs";
import { inflateSync } from "node:zlib";
import { clamp, mix, smooth, fract, hash1, hash3, noise3, fbm, ridged, bayer, gradient, mixRgb, hex, pick, norm, dot } from "./lib.mjs";
import { Sheet, frames, grade } from "./paint.mjs";
import { view } from "./land.mjs";
import { R, O, basePalette, overPalette } from "./world.mjs";
import { NEAR, MIDDLE, WIDE, SEAT, STAY, MOVE, CENTRE, TABLE, SPOT, lens, glance, glimpse, nearby, paint, spot } from "./seat.mjs";
import * as beasts from "./beasts.mjs";

export const W = 1536, H = 864;
/** Whatever is near the table sits a little higher than it was drawn, so wide windows never cut it off. */
export const LIFT = 44;
/** The number of everything that stands near and is nothing in particular. */
const STILL = 14;

/* ---------- colour ---------- */
const free = (r, n = r.n, from = 0) => ({ lo: r.lo + from, n });
/** Colour numbers the table never uses. Each world paints its own colours over them. */
export const FREE = { air: free(R.sky, 32), stone: free(R.rock, 17), a: free(R.bark, 15), b: free(R.woodFar), c: free(R.grassFar), d: free(R.tileRed), e: free(R.soil, 19), glow: free(R.hide), f: free(R.thatch) };
/** stops: one list for always, or one for each hour. through = what the hour and the weather do to it. */
export function dye(ramp, stops, through = grade) {
  basePalette.fill(ramp.lo, ramp.n, (time, t, _, w) => { const each = !Array.isArray(stops), c = gradient(each ? stops[time] : stops, t); return through ? (each && through === grade ? through(c, "day", w) : through(c, time, w)) : c; });
  return ramp;
}
export const pulse = (i, n, p) => Math.pow(0.5 + 0.5 * Math.cos((i / n) * Math.PI * 2), p);

/* ---------- a brush that works in the picture's own measures, at any distance ---------- */
export class Brush {
  constructor(s, v = view, lift = 0) { this.s = s; this.z = v.z; this.ox = v.x; this.oy = v.y + lift; }
  X(x) { return (x - this.ox) * this.z; }
  Y(y) { return (y - this.oy) * this.z; }
  /** fn(x, y, X, Y) gives [colours, tone, strength?] or null for every dot in the box. */
  fill(x0, y0, x1, y1, fn) {
    const { s, z } = this, a = Math.max(-s.dx, Math.floor(this.X(x0))), b = Math.min(s.w - s.dx - 1, Math.ceil(this.X(x1))), c = Math.max(-s.dy, Math.floor(this.Y(y0))), d = Math.min(s.h - s.dy - 1, Math.ceil(this.Y(y1)));
    for (let Y = c; Y <= d; Y++) for (let X = a; X <= b; X++) { const q = fn(this.ox + X / z, this.oy + Y / z, X, Y); if (q) s.dab(X, Y, q[0], q[1], q[2] ?? 0.7); }
  }
  /** The same for light laid over what is there: fn gives a moving colour's number, or null. */
  glaze(x0, y0, x1, y1, fn) {
    const { s, z } = this, a = Math.max(-s.dx, Math.floor(this.X(x0))), b = Math.min(s.w - s.dx - 1, Math.ceil(this.X(x1))), c = Math.max(-s.dy, Math.floor(this.Y(y0))), d = Math.min(s.h - s.dy - 1, Math.ceil(this.Y(y1)));
    for (let Y = c; Y <= d; Y++) for (let X = a; X <= b; X++) { const q = fn(this.ox + X / z, this.oy + Y / z, X, Y); if (q !== null && q !== undefined) s.glaze(X, Y, q); }
  }
  /** An ellipse; fn(u, v, x, y) with u and v from -1 to 1. */
  disc(x, y, rx, ry, fn) { this.fill(x - rx, y - ry, x + rx, y + ry, (a, b) => { const u = (a - x) / rx, v = (b - y) / ry; return u * u + v * v <= 1 ? fn(u, v, a, b) : null; }); }
  dot(x, y, r, ramp, v) { this.disc(x, y, r, r, (a, b) => [ramp, v - 0.16 * (a + b)]); }
  limbs(list, x, y, k = 1, opt = {}) { this.s.limbs(list, this.X(x), this.Y(y), k * this.z, opt); }
  poly(pts, ramp, tone) { this.s.poly(pts.map(([a, b]) => [this.X(a), this.Y(b)]), ramp, typeof tone === "function" ? (X, Y) => tone(this.ox + X / this.z, this.oy + Y / this.z) : tone); }
  branch(ax, ay, ar, bx, by, br, ramp, seed = 1) { if (Math.max(this.X(ax), this.X(bx)) > -90 * this.z && Math.min(this.X(ax), this.X(bx)) < W + 90 * this.z) this.s.branch(this.X(ax), this.Y(ay), ar * this.z, this.X(bx), this.Y(by), br * this.z, ramp, seed); }
  crown(x, y, rx, ry, ramp, seed, o = {}) { const X = this.X(x), Y = this.Y(y), m = 1.3 * this.z; if (X > -rx * m && X < W + rx * m && Y > -ry * m && Y < H + ry * m) this.s.crown(X, Y, rx * this.z, ry * this.z, ramp, seed, { ...o, size: Math.max(1, Math.min(11, (o.size ?? 2) * this.z)) }); }
  /** Hands over to painters that work in dots. */
  at(x, y, k, f) { f(this.s, this.X(x), this.Y(y), k * this.z); }
}

/**
 * A long bent shape with skin on it: a flipper, a neck, a trunk. p, q, r bend it, half(t) is its
 * half width along the way, and fn(t, side, x, y, across) paints it; side runs -1 to 1.
 */
export function limb(b, p, q, r, half, fn) {
  const N = 40, pts = Array.from({ length: N + 1 }, (_, i) => { const t = i / N, u = 1 - t; return [u * u * p[0] + 2 * u * t * q[0] + t * t * r[0], u * u * p[1] + 2 * u * t * q[1] + t * t * r[1]]; }), m = Math.max(...pts.map((_, i) => half(i / N))) + 2;
  b.fill(Math.min(...pts.map((a) => a[0])) - m, Math.min(...pts.map((a) => a[1])) - m, Math.max(...pts.map((a) => a[0])) + m, Math.max(...pts.map((a) => a[1])) + m, (x, y, X, Y) => {
    let best = 1e9, at = 0, k = 0;
    for (let i = 0; i < N; i++) { const [ax, ay] = pts[i], dx = pts[i + 1][0] - ax, dy = pts[i + 1][1] - ay, u = clamp(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)), d = Math.hypot(x - ax - dx * u, y - ay - dy * u); if (d < best) { best = d; at = (i + u) / N; k = Math.sign(dx * (y - ay) - dy * (x - ax)); } }
    const w = half(at);
    return best > w ? null : fn(at, (k * best) / w, x, y, best, X, Y);
  });
}
/** Scales or plates: 0 in the middle of one, 1 at its edge; a number of its own; and how far from its middle. */
export function scales(x, y, size) {
  const cx = Math.floor(x / size), cy = Math.floor(y / size);
  let a = 9, c = 9, id = 0;
  for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const px = cx + i + 0.5 + 0.7 * (hash3(cx + i, cy + j, 21) - 0.5), py = cy + j + 0.5 + 0.7 * (hash3(cx + i, cy + j, 22) - 0.5), d = Math.hypot(x / size - px, y / size - py); if (d < a) { c = a; a = d; id = hash3(cx + i, cy + j, 23); } else if (d < c) c = d; }
  return [1 - clamp((c - a) * 3.4), id, a];
}

/* ---------- ground, table, light ---------- */
/** front(x) = the edge of the ground; fn(x, y, below, X, Y) paints it, or leaves a hole. */
export function ground(b, front, fn, x0 = 540) { b.fill(x0, 560, W, H + LIFT, (x, y, X, Y) => { const run = y - front(x); return run < 0 ? null : fn(x, y, run, X, Y); }); }
/** The table's own shadow. */
export function shade(b, front, ramp, tone = 0.3) {
  const [tx, ty] = spot([CENTRE[0], -TABLE.floor, CENTRE[2]], WIDE), cy = ty + LIFT;
  b.fill(tx - 110, cy - 46, tx + 126, cy + 48, (x, y, X, Y) => { const q = ((x - tx - 8) / 112) ** 2 + ((y - cy) / 43) ** 2; return y > front(x) + 2 && q < 1 && (1 - q) * 1.7 > bayer(X, Y) ? [ramp, tone + 0.08 * hash3(X, Y, 1)] : null; });
}
/** Bulbs on a wire. */
export function lights(b, wire, sag = 20, every = 11) {
  for (let k = 0; k + 1 < wire.length; k++) {
    const at = (t) => [mix(wire[k][0], wire[k + 1][0], t), mix(wire[k][1], wire[k + 1][1], t) + sag * Math.sin(t * Math.PI)], n = Math.ceil(Math.hypot(wire[k + 1][0] - wire[k][0], wire[k + 1][1] - wire[k][1]) * b.z);
    for (let i = 0; i <= n; i++) { const [x, y] = at(i / n); b.s.dab(b.X(x), b.Y(y), R.dark, 0.25); if (b.z > 2) b.s.dab(b.X(x), b.Y(y) + 1, R.dark, 0.25); }
    for (let i = 0; i <= 44; i++) {
      if (i % every !== (every >> 1)) continue;
      const [x, y] = at(i / 44);
      b.glaze(x - 14, y - 10, x + 14, y + 18, (u, v, X, Y) => { const q = Math.hypot(u - x, v - y - 4) / 14, t = (1 - q) * 4 + bayer(X, Y) - 0.5; return q < 1 && t > 0.4 ? O.halo.lo + clamp(Math.floor(t), 0, 3) : null; });
      b.limbs([[0, 2.4, 2.2, 0, 4.6, 2.6, R.white]], x, y);
      b.glaze(x - 2, y + 1, x + 2, y + 7, (u, v) => O.bulb.lo + ((i + k * 3 + Math.floor(v - y)) % 8));
    }
  }
}
/** A glass bubble around a head: only its edge and its shine are drawn. */
export function helmet(b, x, y, r) {
  b.disc(x, y, r * 1.04, r * 1.04, (u, v) => { const q = Math.hypot(u, v); return q > 0.88 ? [R.white, 0.75 - 0.3 * (u + v)] : q < 0.78 && q > 0.64 && u < -0.2 && v < -0.15 ? [R.white, 1] : null; });
  b.fill(x - r * 0.72, y + r * 0.86, x + r * 0.72, y + r * 1.08, (u) => [R.silver, 0.72 - 0.3 * ((u - x) / r)]);
}
const [CX, SEATED] = spot([SPOT.chairR.x, 5 - TABLE.floor, SPOT.chairR.z - 0.4], WIDE);
export const CAT = [CX, SEATED + LIFT], DOG = [1066, 850];
/** The cat is always on the right-hand chair. wear(b, x, y) dresses its head. */
export const cat = (wear) => ({
  name: "cat", id: 5, x: CAT[0], y: CAT[1], box: [30, 70, 40, 24], n: 7, play: { rest: [0, 0, 1, 0, 5, 0, 0, 6, 0, 0], enter: [2], loop: [3, 4], leave: [2], act: 5 },
  draw(b, i) { const paw = [0, 0, 0.5, 1, 1, 0, 0][i], lick = wear ? 0 : i === 4 ? 3.2 : 0; b.at(...CAT, 1.72, (s, X, Y, K) => beasts.cat(s, R, X, Y, K, { tail: [0, 1, 0, 1, -1, -1, 0][i], paw: wear ? paw * (i === 4 ? 0.95 : 0.5) : paw, lick, blink: i === 6 ? 1 : 0 })); wear?.(b, CAT[0], CAT[1] - 37, i); },
});
/** The dog lies in front of the table. hop = how high it leaves the ground at each frame of its loop. */
export const dog = (wear, hop = [0, 0, 0, 0, 0, 0]) => ({
  name: "dog", id: 3, x: DOG[0], y: DOG[1], box: [54, 60 + Math.max(...hop), 50, 8], n: 9, play: { rest: [0, 0, 0, 0, 8, 0, 0, 0], enter: [1], loop: [2, 3, 4, 5, 6, 7], leave: [1], act: 9 },
  draw(b, i) { const up = i ? (i === 1 ? 0.5 : i === 8 ? 0 : 1) : 0, y = DOG[1] - (i > 1 && i < 8 ? hop[i - 2] : 0); b.at(DOG[0], y, 1.75, (s, X, Y, K) => beasts.dog(s, R, X, Y, K, { up, wag: i > 1 && i < 8 ? (i % 2 ? 1 : -1) : 0, ear: i === 8 ? 1 : 0 })); wear?.(b, DOG[0] + (-18 - up) * 1.75, y + (-9 - 9 * up) * 1.75, i); },
});
export const REST = { fps: 3 };

/* ---------- the three pictures of a world ---------- */
const own = { basePalette, overPalette, width: W, height: H }, ALL = [...STAY, ...MOVE], WHITE = R.white.lo + R.white.n - 1;
const hold = (region, base) => { const t = []; for (let k = 0; k < W * H; k++) if (region[k]) t.push([k, base[k]]); return t; };
const back = (kept, base, over) => { for (const [k, c] of kept) { base[k] = c; over[k] = 0; } };
function vapour(over) {
  for (const name of ["mug", "cup2"]) { const [cx, cy] = spot([SPOT[name].x, 1.1, SPOT[name].z], WIDE); for (let j = 0; j < 40; j++) for (let i = -2; i <= 2; i++) if (noise3((i + 9) * 0.6, j * 0.13, cx) > 0.42 + 0.3 * (j / 40)) over[Math.round(cy - 3 - j) * W + Math.round(cx + i + 2 * Math.sin(j * 0.2))] = O.steam.lo + (((j >> 1) + 20) % 12); }
}
const cast = (world) => world.crew.map((c) => {
  const lift = c.far ? 0 : LIFT, [l, t, r, b] = c.box, box = { x: Math.floor(c.x - l), y: Math.floor(c.y - t), w: Math.ceil(l + r), h: Math.ceil(t + b) }, f = frames(c.name, c.id ?? 0, box, c.n, (s, i) => c.draw(new Brush(s, { x: 0, y: 0, z: 1 }), i), { ...REST, ...c.play });
  return { ...f, y: f.y - lift, ...(c.far && { far: true }), ...(c.route && { route: c.route }), ...(c.drift && { drift: c.drift }), ...(c.cross && { cross: c.cross }) };
});
const names = (world) => ({ table: 1, ...Object.fromEntries(world.crew.filter((c) => c.id).map((c) => [c.kind ?? c.name, c.id])) });
export function wide(world) {
  return {
    ...own, regions: names(world),
    pixel(x, y) { const h = !process.env.BARE && nearby(x, y) ? glimpse(x, y, WIDE, ALL) : null; return h ? [h.c, 0, 100] : [...world.field(x, y, x, y), 0]; },
    finish(base, over, region) {
      const kept = hold(region, base), s = new Sheet(W, H, base, over, region), far = new Brush(s), near = new Brush(s, view, LIFT);
      region.fill(0);
      world.behind?.(far);
      if (world.sky) region.fill(world.sky); // what is painted from here on stands in front of the sky
      s.tag = STILL;
      world.ground(near); world.landmark?.(near);
      back(kept, base, over);
      for (const [k] of kept) region[k] = 1;
      vapour(over);
      world.above?.(near);
      return { still: STILL, sprites: cast(world), white: WHITE, ...(world.dark && { dark: true }), ...world.also?.() };
    },
  };
}
export function middle(world) {
  Object.assign(view, MIDDLE);
  const l = lens(MIDDLE), z = MIDDLE.z;
  return {
    ...own, regions: {},
    pixel(x, y) { const u = MIDDLE.x + x / z, v = MIDDLE.y + y / z, h = nearby(u, v) ? glance(x, y, l, ALL, 0.014) : null; return h ? [paint(h, x, y), 0, 100] : [...world.field(u, v, x, y), 0]; },
    finish(base, over, region) {
      const kept = hold(region, base), s = new Sheet(W, H, base, over, region), far = new Brush(s), near = new Brush(s, view, LIFT);
      world.behind?.(far); world.ground(near); world.landmark?.(near);
      back(kept, base, over);
      for (const c of world.crew) if (!c.cross) c.draw(c.far ? far : near, 0);
      world.above?.(near);
      region.fill(0);
      return { sprites: [], white: WHITE };
    },
  };
}
/** The seat. Build the valley's table first: everything on it is taken from there. */
export async function seat(world) {
  const { steam, regions } = await import("./table.mjs");
  Object.assign(view, NEAR);
  return {
    ...own, regions,
    pixel(x, y) { const h = glance(x, y, SEAT, STAY, 0.007); return h ? [paint(h, x, y), 0, 1] : [...world.field(NEAR.x + x / NEAR.z, NEAR.y + y / NEAR.z, x, y), 0]; },
    finish(base, over, region) {
      const kept = hold(region, base), s = new Sheet(W, H, base, over, region), far = new Brush(s), near = new Brush(s, view, LIFT);
      world.behind?.(far); world.ground(near);
      back(kept, base, over);
      region.fill(0);
      steam(over);
      const from = (f) => readFileSync(new URL(`../../public/scenery/${f}`, import.meta.url)), old = JSON.parse(from("table.json")), all = inflateSync(from("table-sprites.bin"));
      return { quads: old.quads, sprites: old.sprites.map((q) => ({ ...q, data: new Uint8Array(all.subarray(q.at, q.at + q.w * q.h * q.n)) })), steam: O.steamMug, white: WHITE, ...(world.dark && { dark: true }) };
    },
  };
}
/** How many more layers of detail to paint at this distance. */
export const finer = () => Math.round(Math.log2(view.z));
export { grade, clamp, mix, smooth, fract, hash1, hash3, noise3, fbm, ridged, bayer, gradient, mixRgb, hex, pick, norm, dot, R, O, basePalette, overPalette, view, beasts };
