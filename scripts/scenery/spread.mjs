// The notebook once it is open: one picture, with nothing written in it. It takes over from the closed one.
import { lift, square, out } from "./lift.mjs";
const PER = 218, SX = 768, SY = 432, o = out("spread");
const shot = lift({ name: "spread", face: "spread", anchor: o.at(0, 0.3, 0), end: square(o.dir(1, 0, 0), o.dir(0, 0, 1), PER, SX, SY), frames: { face: { x: SX - 1.98 * PER, y: SY - 1.3 * PER, w: 3.96 * PER, h: 2.6 * PER } } });
export const { basePalette, overPalette, reel, width, height } = shot;
const skip = height - 864;
export const pixel = (x, y) => (y < skip ? [0, 0, 0] : shot.pixel(x, y));
export function finish(...all) { const { frames, quads, sprites } = shot.finish(...all); return { frames, quads: quads.slice(-1), sprites: sprites.slice(-1) }; }
