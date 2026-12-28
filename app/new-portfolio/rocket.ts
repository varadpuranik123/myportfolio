/** The rocket's trip: it lights up, climbs out of sight, goes round the Earths far away, and lands where it left. */
type Dot = (x: number, y: number, r: number, g: number, b: number, a: number) => void;
/** Where the bell of the engine is, where the ground is, and the tip, in picture dots. */
const X = 1436, BELL = 760, GROUND = 772, TIP = 328;
const LIGHT = 1.5, CLIMB = 3.6, TOUR = 5.2, FALL = 4.2, REST = 1.6, HIGH = 900;
export const TRIP = LIGHT + CLIMB + TOUR + FALL + REST;
/** The way round, as a smooth line through these. */
const WAY = [[1440, -60], [1190, 96], [880, 250], [560, 300], [330, 196], [470, 74], [800, 92], [1130, 60], [1440, -60]];

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = (a: number, b: number, v: number) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const hash = (n: number) => { let h = Math.imul(n | 0, 374761393) ^ 0x5bd1e995; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
/** A 4 by 4 order for thinning a thing out dot by dot. */
const GRID = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);
const grid = (x: number, y: number) => GRID[(y & 3) * 4 + (x & 3)];
function along(p: number) {
  const n = WAY.length - 1, k = Math.min(n - 1, Math.floor(p * n)), t = p * n - k, at = (i: number) => WAY[(i + n) % n], [a, b, c, d] = [at(k - 1), WAY[k], WAY[k + 1], at(k + 2)];
  return [0, 1].map((j) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t ** 3));
}

export type Trip = { /** How high it is, how hard the engine burns, and how much it shivers. */ high: number; burn: number; shiver: number; /** How far along the way round, or null. */ tour: number | null };
export function tripAt(t: number): Trip {
  const up = t - LIGHT, round = up - CLIMB, down = round - TOUR, home = down - FALL;
  if (up < 0) return { high: 0, burn: smooth(0.15, 1.2, t) * (0.55 + 0.45 * smooth(0.8, LIGHT, t)), shiver: smooth(0.3, 1.3, t), tour: null };
  if (round < 0) return { high: HIGH * (up / CLIMB) ** 2.3, burn: 1, shiver: 1 - smooth(0, 1.4, up), tour: null };
  if (down < 0) return { high: HIGH, burn: 0, shiver: 0, tour: round / TOUR };
  // it comes down fast and is set down like an egg
  if (home < 0) { const u = down / FALL; return { high: HIGH * (1 - u) ** 2.4, burn: 0.62 + 0.38 * smooth(0.2, 0.8, u), shiver: 0.5 * smooth(0.8, 1, u), tour: null }; }
  return { high: home < 0.3 ? -1.6 * Math.sin((home / 0.3) * Math.PI) : 0, burn: Math.max(0, 1 - home / 0.35) * 0.5, shiver: 0, tour: null };
}

/** The flame, and what it does to the ground. now is only for the flicker. */
export function drawFire(dot: Dot, s: Trip, now: number) {
  if (s.burn < 0.02) return;
  const bell = BELL - s.high, beat = Math.floor(now / 45), long = 190 * s.burn * (0.84 + 0.2 * hash(beat)), room = GROUND + 6 - bell;
  const colour = (h: number): [number, number, number] => (h > 0.86 ? [255, 255, 255] : h > 0.66 ? [255, 242, 180] : h > 0.44 ? [255, 190, 74] : h > 0.22 ? [255, 116, 34] : [212, 48, 18]);
  for (let y = 0; y < Math.min(long, room); y += 2) {
    const v = y / long, wide = 25 * (0.86 + 0.5 * Math.sin(Math.min(1, v * 2.2) * 1.9) * 0.5) * (1 - v ** 1.8) * (0.55 + 0.45 * s.burn);
    for (let x = -Math.ceil(wide / 2) * 2; x <= wide; x += 2) {
      const u = Math.abs(x) / (wide || 1), rough = hash((x + 64) * 131 + (y - ((beat * 14) % 9973)) * 17), h = 1.12 - 0.72 * v - 0.62 * u * u + 0.26 * (rough - 0.5);
      if (h < 0.06 || (h < 0.3 && rough > 0.55 + h)) continue;
      const [r, g, b] = colour(h);
      for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) dot(X + x + i, bell + y + j, r, g, b, 1);
    }
  }
  // against the ground it spreads out flat
  const spread = clamp((long - room) / 130);
  if (spread > 0) for (let y = -12; y <= 8; y += 2) for (let x = -170 * spread; x <= 170 * spread; x += 2) {
    const u = Math.abs(x) / (170 * spread), k = 1 - u - (Math.abs(y + 1) / (12 - 7 * u)) * 0.75, rough = hash(Math.floor(x) * 71 + y * 13 + beat * 29), h = 0.2 + 0.95 * k + 0.4 * (rough - 0.5);
    if (k < 0 || h < 0.18) continue;
    const [r, g, b] = colour(h * 0.92);
    for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) dot(Math.round(X + x) + i, GROUND + y + j, r, g, b, 1);
  }
  // and its light falls on the moon
  const lit = s.burn * Math.exp(-Math.max(0, s.high) / 190) * (0.86 + 0.14 * hash(beat + 7));
  if (lit > 0.03) for (let y = -46; y <= 92; y++) for (let x = -330; x <= 100; x++) { const q = Math.hypot(x / 330, y / (y < 0 ? 46 : 92)), a = (1 - q) ** 1.6 * lit * 0.62; if (q < 1 && a > grid(x + 400, y + 100) * 0.34) dot(X + x, GROUND + y, 255, 158, 78, Math.min(0.5, a + 0.06)); }
}

/** Dust: thrown out low and flat, and falling slowly, because there is no air to hold it and little to pull it down. */
export function drawDust(dot: Dot, t: number) {
  const land = LIGHT + CLIMB + TOUR + FALL - 0.9;
  for (const [begin, long, many, far] of [[0.25, 2.6, 260, 1], [land, 1.5, 200, 0.85]] as const) {
    if (t < begin || t > begin + long + 3.4) continue;
    for (let i = 0; i < many; i++) {
      const n = i + (begin === land ? 900 : 0), age = t - begin - long * hash(n + 11), life = 1.5 + 1.8 * hash(n + 23);
      if (age < 0 || age > life) continue;
      const k = age / life, side = hash(n + 31) > 0.5 ? 1 : -1, quick = 60 + 190 * hash(n + 41), x = X + side * (12 + (quick * (1 - Math.exp(-1.5 * age))) * far), lift = (26 + 84 * hash(n + 53)) * far, y = GROUND + 4 + 26 * (hash(n + 61) - 0.35) - lift * 4 * k * (1 - k) * 0.55, r = (4 + 14 * hash(n + 71) ** 2) * (0.6 + 0.9 * k), thin = 0.95 * (1 - k) ** 0.65, warm = Math.exp(-age * 2.4);
      for (let v = -Math.ceil(r); v <= r; v++) for (let u = -Math.ceil(r); u <= r; u++) {
        const q = Math.hypot(u, v * 1.25) / r;
        if (q > 1 || thin * (1.15 - q * 0.8) < grid(Math.round(x) + u, Math.round(y) + v)) continue;
        const shade = 168 - 34 * (u + v) / r - 26 * q; dot(Math.round(x) + u, Math.round(y) + v, shade + 70 * warm, shade + 6 * warm, shade + 6 - 50 * warm, 1);
      }
    }
  }
}

/** Far away it is only a speck with a tail. look gives a colour of the real one, by its own dots, or null. */
export function drawFar(dot: Dot, p: number, look: (x: number, y: number) => [number, number, number] | null, w: number, h: number) {
  const [x, y] = along(p), [nx, ny] = along(Math.min(1, p + 0.004)), [ox, oy] = along(Math.max(0, p - 0.004)), a = Math.atan2(ny - oy, nx - ox) + Math.PI / 2, near = 0.2 + 0.14 * (1 - smooth(0, 0.28, p)) + 0.14 * smooth(0.76, 1, p), c = Math.cos(a), s = Math.sin(a), tall = (h / 2) * near;
  // the tail: a flame right behind it, then a long line that thins out and cools
  for (let i = 0; i < 330; i++) {
    const q = p - i * 0.0011;
    if (q < 0) break;
    const [tx, ty] = along(q), old = i / 330, back = Math.hypot(tx - x, ty - y);
    if (back < tall * 0.8) continue;
    const r = back < tall * 1.7 ? 6 * (1 - (back - tall * 0.8) / (tall * 1.2)) + 1.6 : 2.6 * (1 - old) + 0.6, hot = 1 - old;
    for (let v = -Math.ceil(r); v <= r; v++) for (let u = -Math.ceil(r); u <= r; u++) {
      const X0 = Math.round(tx) + u, Y0 = Math.round(ty) + v;
      if (Math.hypot(u, v) <= r && hot * 1.25 > grid(X0, Y0)) dot(X0, Y0, 255, 110 + 145 * hot ** 0.7, 30 + 205 * hot ** 2, 1);
    }
  }
  const reach = Math.ceil(tall + 3);
  for (let v = -reach; v <= reach; v++) for (let u = -reach; u <= reach; u++) {
    let r = 0, g = 0, b = 0, n = 0;
    for (const [i, j] of [[0.2, 0.2], [0.8, 0.2], [0.5, 0.5], [0.2, 0.8], [0.8, 0.8]]) { const px = u + i - 0.5, py = v + j - 0.5, l = look((px * c + py * s) / near + w / 2, (py * c - px * s) / near + h / 2); if (l) { r += l[0]; g += l[1]; b += l[2]; n++; } }
    if (n > 2) dot(Math.round(x) + u, Math.round(y) + v, r / n, g / n, b / n, 1);
  }
}
export const PAD = { x: X, tip: TIP };
