// The notebook, held up and open at a clean spread.
import { lift, square, out } from "./lift.mjs";
const PER = 218, SX = 768, SY = 432, o = out("notebook"), top = SY - 1.3 * PER, h = 2.6 * PER;
const shot = lift({ name: "notebook", face: "about", anchor: o.at(0, 0.3, 0), end: square(o.dir(1, 0, 0), o.dir(0, 0, 1), PER, SX, SY), frames: { face: { x: SX - 1.98 * PER, y: top, w: 3.96 * PER, h } } });
export const { basePalette, overPalette, reel, width, height, pixel, finish } = shot;
