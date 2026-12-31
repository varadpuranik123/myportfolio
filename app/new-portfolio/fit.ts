import type { Place } from "./places";

export const ART = { w: 1536, h: 864 };
export type Layout = { scale: number; left: number; top: number; height: number; tall: boolean };

/** On narrow screens each scene shows its best part above the words: x, width, y, height in picture pixels. */
const CLOSE: Record<Exclude<Place, "valley">, [number, number, number, number]> = {
  table: [168, 1236, 28, 690], work: [216, 1104, 34, 800], about: [254, 1028, 56, 750], play: [232, 668, 50, 800], hello: [324, 888, 120, 624],
};

/** Fits a scene to the window: always edge to edge, never a bar at the sides. look is the column a phone centres on. */
export function fit(place: Place, w: number, h: number, look: number): Layout {
  const ratio = w / h, cover = Math.max(w / ART.w, h / ART.h);
  const centred = (x: number, scale: number) => -Math.min(ART.w * scale - w, Math.max(0, x * scale - w / 2));
  if (place === "valley") {
    if (ratio >= 1.1) return { scale: cover, left: centred(940, cover), top: Math.min(0, (h - ART.h * cover) * 0.6), height: h, tall: false };
    const scale = h / ART.h;
    return { scale, left: centred(look, scale), top: 0, height: h, tall: true };
  }
  if (ratio >= 1.36) return { scale: cover, left: centred(ART.w / 2, cover), top: (h - ART.h * cover) * 0.5, height: h, tall: false };
  const [x, wide, y, high] = CLOSE[place], scale = Math.min(w / wide, (h * 0.52) / high);
  return { scale, left: (w - wide * scale) / 2 - x * scale, top: -y * scale, height: high * scale, tall: true };
}

/** The part of the valley you see from the chair, and the same thing filling the seat's own picture. */
type Spot = { x: number; y: number; w: number };
export const FAR: Spot = { x: 1172, y: 672, w: 192 }, NEAR: Spot = { x: 768, y: 432, w: 1536 };
/** The same part of the valley in the picture painted halfway there. */
const HALF = Math.sqrt(8), PART = (1536 - 1536 / HALF) / (1536 - 192);
export const MIDDLE: Spot = { x: (1172 - 1076 * PART) * HALF, y: (672 - 618 * PART) * HALF, w: 192 * HALF };
/**
 * Keyframes for the walk. Three pictures of one place grow together, lying exactly over each
 * other, and each hands over to the next, sharper one before its own dots grow too large.
 */
export function zoom(far: Spot & { box: Layout }, near: Spot & { box: Layout }, inward: boolean) {
  const place = (s: Spot & { box: Layout }) => ({ x: s.box.left + s.x * s.box.scale, y: s.box.top + s.y * s.box.scale, w: s.w * s.box.scale }), a = place(far), b = place(near), r = b.w / a.w, m = { x: MIDDLE.x * near.box.scale, y: MIDDLE.y * near.box.scale, w: MIDDLE.w * near.box.scale };
  const farFrames: Keyframe[] = [], middleFrames: Keyframe[] = [], nearFrames: Keyframe[] = [], steps = 48, clear = (p: number, from: number, to: number) => { const t = Math.min(1, Math.max(0, (p - from) / (to - from))); return t * t * (3 - 2 * t); };
  // never quite invisible, so each picture is made ready before the move and not in the middle of it
  for (let i = 0; i <= steps; i++) {
    const t = i / steps, e = t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2, p = inward ? e : 1 - e, s = r ** p, along = (s - 1) / (r - 1), x = a.x + (b.x - a.x) * along, y = a.y + (b.y - a.y) * along;
    const at = (q: { x: number; y: number; w: number }) => { const k = (a.w * s) / q.w; return `translate(${x - q.x * k}px, ${y - q.y * k}px) scale(${k})`; };
    farFrames.push({ transform: at(a) });
    middleFrames.push({ transform: at(m), opacity: Math.max(0.002, clear(p, 0.1, 0.32)), "--edge": `${26 * Math.max(0, 1 - p * 2)}%` } as Keyframe);
    nearFrames.push({ transform: at(b), opacity: Math.max(0.002, clear(p, 0.6, 0.84)), "--edge": `${26 * (1 - p)}%` } as Keyframe);
  }
  return { farFrames, middleFrames, nearFrames };
}
