// Sitting down: both worlds across the table, and four things to pick up.
import { readFileSync } from "node:fs";
import { clamp, smooth, fract, hash3, noise3, bayer, pick, norm } from "./lib.mjs";
import { frames } from "./paint.mjs";
import { R, O, basePalette, overPalette } from "./world.mjs";
import { look, weave, keyAt, SPOT } from "./still.mjs";

export { basePalette, overPalette };
export const width = 1536, height = 864;
export const regions = { work: 1, about: 2, play: 3, hello: 4, coffee: 5 };
const W = width, H = height, SOLID = 9, UP = 74;
export const F = 1200, HZ = 214, EYE = [0, 5.7, 0];
export const ray = (x, y) => norm([(x + 0.5 - W / 2) / F, (HZ - y - 0.5) / F, 1]);
const HERE = ["laptop", "notebook", "console", "postcard", "dish", "bread", "pot", "jar", "cup2"];

/* small letters for the keys, three dots by five */
const FONT = Object.fromEntries("A25755 B65656 C34443 D65556 E74647 F74644 G34553 H55755 I72227 J11152 K55655 L44447 M57755 N65555 O25552 P65644 Q25531 R65655 S34216 T72222 U55557 V55552 W55775 X55255 Y55222 Z71247".split(" ").map((c) => [c[0], [...c.slice(1)].map(Number)]));
Object.assign(FONT, { 0: [7, 5, 5, 5, 7], 1: [2, 6, 2, 2, 7], 2: [7, 1, 7, 4, 7], 3: [7, 1, 3, 1, 7], 4: [5, 5, 7, 1, 1], 5: [7, 4, 7, 1, 7], 6: [7, 4, 7, 5, 7], 7: [7, 1, 2, 2, 2], 8: [7, 5, 7, 5, 7], 9: [7, 5, 7, 1, 7], "-": [0, 0, 7, 0, 0], "=": [0, 7, 0, 7, 0], "[": [6, 4, 4, 4, 6], "]": [3, 1, 1, 1, 3], ";": [0, 2, 0, 2, 4], "'": [2, 2, 0, 0, 0], ",": [0, 0, 0, 2, 4], ".": [0, 0, 0, 0, 2], "/": [1, 1, 2, 4, 4], "\\": [4, 4, 2, 1, 1], "`": [4, 2, 0, 0, 0], "<": [1, 2, 4, 2, 1], ">": [4, 2, 1, 2, 4], "^": [2, 5, 0, 0, 0] });
function legend(k) {
  if (!k.name) return false;
  const single = k.name.length === 1, size = single ? 0.62 : 0.34, cell = (size * k.tall) / 5, total = (k.name.length * 4 - 1) * cell, x0 = (k.wide - total) / 2, col = (k.u * k.wide - x0) / cell, row = ((k.v - (1 - size) / 2) * k.tall) / cell;
  if (col < 0 || row < 0 || row >= 5) return false;
  const i = Math.floor(col / 4), c = Math.floor(col - i * 4), glyph = FONT[k.name[i]];
  return !!glyph && c < 3 && !!(glyph[Math.floor(row)] & (4 >> c));
}

/** Colour for whatever a ray has met. Close-ups leave pages and screens blank for real words. */
export function paintThing(h, x, y, P = R, blank = false) {
  const light = 0.3 + 0.22 * h.ao + 0.52 * h.sun, { a, b } = h, put = (ramp, v, k = 0.75) => pick(ramp, v, x, y, k), paper = P.paper ?? P.white;
  switch (h.mat) {
    case "cloth": return put(P.white, 0.42 + 0.3 * h.ao + 0.3 * h.sun + weave(a, b));
    case "china": return put(P.white, 0.2 + 0.34 * h.ao + 0.52 * h.sun + h.shine * 0.4 - (Math.abs(Math.hypot(h.a, h.c) - 1.5) < 0.035 && h.b < 0.4 ? 0.45 : 0));
    case "coffee": return put(P.soil, 0.06 + 0.2 * h.sun + h.shine + (Math.hypot(a, h.c) > 0.82 ? 0.24 : 0));
    case "silver": { const m = 0.5 + 0.5 * Math.sin(h.n[1] * 5 + h.n[0] * 4); return put(P.silver, 0.26 + 0.5 * m * h.ao + 0.3 * h.sun + h.shine); }
    case "bread": return put(P.bread, 0.16 + 0.72 * light + 0.12 * Math.sin(Math.atan2(h.a, 1.9 - h.c) * 17));
    case "glass": return put(P.water, 0.5 + 0.4 * h.sun + h.shine);
    case "stem": return put(P.wood, 0.34 + 0.5 * light);
    case "seed": return put(P.gold, 0.4 + 0.4 * light);
    case "gold": return put(P.gold, 0.3 + 0.7 * light);
    case "white": return put(P.white, 0.4 + 0.7 * light);
    case "red": return put(P.red, 0.3 + 0.64 * light);
    case "shell": return put(P.silver, 0.44 + 0.5 * light + h.shine * 0.5);
    case "hinge": return put(P.dark, 0.35 + 0.3 * light);
    case "well": return put(P.silver, 0.24 + 0.3 * light);
    case "pad2": return put(P.silver, 0.62 + 0.4 * light - (Math.min(0.86 - Math.abs(a), b + 1.6, -0.48 - b) < 0.02 ? 0.4 : 0));
    case "key": { const k = keyAt(a, b); return k && blank && legend(k) ? put(P.dark, 0.62) : put(P.white, 0.56 + 0.42 * light - (k && k.v > 0.9 ? 0.25 : 0)); }
    case "screen": {
      const u = (a + 2.2) / 4.4, v = 1 - (b - 0.16) / 2.82;
      if (u < 0 || u > 1 || v < 0 || v > 1) return put(P.dark, Math.hypot(a, b - 3.0) < 0.025 ? 0.9 : 0.12);
      if (blank) return put(P.dark, 0.06);
      if (v < 0.09) return put(P.white, u > 0.02 && u < 0.09 && fract(u * 42) < 0.55 ? 0.1 : 0.8);
      if (u < 0.36) return put(v < 0.62 ? P.red : P.gold, 0.62 + 0.24 * (0.5 - v));
      if (v < 0.52) return put(fract(u * 4.7 + 0.3) < 0.9 && v > 0.13 && v < 0.49 ? P.sky : P.white, 0.3 + 0.4 * v);
      return put(P.white, fract(v * 13) < 0.42 && u > 0.4 && u < 0.6 + 0.34 * hash3(Math.floor(v * 13), 1, 1) ? 0 : 1);
    }
    case "cover": return put(P.oak, 0.34 + 0.5 * light);
    case "page": {
      if (blank) return put(paper, 0.62 + 0.42 * light - 0.36 * smooth(0.16, 0, Math.abs(a)));
      const line = Math.abs(fract(b * 4.2) - 0.5) < 0.12 && a > 0.24 && a < 1.2 + 0.7 * hash3(Math.floor(b * 4.2), 2, 2) && Math.abs(b) < 1.3;
      if (a < -0.4 && a > -1.75 && b > -0.35 && b < 1.15) { const e = Math.min(a + 1.75, -0.4 - a, b + 0.35, 1.15 - b); if (e < 0.09) return put(P.white, 1); const f = Math.hypot(a + 1.08, (b - 0.5) * 1.1); return put(f < 0.3 ? P.hide : b < 0.16 && Math.abs(a + 1.08) < 0.48 ? P.red : f < 0.42 && b > 0.42 ? P.dark : P.sky, f < 0.3 ? 0.85 : f < 0.42 && b > 0.42 ? 0.15 : 0.45); }
      return put(P.white, 0.6 + 0.44 * light - (line ? 0.7 : 0) - 0.4 * smooth(0.16, 0, Math.abs(a)));
    }
    case "pen": return put(P.dark, 0.3 + 0.5 * light + h.shine);
    case "case": return put(P.red, 0.34 + 0.6 * light + h.shine * 0.4);
    case "bezel": return put(P.white, 0.6 + 0.4 * light);
    case "lcd": { if (blank) return put(P.grass, 0.9); const u = (a + 0.74) / 1.48, v = (1.34 - b) / 1.2, gx = Math.floor(u * 20), gy = Math.floor(v * 16), hero = [[9, 8], [10, 8], [9, 9], [10, 9], [8, 10], [9, 10], [10, 10], [11, 10], [9, 11], [10, 11], [8, 12], [11, 12]].some(([i, j]) => i === gx && j === gy); return put(P.grass, gy > 12 ? 0.3 : hero ? 0.02 : gy > 9 && hash3(gx >> 1, 1, 1) > 0.6 ? 0.45 : 0.86); }
    case "pad": return put(P.dark, 0.35 + 0.5 * light);
    case "button": return put(P.gold, 0.4 + 0.5 * light);
    case "card": {
      const u = (a + 1.6) / 3.2, v = 1 - b / 2.2, e = Math.min(u * 3.2, (1 - u) * 3.2, v * 2.2, (1 - v) * 2.2);
      if (e < 0.13) return put(P.white, 1);
      if (Math.abs(u - 0.84) < 0.075 && Math.abs(v - 0.22) < 0.12) return put(P.red, 0.62);
      const top = 0.74 - 0.44 * Math.exp(-Math.abs(u - 0.42) * 5.4);
      return v > 0.82 ? put(P.grass, 0.55) : v > top ? put(P.cloud, v < top + 0.14 ? 0.95 : 0.12) : put(P.sky, 0.75 - 0.6 * v);
    }
    case "paper": case "block": return put(h.mat === "block" ? P.oak : P.white, 0.5 + 0.5 * light);
    default: return put(P.white, 0.7);
  }
}

export function pixel(x, y) {
  const h = y > 110 ? look(EYE, ray(x, y), 40, { only: HERE }) : null;
  return h && (y > 380 || h.p[1] > 0.02) ? [paintThing(h, x, y), 0, h.id || SOLID] : [0, 0, 0];
}

export function finish(base, over, region) {
  const back = readFileSync(new URL("./cache/backdrop.bin", import.meta.url)), n = W * H;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const k = y * W + x, j = Math.min(H - 1, y + UP) * W + x;
    if (region[k]) { if (region[k] === SOLID) region[k] = 0; continue; }
    base[k] = back[j]; over[k] = back[n + j]; if (back[2 * n + j] === 2) region[k] = 8;
  }
  const at = (X, Y, z) => [W / 2 + (X * F) / z, HZ + ((EYE[1] - Y) * F) / z];
  for (const [name, high, wide] of [["mug", 150, 13], ["cup2", 80, 8]]) { const [cx, cy] = at(SPOT[name].x, 1.15, SPOT[name].z); for (let j = 0; j < high; j++) for (let i = -wide; i <= wide; i++) { const x = Math.round(cx + i + 5 * Math.sin(j * 0.05) + 2 * Math.sin(j * 0.15)), y = Math.round(cy - 6 - j); if (y > 0 && noise3((i + 40) * 0.2, j * 0.05, cx) * (1.25 - Math.abs(i / wide) * 0.7) > 0.32 + 0.36 * (j / high) + 0.26 * bayer(x, y)) over[y * W + x] = O.steam.lo + (((j >> 2) + 240) % 12); } }
  // the cup is a thing of its own, so it can be picked up: full, and after a sip
  const s = SPOT.mug, [cx, cy] = at(s.x, 0.6, s.z), box = { x: Math.round(cx - 130), y: Math.round(cy - 110), w: 270, h: 200 };
  const cup = frames("cup", regions.coffee, box, 1, (sheet) => { for (let y = box.y; y < box.y + box.h; y++) for (let x = box.x; x < box.x + box.w; x++) { const h = look(EYE, ray(x, y), 40, { only: ["mug", "dish"] }); if (h && h.id === 5) sheet.put(x, y, paintThing(h, x, y)); } }, { fps: 1, rest: [0] });
  for (let j = 0; j < cup.h; j++) for (let i = 0; i < cup.w; i++) if (cup.data[j * cup.w + i] !== 255) region[(cup.y + j) * W + cup.x + i] = regions.coffee;
  void clamp;
  return { sprites: [cup] };
}
