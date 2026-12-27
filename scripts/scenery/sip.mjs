// Three sips. The cup leaves its saucer, comes up to your mouth and tips over its near rim,
// and goes back with less in it each time. Every frame is the solid cup seen again, at half size.
import { mix, smooth } from "./lib.mjs";
import { basePalette, overPalette } from "./world.mjs";
import { mug, look, SPOT } from "./still.mjs";
import { seen, blend, eyeOn, paint } from "./seat.mjs";
import { cut } from "./lift.mjs";

export { basePalette, overPalette };
export const reel = true;
const FW = 768, FH = 432, LIFT = 12, TIP = 11, BACK = 5, SIPS = 3, STEPS = [9, 5, 2, 0], LEVELS = STEPS.map((i) => 0.215 + i * 0.0783);
const N = LIFT * (SIPS + 1) + (TIP + BACK) * SIPS;
export const width = FW, height = FH * N;

const ease = (t) => t * t * (3 - 2 * t), HELD = [0.12, 4.12, 2.75], MOUTH = [0.05, 5.2, 1.36], RIM = [0, 1.12, -0.95], TILT = [0.86, 1.08, 1.42]; // the less there is, the further it has to tip
const anchor = [HELD[0], HELD[1] + 0.6, HELD[2]], per = 1200 / HELD[2];
/** Your own eyes, level, with the cup right in front of them. */
const YOU = { right: [1, 0, 0], up: [0, 1, 0], back: [0, 0, -1], far: HELD[2], per, sx: 768 + HELD[0] * per, sy: 214 + (5.7 - anchor[1]) * per, px: 768, py: 214 }, SEATED = seen([SPOT.mug.x, 0.6, SPOT.mug.z]);
const lip = HELD.map((v, j) => v + RIM[j]);
/** Coffee stays level while the cup turns: it runs up to the near rim, and never over it. */
const tipped = (sip, tip, left, drunk = 1) => {
  const at = lip.map((v, j) => mix(v, MOUTH[j], tip)), a = tip * TILT[sip], c = Math.cos(a), s = Math.sin(a);
  return { at, c, s, level: Math.min(at[1] - 0.04 - (sip === 2 ? 0.3 : 0.1) * drunk * tip, at[1] + (left - RIM[1]) * c - RIM[2] * s), cam: YOU };
};
const POSES = [
  ...LEVELS.flatMap((level) => Array.from({ length: LIFT }, (_, i) => ({ at: lip, c: 1, s: 0, level: HELD[1] + level, cam: blend(SEATED, YOU, ease((i + 1) / LIFT), { rise: 40 }) }))),
  ...[0, 1, 2].flatMap((sip) => [
    ...Array.from({ length: TIP }, (_, i) => tipped(sip, ease((i + 1) / TIP), mix(LEVELS[sip], sip === 2 ? -0.9 : LEVELS[sip + 1], smooth(0.45, 1, (i + 1) / TIP)), smooth(0.45, 1, (i + 1) / TIP))),
    ...Array.from({ length: BACK }, (_, i) => tipped(sip, 1 - ease((i + 1) / (BACK + 1)), LEVELS[sip + 1])),
  ]),
].map((P) => ({
  ...P, ray: eyeOn(anchor, P.cam),
  shape(x, y, z) { const dy = y - P.at[1], dz = z - P.at[2], u = x - P.at[0] + RIM[0], v = dy * P.c - dz * P.s + RIM[1], w = dy * P.s + dz * P.c + RIM[2], far = Math.hypot(u, v - 0.6, w) - 1.6; return far > 0.4 ? [far, "air"] : mug(u, v, w, 0, y - P.level); },
}));

export function pixel(x, y) {
  const P = POSES[Math.floor(y / FH)], v = y % FH, { o, d } = P.ray(x * 2 + 0.5, v * 2 + 0.5), h = look(o, d, P.shape, { from: Math.max(0.3, P.cam.far - 3), far: P.cam.far + 5, fine: 0.6 / P.cam.per, leaves: 0 });
  return h ? [paint(h, x, v), 0, 1] : [0, 0, 0];
}
export const finish = (base, over, region) => ({ lift: LIFT, tip: TIP, back: BACK, sips: SIPS, steps: STEPS, sprites: Array.from({ length: N }, (_, i) => cut(base, region, FW, 0, i * FH, FW, FH, 2)) });
