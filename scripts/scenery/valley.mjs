// The first view: the two worlds, and on the near hill a cherry tree, a table and its company.
import { clamp, mix, smooth, hash1, hash3, noise3, fbm, bayer, pick } from "./lib.mjs";
import { Sheet, frames } from "./paint.mjs";
import * as beasts from "./beasts.mjs";
import { W, H, MEET, PEAK, HZ, view } from "./land.mjs";
import { R, O, backdrop, regions, pixel as field } from "./world.mjs";
import { WIDE, MOVE, STAY, SPOT, TABLE, CENTRE, glimpse, nearby, spot } from "./seat.mjs";
export { width, height, basePalette, overPalette, regions } from "./world.mjs";

const front = (x) => 930 - 228 * smooth(520, 1120, x) + 8 * Math.sin(x * 0.011) + 5 * noise3(x * 0.03, 5, 5);
/** The near hill sits a little higher, so wide windows never cut off the animals. */
const LIFT = 44;
/** The number of everything on the near hill that is nothing in particular. */
const NEAR_BY = 14;
const ofTree = (x, y) => Math.abs(x - 1424) < 80 && y < 834 - LIFT;
const POND = { x: 872, y: 838, rx: 104, ry: 17 };

/** The near hill, at any distance: the closer, the more there is to every blade. */
export function hill(s) {
  const z = view.z, put = [s.dx, s.dy];
  s.dx = -view.x * z; s.dy = -(view.y + LIFT) * z;
  const x0 = Math.max(540, view.x) * z, x1 = (view.x + W / z) * z, y1 = (view.y + LIFT + H / z) * z;
  for (let X = x0; X < x1; X++) for (let x = X / z, edge = front(x), Y = Math.floor(edge * z); Y < y1; Y++) {
    const y = Y / z, run = y - edge, n = fbm(x * 0.03, y * 0.08, 6, 4), leafy = smooth(980, 1200, x), dapple = smooth(0.42, 0.56, fbm(x * 0.02, y * 0.055, 12, 3));
    const pond = ((x - POND.x) / POND.rx) ** 2 + ((y - POND.y) / POND.ry) ** 2 + 0.3 * (noise3(x * 0.05, y * 0.1, 4) - 0.5);
    if (pond < 1) { s.put(X, Y, pick(R.water, 0.62 + 0.22 * smooth(0.4, 1, pond) + 0.12 * noise3(x * 0.03, y * 0.4, 8), X, Y)); if (noise3(x * 0.04, y * 0.9, 3) > 0.7) s.glaze(X, Y, O.glint.lo + (Math.floor(x * 0.2 + y) % 12)); continue; }
    if (pond < 1.22) { s.put(X, Y, pick(R.soil, 0.72 + 0.2 * n, X, Y)); continue; }
    s.put(X, Y, pick(R.grass, 0.44 + 0.3 * smooth(40, 0, run) + 0.32 * (n - 0.4) - 0.3 * leafy * (1 - dapple) + 0.1 * (hash3(X, Y, 2) - 0.5), X, Y));
  }
  // the table's shadow
  const [tx, ty] = spot([CENTRE[0], -TABLE.floor, CENTRE[2]], WIDE), cy = ty + LIFT;
  for (let Y = Math.floor((cy - 44) * z); Y <= (cy + 46) * z; Y++) for (let X = Math.floor((tx - 104) * z); X <= (tx + 118) * z; X++) { const q = Math.min(((X / z - tx - 7) / 108) ** 2 + ((Y / z - cy) / 42) ** 2, 9); if (Y / z > front(X / z) + 2 && q < 1 && (1 - q) * 1.7 > bayer(X, Y)) s.dab(X, Y, R.grass, 0.14 + 0.1 * hash3(X, Y, 1)); }
  const blades = [];
  for (let i = 0; i < 3600; i++) { const x = 545 + 990 * hash1(i + 200), y = front(x) + 1 + (H + 54 - front(x)) * Math.pow(hash1(i + 4200), 1.5); if ((x + 20) * z > x0 && (x - 20) * z < x1 && (y - 20) * z < y1) blades.push([y, x, i]); }
  blades.sort((a, b) => a[0] - b[0]).forEach(([y, x, i]) => {
    if (((x - POND.x) / (POND.rx + 10)) ** 2 + ((y - POND.y) / (POND.ry + 6)) ** 2 < 1) return;
    const near = clamp((y - front(x)) / 130), h = 3 + 7 * near + 4 * hash1(i), l = (hash1(i + 9) - 0.4) * 1.4, shade = 0.18 * smooth(1000, 1200, x);
    for (let J = 0; J < h * z; J++) { const j = J / z, wide = z > 1 ? z * 0.5 * (1 - 0.8 * (j / h)) : 0; for (let k = -wide; k <= wide; k++) s.dab((x + l * (j / h) ** 2 * 4) * z + k, y * z - J, R.grass, 0.36 - shade + 0.5 * (j / h) * (0.5 + 0.5 * hash1(i + 5)) - (wide ? 0.12 * (k / wide) : 0)); }
    if (i % 5) return;
    const r = near > 0.45 ? 2 : 1, ramp = i % 25 === 0 ? R.red : i % 15 === 0 ? R.gold : R.white, fx = x + l * 4, fy = y - h;
    if (z === 1) { for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) if (Math.hypot(a, b) <= r + 0.3) s.dab(fx + a, fy + b, a || b || r < 2 ? ramp : R.gold, 0.9); return; }
    const R1 = (r + 0.35) * z; // close to, it has petals
    for (let a = -R1; a <= R1; a++) for (let b = -R1; b <= R1; b++) { const q = Math.hypot(a, b) / R1, t = Math.atan2(b, a); if (q < 0.32) s.dab(fx * z + a, fy * z + b, R.gold, 0.7 - 0.3 * b / R1); else if (q < 0.78 + 0.2 * Math.cos(t * 6 + i)) s.dab(fx * z + a, fy * z + b, ramp, 0.95 - 0.25 * q - 0.16 * (b / R1)); }
  });
  [s.dx, s.dy] = put;
}

/** A great cherry tree in full white flower. */
export function cherry(s) {
  const z = view.z, put = [s.dx, s.dy];
  s.dx = -view.x * z; s.dy = -(view.y + LIFT) * z;
  const puff = (x, y, rx, ry, t, seed, size = 4) => s.crown(x * z, y * z, rx * z, ry * z, R.bloom, seed, { size: size * z, tone: t, density: 1.25, gaps: 0.2 });
  puff(1420, 470, 150, 96, 0.36, 700); puff(1250, 500, 130, 62, 0.4, 701); puff(1500, 560, 90, 80, 0.36, 702);
  for (let Y = 600 * z; Y < 838 * z; Y++) {
    const y = Y / z;
    const foot = Math.exp(-(822 - Math.min(y, 822)) / 22), mid = 1424 - 16 * Math.sin((y - 600) * 0.011), half = 27 + 7 * smooth(680, 810, y) + 38 * foot;
    for (let X = Math.floor((mid - half) * z); X <= (mid + half) * z; X++) { const x = X / z, k = (x - mid) / half; if (y > 820 + 7 * Math.sin(k * 8 + 1) - 14 * Math.abs(k)) continue; const bark = noise3(x * 0.28, y * 0.07, 3) * 0.6 + noise3(x * 0.7, y * 0.2, 5) * 0.4; s.dab(X, Y, R.bark, 0.42 - 0.3 * k + 0.8 * (bark - 0.45)); }
  }
  [[1420, 640, 24, 1336, 560, 15], [1336, 560, 15, 1232, 528, 9], [1232, 528, 9, 1120, 536, 4], [1232, 528, 6, 1180, 480, 3], [1424, 620, 22, 1456, 520, 14], [1456, 520, 14, 1530, 450, 9], [1410, 610, 18, 1390, 480, 10], [1390, 480, 10, 1330, 420, 5], [1336, 560, 10, 1300, 470, 5]].forEach(([a, b, c, d, e, f], i) => s.branch(a * z, b * z, c * z, d * z, e * z, f * z, R.bark, i + 11));
  [[1500, 470, 90, 62, 0.56], [1400, 420, 104, 54, 0.62], [1296, 440, 92, 46, 0.62], [1212, 476, 78, 36, 0.62], [1130, 516, 60, 26, 0.62], [1290, 520, 70, 28, 0.52], [1430, 520, 80, 34, 0.5], [1520, 580, 56, 44, 0.48], [1170, 556, 46, 18, 0.56], [1350, 380, 70, 30, 0.66], [1470, 390, 76, 36, 0.62], [1370, 566, 50, 20, 0.48]].forEach(([x, y, rx, ry, t], i) => puff(x, y, rx, ry, t, 710 + i));
  const wire = [[1122, 548], [1200, 572], [1296, 560], [1384, 612]];
  for (let k = 0; k + 1 < wire.length; k++) for (let i = 0; i <= 40; i++) {
    const t = i / 40, x = mix(wire[k][0], wire[k + 1][0], t), y = mix(wire[k][1], wire[k + 1][1], t) + 20 * Math.sin(t * Math.PI);
    for (let q = 0; q < z; q += 0.8) s.dab(x * z + q, y * z, R.bark, 0.2);
    if (i % 10 !== 5) continue;
    for (let j = -14 * z; j <= 14 * z; j++) for (let l = -14 * z; l <= 14 * z; l++) { const v = (1 - Math.hypot(j, l) / (14 * z)) * 4 + bayer(x * z + l | 0, y * z + j | 0) - 0.5; if (v > 0.4 && Math.hypot(j, l) < 14 * z) s.glaze(x * z + l, (y + 4) * z + j, O.halo.lo + clamp(Math.floor(v), 0, 3)); }
    s.limbs([[0, 2.4, 2.2, 0, 4.6, 2.6, R.white]], x * z, y * z, z);
    for (let j = z; j < 7 * z; j++) for (let l = -2 * z; l <= 2 * z; l++) s.glaze(x * z + l, y * z + j, O.bulb.lo + ((i + k * 3 + Math.floor(j / z)) % 8));
  }
  // fallen petals
  for (let i = 0; i < 900; i++) { const x = 1040 + 496 * hash1(i + 21000), y = 730 + 130 * hash1(i + 22000); if (y > front(x) + 8) for (let q = 0; q < (i % 3 ? 2 : 1) * z; q++) for (let p = 0; p < z; p++) s.dab(x * z + q, y * z + p, R.bloom, q < z ? 0.9 : 0.75); }
  [s.dx, s.dy] = put;
}

/* ---------- what moves ---------- */
const REST = { fps: 3 };
function company() {
  const at = (x, y, l, t, r, b) => ({ x: Math.floor(x - l), y: Math.floor(y - t), w: l + r, h: t + b });
  const step = [0, 0.35, 0.72, 1];
  const grazer = (name, x, y, k, flip, coat, seed) => frames(name, regions.horses, at(x, y, Math.ceil(27 * k), Math.ceil(36 * k), Math.ceil(27 * k), 4), 8, (s, i) => beasts.horse(s, R, x, y, k, { flip, coat, down: i < 4 ? step[i] : i < 6 ? 1 : 0, chew: i === 4 ? 0.8 : i === 5 ? -0.5 : 0, tail: i === 6 ? -1 : i === 7 ? 1 : 0 }), { ...REST, rest: seed % 2 ? [0, 0, 0, 0, 0, 6, 0, 7, 0, 0] : [0, 0, 6, 0, 7, 0, 0, 0, 0, 0, 0], enter: [1, 2, 3], loop: [4, 5, 4, 5, 3, 3], leave: [2, 1], act: 6 });
  const diver = (name, x, y, k, flip, seed) => frames(name, regions.ducks, at(x, y, Math.ceil(12 * k), Math.ceil(13 * k), Math.ceil(12 * k), 3), 6, (s, i) => beasts.duck(s, R, x, y, k, { flip, tip: [0, 0.4, 0.8, 1, 1, 0][i], wag: [0, 0, 0, 1, -1, 1][i], head: seed ? R.wood : R.soil }), { ...REST, rest: seed ? [0, 0, 0, 0, 5, 0, 0] : [0, 0, 5, 0, 0, 0, 0, 0], enter: [1, 2], loop: [3, 4], leave: [2, 1], act: 8 });
  const [cx, seat] = spot([SPOT.chairR.x, 5 - TABLE.floor, SPOT.chairR.z - 0.4], WIDE), cy = seat + LIFT;
  const list = [
    grazer("horse-1", 962, 774, 2.05, 1, R.hide, 1), grazer("horse-2", 882, 792, 1.62, -1, R.fur, 2),
    diver("duck-1", 838, 836, 2.5, 1, 1), diver("duck-2", 906, 843, 2.8, -1, 0), diver("duck-3", 866, 850, 2.6, 1, 1),
    frames("dog", regions.dog, at(1060, 846, 46, 46, 42, 6), 6, (s, i) => beasts.dog(s, R, 1060, 846, 1.75, { up: [0, 0.5, 1, 1, 1, 0][i], wag: [0, 0, 0, 1, -1, 0][i], ear: i === 5 ? 1 : 0 }), { ...REST, rest: [0, 0, 0, 0, 0, 0, 5, 0], enter: [1, 2], loop: [3, 4], leave: [1], act: 8 }),
    frames("cat", regions.cat, at(cx, cy, 26, 52, 36, 22), 7, (s, i) => beasts.cat(s, R, cx, cy, 1.72, { tail: [0, 1, 0, 1, -1, -1, 0][i], paw: [0, 0, 0.5, 1, 1, 0, 0][i], lick: i === 4 ? 3.2 : 0, blink: i === 6 ? 1 : 0 }), { ...REST, rest: [0, 0, 1, 0, 5, 0, 0, 6, 0, 0], enter: [2], loop: [3, 4], leave: [2], act: 5 }),
  ];
  // a little train that crosses the viaduct, here and overhead
  const ty = Math.round(HZ + (50 - 33) * (900 / 540)) - 11;
  list.push(frames("train", 0, { x: 0, y: ty, w: 168, h: 11 }, 1, (s) => { for (let c = 0; c < 4; c++) for (let i = 0; i < 40; i++) for (let j = 0; j < 9; j++) { const e = (c === 0 && i < 7 - j * 0.6 && j < 7) || (c === 3 && i > 33 + j * 0.6 && j < 7); if (e) continue; s.put(c * 42 + i, ty + 1 + j, j === 0 ? pick(R.white, 0.7, i, j) : j > 6 ? pick(R.tileBlue, 0.4, i, j) : j > 1 && j < 5 && i % 6 > 1 ? pick(R.lamp, 0.5, i, j) : pick(R.white, 1, i, j)); } }, { fps: 1, rest: [0], cross: { from: 1092, to: 402, secs: 30, wait: 7 }, mirrored: true, hug: true }));
  // balloons adrift between the worlds
  const balloon = (name, x, y, r, a, b, secs) => list.push(frames(name, 0, { x: x - r - 2, y: y - r - 2, w: 2 * r + 4, h: Math.ceil(r * 3.1) }, 1, (s) => {
    for (let j = -r; j <= r * 1.35; j++) for (let i = -r; i <= r; i++) { const hw = j < 0 ? Math.sqrt(Math.max(0, r * r - j * j)) : r * Math.cos((j / (r * 1.35)) * 1.36); if (Math.abs(i) > hw) continue; const u = i / (hw || 1), g = Math.floor((Math.asin(clamp(u, -1, 1)) / Math.PI + 0.5) * 7); s.put(x + i, y + Math.round(j), pick(g % 2 ? a : b, 0.86 - 0.4 * u - 0.16 * (j / r), x + i, y + (j | 0))); }
    for (const k of [-1, 1]) s.branch(x + k * r * 0.2, y + r * 1.35, 0.5, x + k * r * 0.16, y + r * 1.75, 0.5, R.bark, 1);
    s.poly([[x - r * 0.2, y + r * 1.72], [x + r * 0.2, y + r * 1.72], [x + r * 0.16, y + r * 2.02], [x - r * 0.16, y + r * 2.02]], R.oak, 0.5);
  }, { fps: 1, rest: [0], drift: { x: 26, y: 7, secs }, mirrored: true }));
  balloon("balloon-1", 1080, 352, 21, R.red, R.white, 46); balloon("balloon-2", 214, 346, 15, R.tileBlue, R.white, 58); balloon("balloon-3", 806, 366, 9, R.gold, R.white, 38);
  return list;
}

/** The animals at rest, painted straight into a nearer picture. */
export function resting(s) {
  const z = view.z, put = [s.dx, s.dy], [cx, seat] = spot([SPOT.chairR.x, 5 - TABLE.floor, SPOT.chairR.z - 0.4], WIDE);
  s.dx = -view.x * z; s.dy = -(view.y + LIFT) * z;
  beasts.horse(s, R, 962 * z, 774 * z, 2.05 * z, { coat: R.hide }); beasts.horse(s, R, 882 * z, 792 * z, 1.62 * z, { flip: -1, coat: R.fur });
  for (const [x, y, k, flip, head] of [[838, 836, 2.5, 1, R.wood], [906, 843, 2.8, -1, R.soil], [866, 850, 2.6, 1, R.wood]]) beasts.duck(s, R, x * z, y * z, k * z, { flip, head });
  beasts.dog(s, R, 1060 * z, 846 * z, 1.75 * z); beasts.cat(s, R, cx * z, (seat + LIFT) * z, 1.72 * z);
  [s.dx, s.dy] = put;
}
export const ALL = [...STAY, ...MOVE];
export function pixel(x, y) {
  const h = nearby(x, y) ? glimpse(x, y, WIDE, ALL) : null;
  // the land behind is needed too, for the world above
  return h ? [h.c, 0, 100] : field(x, y);
}
export function finish(base, over, region) {
  const table = [];
  for (let k = 0; k < W * H; k++) if (region[k] === 100) { table.push([k, base[k]]); region[k] = 1; }

  backdrop(base, over, region);
  const s = new Sheet(W, H, base, over, region), before = new Uint8Array(W * H);
  s.tag = NEAR_BY;
  hill(s);
  // the tree can move, so what is behind it has to be known
  before.set(base);
  s.tag = regions.tree;
  cherry(s);
  for (let k = W * 772; k < W * H; k++) if (region[k] === regions.tree && !ofTree(k % W, Math.floor(k / W))) region[k] = NEAR_BY; // petals in the grass stay where they are
  for (const [k, c] of table) { base[k] = c; over[k] = 0; region[k] = regions.table; }
  for (const name of ["mug", "cup2"]) { const [cx, cy] = spot([SPOT[name].x, 1.1, SPOT[name].z], WIDE); for (let j = 0; j < 40; j++) for (let i = -2; i <= 2; i++) if (noise3((i + 9) * 0.6, j * 0.13, cx) > 0.42 + 0.3 * (j / 40)) over[Math.round(cy - 3 - j) * W + Math.round(cx + i + 2 * Math.sin(j * 0.2))] = O.steam.lo + (((j >> 1) + 20) % 12); }
  const sprites = company().map((q) => (q.cross || q.drift ? q : { ...q, y: q.y - LIFT }));
  let x0 = W, x1 = 0, y0 = H, y1 = 0;
  for (let k = 0; k < W * H; k++) if (region[k] === regions.tree) { const x = k % W, y = (k / W) | 0; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  const tw = x1 - x0 + 1, th = y1 - y0 + 1, back = new Uint8Array(tw * th).fill(255);
  for (let y = 0; y < th; y++) for (let x = 0; x < tw; x++) { const k = (y0 + y) * W + x0 + x; if (region[k] === regions.tree) back[y * tw + x] = before[k]; }
  sprites.push({ name: "behind-tree", id: 0, x: x0, y: y0, w: tw, h: th, n: 1, fps: 1, rest: [0], data: back });
  return { still: NEAR_BY, tree: { id: regions.tree, root: [1424, 822 - LIFT], petals: { lo: R.bloom.lo, n: R.bloom.n }, ground: Array.from({ length: W / 16 }, (_, i) => Math.round(front(i * 16) - LIFT)) }, stage: { kind: "valley", sky: [0, regions.above], meet: MEET, peak: PEAK, curve: 0.00011, heat: [R.heat.lo, R.heat.n], soil: [R.soil.lo, R.soil.n], cloud: [R.cloud.lo, R.cloud.n], rock: [R.rockFar.lo, R.rockFar.n], stone: [R.rock.lo, R.rock.n] }, sprites, white: R.white.lo + R.white.n - 1, mirror: { meet: MEET, peak: PEAK, curve: 0.00011, bend: 0.00006 } };
}
