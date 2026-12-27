// The croissant. Up off its plate, over to the cup, tip into the coffee, up to your mouth, and
// back with a bite gone. Four bites. Also the short way, for when the cup is empty.
import { mix, smooth, norm } from "./lib.mjs";
import { basePalette, overPalette } from "./world.mjs";
import { croissant, mug, look, SPOT, TIPS } from "./still.mjs";
import { SEAT, seen, blend, eyeOn, spot, paint } from "./seat.mjs";
import { LEVELS } from "./levels.mjs";
import { cut } from "./lift.mjs";

export { basePalette, overPalette };
export const reel = true;
const FW = 768, FH = 432, BACK = 11, GO = 11, DOWN = 5, UP = 4, MOUTH = 11, IN = 5, OUT = 5, TRIP = GO + DOWN + UP + MOUTH, N = 4 * (BACK + TRIP + 2 * IN + OUT);
export const width = FW, height = FH * N;
const ease = (t) => t * t * (3 - 2 * t), m = SPOT.mug, plate = SPOT.croissant, HANG = 1.12, BITE = 0.3, OVER = 2.0, DIPPED = 0.52;
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
/**
 * At your mouth, the way a cup is: turned end on, the tip right in front of you and the rest
 * running away behind it. deep = how far in it is, 0 to 1.
 */
const close = (b, deep = 0) => {
  // from the tip to the far end, as it lies when held
  const T = TIPS[b], c = Math.cos(BITE), s = Math.sin(BITE), l = [1.34 - T[0], 0.4 - T[1], 0.98 - T[2]], u = norm([l[0] * c - l[1] * s, l[0] * s + l[1] * c, l[2]]), n = norm([0, 1, 0].map((v, i) => v - u[1] * u[i])), th = 0.62 - 0.2 * deep;
  const fwd = u.map((v, i) => v * Math.cos(th) - n[i] * Math.sin(th)), up = u.map((v, i) => v * Math.sin(th) + n[i] * Math.cos(th));
  return { right: cross(up, fwd), up, back: fwd.map((v) => -v), far: 5.4 - 1.2 * deep, per: 430 + 150 * deep, sx: 768, sy: 640 + 330 * deep, px: 768, py: 432 };
};
const home = (b) => [plate.x + TIPS[b][0], TIPS[b][1], plate.z + TIPS[b][2]];
/** A pose: which bite, where the tip is, how steeply it hangs, and how you see it. */
function pose(b, tip, a, wet, cam, k, cup) {
  const T = TIPS[b], c = Math.cos(a), s = Math.sin(a), ray = eyeOn(tip, cam), view = [cam.sx, cam.sy], ox = k === 1 ? Math.round(view[0] - 200) : 0, oy = k === 1 ? Math.round(view[1] - 290) : 0;
  const shape = (x, y, z) => {
    const X = x - tip[0], Y = y - tip[1], u = X * c + Y * s + T[0], v = Y * c - X * s + T[1], w = z - tip[2] + T[2], gap = Math.hypot(u, v - 0.55, w - 0.3) - 1.95;
    const h = gap > 0.4 ? [gap, "air"] : croissant(u, v, w, b, wet);
    if (cup) { const far = Math.hypot(x - m.x, y - 0.6, z - m.z) - 1.7, q = far > 0.4 ? [far, "air"] : mug(x - m.x, y, z - m.z, 0); if (q[0] < h[0]) return [q[0], q[1] === "air" ? "air" : "cup"]; }
    return h;
  };
  return { ray, shape, k, ox, oy, from: Math.max(0.3, cam.far - 6), far: cam.far + 7, fine: (k === 1 ? 0.55 : 0.8) / cam.per };
}
const POSES = [
  // from your mouth back to the plate
  ...[0, 1, 2, 3].flatMap((b) => Array.from({ length: BACK }, (_, i) => { const k = ease(i / (BACK - 1)), at = home(b); return pose(b, at, BITE * (1 - k), false, blend(close(b), seen(at), k, { rise: 30 }), 2); })),
  // the way round by the coffee
  ...[0, 1, 2, 3].flatMap((b) => {
    const at = home(b), above = [m.x + 0.06, OVER, m.z], low = [m.x + 0.06, DIPPED, m.z], list = [];
    for (let i = 1; i <= GO; i++) { const k = ease(i / GO), p = at.map((v, j) => mix(v, above[j], k)); p[1] += 1.5 * Math.sin(k * Math.PI); list.push(pose(b, p, HANG * smooth(0.1, 0.95, k), false, seen(p), 1, i > GO - 3)); }
    for (let i = 1; i <= DOWN; i++) { const p = [above[0], mix(OVER, DIPPED, ease(i / DOWN)), above[2]]; list.push(pose(b, p, HANG, false, seen(p), 1, true)); }
    for (let i = 1; i <= UP; i++) { const p = [low[0], mix(DIPPED, OVER, ease(i / UP)), low[2]]; list.push(pose(b, p, HANG, true, seen(p), 1, true)); }
    for (let i = 1; i <= MOUTH; i++) { const k = ease(i / MOUTH); list.push(pose(b, above, mix(HANG, BITE, k), true, blend(seen(above), close(b), k, { rise: 30 }), 2)); }
    return list;
  }),
  // into your mouth, soaked or dry, and out again with the bite gone
  ...[true, false].flatMap((wet) => [0, 1, 2, 3].flatMap((b) => Array.from({ length: IN }, (_, i) => pose(b, home(b), BITE, wet, close(b, ease((i + 1) / IN)), 2)))),
  ...[0, 1, 2, 3].flatMap((b) => Array.from({ length: OUT }, (_, i) => pose(b, home(b), BITE, false, close(b, 1 - ease((i + 1) / OUT)), 2))),
];
export function pixel(x, y) {
  const P = POSES[Math.floor(y / FH)], v = y % FH, X = x * P.k + P.ox, Y = v * P.k + P.oy, { o, d } = P.ray(X, Y), h = look(o, d, P.shape, { from: P.from, far: P.far, fine: P.fine, leaves: 0 });
  return h && h.mat !== "cup" ? [paint(h, x, v), 0, 1] : [0, 0, 0];
}
export const finish = (base, _, region) => ({
  back: BACK, go: GO, down: DOWN, up: UP, mouth: MOUTH, in: IN, out: OUT, surface: LEVELS.map((l) => Math.round(spot([m.x, l, m.z], SEAT)[1]) + 5),
  sprites: POSES.map((P, i) => { const f = cut(base, region, FW, 0, i * FH, FW, FH, P.k); return P.k === 1 ? { ...f, x: f.x + P.ox, y: f.y + P.oy } : f; }),
});
