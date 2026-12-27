// The laptop, face on. The work sits on its screen; a menu card holds the words.
import { palettes, facing, shoot, blur, card, Sheet, hash3, W, H } from "./near.mjs";
const P = palettes();
export const basePalette = P.base, overPalette = P.over, width = W, height = H;
const PER = 158, SX = 578, SY = 372;
export const pixel = shoot(facing(PER, SX, SY), ["laptop", "bread", "cup2", "pot"], P, blur(P.R));
export function finish(base, over, region) {
  const s = new Sheet(W, H, base, over, region), { R } = P, x = 988, y = 132, w = 340, h = 540;
  s.poly([[x - 14, y + h - 4], [x + w + 14, y + h - 4], [x + w + 26, y + h + 36], [x - 26, y + h + 36]], R.oak, (_, py) => 0.62 + (py < y + h + 6 ? 0.3 : 0) + 0.12 * (hash3(1, py, 3) - 0.5));
  card(s, R, x, y, w, h);
  return { frames: { screen: { x: SX - 2.2 * PER, y: SY - 1.41 * PER, w: 4.4 * PER, h: 2.82 * PER }, card: { x, y, w, h } } };
}
