// The laptop, up to where you can read it. The work sits on its screen, the words on a card beside it.
import { lift, square, out, onto, LEAN } from "./lift.mjs";
import { keyBox } from "./still.mjs";
const PER = 158, SX = 560, SY = 366, o = out("laptop");
const anchor = o.at(0, 0.16 + 1.57 * Math.cos(LEAN), 1.46 + 1.57 * Math.sin(LEAN)), end = square(o.dir(1, 0, 0), o.dir(0, Math.cos(LEAN), Math.sin(LEAN)), PER, SX, SY);
/** Where a painted key ends up, so it can really be pressed. */
const key = (name) => { const [x0, x1, z0, z1] = keyBox(name), c = [[x0, z0], [x1, z0], [x0, z1], [x1, z1]].map(([x, z]) => onto(o.at(x, 0.21, z), anchor, end)), xs = c.map((p) => p[0]), ys = c.map((p) => p[1]), x = Math.min(...xs), y = Math.min(...ys); return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y }; };
const shot = lift({ name: "laptop", face: "work", anchor, end, frames: { left: key("<"), right: key(">"), esc: key("ESC"), enter: key("RET"), face: { x: SX - 2.2 * PER, y: SY - 1.41 * PER, w: 4.4 * PER, h: 2.82 * PER }, card: { x: 956, y: 116, w: 400, h: 632 } } });
export const { basePalette, overPalette, reel, width, height, pixel, finish } = shot;
