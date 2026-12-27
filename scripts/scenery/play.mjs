// The handheld, up in your hands. Its screen runs the experiments, so it is as large as it can be.
import { lift, square, out } from "./lift.mjs";
import { LCD } from "./still.mjs";
const PER = 288, SX = 566, SY = 322, o = out("console"), at = (a, b, w, h) => ({ x: SX + (a - w) * PER, y: SY - (b - LCD.z + h) * PER, w: 2 * w * PER, h: 2 * h * PER });
const shot = lift({ name: "console", face: "play", anchor: o.at(0, 0.42, LCD.z), end: square(o.dir(1, 0, 0), o.dir(0, 0, 1), PER, SX, SY), frames: { face: at(0, LCD.z, LCD.w, LCD.h), card: { x: 936, y: 124, w: 390, h: 616 }, back: at(-0.73, -0.62, 0.17, 0.17), next: at(-0.39, -0.62, 0.17, 0.17), a: at(0.78, -0.5, 0.17, 0.17), b: at(0.34, -0.72, 0.17, 0.17) } });
export const { basePalette, overPalette, reel, width, height, pixel, finish } = shot;
