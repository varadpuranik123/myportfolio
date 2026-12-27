// Brushes for the countryside: colour grading by time and weather, and rounded shapes with light on them.
import { TIMES, clamp, mix, smooth, hash3, noise3, bayer, gradient, mixRgb, hex, pick, norm } from "./lib.mjs";

export const WEATHERS = ["sun", "rain"];
// Bright at every hour: colour changes, light never goes muddy.
const TONE = {
  dawn: [["#4c4488", "#d088b4", "#ffd0bc", "#fffdf8"], 0.22, [1.05, 0.985, 0.97]], day: [["#000000", "#ffffff"], 0, [1, 1, 1]],
  dusk: [["#3c2878", "#c0509c", "#ffa888", "#fff8e8"], 0.19, [1.12, 0.985, 0.93]], night: [["#0a1444", "#1e3c90", "#5c90e4", "#e8f4ff"], 0.76, [1, 1, 1]],
};
const RAIN = ["#16323c", "#427480", "#88b0b4", "#cce0de", "#f6fcfb"];
const lum = (c) => (c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11) / 255;
/** One daylight colour, as it looks at another hour and in other weather. */
export function grade(c, time, weather) {
  const [tones, k, cast] = TONE[time];
  let out = mixRgb(c.map((v, i) => Math.min(255, v * cast[i])), gradient(tones, lum(c) * (time === "night" ? 0.86 : 1)), k);
  if (weather === "rain") {
    const wet = gradient(RAIN, lum(c) * (time === "night" ? 0.42 : time === "day" ? 0.94 : 0.8));
    out = mixRgb(out, wet, time === "night" ? 0.3 : 0.5);
  }
  return out;
}

/** A palette with a sunny and a rainy version of every hour: eight rows. */
export class WeatherPalette {
  constructor() {
    this.next = 0; this.cycles = [];
    this.rows = Array.from({ length: 8 }, () => new Uint8Array(1024));
  }
  ramp(n, color, speed = 0) {
    const lo = this.next;
    this.next += n;
    if (this.next > 256) throw new Error("palette is full: " + this.next);
    this.fill(lo, n, color);
    if (speed) this.cycles.push([lo, n, speed]);
    return { lo, n };
  }
  /** Gives a run of numbers new colours. Another scenery can keep the numbers of shared things and change the rest. */
  fill(lo, n, color) {
    WEATHERS.forEach((weather, w) => TIMES.forEach((time, k) => {
      for (let i = 0; i < n; i++) {
        const c = color(time, n > 1 ? i / (n - 1) : 0, i, weather), at = (lo + i) * 4, row = this.rows[w * 4 + k];
        for (let j = 0; j < 3; j++) row[at + j] = Math.round(clamp(c[j], 0, 255));
        row[at + 3] = Math.round(255 * clamp(c[3] ?? 1));
      }
    }));
    return { lo, n };
  }
  /** Daylight colours that take on the hour and the weather. */
  lit(n, stops, haze = 0, hazeColor = "#a8c4d8") {
    return this.ramp(n, (time, t, _, w) => grade(mixRgb(gradient(stops, t), hex(hazeColor), haze), time, w));
  }
  /** The same, for things near the table: after dark the bulbs in the oak warm them. */
  cosy(n, stops) {
    return this.ramp(n, (time, t, _, w) => {
      const c = gradient(stops, t), out = grade(c, time, w), glow = c.map((v, i) => v * [1, 0.9, 0.74][i]);
      return time === "night" ? mixRgb(out, glow, 0.6) : time === "dusk" ? mixRgb(out, c, 0.4) : out;
    });
  }
}

/** A canvas of colour numbers with an object map beside it. */
export class Sheet {
  constructor(w, h, base, over, region) { Object.assign(this, { w, h, base, over, region, tag: 0, dx: 0, dy: 0 }); }
  put(x, y, c) {
    x += this.dx; y += this.dy;
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    const k = (y | 0) * this.w + (x | 0);
    this.base[k] = c; this.over[k] = 0; this.region[k] = this.tag;
  }
  tagAt(x, y) { return this.region[((y + this.dy) | 0) * this.w + ((x + this.dx) | 0)]; }
  glaze(x, y, c) {
    x += this.dx; y += this.dy;
    if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.over[(y | 0) * this.w + (x | 0)] = c;
  }
  dab(x, y, ramp, v, strength = 0.7) { this.put(Math.round(x), Math.round(y), pick(ramp, v, Math.round(x), Math.round(y), strength)); }

  /**
   * Rounded limbs lit from the upper left: [x1,y1,r1, x2,y2,r2, ramp, depth?, shade?].
   * Good for animals, people, bread and anything else without corners.
   */
  limbs(list, ox, oy, s, { flip = 1, tex = 0, clipY = 1e9 } = {}) {
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    const L = list.map(([ax, ay, ar, bx, by, br, ramp, z = 0, shade = 0]) => {
      const l = { ax: ox + ax * s * flip, ay: oy + ay * s, ar: ar * s, bx: ox + bx * s * flip, by: oy + by * s, br: br * s, ramp, z: z * s, shade };
      x0 = Math.min(x0, l.ax - l.ar, l.bx - l.br); x1 = Math.max(x1, l.ax + l.ar, l.bx + l.br);
      y0 = Math.min(y0, l.ay - l.ar, l.by - l.br); y1 = Math.max(y1, l.ay + l.ar, l.by + l.br);
      return l;
    });
    for (let y = Math.max(-this.dy, Math.floor(y0)); y <= Math.min(clipY, Math.ceil(y1), this.h - this.dy); y++) for (let x = Math.max(-this.dx, Math.floor(x0)); x <= Math.min(this.w - this.dx, Math.ceil(x1)); x++) {
      let best = -1e9, hit = null, nx = 0, ny = 0, nz = 0;
      for (const l of L) {
        const dx = l.bx - l.ax, dy = l.by - l.ay, q = dx * dx + dy * dy, t = q ? clamp(((x - l.ax) * dx + (y - l.ay) * dy) / q) : 0;
        const ex = x - l.ax - dx * t, ey = y - l.ay - dy * t, r = mix(l.ar, l.br, t), h = r * r - ex * ex - ey * ey;
        if (h <= 0) continue;
        const z = Math.sqrt(h) + l.z;
        if (z > best) { best = z; hit = l; nx = ex / r; ny = ey / r; nz = Math.sqrt(h) / r; }
      }
      if (!hit) continue;
      const v = 0.3 + 0.5 * clamp(-nx * 0.45 - ny * 0.68 + nz * 0.36) + 0.12 * nz + hit.shade + (tex ? (noise3(x * 0.6, y * 0.6, ox) - 0.5) * tex : 0);
      this.dab(x, y, hit.ramp, v);
    }
  }
  /** Fills a polygon; tone(x, y) returns 0..1 or null to skip. */
  poly(pts, ramp, tone) {
    const y0 = Math.max(-this.dy, Math.floor(Math.min(...pts.map((p) => p[1])))), y1 = Math.min(this.h - this.dy, Math.ceil(Math.max(...pts.map((p) => p[1]))));
    for (let y = y0; y <= y1; y++) {
      const xs = [];
      pts.forEach(([ax, ay], i) => { const [bx, by] = pts[(i + 1) % pts.length]; if ((ay <= y) !== (by <= y)) xs.push(ax + ((y - ay) / (by - ay)) * (bx - ax)); });
      xs.sort((a, b) => a - b);
      for (let i = 0; i + 1 < xs.length; i += 2) for (let x = Math.max(-this.dx, Math.ceil(xs[i])); x <= Math.min(this.w - this.dx, xs[i + 1]); x++) {
        const v = typeof tone === "function" ? tone(x, y) : tone;
        if (v !== null) this.dab(x, y, ramp, v);
      }
    }
  }
  /** A tapering branch or post with a lit side. */
  branch(ax, ay, ar, bx, by, br, ramp, seed = 0) {
    const len = Math.hypot(bx - ax, by - ay), n = Math.ceil(len * 1.4) + 1, px = -(by - ay) / (len || 1), py = (bx - ax) / (len || 1);
    for (let i = 0; i <= n; i++) {
      const t = i / n, r = mix(ar, br, t), cx = mix(ax, bx, t), cy = mix(ay, by, t);
      for (let k = -r; k <= r; k += 0.6) {
        const x = cx + px * k, y = cy + py * k, side = (px * k * -0.7 + py * k * -0.7) / (r || 1);
        const bark = noise3(x * 0.35 + seed, y * 0.11, seed) * 0.55 + noise3(k * 0.9, t * len * 0.06, seed + 3) * 0.45;
        this.dab(x, y, ramp, 0.2 + 0.38 * side + 0.55 * (bark - 0.3));
      }
    }
  }
  /** Leaves packed into a crown, lit from the upper left. */
  crown(cx, cy, rx, ry, ramp, seed, { size = 2, tone = 0.5, density = 1, gaps = 0.12 } = {}) {
    const n = Math.round((rx * ry * 3.2 * density) / (size * size)), dabs = [];
    for (let i = 0; i < n; i++) {
      const a = hash3(i, seed, 1) * Math.PI * 2, q = Math.sqrt(hash3(i, seed, 2)), wob = 0.78 + 0.32 * noise3(Math.cos(a) * 2 + seed, Math.sin(a) * 2, seed);
      const x = cx + Math.cos(a) * q * rx * wob, y = cy + Math.sin(a) * q * ry * wob, clump = noise3((x + seed * 9) * (0.55 / size) * 0.32, y * (0.55 / size) * 0.42, seed);
      if (clump < gaps) continue;
      dabs.push([x, y, clamp(tone - ((y - cy) / ry) * 0.3 - ((x - cx) / rx) * 0.16 + (clump - 0.5) * 0.85 + (hash3(i, seed, 3) - 0.5) * 0.24)]);
    }
    dabs.sort((p, q) => p[2] - q[2]);
    for (const [x, y, v] of dabs) {
      const w = Math.max(1, Math.round(size * (0.7 + 0.6 * hash3(x | 0, y | 0, 5))));
      if (w > 4) { for (let j = 0; j < w; j++) for (let i = 0; i < w; i++) if (Math.hypot(i - w / 2 + 0.5, (j - w / 2 + 0.5) * 1.15) < w / 2) this.dab(x + i, y + j, ramp, v + 0.05 - 0.16 * (j / w)); continue; }
      for (let j = 0; j < Math.max(1, w - 1); j++) for (let i = 0; i < w; i++) if (!(w > 2 && (i === 0 || i === w - 1) && (j === 0 || j === w - 2) && hash3(i, j, x | 0) > 0.4)) this.dab(x + i, y + j, ramp, v - j * 0.07);
    }
  }
}
/**
 * Paints something several times over into little frames the page can play.
 * draw(sheet, i) paints frame i at its real place in the scene.
 */
export function frames(name, id, box, n, draw, play) {
  const { x, y, w, h } = box, data = new Uint8Array(w * h * n).fill(255);
  for (let i = 0; i < n; i++) {
    const s = new Sheet(w, h, data.subarray(i * w * h, (i + 1) * w * h), new Uint8Array(w * h), new Uint8Array(w * h));
    s.dx = -x; s.dy = -y;
    draw(s, i);
  }
  return { name, id, x, y, w, h, n, ...play, data };
}
export { norm, smooth, bayer };
