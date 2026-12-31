// The notebook, held up in front of you, still closed. Its cover is a picture the page lays onto it.
import { lift, square, out } from "./lift.mjs";
const PER = 218, SX = 768, SY = 432, o = out("notebook");
const shot = lift({ name: "notebook", face: "about", anchor: o.at(0, 0.466, 0), end: square(o.dir(1, 0, 0), o.dir(0, 0, 1), PER, SX, SY), frames: { face: { x: SX - 1.13 * PER, y: SY - 1.61 * PER, w: 2.26 * PER, h: 3.22 * PER } } });
export const { basePalette, overPalette, reel, width, height, pixel, finish } = shot;
