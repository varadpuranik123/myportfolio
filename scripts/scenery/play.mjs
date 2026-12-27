// The handheld from above. Its screen runs the experiments.
import { palettes, above, shoot, blur, card, Sheet, W, H } from "./near.mjs";
const P = palettes();
export const basePalette = P.base, overPalette = P.over, width = W, height = H;
const PER = 288, SX = 560, SY = 318;
export const pixel = shoot(above("console", PER, SX, SY, 0.74), ["console", "bread", "notebook"], P, blur(P.R));
export function finish(base, over, region) {
  const s = new Sheet(W, H, base, over, region), c = { x: 988, y: 196, w: 340, h: 440 }, at = (a, b, w, h) => ({ x: SX + (a - w) * PER, y: SY - (b - 0.74 + h) * PER, w: 2 * w * PER, h: 2 * h * PER });
  card(s, P.R, c.x, c.y, c.w, c.h);
  return { frames: { screen: at(0, 0.74, 0.74, 0.6), card: c, back: at(-0.72, -0.62, 0.17, 0.17), next: at(-0.38, -0.62, 0.17, 0.17), a: at(0.78, -0.46, 0.19, 0.19), b: at(0.36, -0.72, 0.19, 0.19) } };
}
