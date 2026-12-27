// The first view: the two worlds, and on the near hill a cherry tree, a table and its company.
import { mkdirSync, writeFileSync } from "node:fs";
import { clamp, mix, smooth, hash1, hash3, noise3, fbm, bayer, pick } from "./lib.mjs";
import { Sheet, frames } from "./paint.mjs";
import * as beasts from "./beasts.mjs";
import { W, H, MEET, PEAK, HZ } from "./land.mjs";
import { R, O, backdrop, regions } from "./world.mjs";
export { pixel, width, height, basePalette, overPalette, regions } from "./world.mjs";

const front = (x) => 930 - 228 * smooth(520, 1120, x) + 8 * Math.sin(x * 0.011) + 5 * noise3(x * 0.03, 5, 5);
export const TX = 1172, TY = 812, K = 1.36;
const POND = { x: 872, y: 838, rx: 104, ry: 17 };

function hill(s) {
  for (let x = 540; x < W; x++) for (let y = Math.max(0, Math.floor(front(x))); y < H + 44; y++) {
    const run = y - front(x), n = fbm(x * 0.03, y * 0.08, 6, 4), leafy = smooth(980, 1200, x), dapple = smooth(0.42, 0.56, fbm(x * 0.02, y * 0.055, 12, 3));
    const pond = ((x - POND.x) / POND.rx) ** 2 + ((y - POND.y) / POND.ry) ** 2 + 0.3 * (noise3(x * 0.05, y * 0.1, 4) - 0.5);
    if (pond < 1) { s.put(x, y, pick(R.water, 0.62 + 0.22 * smooth(0.4, 1, pond) + 0.12 * noise3(x * 0.03, y * 0.4, 8), x, y)); if (noise3(x * 0.04, y * 0.9, 3) > 0.7) s.glaze(x, y, O.glint.lo + (Math.floor(x * 0.2 + y) % 12)); continue; }
    if (pond < 1.22) { s.put(x, y, pick(R.soil, 0.72 + 0.2 * n, x, y)); continue; }
    s.put(x, y, pick(R.grass, 0.44 + 0.3 * smooth(40, 0, run) + 0.32 * (n - 0.4) - 0.3 * leafy * (1 - dapple) + 0.1 * (hash3(x, y, 2) - 0.5), x, y));
  }
  const blades = [];
  for (let i = 0; i < 3600; i++) { const x = 545 + 990 * hash1(i + 200), y = front(x) + 1 + (H + 54 - front(x)) * Math.pow(hash1(i + 4200), 1.5); blades.push([y, x, i]); }
  blades.sort((a, b) => a[0] - b[0]).forEach(([y, x, i]) => {
    if (((x - POND.x) / (POND.rx + 10)) ** 2 + ((y - POND.y) / (POND.ry + 6)) ** 2 < 1) return;
    const near = clamp((y - front(x)) / 130), h = 3 + 7 * near + 4 * hash1(i), l = (hash1(i + 9) - 0.4) * 1.4, shade = 0.18 * smooth(1000, 1200, x);
    for (let j = 0; j < h; j++) s.dab(x + l * (j / h) ** 2 * 4, y - j, R.grass, 0.36 - shade + 0.5 * (j / h) * (0.5 + 0.5 * hash1(i + 5)));
    if (i % 5) return;
    const r = near > 0.45 ? 2 : 1, ramp = i % 25 === 0 ? R.red : i % 15 === 0 ? R.gold : R.white, fx = x + l * 4, fy = y - h;
    for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) if (Math.hypot(a, b) <= r + 0.3) s.dab(fx + a, fy + b, a || b || r < 2 ? ramp : R.gold, 0.9);
  });
}

/** A wooden chair, side on. f = 1 has its back to the left, -1 to the right. */
function chair(s, x, y, f) {
  const b = (ax, ay, bx, by, r) => s.branch(x + ax * f * K, y + ay * K, r * K, x + bx * f * K, y + by * K, r * K, R.oak, 3);
  b(12, 0, 11, -36, 1.5); b(-12, 0, -11, -38, 1.6); b(-11, -38, -17, -80, 1.6); b(8, -2, 7.4, -36, 1.2); b(-7, -2, -7, -38, 1.2); b(-7, -38, -12.6, -80, 1.3); b(-11, -14, 11, -13, 1);
  for (const h of [50, 60, 70]) s.poly([[x + (-12.8 - (h - 50) * 0.14) * f * K, y - h * K], [x + (-8 - (h - 50) * 0.14) * f * K, y - (h + 1) * K], [x + (-7.4 - (h - 50) * 0.14) * f * K, y - (h - 5) * K], [x + (-12.2 - (h - 50) * 0.14) * f * K, y - (h - 6) * K]], R.oak, 0.8);
  s.poly([[x - 14 * f * K, y - 41 * K], [x + 14 * f * K, y - 39.5 * K], [x + 14 * f * K, y - 35.5 * K], [x - 14 * f * K, y - 37 * K]], R.oak, (_, py) => (py < y - 38.6 * K ? 0.95 : 0.5));
  s.poly([[x - 13 * f * K, y - 43 * K], [x + 12.6 * f * K, y - 41.8 * K], [x + 13 * f * K, y - 39.4 * K], [x - 13 * f * K, y - 40.6 * K]], R.white, 0.85);
}
function table(s) {
  for (let y = -22; y <= 22; y++) for (let x = -170; x <= 170; x++) { const q = (x / 170) ** 2 + (y / 22) ** 2; if (q < 1 && (1 - q) * 1.4 > bayer(x + 200, y + 40)) s.dab(TX + x, TY + 5 + y, R.grass, 0.1 + 0.08 * hash3(x, y, 1)); }
  s.tag = regions.table;
  chair(s, TX - 84 * K, TY + 4, 1);
  chair(s, TX + 84 * K, TY + 4, -1);
  const top = TY - 50 * K, rx = 60 * K, ry = 11.5 * K, tall = 46 * K;
  for (let y = 0; y <= tall; y++) for (let x = Math.floor(-rx - 7); x <= rx + 7; x++) {
    const k = y / tall, u = x / (rx + 4 * k);
    if (Math.abs(u) > 1) continue;
    const drop = Math.sqrt(1 - u * u) * ry, fold = Math.sin(u * 16 + 1.4 * Math.sin(u * 5)) * (0.25 + 0.75 * k);
    if (y > tall - 3 + 3 * Math.sin(u * 16 + 2) - (1 - Math.sqrt(1 - u * u)) * 7) continue;
    for (const j of [1, 0]) s.dab(TX + x, top + drop + y + j, R.white, 0.62 - 0.3 * u + 0.17 * fold - 0.08 * k);
  }
  for (let y = -ry; y <= ry; y++) for (let x = -rx; x <= rx; x++) if ((x / rx) ** 2 + (y / ry) ** 2 <= 1) s.dab(TX + x, top + y, R.white, 0.97);
  const plate = (x, y, r) => { for (let j = -r * 0.3; j <= r * 0.3; j++) for (let i = -r; i <= r; i++) { const q = Math.hypot(i / r, j / (r * 0.3)); if (q <= 1) s.dab(x + i, y + j, R.white, q > 0.8 ? 0.98 : 0.55); } };
  const cup = (x, y) => { plate(x, y, 11); s.limbs([[0, -3.6, 4, 0, -1.4, 3, R.white, 3], [4.8, -3.2, 1, 5, -2.4, 1, R.white, 2]], x, y, K); for (let i = -5; i <= 5; i++) for (let j = 0; j < 2; j++) s.dab(x + i, y - 6.4 * K + j, R.soil, 0.12); };
  s.limbs([[0, -8, 5.6, 0, -6, 6.2, R.silver, 0, 0.1], [0, -15.6, 3.4, 0, -10, 4.8, R.silver, 0, 0.1], [0, -20, 1.3, 0, -19.4, 1.3, R.silver, 1], [-5.4, -8, 1.2, -10.6, -14.6, 0.9, R.silver, 0, 0.1], [5.6, -14, 1, 9, -10, 1, R.silver, -1], [9, -10, 1, 6, -5, 1, R.silver, -1]], TX + 4, top + 2, K);
  cup(TX - 34 * K, top + 4); cup(TX + 36 * K, top + 5);
  plate(TX - 12 * K, top + 8, 13); s.limbs([[-6, -1.4, 1.6, -3, -3.4, 2.7, R.bread, 1], [-3, -3.4, 2.8, 3, -3.4, 2.8, R.bread, 1], [3, -3.4, 2.7, 6, -1.2, 1.5, R.bread, 1]], TX - 12 * K, top + 8, K);
  s.limbs([[0, -7, 3, 0, -3, 3.2, R.water, 0, 0.2]], TX + 19 * K, top + 1, K);
  for (let i = 0; i < 17; i++) s.limbs([[0, 0, 1.9, 0.4, 0.2, 1.7, i % 3 ? R.bloom : R.red]], TX + (19 + (hash1(i + 31) - 0.5) * 19) * K, top - (15 + 9 * hash1(i + 61)) * K, K);
  s.tag = 0;
  for (const cx of [TX - 34 * K, TX - 11 * K, TX + 36 * K]) for (let j = 0; j < 46; j++) for (let i = -2; i <= 2; i++) if (noise3((i + 9) * 0.6, j * 0.13, cx) > 0.42 + 0.3 * (j / 46)) s.glaze(cx + i + 3 * Math.sin(j * 0.2 + cx), top - 14 - (cx === TX - 11 * K ? 14 : 0) - j, O.steam.lo + (((j >> 1) + 20) % 12));
}
/** A great cherry tree in full white flower. */
function cherry(s) {
  const puff = (x, y, rx, ry, t, seed, size = 4) => s.crown(x, y, rx, ry, R.bloom, seed, { size, tone: t, density: 1.25, gaps: 0.2 });
  puff(1420, 470, 150, 96, 0.36, 700); puff(1250, 500, 130, 62, 0.4, 701); puff(1500, 560, 90, 80, 0.36, 702);
  for (let y = 600; y < 838; y++) {
    const foot = Math.exp(-(822 - Math.min(y, 822)) / 22), mid = 1424 - 16 * Math.sin((y - 600) * 0.011), half = 27 + 7 * smooth(680, 810, y) + 38 * foot;
    for (let x = Math.floor(mid - half); x <= mid + half; x++) { const k = (x - mid) / half; if (y > 820 + 7 * Math.sin(k * 8 + 1) - 14 * Math.abs(k)) continue; const bark = noise3(x * 0.28, y * 0.07, 3) * 0.6 + noise3(x * 0.7, y * 0.2, 5) * 0.4; s.dab(x, y, R.bark, 0.42 - 0.3 * k + 0.8 * (bark - 0.45)); }
  }
  [[1420, 640, 24, 1336, 560, 15], [1336, 560, 15, 1232, 528, 9], [1232, 528, 9, 1120, 536, 4], [1232, 528, 6, 1180, 480, 3], [1424, 620, 22, 1456, 520, 14], [1456, 520, 14, 1530, 450, 9], [1410, 610, 18, 1390, 480, 10], [1390, 480, 10, 1330, 420, 5], [1336, 560, 10, 1300, 470, 5]].forEach(([a, b, c, d, e, f], i) => s.branch(a, b, c, d, e, f, R.bark, i + 11));
  [[1500, 470, 90, 62, 0.56], [1400, 420, 104, 54, 0.62], [1296, 440, 92, 46, 0.62], [1212, 476, 78, 36, 0.62], [1130, 516, 60, 26, 0.62], [1290, 520, 70, 28, 0.52], [1430, 520, 80, 34, 0.5], [1520, 580, 56, 44, 0.48], [1170, 556, 46, 18, 0.56], [1350, 380, 70, 30, 0.66], [1470, 390, 76, 36, 0.62], [1370, 566, 50, 20, 0.48]].forEach(([x, y, rx, ry, t], i) => puff(x, y, rx, ry, t, 710 + i));
  const wire = [[1122, 548], [1200, 572], [1296, 560], [1384, 612]];
  for (let k = 0; k + 1 < wire.length; k++) for (let i = 0; i <= 40; i++) {
    const t = i / 40, x = mix(wire[k][0], wire[k + 1][0], t), y = mix(wire[k][1], wire[k + 1][1], t) + 20 * Math.sin(t * Math.PI);
    s.dab(x, y, R.bark, 0.2);
    if (i % 10 !== 5) continue;
    for (let j = -14; j <= 14; j++) for (let l = -14; l <= 14; l++) { const v = (1 - Math.hypot(j, l) / 14) * 4 + bayer(x + l | 0, y + j | 0) - 0.5; if (v > 0.4 && Math.hypot(j, l) < 14) s.glaze(x + l, y + 4 + j, O.halo.lo + clamp(Math.floor(v), 0, 3)); }
    s.limbs([[0, 2.4, 2.2, 0, 4.6, 2.6, R.white]], x, y, 1);
    for (let j = 1; j < 7; j++) for (let l = -2; l <= 2; l++) s.glaze(x + l, y + j, O.bulb.lo + ((i + k * 3 + j) % 8));
  }
  // fallen petals
  for (let i = 0; i < 900; i++) { const x = 1040 + 496 * hash1(i + 21000), y = 730 + 130 * hash1(i + 22000); if (y > front(x) + 8) { s.dab(x, y, R.bloom, 0.9); if (i % 3) s.dab(x + 1, y, R.bloom, 0.75); } }
}

/* ---------- what moves ---------- */
const REST = { fps: 3 };
function company() {
  const at = (x, y, l, t, r, b) => ({ x: Math.floor(x - l), y: Math.floor(y - t), w: l + r, h: t + b });
  const step = [0, 0.35, 0.72, 1];
  const grazer = (name, x, y, k, flip, coat, seed) => frames(name, regions.horses, at(x, y, Math.ceil(27 * k), Math.ceil(36 * k), Math.ceil(27 * k), 4), 8, (s, i) => beasts.horse(s, R, x, y, k, { flip, coat, down: i < 4 ? step[i] : i < 6 ? 1 : 0, chew: i === 4 ? 0.8 : i === 5 ? -0.5 : 0, tail: i === 6 ? -1 : i === 7 ? 1 : 0 }), { ...REST, rest: seed % 2 ? [0, 0, 0, 0, 0, 6, 0, 7, 0, 0] : [0, 0, 6, 0, 7, 0, 0, 0, 0, 0, 0], enter: [1, 2, 3], loop: [4, 5, 4, 5, 3, 3], leave: [2, 1], act: 6 });
  const diver = (name, x, y, k, flip, seed) => frames(name, regions.ducks, at(x, y, Math.ceil(12 * k), Math.ceil(13 * k), Math.ceil(12 * k), 3), 6, (s, i) => beasts.duck(s, R, x, y, k, { flip, tip: [0, 0.4, 0.8, 1, 1, 0][i], wag: [0, 0, 0, 1, -1, 1][i], head: seed ? R.wood : R.soil }), { ...REST, rest: seed ? [0, 0, 0, 0, 5, 0, 0] : [0, 0, 5, 0, 0, 0, 0, 0], enter: [1, 2], loop: [3, 4], leave: [2, 1], act: 8 });
  const cx = TX + 84 * K, cy = TY + 4 - 42 * K;
  const list = [
    grazer("horse-1", 1000, 772, 2.05, 1, R.hide, 1), grazer("horse-2", 924, 790, 1.62, -1, R.fur, 2),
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

export function finish(base, over, region) {
  backdrop(base, over, region);
  // the seat at the table looks out on this same view
  mkdirSync(new URL("./cache/", import.meta.url), { recursive: true });
  writeFileSync(new URL("./cache/backdrop.bin", import.meta.url), Buffer.concat([base, over, region]));
  const s = new Sheet(W, H, base, over, region);
  // the near hill sits a little higher, so wide windows never cut off the animals
  const LIFT = 44;
  s.dy = -LIFT;
  hill(s); cherry(s); table(s);
  const sprites = company().map((q) => (q.cross || q.drift ? q : { ...q, y: q.y - LIFT }));
  // where each animal can be pointed at: its resting outline
  for (const q of sprites) if (q.id) for (let j = 0; j < q.h; j++) for (let i = 0; i < q.w; i++) if (q.data[j * q.w + i] !== 255) region[(q.y + j) * W + q.x + i] = q.id;
  return { sprites, mirror: { meet: MEET, peak: PEAK, curve: 0.00011, bend: 0.00006 } };
}
