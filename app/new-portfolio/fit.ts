import type { Place } from "./places";

export const ART = { w: 1536, h: 864 };
export type Layout = { scale: number; left: number; top: number; height: number; tall: boolean };

/** On narrow screens each scene shows its best part above the words: x, width, y, height in picture pixels. */
const CLOSE: Record<Exclude<Place, "valley">, [number, number, number, number]> = {
  table: [225, 1135, 90, 774], work: [196, 768, 104, 740], about: [254, 1028, 56, 750], play: [216, 690, 16, 820], hello: [312, 912, 120, 624],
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
  if (ratio >= 1.36) return { scale: cover, left: centred(ART.w / 2, cover), top: (h - ART.h * cover) * (place === "table" ? 0.62 : 0.5), height: h, tall: false };
  const [x, wide, y, high] = CLOSE[place], scale = Math.min(w / wide, (h * 0.52) / high);
  return { scale, left: (w - wide * scale) / 2 - x * scale, top: -y * scale, height: high * scale, tall: true };
}

/** The same thing seen from two places: its middle and width in each picture. Zooms run along these. */
const TWINS: Record<string, [[number, number, number], [number, number, number]]> = {
  "valley>table": [[1172, 702, 164], [768, 658, 1496]],
  "table>work": [[440, 480, 312], [578, 372, 744]], "table>about": [[810, 735, 468], [768, 432, 994]],
  "table>play": [[1150, 728, 320], [560, 531, 646]], "table>hello": [[962, 528, 226], [768, 432, 876]],
};
type Spot = { x: number; y: number; w: number };
export function twins(from: Place, to: Place): { near: Spot; far: Spot; closer: boolean } {
  const read = (t: [number, number, number]) => ({ x: t[0], y: t[1], w: t[2] }), forward = TWINS[`${from}>${to}`], back = TWINS[`${to}>${from}`];
  if (forward) return { far: read(forward[0]), near: read(forward[1]), closer: true };
  if (back) return { far: read(back[0]), near: read(back[1]), closer: false };
  return { far: { x: 768, y: 432, w: 700 }, near: { x: 768, y: 432, w: 1100 }, closer: from === "valley" || to !== "table" };
}
/** Keyframes for one camera move. Both pictures grow about the same thing, so nothing jumps. */
export function zoom(far: Spot & { box: Layout }, near: Spot & { box: Layout }, inward: boolean) {
  const place = (s: Spot & { box: Layout }) => ({ x: s.box.left + s.x * s.box.scale, y: s.box.top + s.y * s.box.scale, w: s.w * s.box.scale }), a = place(far), b = place(near), r = b.w / a.w;
  const farFrames: Keyframe[] = [], nearFrames: Keyframe[] = [], steps = 36;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps, e = t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2, p = inward ? e : 1 - e, s = r ** p, along = (s - 1) / (r - 1), x = a.x + (b.x - a.x) * along, y = a.y + (b.y - a.y) * along;
    farFrames.push({ transform: `translate(${x - a.x * s}px, ${y - a.y * s}px) scale(${s})` });
    nearFrames.push({ transform: `translate(${x - (b.x * s) / r}px, ${y - (b.y * s) / r}px) scale(${s / r})`, opacity: Math.min(1, Math.max(0, (p - 0.4) / 0.3)), "--edge": `${30 * (1 - p) ** 0.62}%` } as Keyframe);
  }
  return { farFrames, nearFrames };
}
