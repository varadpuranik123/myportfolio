// Who came along: a cat and a dog in glass helmets, a rover, three star jellies, and a whale that swims between worlds.
import { clamp, hash1, bayer, pick } from "./lib.mjs";
import { frames } from "./paint.mjs";
import * as beasts from "./beasts.mjs";
import { WIDE, SPOT, TABLE, spot } from "./seat.mjs";
import { R, O, S, LIFT, SHIP, ship, shipShadow } from "./cosmos.mjs";

export const regions = { table: 1, dog: 3, rover: 4, cat: 5, jellies: 6, rocket: 7 };
/** A glass bubble: only its edge and its shine are drawn. */
function helmet(s, x, y, r) {
  for (let v = -r - 1; v <= r + 1; v++) for (let u = -r - 1; u <= r + 1; u++) {
    const q = Math.hypot(u, v) / r;
    if (q > 0.9 && q < 1.02) s.dab(x + u, y + v, R.white, 0.75 - 0.3 * ((u + v) / (2 * r)));
    else if (q < 0.8 && q > 0.66 && u < -0.2 * r && v < -0.15 * r) s.dab(x + u, y + v, R.white, 1);
  }
  for (let u = -r * 0.72; u <= r * 0.72; u++) for (let v = 0; v < Math.max(2, r * 0.2); v++) s.dab(x + u, y + r * 0.86 + v, R.silver, 0.72 - 0.3 * (u / r));
}
/** up 0..1 raises the neck, wave turns the arm, roll turns the wheels. */
export function rover(s, x, y, k, { up = 0, wave = 0, roll = 0, blink = 0 } = {}) {
  const b = (x0, y0, x1, y1, ramp, v) => s.poly([[x + x0 * k, y + y0 * k], [x + x1 * k, y + y0 * k], [x + x1 * k, y + y1 * k], [x + x0 * k, y + y1 * k]], ramp, v);
  const wheel = (cx, near) => { for (let v = -4.4 * k; v <= 4.4 * k; v++) for (let u = -4.4 * k; u <= 4.4 * k; u++) { const q = Math.hypot(u, v) / (4.4 * k), a = Math.atan2(v, u) + roll * 0.5; if (q <= 1) s.dab(x + cx * k + u, y - 4.4 * k + v, q > 0.72 ? R.dark : R.silver, q > 0.72 ? 0.3 + (Math.sin(a * 9) > 0.4 ? 0.3 : 0) : (near ? 0.55 : 0.3) + 0.2 * Math.cos(a * 3)); } };
  wheel(-9, 0); wheel(3, 0); wheel(14, 0);
  s.limbs([[-12, -9, 1, 0, -11, 1.1, R.dark], [0, -11, 1.1, 12, -9, 1, R.dark]], x, y, k);
  b(-13, -18, 13, -10, R.white, (px, py) => 0.86 - 0.2 * ((px - x) / (13 * k)) - 0.3 * ((py - y) / k + 18) / 8);
  b(-13, -13, 13, -11.6, R.gold, 0.6);
  s.poly([[x - 17 * k, y - 24 * k], [x + 9 * k, y - 24 * k], [x + 14 * k, y - 19 * k], [x - 13 * k, y - 19 * k]], R.violet, (px, py) => (Math.abs((((px - x) / k) % 5 + 5) % 5 - 2.5) < 0.35 || Math.abs((py - y) / k + 21.5) < 0.3 ? 0.8 : 0.24));
  const h = -30 - 9 * up;
  s.limbs([[-9, -20, 1.2, -9, h, 1.1, R.silver, 1], [-12, h - 3, 3.4, -6, h - 3, 3.4, R.white, 2]], x, y, k);
  for (const u of [-11.6, -6.8]) { const t = blink ? 0.5 : 1.7; for (let v = -t * k; v <= t * k; v++) for (let w = -1.5 * k; w <= 1.5 * k; w++) if (Math.hypot(w / 1.5, v / t) <= k) s.dab(x + u * k + w, y + (h - 3) * k + v, R.dark, w < 0 && v < 0 ? 0.9 : 0.05); }
  const a = -0.5 - 1.1 * up + 0.35 * wave;
  s.limbs([[12, -15, 1.2, 12 + 9 * Math.cos(a), -15 + 9 * Math.sin(a), 1.1, R.dark, 2], [12 + 9 * Math.cos(a), -15 + 9 * Math.sin(a), 1.4, 12 + 9 * Math.cos(a) + 6 * Math.cos(a - 0.8), -15 + 9 * Math.sin(a) + 6 * Math.sin(a - 0.8), 1, R.toy, 3]], x, y, k);
  wheel(-12, 1); wheel(0, 1); wheel(11, 1);
}
/** puff 0..1 squeezes the bell; glow brightens it. */
function jelly(s, x, y, k, { puff = 0, glow = 0, sway = 0 } = {}) {
  for (let i = -3; i <= 3; i++) for (let j = 0; j < (17 + 5 * Math.cos(i * 2)) * k; j++) { const u = i * 2.3 * k * (1 - 0.25 * puff) + 1.8 * k * Math.sin(j / (3.2 * k) + sway + i), t = j / (18 * k); if (hash1(i * 40 + (j | 0)) > t * 0.7) s.dab(x + u, y + j, i % 2 ? S.fire : S.air, 0.86 - 0.3 * t + 0.1 * glow); }
  const rx = (9.4 - 2 * puff) * k, ry = (9 + 2.4 * puff) * k;
  for (let v = -ry; v <= ry * 0.24; v++) for (let u = -rx; u <= rx; u++) { const q = Math.hypot(u / rx, v / ry); if (q > 1 || v > ry * 0.12 + 1.2 * k * Math.cos((u / rx) * 9)) continue; s.dab(x + u, y + v, q < 0.5 && !(glow && bayer(x + u | 0, y + v | 0) > 0.7) ? S.fire : S.air, q > 0.86 ? 1 : (q < 0.5 ? 0.62 : 0.5) + 0.34 * glow - 0.24 * (u / rx) - 0.2 * (v / ry)); }
}
/** Blue as deep water, with stars along its side. */
function whale(s, x, y, k, tail) {
  s.limbs([
    [-30, 0, 11, 0, -1, 15, S.sea, 0, 0.1], [0, -1, 15, 34, -1, 7, S.sea, 0, 0.1], [34, -1, 7, 58, -4 + tail * 0.5, 2.6, S.sea, 0, 0.1],
    [58, -4 + tail * 0.5, 2.6, 70, -13 + tail, 1.4, S.sea, 1, 0.1], [58, -4 + tail * 0.5, 2.6, 71, 3 + tail, 1.4, S.sea, 1, 0.1],
    [-32, 6, 7, 6, 9, 6.4, S.cloud, 5, -0.05], [-6, 8, 3.4, 8, 22 - tail * 0.6, 1.8, S.sea, 9, 0.02], [14, -13, 2.6, 20, -17, 1, S.sea, 1],
  ], x, y, k);
  for (let i = 0; i < 6; i++) for (let u = -34; u < -4; u += 0.4) s.dab(x + u * k, y + (4.4 + i * 1.7 + 0.03 * (u + 20) ** 2 * 0.3) * k, S.sea, 0.36);
  for (let i = 0; i < 40; i++) { const u = -34 + 84 * hash1(i + 9), v = -9 + 11 * hash1(i + 59) + Math.max(0, u - 20) * 0.12; s.dab(x + u * k, y + v * k, R.white, 1); }
  for (let v = 0; v < 1.6 * k; v++) for (let u = 0; u < 1.6 * k; u++) s.dab(x - 30 * k + u, y - 0.5 * k + v, u < 0.6 * k && v < 0.6 * k ? R.white : R.dark, u < 0.6 * k && v < 0.6 * k ? 1 : 0.04);
}
const [cx, seat] = spot([SPOT.chairR.x, 5 - TABLE.floor, SPOT.chairR.z - 0.4], WIDE), CAT = [cx, seat + LIFT], DOG = [1074, 850], ROVER = [872, 846], JELLIES = [[782, 742, 2.3], [838, 694, 1.7], [736, 688, 1.5]];
const REST = { fps: 3 };
/** The rocket and its shadow, apart, so that one can leave the other behind. */
export const rockets = () => [
  frames("rocket-shadow", 0, { x: SHIP.x + 4, y: SHIP.foot + 6 - LIFT, w: 108, h: 21 }, 1, (s) => { s.dy -= LIFT; shipShadow(s); }, { fps: 1, rest: [0] }),
  frames("rocket", 7, { x: SHIP.x - 94, y: SHIP.top - 2 - LIFT, w: 189, h: 446 }, 1, (s) => { s.dy -= LIFT; ship(s); }, { fps: 1, rest: [0] }),
];
export function crew() {
  const at = (x, y, l, t, r, b) => ({ x: Math.floor(x - l), y: Math.floor(y - t), w: l + r, h: t + b }), lift = (q) => ({ ...q, y: q.y - LIFT });
  const hop = [0, 0, 14, 24, 28, 24, 14, 0];
  const list = [
    ...rockets(),
    lift(frames("rover", 4, at(...ROVER, 48, 92, 62, 4), 7, (s, i) => rover(s, ...ROVER, 1.9, { up: [0, 0.5, 1, 1, 1, 0.5, 0][i], wave: [0, 0, 1, -1, 0, 0, 0][i], roll: i, blink: i === 6 ? 1 : 0 }), { ...REST, rest: [0, 0, 0, 0, 6, 0, 0, 0, 0, 0], enter: [1], loop: [2, 4, 3, 4], leave: [5], act: 7 })),
    // on the moon a dog's jump takes its time
    lift(frames("dog", 3, at(...DOG, 50, 88, 48, 6), 10, (s, i) => { const up = i < 8 ? (i ? 1 : 0) : 0, y = DOG[1] - (hop[i] ?? 0); beasts.dog(s, R, DOG[0], y, 1.75, { up, wag: i > 1 && i < 8 ? (i % 2 ? 1 : -1) : i === 9 ? 1 : 0 }); helmet(s, DOG[0] + (-18 - up) * 1.75, y + (-9 - 9 * up) * 1.75, 17.5); }, { ...REST, rest: [0, 0, 0, 0, 9, 0, 0, 0], enter: [1], loop: [1, 2, 3, 4, 4, 5, 6, 7], leave: [1], act: 9 })),
    lift(frames("cat", 5, at(...CAT, 28, 62, 38, 22), 7, (s, i) => { beasts.cat(s, R, ...CAT, 1.72, { tail: [0, 1, 0, 1, -1, -1, 0][i], paw: [0, 0, 0.4, 0.45, 0.95, 0, 0][i], blink: i === 6 ? 1 : 0 }); helmet(s, CAT[0] - 0.4, CAT[1] - 37, 18.5); }, { ...REST, rest: [0, 0, 1, 0, 5, 0, 0, 6, 0, 0], enter: [2], loop: [3, 4], leave: [2], act: 5 })),
    ...JELLIES.map(([x, y, k], n) => lift({ ...frames(`jelly-${n}`, 6, at(x, y, Math.ceil(13 * k), Math.ceil(14 * k), Math.ceil(13 * k), Math.ceil(24 * k)), 8, (s, i) => jelly(s, x, y, k, { puff: [0, 0.3, 0.7, 0.3][i % 4], glow: i > 3 ? 1 : 0, sway: i * 1.57 }), { ...REST, fps: 4, rest: [0, 1, 2, 3], enter: [4], loop: [5, 6, 7, 4], leave: [4], act: 9 }), drift: { x: 5, y: 9, secs: 9 + n * 2.6 } })),
    // the whale takes over a minute to cross the sky
    { ...frames("whale", 0, { x: 0, y: 72, w: 236, h: 104 }, 4, (s, i) => whale(s, 100, 126, 1.72, [0, 5, 0, -5][i]), { fps: 2.2, rest: [0, 1, 2, 3] }), cross: { from: 1536, to: 0, secs: 84, wait: 6 } },
    // someone went for a walk
    { ...frames("walker", 0, { x: 552, y: 632, w: 56, h: 60 }, 2, (s, i) => s.limbs([[0, -2, 7, 0, 6, 6.4, R.white], [-6, 0, 2.6, -13, -5 - 5 * i, 2.2, R.white, 1], [6, 1, 2.6, 13, 5, 2.2, R.white, 1], [-3, 10, 2.8, -6, 20, 2.4, R.white, 1], [3, 10, 2.8, 8, 18, 2.4, R.white, 1], [0, -13, 7.4, 0, -13, 7.4, R.white, 3], [-1.4, -13, 5, 1, -13, 5, R.dark, 7, 0.1], [6, 2, 4, 6, 6, 4, R.silver, -5]], 580, 660, 1.15), { fps: 1.2, rest: [0, 1] }), drift: { x: 16, y: 10, secs: 31 } },
  ];
  // where they are is where they can be touched: nothing is painted under them
  return list;
}
/** The same company at rest, painted straight into a nearer picture. */
export function resting(s, view) {
  const z = view.z, put = [s.dx, s.dy];
  s.dx = -view.x * z; s.dy = -(view.y + LIFT) * z;
  shipShadow(s, z); ship(s, z);
  for (const [x, y, k] of JELLIES) jelly(s, x * z, y * z, k * z);
  rover(s, ROVER[0] * z, ROVER[1] * z, 1.9 * z);
  beasts.dog(s, R, DOG[0] * z, DOG[1] * z, 1.75 * z); helmet(s, (DOG[0] - 31.5) * z, (DOG[1] - 15.75) * z, 17.5 * z);
  beasts.cat(s, R, CAT[0] * z, CAT[1] * z, 1.72 * z); helmet(s, (CAT[0] - 0.4) * z, (CAT[1] - 37) * z, 18.5 * z);
  [s.dx, s.dy] = put;
}
export { clamp, pick, O };
