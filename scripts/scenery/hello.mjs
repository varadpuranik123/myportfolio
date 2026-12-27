// The postcard, written side towards you.
import { lift, square, out } from "./lift.mjs";
const LEAN = 0.42, PER = 262, SX = 768, SY = 432, o = out("postcard"), w = 3.2 * PER, h = 2.2 * PER, x = SX - w / 2, y = SY - h / 2;
const shot = lift({ name: "postcard", face: "hello", anchor: o.at(0, 1.1 * Math.cos(LEAN), 1.1 * Math.sin(LEAN)), end: square(o.dir(1, 0, 0), o.dir(0, Math.cos(LEAN), Math.sin(LEAN)), PER, SX, SY), frames: { face: { x, y, w, h } } });
export const { basePalette, overPalette, reel, width, height, pixel, finish } = shot;
