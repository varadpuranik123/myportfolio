// Something in a scenery goes on a trip and comes back: every frame of it, cut out tight.
import { Sheet } from "./paint.mjs";
import { Brush, W, H } from "./kit.mjs";
import { basePalette, overPalette } from "./world.mjs";

/** draw(brush, t) paints second t at its real place; lift is for things that belong to the near ground. */
export function trip(name, seconds, fps, draw, lift = 0, more = {}) {
  const n = Math.round(seconds * fps), at = Number(process.env.ONLY ?? -1);
  return {
    reel: true, basePalette, overPalette, width: 4, height: 1, pixel: () => [0, 0, 0],
    finish() {
      const sprites = [];
      for (let i = 0; i < n; i++) {
        if (at >= 0 && i % at) continue;
        const data = new Uint8Array(W * H).fill(255), s = new Sheet(W, H, data, new Uint8Array(W * H), new Uint8Array(W * H));
        draw(new Brush(s, { x: 0, y: 0, z: 1 }, lift), i / fps);
        let x0 = W, x1 = -1, y0 = H, y1 = -1;
        for (let k = 0; k < W * H; k++) if (data[k] !== 255) { const x = k % W, y = (k / W) | 0; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
        if (x1 < 0) { x0 = x1 = y0 = y1 = 0; }
        const w = x1 - x0 + 1, h = y1 - y0 + 1, cut = new Uint8Array(w * h);
        for (let y = 0; y < h; y++) cut.set(data.subarray((y0 + y) * W + x0, (y0 + y) * W + x0 + w), y * w);
        sprites.push({ x: x0, y: y0, w, h, k: 1, data: cut });
      }
      return { of: name, fps, ...more, sprites };
    },
  };
}
