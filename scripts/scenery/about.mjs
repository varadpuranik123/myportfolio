// The notebook from above, open at a clean spread.
import { palettes, above, shoot, blur, W, H } from "./near.mjs";
const P = palettes();
export const basePalette = P.base, overPalette = P.over, width = W, height = H;
const PER = 218, SX = 768, SY = 432;
export const pixel = shoot(above("notebook", PER, SX, SY), ["notebook", "cup", "console", "laptop", "postcard"], P, blur(P.R));
export function finish() {
  const top = SY - 1.3 * PER, h = 2.6 * PER;
  return { frames: { left: { x: SX - 1.98 * PER, y: top, w: 1.72 * PER, h }, right: { x: SX + 0.26 * PER, y: top, w: 1.72 * PER, h } } };
}
