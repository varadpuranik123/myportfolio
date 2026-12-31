// The frozen north. Curtains of light over a wall of ice, a whale coming up through the sea,
// and a table on the snow outside an igloo.
import { vista } from "./vista.mjs";
import { Brush, W, FREE, R, clamp, mix, smooth, fract, hash1, hash3, noise3, fbm, ridged, bayer, pick, mixRgb, hex, dye, pulse, ground as land, shade, lights, cat, dog, limb, scales, overPalette as V, finer } from "./kit.mjs";

/* ---------- colours ---------- */
const cold = (k) => (c, time, w) => { const [t, a] = { dawn: ["#ffb4b8", 0.18], day: ["#ffffff", 0], dusk: ["#c868b8", 0.26], night: ["#1c3c98", 0.52] }[time], o = mixRgb(c, hex(t), a * k); return w === "rain" ? mixRgb(o, hex("#b8ccd8"), 0.18) : o; };
const SKY = dye(FREE.air, {
  dawn: ["#3c4490", "#8470b8", "#e08cac", "#ffbca0", "#ffe8c8"], day: ["#1c5cb4", "#4494dc", "#90ccf4", "#d0f0fc", "#ffffff"],
  dusk: ["#1c1858", "#54308c", "#b84c94", "#f8888c", "#ffd0a0"], night: ["#01030f", "#04102c", "#08244c", "#104868", "#2c7c88"],
}, (c, _, w) => (w === "rain" ? mixRgb(c, hex("#a4b8c8"), 0.42) : c));
const ICE = dye(FREE.stone, ["#0c3468", "#2878b4", "#6cbce4", "#b8ecfa", "#f4ffff"], cold(0.9));
const SNOW = dye(FREE.e, ["#5c80bc", "#98b8e4", "#ccdff6", "#f4f9ff", "#ffffff"], cold(1));
const SEA = dye(FREE.a, ["#04142c", "#0c3460", "#1c6490", "#509cc0", "#b4e0f0"], cold(0.8));
const PINE = dye(FREE.b, ["#0c2c34", "#1c5450", "#3c8c70", "#88c8a0"], cold(0.8));
const HIDE = dye(FREE.c, ["#0c2444", "#244c7c", "#4c80ac", "#9cc8dc"], cold(0.6));
const ROCK = dye(FREE.f, ["#1c2c4c", "#3c5478", "#7488a8", "#aebcd0"], cold(0.9));
const WARM = dye(FREE.d, ["#a01c2c", "#e4483c", "#ff8c64", "#ffd8b4"], cold(0.6));
const LAMP = dye(FREE.glow, { dawn: ["#a8542c", "#ffb858", "#ffeca4"], day: ["#9c7444", "#f0bc6c", "#fff0b8"], dusk: ["#b84c24", "#ffb048", "#fff0a0"], night: ["#c86820", "#ffbc48", "#fff6b0"] }, null);
const SHOW = { dawn: 0.5, day: 0.3, dusk: 0.8, night: 1 };
const curtain = (low, high) => V.ramp(24, (time, _, i, w) => { const t = i / 24; return [...mixRgb(hex(low), hex(high), 0.5 - 0.5 * Math.cos(t * 6.283)), (w === "rain" ? 0.35 : 1) * SHOW[time] * (0.3 + 0.62 * pulse(i, 24, 1.1))]; }, 1.7);
const L = {
  green: curtain("#38ff9c", "#a8ffd0"), teal: curtain("#28d8f0", "#70ffd8"), rose: curtain("#c050ff", "#ff70c8"),
  star: V.ramp(8, (time, _, i, w) => [255, 255, 255, w === "rain" ? 0 : { dawn: 0.2, day: 0, dusk: 0.5, night: 1 }[time] * [1, 0.8, 0.5, 0.3, 0.45, 0.7, 1, 0.6][i]], 2),
  glint: V.ramp(12, (_, __, i) => [255, 255, 255, 0.8 * pulse(i, 12, 3)], 4),
  spray: V.ramp(12, (_, __, i) => [255, 255, 255, 0.5 + 0.45 * pulse(i, 12, 2)], 6),
  glow: V.ramp(10, (time, _, i) => [255, 200, 110, { dawn: 0.6, day: 0.25, dusk: 0.9, night: 1 }[time] * (0.12 + 0.36 * pulse(i, 10, 1.2))], 1.2),
};
/* ---------- a fjord between mountains ---------- */
/** The middle of the fjord, and how wide the water is. */
const way = (z) => -330 + 0.03 * z + 620 * Math.sin(z * 0.00052 + 0.5) * smooth(600, 3600, z), wide = (z) => 380 + 0.115 * z + 60 * Math.sin(z * 0.0021);
const ICE_FROM = 6200;
/** How high the land is, in metres. */
export function height(X, z) {
  const right = X > way(z), off = Math.abs(X - way(z)) - wide(z) - (right ? 760 * smooth(2100, 700, z) : 0) - 90 * (noise3(X * 0.0023, z * 0.0023, 4) - 0.5) * 2;
  const rise = smooth(-40, 1500 + 0.1 * z, off), a = ridged(X * 0.00036 + 3.1, z * 0.00036 + 1.7, 2, 6), b = ridged(X * 0.0013 + 5, z * 0.0013, 7, 4), far = smooth(4000, 17000, z);
  const shore = clamp(off / 260) * (26 + 44 * noise3(X * 0.004, z * 0.004, 2));
  let h = off < 0 ? Math.max(-14, off * 0.2) : shore + rise * (a ** 2.3 * (1750 + 1900 * far) + 190 * (b - 0.5) * (0.4 + a)) * (right ? 0.62 + 0.38 * far : 1);
  // the glacier that comes down to the water at the far end
  if (z > ICE_FROM - 700) { const c = way(z) + 260 * Math.sin(z * 0.0005), half = 1000 + 0.05 * z, q = Math.abs(X - c) / half; if (q < 1.35) { const bed = 120 + 0.062 * (z - ICE_FROM) + 40 * (1 - q * q), edge = z - ICE_FROM + 260 * noise3(X * 0.004, 3, 3) - 130; if (edge > 0) h = q < 1 ? bed + 9 * noise3(X * 0.03, z * 0.012, 5) : mix(bed, Math.max(h, bed), smooth(1, 1.35, q)); } }
  return h;
}
/** The three dolphins: where each one is and how large it looks from here, from right in front of us to under the bridge; and how long it waits before it follows the first. */
const POD = [[436, 770, 1.5, 0], [838, 634, 0.86, 0.8], [588, 520, 0.5, 1.5]];
/** Nothing drifts where they swim. */
const clear = (x, y, m = 1) => POD.every(([a, c, k]) => Math.hypot((x - a) / (190 * k * m + 20), (y - c + 6 * k) / (44 * k * m + 14)) > 1);
const V3 = vista({ eye: 150, hz: 424, height, top: 4600, z0: 250 }), onIce = (X, z) => z > ICE_FROM - 200 && Math.abs(X - way(z) - 260 * Math.sin(z * 0.0005)) < (1000 + 0.05 * z) * 1.06;
const MOON = [1012, 132, 78];

/** Hanging curtains, right across the sky: a bright hem, and rays that reach far up from it. */
function aurora(x, y, g) {
  for (const [hem, lean, swing, tall, seed, low, high] of [[250, -0.1, 58, 330, 3, L.green, L.teal], [150, 0.05, 66, 300, 8, L.green, L.rose], [330, -0.03, 34, 200, 14, L.teal, L.rose], [70, 0.02, 44, 200, 21, L.teal, L.green]]) {
    const fold = x + 70 * Math.sin(x * 0.0047 + seed * 2.1) + 30 * Math.sin(x * 0.0151 + seed) + 9 * Math.sin(x * 0.051 + seed), y0 = hem + lean * (x - 768) + swing * Math.sin(x * 0.0036 + seed) + 0.45 * swing * Math.sin(x * 0.0097 + seed * 3) + 5 * Math.sin(x * 0.06 + seed), up = y0 - y;
    if (up < -6 || up > tall) continue;
    const rays = 0.2 + 1.15 * fbm(fold * 0.05, seed, 2, 3) + 0.7 * (noise3(fold * 0.27, seed, 5) - 0.5), t = up / tall, body = up < 0 ? 1 + up / 6 : Math.exp(-t * 2.2) * (1 - t) + 0.3 * Math.exp(-up / 9);
    if (body * rays * 1.3 > g * 0.95 + 0.05) return (t > 0.3 + 0.24 * g ? high : low).lo + ((Math.floor(fold * 0.05 + 10 * noise3(x * 0.012, seed, 9)) % 24) + 24) % 24;
  }
  return 0;
}
const SKYLINE = (y) => clamp(0.02 + 0.8 * smooth(-60, 440, y));
function heavens(wx, wy, x, y, g) {
  const moon = Math.hypot(wx - MOON[0], wy - MOON[1]), k = hash3(Math.floor(wx), Math.floor(wy), 5);
  if (moon < MOON[2]) { const u = (wx - MOON[0]) / MOON[2], v = (wy - MOON[1]) / MOON[2], seas = fbm(u * 1.5 + 4, v * 1.5 + 2, 3, 5), pits = scales(u * 60 + 90, v * 60 + 90, 17); return [pick(R.white, 1 - 0.42 * smooth(0.47, 0.62, seas) - 0.14 * smooth(0.4, 0.9, pits[2]) * (pits[1] > 0.62 ? 1 : 0) - 0.2 * clamp(0.5 * u + 0.5 * v), x, y), 0]; }
  const veil = aurora(wx, wy, g), wisp = smooth(0.52, 0.8, fbm(wx * 0.0042, wy * 0.019, 6, 5)) * smooth(60, 300, wy);
  if (!veil && wisp * 0.55 > g) return [pick(SNOW, 0.8, x, y), veil];
  return [pick(SKY, SKYLINE(wy) + 0.26 * Math.exp(-(moon - MOON[2]) / 60), x, y), veil || (k > 0.9955 ? L.star.lo + Math.floor(k * 9999) % 8 : 0)];
}
export function field(wx, wy, x, y) {
  const g = bayer(x, y), z = V3.cast(wx, wy);
  if (z < 0) return heavens(wx, wy, x, y, g);
  const X = ((wx - V3.cx) * z) / V3.F, haze = 0.86 * (1 - Math.exp(-Math.max(0, z - 1600) / 12500));
  if (height(X, z) < 0) {
    // black water, carrying the light on its back, and the ice that drifts on it
    const near = 900 / z, wave = noise3(X * 0.012 + 0.2 * z * 0.004, z * 0.05, 3), chop = noise3(wx * 0.06, wy * 0.9, 8), pack = smooth(0.36, 0.7, noise3(X * 0.0016 + 3, z * 0.0011, 6)), floe = scales(X + 0.3 * z, z * 1.2, 74 + z * 0.012), edge = floe[0], is = floe[1] > 1 - 0.3 * pack && z < 9000 && z > 900 && clear(wx, wy);
    if (is && edge < 0.62) return [pick(SNOW, 0.96 - 0.22 * edge + 0.14 * (noise3(X * 0.08, z * 0.08, 2) - 0.5) - 0.2 * haze, x, y), 0];
    if (is && edge < 0.78 + 0.1 * near) return [pick(ICE, 0.52 + 0.2 * near, x, y), 0];
    const up = 2 * V3.hz - wy - 46 * (wave - 0.4), shine = wave > 0.42 ? aurora(wx + 30 * (wave - 0.5), up, g * 1.35 + 0.08) : 0, path = Math.exp(-(((wx - MOON[0] - 12 * (chop - 0.5)) / (30 + 0.16 * (wy - V3.hz))) ** 2)), wall = V3.cast(wx + 20 * (wave - 0.5), clamp(up, 0, V3.hz - 1)) > 0;
    if (haze > g * 1.05) return [pick(SKY, 0.74, x, y), 0];
    return [pick(SEA, clamp(0.5 + 0.00002 * z - 0.0007 * (wy - V3.hz) + 0.34 * (wave - 0.5) + 0.26 * (chop - 0.5) + 0.5 * path * wave - (wall ? 0.16 : 0)), x, y), shine || (path * wave > 0.4 && chop > 0.58 ? L.glint.lo + ((Math.floor(wx * 0.2) % 12) + 12) % 12 : 0)];
  }
  const { h, steep, sun, dim } = V3.light(X, z), fine = hash3(x, y, 12);
  let c;
  if (onIce(X, z) && steep < 0.5) {
    // the glacier: stripes of rock dust carried down it, and crevasses across
    const run = (X - way(z) - 260 * Math.sin(z * 0.0005)) / (1000 + 0.05 * z), stripe = ridged(run * 5 + 0.3 * noise3(z * 0.001, 2, 2), 1, 4, 3), crack = ridged(X * 0.006, z * 0.02, 3, 4);
    c = crack > 0.8 ? pick(ICE, 0.42 + 0.2 * fine, x, y) : stripe > 0.86 ? pick(ROCK, 0.7, x, y) : pick(SNOW, 0.6 + 0.4 * sun - 0.16 * (stripe > 0.7 ? 1 : 0), x, y);
  } else if (z > ICE_FROM - 700 && z < ICE_FROM + 500 && Math.abs(X - way(z)) < 1500 && h > 4) c = pick(ICE, 0.86 - 0.5 * (ridged(X * 0.02, h * 0.012, 3, 4) - 0.5) - 0.2 * fine, x, y);
  else {
    const patch = fbm(X * 0.0018, z * 0.0018, 5, 5), bare = steep > 0.33 + 0.24 * patch + 0.00004 * h, tree = h > 12 && h < 210 + 330 * patch && steep < 0.42 && fbm(X * 0.0032 + 7, z * 0.0032, 3, 4) > 0.46, gully = ridged(X * 0.012, z * 0.012 + h * 0.01, 5, 3);
    if (tree && z < 7000) {
      const [top, id, side] = V3.wood(X + 0.6 * h, z, 6.4 + z * 0.0036);
      c = top < 0.1 ? pick(SNOW, 0.42 + 0.4 * sun, x, y) : id > 0.4 && top > 0.35 + 0.3 * fine && side < 0.1 ? pick(SNOW, 0.72 + 0.3 * sun, x, y) : pick(PINE, 0.1 + 0.44 * top + 0.3 * sun - 0.4 * side, x, y);
    } else if (bare) c = pick(ROCK, 0.06 + 0.86 * sun + 0.4 * (gully - 0.6) + 0.1 * (fine - 0.5), x, y);
    else c = pick(SNOW, (dim > 0.3 ? 0.3 : 0.42) + 0.62 * sun + 0.12 * (gully - 0.6) + 0.05 * (fine - 0.5), x, y);
  }
  // the air between: distant ranges sink into the light over the horizon
  const mist = haze + 0.55 * smooth(130, 0, h) * smooth(2600, 6000, z);
  if (mist > g * 1.02) return [pick(mist - g > 0.4 ? SKY : SNOW, mist - g > 0.4 ? 0.78 : 0.62 + 0.3 * sun, x, y), 0];
  return [c, 0];
}

/* ---------- people live here: small lights under large mountains ---------- */
const P = (b, X, h, z, f) => { const [x, y, u] = V3.project(X, h, z); if (x > -60 && x < W + 60 && V3.seen(X, h + 4, z)) f(x, y, u); };
function house(b, x, y, u, i) {
  const w = (4.4 + 2.6 * hash1(i + 11)) * u, wall = 4.6 * u, ramp = [WARM, R.white, WARM, R.tileBlue, WARM, LAMP, R.white][i % 7], v = ramp === LAMP ? 0.62 : 0.5;
  b.fill(x - w, y - wall, x + w, y + 0.6, (a) => [ramp, v - 0.24 * ((a - x) / w)]);
  b.fill(x - w - u, y - wall - 3.6 * u, x + w + u, y - wall + 0.4, (a, c) => { const t = (y - wall - c) / (3.6 * u); return Math.abs(a - x) < w + u - t * w * 0.6 ? [SNOW, 0.96 - 0.2 * ((a - x) / w)] : null; });
  for (let k = -1; k <= 1; k += w > 5 ? 1 : 2) if (hash1(i * 7 + k) > 0.25) { b.fill(x + k * w * 0.55 - Math.max(0.5, u), y - wall * 0.7, x + k * w * 0.55 + Math.max(0.4, u), y - wall * 0.28, () => [LAMP, 0.92]); b.glaze(x + k * w * 0.55 - 3 * u, y - wall, x + k * w * 0.55 + 3 * u, y + u, (a, c, X, Y) => (bayer(X, Y) < 0.3 ? L.glow.lo + ((i + X) % 10) : null)); }
}
function berg(b, x, y, w, h, s) {
  b.fill(x - w, y - h, x + w, y + h * 0.4, (a, c) => {
    const u = (a - x) / w, flat = hash1(s * 91) > 0.45, body = flat ? smooth(1, 0.86, Math.abs(u + 0.05 * noise3(c * 0.3, s, 1))) * (0.62 + 0.24 * noise3(a * (1.6 / w) + s, s, 3) + (u > -0.1 + 0.5 * Math.sin(s) ? 0.22 : 0)) : Math.max(0, 1 - Math.abs(u + 0.3 * Math.sin(s)) ** 1.7) * (0.3 + 1.25 * ridged(a * (1.7 / w) + s, s, 2, 5) ** 2), top = y - h * body;
    if (Math.abs(u) > 1 || c < top) return null;
    if (c > y) { const t = (c - y) / (h * 0.4); return t < body && noise3(a * 0.05, c * 0.8, 3) > 0.3 + 0.4 * t ? [ICE, 0.42 - 0.24 * t] : null; }
    const f = ridged(a * (2.4 / w) + c * (1.2 / h) + s, c * (1.6 / h), 4, 4);
    return c - top < Math.max(1.2, h * 0.09) ? [SNOW, 0.98] : [f > 0.7 ? SNOW : ICE, 0.84 - 0.3 * u - 0.24 * ((c - top) / h)];
  });
}
export function behind(b) {
  tracks(b); lifts(b);
  const things = [], add = (z, f) => things.push([z, f]);
  // the villages: wherever there is a little flat land by the water
  for (let i = 0, n = 0; i < 9000 && n < 330; i++) {
    const [z0, side, spread] = [[1050, -1, 420], [1500, -1, 520], [2500, 1, 700], [3300, -1, 700], [1900, 1, 360]][i % 5], z = z0 + (hash1(i + 60) - 0.5) * spread, X = way(z) + side * (wide(z) + 10 + 240 * hash1(i + 9100) ** 1.4), h = height(X, z);
    if (h < 3 || h > 74 || Math.abs(height(X + 12, z) - height(X - 12, z)) > 15) continue;
    n++; add(z, () => P(b, X, h, z, (x, y, u) => house(b, x, y, u * 1.5, i)));
  }
  // a church, and a light to steer by
  { const z = 1180, X = way(z) - wide(z) - 130, h = height(X, z); add(z, () => P(b, X, h, z, (x, y, u) => { u *= 1.7; b.fill(x - 5 * u, y - 7 * u, x + 9 * u, y, (a) => [R.white, 0.92 - 0.03 * (a - x)]); b.poly([[x - 6 * u, y - 7 * u], [x + 2 * u, y - 13 * u], [x + 10 * u, y - 7 * u]], SNOW, 0.8); b.fill(x - 8 * u, y - 16 * u, x - 3 * u, y, (a) => [R.white, 1 - 0.05 * (a - x + 8 * u)]); b.poly([[x - 8.6 * u, y - 16 * u], [x - 5.5 * u, y - 30 * u], [x - 2.4 * u, y - 16 * u]], WARM, 0.5); for (const k of [0, 4, 8]) b.fill(x + (k - 2) * u, y - 5 * u, x + (k - 0.8) * u, y - 1.6 * u, () => [LAMP, 0.95]); })); }
  add(760, () => P(b, way(760) + 190, 0, 760, (x, y, u) => { b.disc(x, y + 1, 17 * u, 5 * u, (p, q) => [ROCK, 0.6 - 0.4 * p - 0.3 * q]); for (let j = 0; j < 6; j++) b.fill(x - (3.4 - 0.26 * j) * u, y - (6 + 5 * j) * u, x + (3.4 - 0.26 * j) * u, y - 5 * j * u, (a) => [j % 2 ? WARM : R.white, 0.86 - 0.12 * ((a - x) / u)]); b.fill(x - 2.6 * u, y - 34 * u, x + 2.6 * u, y - 30 * u, () => [LAMP, 1]); b.poly([[x - 3 * u, y - 34 * u], [x, y - 38 * u], [x + 3 * u, y - 34 * u]], WARM, 0.5); b.glaze(x - 90 * u, y - 44 * u, x + 90 * u, y - 20 * u, (a, c, X, Y) => { const d = Math.abs(a - x), w = 1.4 * u + d * 0.07; return d > 3 * u && Math.abs(c - y + 32 * u) < w && (1 - d / (90 * u)) * 0.6 > bayer(X, Y) ? L.glow.lo + ((X >> 2) % 10 + 10) % 10 : null; }); }));
  // a bridge from mountain to mountain, high enough for any ship
  { const z = 2750, a = way(z) - wide(z) - 60, c = way(z) + wide(z) + 60, deck = 78, tall = 250, legs = [mix(a, c, 0.24), mix(a, c, 0.76)];
    add(z, () => {
      const at = (X, h) => V3.project(X, h, z), line = (X0, h0, X1, h1, r, ramp, v) => { const [x0, y0] = at(X0, h0), [x1, y1] = at(X1, h1), n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) * b.z); for (let i = 0; i <= n; i++) { const t = i / n; b.fill(mix(x0, x1, t) - r, mix(y0, y1, t) - r, mix(x0, x1, t) + r, mix(y0, y1, t) + r, () => [ramp, v]); } };
      const rope = (X) => { const k = X < legs[0] ? (legs[0] - X) / (legs[0] - a) : X > legs[1] ? (X - legs[1]) / (c - legs[1]) : 0; if (k) return mix(tall, deck, k ** 0.8); const u = (X - legs[0]) / (legs[1] - legs[0]) * 2 - 1; return deck + 14 + (tall - deck - 14) * u * u; };
      for (let X = a; X < c; X += 13) line(X, rope(X), X, deck, 0.12, R.white, 0.7);
      for (let X = a; X < c; X += 6) line(X, rope(X), X + 6, rope(X + 6), 0.42, WARM, 0.62);
      for (const X of legs) { for (const o of [-7, 7]) line(X + o, -2, X + o * 0.7, tall + 6, 1, WARM, o < 0 ? 0.66 : 0.4); for (const h of [deck + 40, deck + 90, tall - 6]) line(X - 6, h, X + 6, h, 0.8, WARM, 0.5); }
      line(a - 40, deck, c + 40, deck, 0.9, WARM, 0.46); line(a - 40, deck + 3, c + 40, deck + 3, 0.4, SNOW, 0.95);
      for (let X = a; X < c; X += 34) { const [x, y] = at(X, deck + 5); b.fill(x - 0.5, y - 0.5, x + 0.5, y + 0.5, () => [LAMP, 1]); }
    }); }
  // ice that has broken away, large and small, all the way up the fjord
  for (let i = 0; i < 130; i++) { const z = 520 + 6200 * hash1(i + 300) ** 1.5, X = way(z) + (hash1(i + 700) - 0.5) * 1.9 * wide(z), s = (6 + 34 * hash1(i + 900) ** 3) * (0.8 + z * 0.00022); if (height(X, z) > -3) continue; const [x, y, u] = V3.project(X, 0, z); if (!clear(x, y, 1.15) || (x > 760 && y > 640)) continue; add(z, () => berg(b, x, y, s * 1.5 * u, s * u * (0.5 + 0.8 * hash1(i + 1100)), i * 1.7)); }
  // ships, with their wakes
  for (const [z, off, k, kind] of [[1650, 0.1, 1.25, 0], [900, -0.62, 0.8, 1], [1120, 0.55, 0.8, 1], [3600, -0.2, 1.7, 0], [2200, -0.5, 1, 1], [1350, -0.35, 0.7, 1], [4700, 0.3, 2, 0]]) add(z, () => { const [x, y, u0] = V3.project(way(z) + off * wide(z), 0, z), u = u0 * k; b.fill(x + 26 * u, y - 0.4, x + 190 * u, y + 2 + 5 * u, (a, c, X, Y) => { const t = (a - x - 26 * u) / (164 * u); return Math.abs(Math.abs(c - y - 1) - 4.4 * u * t) < 0.5 + 0.8 * u * t && 1 - t > bayer(X, Y) ? [SNOW, 0.9] : null; });
    if (kind) { b.poly([[x - 11 * u, y - 4 * u], [x + 11 * u, y - 4 * u], [x + 8 * u, y], [x - 8 * u, y]], WARM, 0.4); b.poly([[x + u, y - 5 * u], [x + u, y - 30 * u], [x + 12 * u, y - 5 * u]], R.white, 0.98); b.poly([[x - u, y - 5 * u], [x - u, y - 24 * u], [x - 9 * u, y - 5 * u]], R.white, 0.78); return; }
    b.poly([[x - 34 * u, y - 13 * u], [x + 30 * u, y - 10 * u], [x + 28 * u, y], [x - 26 * u, y]], WARM, (a, c) => (c < y - 9 * u ? 0.9 : 0.4)); b.fill(x - 14 * u, y - 24 * u, x + 20 * u, y - 10 * u, (a, c) => [Math.abs(c - y + 18 * u) < 1.6 * u && fract((a - x) / (3 * u)) > 0.4 ? LAMP : R.white, 0.9]); b.fill(x + 3 * u, y - 34 * u, x + 11 * u, y - 24 * u, (a, c) => [c < y - 31 * u ? R.dark : WARM, 0.5]); b.fill(x - 9 * u, y - 40 * u, x - 8 * u, y - 24 * u, () => [R.white, 0.8]); });
  things.sort((p, q) => q[0] - p[0]).forEach(([, f]) => f());
  // smoke from the chimneys, straight up in the cold
  for (let i = 0; i < 26; i++) { const z = 900 + 900 * hash1(i + 2100), X = way(z) - wide(z) - 30 - 170 * hash1(i + 2200), [x, y, u] = V3.project(X, height(X, z) + 9, z); b.glaze(x - 5, y - 46 * u, x + 14 * u, y, (a, c, XX, YY) => { const t = (y - c) / (46 * u); return Math.abs(a - x - 6 * u * t * t - 1.2 * Math.sin(t * 9 + i)) < 0.6 + 3 * u * t && (1 - t) * 0.7 > bayer(XX, YY) ? L.spray.lo + ((Math.floor(-c * 0.3 + i) % 12) + 12) % 12 : null; }); }
}

/* ---------- the dolphins ---------- */
/**
 * A dolphin from the side: its spine is a bent line, its body is round. at = its middle, turn = which
 * way the nose points (more is down), bend = curl, k = size, fin and tail = where those are.
 * sea hides whatever is under water.
 */
export function dolphin(b, { at: [cx, cy], turn = 0, bend = 0, k = 1, fin = 0, tail = 0, sea = 1e9, blink = 0 }) {
  const N = 48, long = 232 * k, half = (t) => k * (t < 0.1 ? 4.6 + 26 * t + 3 * Math.sin(t * 31) : t < 0.2 ? mix(7.6, 23, smooth(0.09, 0.2, t)) : t < 0.4 ? mix(23, 33, smooth(0.2, 0.4, t)) : 33 * (1 - ((t - 0.4) / 0.62) ** 1.5) + 4);
  // t runs from the nose to the root of the tail
  const spine = [], dir = [];
  { let a = turn + bend * 0.5, x = 0, y = 0; for (let i = 0; i <= N; i++) { spine.push([x, y]); dir.push(a); a -= (bend / N) * (0.4 + 1.2 * (i / N)); x -= (Math.cos(a) * long) / N; y -= (Math.sin(a) * long) / N; } const m = [...spine[N >> 1]]; for (const p of spine) { p[0] += cx - m[0]; p[1] += cy - m[1]; } }
  const xs = spine.map((p) => p[0]), ys = spine.map((p) => p[1]), m = 42 * k, near = (x, y) => { let best = 1e9, t = 0, s = 0; for (let i = 0; i < N; i++) { const [ax, ay] = spine[i], dx = spine[i + 1][0] - ax, dy = spine[i + 1][1] - ay, u = clamp(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)), ex = x - ax - dx * u, ey = y - ay - dy * u, d = Math.hypot(ex, ey); if (d < best) { best = d; t = (i + u) / N; s = Math.sign(dy * ex - dx * ey); } } return [t, s * best]; };
  const wet = (y, x) => y > sea + 1.6 * Math.sin(x * 0.07) + 2 * noise3(x * 0.06, 1, 1), on = (t) => { const i = Math.round(N * t); return [...spine[i], dir[i]]; };
  const [ex, ey] = spine[N], ea = dir[N] + tail, fx = Math.cos(ea), fy = Math.sin(ea);
  for (const [side, dark] of [[-1, -0.08], [1, 0.1]]) limb(b, [ex + fx * 6 * k, ey + fy * 6 * k], [ex - fx * 16 * k + fy * side * 15 * k, ey - fy * 16 * k - fx * side * 15 * k], [ex - fx * 34 * k + fy * side * 44 * k, ey - fy * 34 * k - fx * side * 44 * k], (t) => k * (9 * (1 - t) ** 0.8 + 2.4 * Math.sin(t * 3.1)) + 0.6, (t, s, x, y) => (wet(y, x) ? null : [HIDE, 0.44 + dark - 0.24 * s]));
  // the fin on its back, swept behind
  { const [x, y, a] = on(0.5), w = half(0.5) * 0.9, f = [Math.cos(a), Math.sin(a)], u = [Math.sin(a), -Math.cos(a)], P = (p, q) => [x + f[0] * p * k + u[0] * (w + q * k), y + f[1] * p * k + u[1] * (w + q * k)]; limb(b, P(8, -4), P(2, 16), P(-19, 25), (t) => k * (12 * (1 - t) ** 0.85) + 0.7, (t, s, X, Y) => (wet(Y, X) ? null : [HIDE, 0.44 - 0.2 * s])); }
  b.fill(Math.min(...xs) - m, Math.min(...ys) - m, Math.max(...xs) + m, Math.max(...ys) + m, (x, y) => {
    if (wet(y, x)) return null;
    const [t, d] = near(x, y), w = half(t), v = d / w; // -1 along its back, 1 along its belly
    if (Math.abs(v) > 1 || (t <= 0.001 && Math.hypot(x - spine[0][0], y - spine[0][1]) > w)) return null;
    const a = dir[Math.min(N, Math.round(t * N))], round = Math.sqrt(1 - v * v), sun = clamp(-0.27 * Math.sin(a) * v - 0.72 * Math.cos(a) * v + 0.55 * round), sheen = noise3(t * 26, v * 4, 3) - 0.5, edge = 0.34 + 0.34 * Math.sin(t * 5.4 + 0.2) - 0.2 * smooth(0.72, 1, t);
    if (t < 0.15 && t > 0.01 && Math.abs(v - 0.16 - 1.1 * t) < 0.09) return [HIDE, 0.04]; // its smile
    if (v > edge && t > 0.03) return [R.white, 0.62 + 0.5 * sun - 0.16 * v];
    return [HIDE, (v > edge - 0.34 ? 0.44 : 0.2) + 0.72 * sun + 0.12 * sheen];
  });
  { const [x, y, a] = on(0.185), u = [Math.sin(a), -Math.cos(a)], e = [x - u[0] * 1 * k, y - u[1] * 1 * k]; if (!wet(e[1], e[0])) { b.disc(e[0], e[1], 3.4 * k, blink ? 0.8 * k : 2.9 * k, () => [HIDE, 0.02]); if (!blink) b.disc(e[0] - 0.9 * k, e[1] - 1 * k, 1.1 * k, 1 * k, () => [R.white, 1]); } }
  // one flipper: the other is on its far side
  { const [x, y, a] = on(0.33), c = Math.cos(a + Math.PI - 0.75 - fin), n = Math.sin(a + Math.PI - 0.75 - fin), px = x - Math.sin(a) * 13 * k, py = y + Math.cos(a) * 13 * k; limb(b, [px, py], [px + c * 24 * k, py + n * 24 * k + 5 * k], [px + c * 52 * k - 8 * k, py + n * 52 * k], (t) => k * (10 * (1 - t) ** 0.7) + 0.8, (t, s, X, Y) => (wet(Y, X) ? null : [HIDE, 0.36 - 0.24 * s])); }
}
/** Water thrown up around (x, y): size from 0 to 1, and how long ago. */
export function splash(b, x, y, wide, tall, age, seed = 0) {
  const t = clamp(age), up = Math.sin(Math.PI * Math.min(1, t * 1.02 + 0.06)), many = Math.round(900 * (1 - 0.75 * t));
  b.fill(x - wide * (0.5 + 0.6 * t), y - tall * up * 1.1, x + wide * (0.5 + 0.6 * t), y + 9, (a, c, X, Y) => { const u = (a - x) / (wide * (0.4 + 0.6 * t)), crown = tall * up * Math.max(0, 1 - u * u) ** 0.7 * (1 - 0.72 * t * Math.exp(-((u / 0.42) ** 2))) * (0.16 + 1.25 * ridged(a * 0.021 + u * 0.8, seed + 0.4 * t, 7, 4) ** 3); return Math.abs(u) < 1.05 && y - c < crown && c < y + 7 * (1 - u * u) && (0.5 + fbm(a * 0.07, c * 0.04 + age * 3, seed, 4)) * (1.15 - 0.85 * t) * (1 - 0.4 * ((y - c) / (crown + 1))) > bayer(X, Y) + 0.3 ? [R.white, 0.98 - 0.36 * fbm(a * 0.08, c * 0.06, seed + 3, 3)] : null; });
  for (let i = 0; i < many; i++) { const s = hash1(i + seed * 991) * 2 - 1, v = 0.35 + 0.75 * hash1(i + 3000 + seed), px = x + s * wide * (0.3 + 0.9 * t) * (0.5 + 0.6 * v), py = y - tall * v * 1.5 * (4 * t * (1 - t) * 0.95 + 0.05) * (1 - 0.35 * Math.abs(s)) + 5 * hash1(i + 77), r = 0.7 + 2.6 * hash1(i + 6000) ** 4; if (py < y + 6) b.disc(px, py, r, r, () => [R.white, 0.94]); }
}
/** Rings running out over the water. */
export function rings(b, x, y, r, n = 3) { b.fill(x - r, y - r * 0.2, x + r, y + r * 0.2, (a, c, X, Y) => { const q = Math.hypot((a - x) / r, (c - y) / (r * 0.17)); return q < 1 && Math.abs(fract(q * n) - 0.5) < 0.1 + 0.05 * q && 0.9 - 0.5 * q > bayer(X, Y) && noise3(a * 0.05, c * 0.2, 3) > 0.36 ? [SNOW, 0.86] : null; }); }
const [HX, HY, NEAR_K] = POD[0];
export const spots = POD.map(([x, y, k, wait], i) => ({ of: `dolphin-${i + 1}`, dx: Math.round((x - (HX * k) / NEAR_K) * 10) / 10, dy: Math.round((y - (HY * k) / NEAR_K) * 10) / 10, size: Math.round((k / NEAR_K) * 10000) / 10000, wait }));
/** At the surface: the back, the fin and the face, and the sea washing round them. */
export function afloat(b, x, y, k, { bob = 0, blink = 0, sink = 0, turn = 0 } = {}) {
  dolphin(b, { at: [x, y + (4 + bob + sink) * k], turn: -0.16 + turn - 0.02 * bob, bend: 0.4, k, fin: 0.2, tail: 0.2, sea: y + 6 * k, blink });
  if (sink < 24) b.fill(x - 128 * k, y - 4 * k, x + 132 * k, y + 21 * k, (a, c, X, Y) => { const u = (a - x - 4 * k) / (122 * k), q = Math.hypot(u, (c - y - 6 * k) / (13 * k)); return Math.abs(q - 0.86) < 0.09 + 0.05 * noise3(a * 0.07 / k, c * 0.3 / k, 2) && noise3((a / k) * 0.08 + bob, (c / k) * 0.4, 5) > 0.34 + 0.2 * bayer(X, Y) ? [SNOW, 0.95] : null; });
}
/** The whole trip at t seconds: it slips under, bursts out, turns right over in the air, and is back where it was. */
export const TRIP = 5.2;
/** Painted at the size of the nearest one. */
export const leap = (b, t) => jump(new Brush(b.s, { x: HX - (HX - b.ox) / NEAR_K, y: HY - (HY - b.oy) / NEAR_K, z: NEAR_K * b.z }), t);
function jump(b, t) {
  const x = HX, y = HY, sea = y + 6;
  if (t < 0.9) {
    const k = smooth(0, 0.9, t);
    rings(b, x + 20, sea, 70 + 60 * t, 2);
    dolphin(b, { at: [x + 34 * k, y + 4 - 12 * Math.sin(k * 3.1) + 120 * k ** 1.7], turn: -0.16 + 1.15 * k, bend: 0.4 + 0.7 * k, fin: 0.2, tail: 0.2 + 0.4 * k, sea });
    return;
  }
  const j = (t - 0.95) / 1.9;
  if (j < 0) { rings(b, x + 20, sea, 130, 3); return; }
  if (j < 1) {
    const high = 4 * j * (1 - j), over = 6.283 * smooth(0.14, 0.86, j);
    rings(b, x - 10, sea, 90 + 90 * j, 3);
    dolphin(b, { at: [x - 50 + 118 * j, y + 96 - 372 * high ** 0.9], turn: -1.25 + 2.35 * j - over, bend: 0.25 + 0.75 * Math.sin(j * 3.1), fin: 0.5 * Math.sin(j * 6), tail: 0.4 * Math.sin(j * 9), sea });
    splash(b, x - 40, sea, 78, 66, 0.1 + j * 1.05, 7);
    for (let i = 0; i < 90; i++) { const a = hash1(i + 50), fall = (j * 2.4 + hash1(i + 850)) % 1, px = x - 50 + 118 * j + (hash1(i + 450) - 0.5) * 120, py = y + 60 - 372 * high ** 0.9 + 40 * a + 150 * fall * fall; if (py < sea && high > 0.3) b.disc(px, py, 0.8 + 1.1 * a ** 3, 0.9 + 1.6 * a ** 3, () => [R.white, 0.94]); }
    return;
  }
  const q = (t - 2.85) / (TRIP - 2.85);
  rings(b, x + 40, sea, 90 + 110 * q, 4);
  if (q > 0.3) afloat(b, x, y, 1, { sink: 56 * (1 - smooth(0.3, 0.9, q)) ** 1.2, turn: -0.2 * (1 - smooth(0.4, 0.95, q)) });
  if (q < 0.62) splash(b, x + 58, sea, 120, 92, 0.1 + (q / 0.62) * 0.9, 11);
}

/* ---------- people on skis ---------- */
/** Runs down the mountain: found by letting go at the top and turning from side to side. */
const RUNS = (() => {
  const kept = [];
  for (const [many, x0, x1, y0, y1, z0, z1, drop] of [[6, 30, 450, 150, 290, 0, 6000, 60], [8, 1110, 1532, 165, 420, 0, 6000, 46], [5, 960, 1430, 232, 350, 5200, 24000, 20], [2, 300, 470, 220, 330, 4200, 24000, 20]]) for (let n = 0, have = 0; n < 150 && have < many; n++) {
    const sd = n + x0 * 3 + many * 71, sx = mix(x0, x1, hash1(sd + 600)), sy = mix(y0, y1, hash1(sd + 800)), swing = 9 + 9 * hash1(sd + 900), from = V3.cast(sx, sy), run = [];
    if (from < z0 || from > z1 || from < 0 || V3.light(((sx - V3.cx) * from) / V3.F, from).steep > 0.4) continue;
    const step = 7 * Math.max(1, from / 3600);
    let z = from, X = ((sx - V3.cx) * z) / V3.F;
    for (let i = 0; i < 700; i++) {
      const e = 26, gx = height(X + e, z) - height(X - e, z), gz = height(X, z + e) - height(X, z - e), g = Math.hypot(gx, gz) || 1, h = height(X, z), turn = 1.05 * Math.sin((i / swing) + n), dx = -gx / g, dz = -gz / g;
      if (h < 60) break;
      const [px, py] = V3.project(X, h, z);
      if (!V3.seen(X, h + 9, z) || px < 6 || px > 1530) break;
      if (i > 44 && py - run[i - 44][1] < 5) break; // it has levelled out
      run.push([px, py]);
      X += (dx * Math.cos(turn) - dz * Math.sin(turn)) * step; z += (dz * Math.cos(turn) + dx * Math.sin(turn)) * step;
    }
    if (run.length < 46 || run[run.length - 1][1] - run[0][1] < drop || kept.some((k) => k.some(([a, c]) => Math.hypot(a - run[0][0], c - run[0][1]) < 22))) continue;
    run.size = clamp(3000 / from, 0.42, 1); kept.push(run); have++;
  }
  return kept;
})();
/** The marks they leave. */
const tracks = (b) => { for (const run of RUNS) for (let i = 0; i + 1 < run.length; i++) for (const o of run.size < 0.7 ? [0] : [-0.8, 0.8]) for (let q = 0; q < 1; q += 0.34) { const x = mix(run[i][0], run[i + 1][0], q) + o, y = mix(run[i][1], run[i + 1][1], q); b.fill(x - 0.34, y - 0.34, x + 0.34, y + 0.34, () => [SNOW, 0.52]); } };
/** One of them, very small: lean -1 to 1. */
function skier(b, x, y, lean, coat) {
  b.limbs([[-4 - lean, 0.2, 0.6, 5 - lean, -0.6, 0.6, R.dark, 0], [-0.6, -1, 1, lean * 1.2, -4.4, 1.1, R.dark, 1], [lean * 1.2, -4.6, 1.7, lean * 2.2, -8, 1.8, coat, 2], [lean * 2.4, -10.6, 1.6, lean * 2.4, -10.8, 1.5, WARM, 3], [lean * 2, -7.4, 0.7, 4.6 + lean, -5, 0.6, coat, 3], [4.6 + lean, -5.4, 0.4, 5.6 + 2 * lean, 0, 0.4, R.dark, 3]], x, y, 1);
  for (let i = 0; i < 9; i++) b.dot(x - 5 - 7 * hash1(i + 5) * (lean < 0 ? -1 : 1), y - 4 * hash1(i + 25), 0.5 + 0.6 * hash1(i + 45), R.white, 1);
}
const skiers = RUNS.flatMap((run, n) => [0, 1].map((m) => {
  const fps = 24, secs = run.length / (10 + 4 * hash1(n * 3 + m)), path = [], long = Math.round(secs * fps);
  for (let i = 0; i < long; i++) { const p = run[Math.min(run.length - 1, Math.floor((i / long) * run.length))]; path.push([Math.round(p[0] * 10) / 10, Math.round(p[1] * 10) / 10 + 1, Math.round(run.size * 100) / 100]); }
  return { name: `skier-${n}-${m}`, far: true, x: 100, y: 100, box: [14, 14, 14, 3], n: 2, play: { rest: [0, 0, 1, 1], fps: 3 }, route: { fps, gone: 1 + 3 * hash1(n + m * 7), from: Math.round(long * ((m * 0.5 + 0.37 * n) % 1)), path }, draw: (b, i) => skier(b, 100, 100, i ? 0.9 : -0.9, [WARM, R.gold, PINE, R.tileBlue, R.white][(n * 2 + m) % 5]) };
}));

/* ---------- the shore ---------- */
const front = (x) => 930 - 228 * smooth(560, 1100, x) + 8 * Math.sin(x * 0.013 + 1) + 5 * noise3(x * 0.03, 5, 5);
export function ground(b) {
  land(b, front, (x, y, run, X, Y) => {
    if (x < 1090 && run < 26 + 22 * smooth(1090, 800, x) && run > 7 + 8 * noise3(x * 0.07, 1, 6)) { const c = ridged(x * 0.05, y * 0.02, 5, 3 + finer()); return [ICE, 0.72 - 0.012 * run + (c > 0.84 ? -0.3 : 0) + 0.16 * (noise3(x * 0.1, y * 0.1, 2) - 0.5)]; }
    const drift = Math.sin(y * 0.24 + 3.4 * fbm(x * 0.011, y * 0.022, 4, 3) + x * 0.018), n = fbm(x * 0.018, y * 0.06, 7, 4 + finer()), sparkle = hash3(Math.floor(x), Math.floor(y), 9) > 0.996;
    return [SNOW, sparkle ? 1 : 0.74 + 0.16 * smooth(30, 0, run) + 0.07 * drift + 0.4 * (n - 0.5) + 0.03 * (hash3(X, Y, 2) - 0.5) - 0.08 * smooth(1280, 1536, x)];
  });
  shade(b, front, SNOW, 0.3);
  // footprints of something small and something large
  for (let i = 0; i < 40; i++) { const t = i / 39, x = mix(1392, 1312, t) + (i % 2 ? 3.4 : -3.4), y = mix(826, 798, t) + 5 * Math.sin(t * 6) + (i % 2 ? 2 : 0); if (t > 0.9) break; b.disc(x, y, 3, 1.6, (u, v) => [SNOW, v < 0 ? 0.24 : 0.46]); }
  for (let i = 0; i < 90; i++) { const x = 760 + 776 * hash1(i + 30), y = front(x) + 34 + 150 * hash1(i + 230), r = 1.4 + 5 * hash1(i + 430) ** 4; if (Math.hypot((x - 1172) / 140, (y - 780) / 50) < 1) continue; b.disc(x, y, r * 1.4, r, (u, v) => [SNOW, 0.96 - 0.3 * u - 0.34 * v]); b.disc(x + r, y + r * 0.8, r * 1.3, r * 0.5, () => [SNOW, 0.34]); }
}
/** A pine bent under its snow. */
function pine(b, x, y, h, seed) {
  b.branch(x, y, h * 0.028, x, y - h * 0.4, h * 0.02, R.oak, seed);
  for (let i = 0; i < 8; i++) {
    const t = i / 8, cy = y - h * (0.12 + 0.86 * t), w = h * 0.25 * (1 - t) ** 0.86 + 4, deep = h * 0.17;
    b.fill(x - w - 4, cy - deep, x + w + 4, cy + 10, (a, c) => { const u = (a - x) / w, k = (cy - c) / deep, edge = 1 - k, droop = 0.05 * Math.sin(a * 0.7 + seed + i); if (Math.abs(u) > edge + droop || c > cy + 5 * Math.abs(Math.sin(a * 0.34 + i)) + 2) return null; const load = noise3(a * 0.09 + i * 3, c * 0.16, seed) + 0.36 * k - 0.1 * Math.abs(u); return load > 0.47 ? [SNOW, 0.9 - 0.34 * u - 0.14 * (1 - k)] : [PINE, 0.5 - 0.36 * u + 0.2 * (noise3(a * 0.5, c * 0.8, seed) - 0.5)]; });
  }
}
export function landmark(b) {
  pine(b, 1502, 800, 372, 3); pine(b, 1404, 766, 250, 8); pine(b, 1462, 786, 300, 12);
  // the igloo, with someone's fire lit inside
  const cx = 1440, cy = 838, r = 92;
  b.glaze(cx - 190, cy - 90, cx + 60, cy + 40, (x, y, X, Y) => { const q = Math.hypot((x - cx + 62) / 120, (y - cy + 6) / 46); return q < 1 && (1 - q) * 0.95 > bayer(X, Y) ? L.glow.lo + ((Math.floor(q * 7) % 10) + 10) % 10 : null; });
  b.fill(cx - r - 40, cy - r, cx + r, cy + 6, (x, y) => {
    const u = (x - cx) / r, v = (cy - y) / (r * 0.94), q = Math.hypot(u, v);
    // the tunnel in front
    const tu = (x - cx + 62) / 40, tv = (cy + 4 - y) / 50, tq = Math.hypot(tu, tv);
    if (tq < 1) return tq < 0.68 ? [LAMP, 0.94 - 0.5 * tq - 0.2 * tv] : [SNOW, 0.84 - 0.3 * tu - 0.2 * (1 - tv) - (Math.abs(fract(Math.atan2(tv, tu) * 2.2) - 0.5) < 0.05 ? 0.3 : 0)];
    if (q > 1 || v < 0) return null;
    const row = Math.floor((Math.asin(clamp(v, 0, 1)) / 1.571) * 6), a = Math.asin(clamp(u / Math.sqrt(Math.max(0.001, 1 - v * v)), -1, 1)) * (4.4 - row * 0.5) + row * 0.5, seam = Math.abs(fract(a) - 0.5) > 0.465 || Math.abs(fract((Math.asin(clamp(v, 0, 1)) / 1.571) * 6) - 0.5) > 0.455, win = Math.hypot((u - 0.36) / 0.13, (v - 0.44) / 0.13);
    return win < 1 ? [LAMP, 0.9] : win < 1.3 ? [ICE, 0.6] : [SNOW, (seam ? 0.36 : 0.86) - 0.34 * u - 0.16 * (1 - v) + 0.08 * (hash3(Math.floor(a), row, 4) - 0.5)];
  });
  b.fill(cx + 18, cy - r - 26, cx + 28, cy - r + 14, (x) => [R.dark, 0.6 - 0.05 * (x - cx - 18)]);
  // skis, standing in the snow
  for (const k of [0, 8]) limb(b, [1524 - k, 842], [1522 - k, 790], [1530 - k, 740], () => 2, (t, s) => [WARM, 0.6 + 0.3 * s]);
  b.branch(996, 806, 2, 996, 604, 1.4, R.oak, 3);
  lights(b, [[996, 606], [1110, 612], [1250, 594], [1396, 560]], 18);
}

/* ---------- company ---------- */
/** rise 0..1 sits the bear up; wave lifts a paw. */
function bear(b, x, y, k, { rise = 0, wave = 0, nod = 0 } = {}) {
  const S = R.white, hx = mix(-17, -7, rise), hy = mix(-15 + nod, -37, rise);
  b.limbs(rise < 0.5
    ? [[-9, -7, 3, -9.6, 0, 2.6, S, -4, -0.14], [9, -7, 3.4, 10, 0, 2.8, S, -4, -0.14], [-7, -12, 7.4, 8, -12, 8.4, S], [-6, -7, 3.6, -6.4, 0, 3, S, 3], [11, -8, 4, 12, 0, 3.2, S, 3], [-10, -13, 6, hx, hy, 4.4, S, 3], [hx, hy, 4.6, hx - 6, hy + 2, 2.6, S, 4], [15, -13, 1.8, 17, -12, 1.4, S]]
    : [[3, -8, 9, 0, -22, 7.4, S], [-4, -3, 3.8, -11, -1, 3, S, 3], [8, -3, 3.8, 3, 0, 3, S, 4], [-4, -22, 3.4, -11 - 2 * wave, -16 - 15 * wave, 2.7, S, 5], [5, -22, 3.4, 9, -12, 2.8, S, 4], [0, -25, 5, hx + 3, hy, 5.6, S, 5], [hx, hy + 1, 4, hx - 4.6, hy + 2.6, 2.6, S, 8]], x, y, k);
  const cx = rise < 0.5 ? hx : hx + 3;
  for (const e of [-2.6, 3]) b.limbs([[cx + e, hy - 4.6, 1.7, cx + e, hy - 5.4, 1.4, S, rise < 0.5 ? 5 : 9]], x, y, k);
  const nx = rise < 0.5 ? hx - 8.2 : hx - 6.4, ny = rise < 0.5 ? hy + 1.4 : hy + 2;
  b.dot(x + nx * k, y + ny * k, 1.3 * k, R.dark, 0.1); b.dot(x + (nx + 5.4) * k, y + (ny - 3) * k, 0.8 * k, R.dark, 0.05);
}
function penguin(b, x, y, k, { flap = 0, lean = 0, scarf = WARM } = {}) {
  b.limbs([[-3, 0, 1.6, -5, 0.4, 1.3, R.gold, 1], [3, 0, 1.6, 1, 0.4, 1.3, R.gold, 1], [0, -7, 7, lean, -16, 5.6, R.dark], [-1.4, -7, 5.4, -1.4 + lean, -14, 4.2, R.white, 3], [lean, -21, 5, lean, -21.6, 4.8, R.dark, 3], [-2 + lean, -20.4, 2.8, -2 + lean, -20.4, 2.8, R.white, 7], [-4.6 + lean, -20.6, 1.2, -7.4 + lean, -19.8, 0.6, R.gold, 9], [5.6, -14, 1.9, 8.6 + 3 * flap, -7 - 8 * flap, 1.4, R.dark, 4, 0.06], [-5.6, -14, 1.9, -8.6 - 3 * flap, -7 - 8 * flap, 1.4, R.dark, 4, 0.06], [-3 + lean, -15.6, 1.8, 4 + lean, -15.6, 1.8, scarf, 8], [3.4 + lean, -15, 1.6, 5.4 + lean, -9.6, 1.3, scarf, 8]], x, y, k);
  b.dot(x + (-3 + lean) * k, y - 21.6 * k, 0.8 * k, R.dark, 0.02);
}
const tux = (x, y, k, scarf, n) => ({ name: `penguin-${n}`, kind: "penguins", id: 6, x, y, box: [14 * k, 38 * k, 14 * k, 3 * k], n: 6, play: { rest: [0, 0, 1, 0, 2, 0], fps: 2, enter: [3], loop: [4, 5], leave: [3], act: 9 }, draw: (b, i) => penguin(b, x, y - [0, 0, 0, 0, 6, 2][i] * k, k, { flap: [0, 0, 0, 0.5, 1, 0.1][i], lean: [0, -0.8, 0.8, 0, 0, 0][i], scarf }) });
/** A bobble hat for the cat, and for the dog. */
const hat = (b, x, y, r, ramp) => { b.fill(x - r, y - r * 1.5, x + r, y, (a, c) => { const u = (a - x) / r, t = (y - c) / (r * 1.1); return t < 0.3 ? (Math.abs(u) < 0.98 ? [R.white, 0.9 - 0.2 * u - (Math.abs(fract(a / 2.6) - 0.5) < 0.14 ? 0.16 : 0)] : null) : Math.hypot(u * 1.06, (t - 0.3) / 0.8) < 1 ? [ramp, 0.7 - 0.3 * u + (Math.abs(fract(t * 4) - 0.5) < 0.14 ? 0.2 : 0)] : null; }); b.dot(x + r * 0.1, y - r * 1.24, r * 0.3, R.white, 0.96); };
/* ---------- chairlifts ---------- */
/** From a hut in the valley to one near the top: a mast every so often, and the ropes between them. */
const LIFTS = [[[352, 430], [196, 212], 6], [[1268, 482], [1472, 268], 6]].map(([low, high, masts]) => {
  const ends = [low, high].map(([sx, sy]) => { let y = sy, z = -1; while (z < 0) z = V3.cast(sx, y++); return [((sx - V3.cx) * z) / V3.F, z]; }), feet = Array.from({ length: masts + 1 }, (_, i) => { const t = i / masts, X = mix(ends[0][0], ends[1][0], t), z = mix(ends[0][1], ends[1][1], t), [x, y] = V3.project(X, height(X, z), z), tall = clamp(74 * (V3.F / z), 13, 30); return { x, y, tall }; });
  const rope = [];
  for (let i = 0; i < masts; i++) { const a = feet[i], c = feet[i + 1]; for (let k = 0; k < 14; k++) { const t = k / 14; rope.push([mix(a.x, c.x, t), mix(a.y - a.tall, c.y - c.tall, t) + 5 * 4 * t * (1 - t)]); } }
  rope.push([feet[masts].x, feet[masts].y - feet[masts].tall]);
  return { feet, rope };
});
const lifts = (b) => { for (const { feet, rope } of LIFTS) {
  for (const o of [-5, 5]) for (let i = 0; i + 1 < rope.length; i++) for (let q = 0; q < 1; q += 0.1) { const x = mix(rope[i][0], rope[i + 1][0], q) + o, y = mix(rope[i][1], rope[i + 1][1], q); b.fill(x - 0.2, y - 0.2, x + 0.2, y + 0.2, () => [HIDE, 0.34]); }
  feet.forEach(({ x, y, tall }, i) => {
    b.fill(x - 0.7, y - tall, x + 0.7, y + 1, (a) => [HIDE, 0.44 - 0.2 * (a - x)]); b.fill(x - 6.4, y - tall - 0.8, x + 6.4, y - tall + 0.8, () => [WARM, 0.5]);
    if (i && i < feet.length - 1) return;
    b.fill(x - 11, y - 9, x + 11, y + 2, (a, c) => (Math.abs(a - x) < 3.4 && c > y - 6 ? [LAMP, 0.9] : [WARM, 0.5 - 0.02 * (a - x)])); b.poly([[x - 14, y - 8], [x, y - 17], [x + 14, y - 8]], SNOW, 0.95);
  });
} };
/** Two people on a bench in the air, their skis hanging down; or nobody. */
function chair(b, x, y, full) {
  b.fill(x - 0.5, y, x + 0.5, y + 6, () => [R.dark, 0.4]); b.fill(x - 4.6, y + 6, x + 4.6, y + 7, () => [R.dark, 0.4]); b.fill(x - 4.6, y + 11.6, x + 4.6, y + 13, () => [WARM, 0.36]); for (const o of [-4.6, 4]) b.fill(x + o, y + 6, x + o + 0.7, y + 13, () => [R.dark, 0.4]);
  if (full) [[-2.2, WARM, R.gold], [2, R.tileBlue, WARM]].forEach(([o, coat, hat]) => { b.fill(x + o - 1.5, y + 7.6, x + o + 1.5, y + 12, () => [coat, 0.6]); b.fill(x + o - 1, y + 5.2, x + o + 1, y + 7.4, (a, c) => [c < y + 6.4 ? hat : R.white, 0.75]); b.fill(x + o - 0.7, y + 12, x + o + 0.7, y + 15, () => [R.dark, 0.3]); b.fill(x + o - 2, y + 15, x + o + 1.6, y + 15.8, () => [R.dark, 0.2]); });
}
const chairs = LIFTS.flatMap(({ rope }, n) => [1, 0].flatMap((up) => {
  const fps = 4, secs = rope.length * 0.42, path = Array.from({ length: Math.round(secs * fps) }, (_, i) => { const p = (i / (secs * fps)) * (rope.length - 1), t = up ? p : rope.length - 1 - p, k = Math.min(rope.length - 2, Math.floor(t)), f = t - k; return [Math.round((mix(rope[k][0], rope[k + 1][0], f) + (up ? -5 : 5)) * 10) / 10, Math.round((mix(rope[k][1], rope[k + 1][1], f) + 17) * 10) / 10, 1]; }), many = Math.round(rope.reduce((l, q, i) => l + (i ? Math.hypot(q[0] - rope[i - 1][0], q[1] - rope[i - 1][1]) : 0), 0) / 34);
  return Array.from({ length: many }, (_, i) => ({ name: `chair-${n}-${up}-${i}`, far: true, x: 100, y: 100, box: [6, 0, 6, 17], n: 1, play: { rest: [0], fps: 1 }, route: { fps, gone: 0, from: Math.round((i / many) * path.length), path }, draw: (b) => chair(b, 100, 100, up && (i + n) % 5 !== 3) }));
}));
export const crew = [
  ...chairs,
  ...skiers,
  // three dolphins; whoever says hi to one gets all of them
  ...POD.map(([x, y, k], i) => ({ name: `dolphin-${i + 1}`, kind: "dolphins", id: 7, far: true, x, y, box: [146 * k, 62 * k, 146 * k, 26 * k], n: 4, play: { rest: i ? [0, 1, 2, 1, 0, 3] : [0, 0, 1, 2, 2, 1, 0, 3], fps: 2.2, enter: [1], loop: [2, 1, 0, 1], leave: [1], act: 5 }, draw: (b, f) => afloat(b, x, y, k, { bob: [0, 2.4, 4.4, 0][f], blink: f === 3 ? 1 : 0 }) })),
  { name: "bear", kind: "bears", id: 4, x: 926, y: 812, box: [52, 92, 44, 6], n: 7, play: { rest: [0, 0, 0, 1, 0, 0], fps: 2, enter: [2, 3], loop: [4, 5, 6, 5], leave: [3, 2], act: 6 }, draw: (b, i) => bear(b, 926, 812, 1.95, { rise: i > 2 ? 1 : 0, wave: [0, 0, 0, 0, 0.3, 1, 0.6][i], nod: i === 1 ? 2 : i === 2 ? -2 : 0 }) },
  { name: "cub", kind: "bears", id: 4, x: 858, y: 836, box: [28, 50, 26, 4], n: 7, play: { rest: [0, 0, 1, 0, 0, 0, 0], fps: 2, enter: [2, 3], loop: [6, 5, 4, 5], leave: [3, 2], act: 7 }, draw: (b, i) => bear(b, 858, 836, 1.06, { rise: i > 2 ? 1 : 0, wave: [0, 0, 0, 0, 0.3, 1, 0.6][i], nod: i === 1 ? 2 : 0 }) },
  tux(1006, 866, 1.7, WARM, 1), tux(966, 880, 1.35, PINE, 2), tux(1332, 872, 1.5, WARM, 3),
  dog((b, x, y) => { b.limbs([[8, 10, 4.6, -6, 13, 4.4, WARM, 9], [4, 13, 3.8, 10, 24, 3, WARM, 9]], x, y, 1); hat(b, x + 1, y - 6, 9.6, WARM); }), cat((b, x, y) => hat(b, x + 0.5, y - 6, 10, HIDE)),
];
