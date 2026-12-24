// Shared tools for painting the sceneries: noise, dithering, palettes, PNG.
import zlib from "node:zlib";

export const W = 768;
export const H = 432;
export const TIMES = ["dawn", "day", "dusk", "night"];

export const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
export const mix = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, v) => {
  const t = clamp((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
export const fract = (v) => v - Math.floor(v);

export function hash3(x, y, z) {
  let h = (Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(z, 2147483647 ^ 0x5bd1e995)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}
export const hash1 = (n) => hash3(n | 0, 17, 91);

export function noise3(x, y, z) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  let u = x - xi, v = y - yi, w = z - zi;
  u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); w = w * w * (3 - 2 * w);
  const a = hash3(xi, yi, zi), b = hash3(xi + 1, yi, zi);
  const c = hash3(xi, yi + 1, zi), d = hash3(xi + 1, yi + 1, zi);
  const e = hash3(xi, yi, zi + 1), f = hash3(xi + 1, yi, zi + 1);
  const g = hash3(xi, yi + 1, zi + 1), h = hash3(xi + 1, yi + 1, zi + 1);
  const p = a + (b - a) * u, q = c + (d - c) * u, r = e + (f - e) * u, s = g + (h - g) * u;
  const m = p + (q - p) * v, n = r + (s - r) * v;
  return m + (n - m) * w;
}
export function fbm(x, y, z = 0, oct = 4) {
  let s = 0, a = 0.5, t = 0;
  for (let i = 0; i < oct; i++) {
    s += a * noise3(x, y, z); t += a; a *= 0.5;
    x = x * 2.03 + 11.3; y = y * 2.01 + 5.7; z = z * 2.02 + 3.1;
  }
  return s / t;
}
export function ridged(x, y, z = 0, oct = 4) {
  let s = 0, a = 0.5, t = 0;
  for (let i = 0; i < oct; i++) {
    s += a * (1 - Math.abs(2 * noise3(x, y, z) - 1)); t += a; a *= 0.5;
    x = x * 2.07 + 1.7; y = y * 2.03 + 9.2; z = z * 2.05 + 4.4;
  }
  return s / t;
}

const B4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
/** Ordered-dither threshold in 0..1, the visible checker of old 256-colour art. */
export const bayer = (x, y) => (B4[(y & 3) * 4 + (x & 3)] + 0.5) / 16;

export const hex = (s) => [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16));
export const mixRgb = (a, b, t) => a.map((v, i) => mix(v, b[i], t));
export function gradient(stops, t) {
  const c = stops.map((s) => (typeof s === "string" ? hex(s) : s));
  const p = clamp(t) * (c.length - 1), i = Math.min(Math.floor(p), c.length - 2);
  return c.length === 1 ? c[0] : mixRgb(c[i], c[i + 1], p - i);
}

/** A 256-entry palette that has one version per time of day. */
export class Palette {
  constructor() {
    this.next = 0;
    this.rows = TIMES.map(() => new Uint8Array(1024));
    this.cycles = [];
  }
  /** color(time, t, i) -> [r,g,b,a?]; speed is palette steps per second. */
  ramp(n, color, speed = 0) {
    const lo = this.next;
    this.next += n;
    if (this.next > 256) throw new Error("palette is full: " + this.next);
    TIMES.forEach((time, k) => {
      for (let i = 0; i < n; i++) {
        const c = color(time, n > 1 ? i / (n - 1) : 0, i);
        for (let j = 0; j < 3; j++) this.rows[k][(lo + i) * 4 + j] = Math.round(clamp(c[j], 0, 255));
        this.rows[k][(lo + i) * 4 + 3] = Math.round(255 * clamp(c[3] ?? 1));
      }
    });
    if (speed) this.cycles.push([lo, n, speed]);
    return { lo, n };
  }
}
/** Ordered-dithered pick from a ramp. */
export function pick(r, v, x, y, strength = 0.95) {
  const q = clamp(v) * (r.n - 1) + (bayer(x, y) - 0.5) * strength;
  return r.lo + Math.round(clamp(q, 0, r.n - 1));
}
/** Pick a cycling colour; phase is in whole turns of the cycle. */
export function pickCycle(r, phase, x, y, strength = 0.6) {
  const q = Math.floor(fract(phase) * r.n + (bayer(x, y) - 0.5) * strength + r.n);
  return r.lo + (q % r.n);
}

/** Sphere-traces map(x,y,z)->distance. Returns distance along the ray, or -1. */
export function march(map, o, d, tMin, tMax, steps = 160, k = 0.7) {
  let t = tMin;
  for (let i = 0; i < steps && t < tMax; i++) {
    const s = map(o[0] + d[0] * t, o[1] + d[1] * t, o[2] + d[2] * t);
    if (s < 0.0012 * t) return t;
    t += s * k;
  }
  return -1;
}
export function normal(map, p, e) {
  const [x, y, z] = p, c = map(x, y, z);
  return norm([map(x + e, y, z) - c, map(x, y + e, z) - c, map(x, y, z + e) - c]);
}
export const norm = (v) => {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
};
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export function softShadow(map, p, l, tMax, k = 10, steps = 40) {
  let r = 1, t = 0.4;
  for (let i = 0; i < steps && t < tMax; i++) {
    const s = map(p[0] + l[0] * t, p[1] + l[1] * t, p[2] + l[2] * t);
    if (s < 0.01) return 0;
    r = Math.min(r, (k * s) / t);
    t += clamp(s * 0.8, 0.15, 6);
  }
  return clamp(r);
}
export function occlusion(map, p, n, size) {
  let o = 0, w = 1;
  for (let i = 1; i <= 4; i++) {
    const h = size * i;
    o += w * Math.max(0, h - map(p[0] + n[0] * h, p[1] + n[1] * h, p[2] + n[2] * h)) / size;
    w *= 0.6;
  }
  return clamp(1 - o * 0.28);
}

const crcT = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
function chunk(type, data) {
  const b = Buffer.concat([Buffer.from(type), data]);
  let c = 0xffffffff;
  for (const v of b) c = crcT[(c ^ v) & 255] ^ (c >>> 8);
  const len = Buffer.alloc(4), crc = Buffer.alloc(4);
  len.writeUInt32BE(data.length); crc.writeUInt32BE((c ^ 0xffffffff) >>> 0);
  return Buffer.concat([len, b, crc]);
}
/** An RGB PNG, for previews. */
export function png(data, w, h) {
  const channels = 3;
  const raw = Buffer.alloc((w * channels + 1) * h);
  for (let y = 0; y < h; y++) Buffer.from(data.buffer, data.byteOffset + y * w * channels, w * channels).copy(raw, y * (w * channels + 1) + 1);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 2;
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk("IHDR", ihdr), chunk("IDAT", zlib.deflateSync(raw, { level: 9 })), chunk("IEND", Buffer.alloc(0)),
  ]);
}
