/** Lays a flat page onto four corners, the way it would look lying there. */
export type Quad = number[]; // x, y of the top left, top right, bottom right and bottom left, in picture pixels

/**
 * The CSS transform that takes a box at (x, y, w, h) to those corners. The box must turn
 * about its own top left. scale = screen pixels to one picture pixel.
 */
export function onto(q: Quad, box: { x: number; y: number; w: number; h: number }, scale: number) {
  const [x0, y0, x1, y1, x2, y2, x3, y3] = q.map((v, i) => (v - (i % 2 ? box.y : box.x)) * scale), w = box.w * scale, h = box.h * scale;
  const dx1 = x1 - x2, dx2 = x3 - x2, dx3 = x0 - x1 + x2 - x3, dy1 = y1 - y2, dy2 = y3 - y2, dy3 = y0 - y1 + y2 - y3, det = dx1 * dy2 - dx2 * dy1;
  const g = (dx3 * dy2 - dx2 * dy3) / det, i = (dx1 * dy3 - dx3 * dy1) / det;
  const m = [(x1 - x0 + g * x1) / w, (y1 - y0 + g * y1) / w, 0, g / w, (x3 - x0 + i * x3) / h, (y3 - y0 + i * y3) / h, 0, i / h, 0, 0, 1, 0, x0, y0, 0, 1];
  return `matrix3d(${m.map((v) => +v.toFixed(9)).join()})`;
}
