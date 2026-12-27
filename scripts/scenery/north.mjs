// The frozen north. Curtains of light over a wall of ice, a whale coming up through the sea,
// and a table on the snow outside an igloo.
import { FREE, R, clamp, mix, smooth, fract, hash1, hash3, noise3, fbm, ridged, bayer, pick, mixRgb, hex, dye, pulse, ground as land, shade, lights, cat, dog, limb, scales, overPalette as V, finer } from "./kit.mjs";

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
const LINE = 566; // the sea meets the ice here

/* ---------- light in the sky ---------- */
/** Hanging curtains: a bright hem, and rays that reach far up from it. */
function aurora(x, y, g) {
  for (const [hem, swing, tall, seed, low, high] of [[330, 74, 300, 3, L.green, L.teal], [236, 88, 260, 8, L.green, L.rose], [392, 50, 210, 14, L.teal, L.rose]]) {
    const fold = x + 46 * Math.sin(x * 0.0061 + seed * 2.1) + 22 * Math.sin(x * 0.017 + seed), y0 = hem + swing * Math.sin(x * 0.0042 + seed) + 0.4 * swing * Math.sin(x * 0.0113 + seed * 3), up = y0 - y;
    if (up < -7 || up > tall) continue;
    const rays = 0.34 + 0.9 * fbm(fold * 0.045, seed, 2, 3) + 0.5 * (noise3(fold * 0.21, seed, 5) - 0.5), t = up / tall, body = up < 0 ? 1 + up / 7 : Math.exp(-t * 2.5) * (1 - t) + 0.24 * Math.exp(-up / 12);
    if (body * rays * 1.25 > g * 0.95 + 0.04) return (t > 0.36 + 0.24 * g ? high : low).lo + ((Math.floor(fold * 0.05 + 10 * noise3(x * 0.012, seed, 9)) % 24) + 24) % 24;
  }
  return 0;
}
/** The glacier: cliffs of old ice, cracked from top to bottom. */
const cliff = (x) => LINE - 26 - 178 * smooth(690, 240, x) - 92 * smooth(860, 1180, x) + 58 * (ridged(x * 0.0066 + 1, 2, 4, 4) - 0.6) + 9 * (noise3(Math.floor(x / 13), 3, 3) - 0.5);
const peak = (x) => 470 - 190 * ridged(x * 0.0031 + 2.4, 6, 2, 5) + 70;
export function field(wx, wy, x, y) {
  const g = bayer(x, y);
  if (wy < LINE) {
    const top = cliff(wx);
    if (wy > top) {
      const run = wy - top, wall = Math.floor(wx / 13 + 0.6 * noise3(wx * 0.05, 1, 1)), tone = hash3(wall, 5, 5), crack = ridged(wx * 0.032 + tone, wy * 0.006, 7, 4 + finer()), low = smooth(LINE - 26, LINE, wy);
      if (run < 7 + 9 * noise3(wx * 0.08, 2, 2)) return [pick(SNOW, 0.92 - 0.02 * run, x, y), 0];
      return [pick(ICE, 0.76 + 0.24 * (tone - 0.5) - 0.0016 * run + (crack > 0.84 ? -0.34 : 0) + 0.18 * (noise3(wx * 0.03, wy * 0.09, 3) - 0.5) - 0.3 * low, x, y), 0];
    }
    const far = peak(wx);
    if (wy > far) { const side = ridged(wx * 0.021, wy * 0.017, 5, 5 + finer()), v = 0.46 + 0.85 * (side - 0.6) + 0.26 * smooth(60, 0, wy - far); return [pick(SNOW, mix(v, 0.6, 0.3), x, y), 0]; }
    const k = hash3(Math.floor(wx), Math.floor(wy), 5), veil = aurora(wx, wy, g), moon = Math.hypot(wx - 1290, wy - 128);
    if (moon < 42) { const m = fbm(wx * 0.05, wy * 0.05, 3, 4); return [pick(SNOW, 0.96 - 0.3 * smooth(0.5, 0.64, m) - 0.16 * smooth(20, 42, moon), x, y), 0]; }
    return [pick(SKY, clamp(0.02 + 0.86 * smooth(-90, 560, wy) + 0.26 * Math.exp(-(moon - 42) / 46)), x, y), veil || (k > 0.996 ? L.star.lo + Math.floor(k * 9999) % 8 : 0)];
  }
  // black water, carrying the light on its back
  const deep = wy - LINE, wave = noise3(wx * 0.012 + 0.3 * wy * 0.02, wy * (0.42 - 0.0007 * deep), 3), chop = noise3(wx * 0.05, wy * 0.6, 8), up = 2 * LINE - wy - 60 - 30 * (wave - 0.5), shimmer = wave > 0.5 ? aurora(wx + 26 * (wave - 0.5), up * 1 - 0 + 40, g * 1.5 + 0.12) : 0, path = Math.exp(-(((wx - 1290) / (22 + 0.4 * deep)) ** 2));
  const floe = scales(wx + 0.6 * wy, wy * 3.4, 150), ice = floe[1] > 0.68 && floe[0] < 0.55 && deep > 26;
  if (ice) return [pick(SNOW, 0.86 - 0.16 * floe[0] + 0.1 * (chop - 0.5), x, y), 0];
  if (floe[1] > 0.68 && floe[0] < 0.7 && deep > 26) return [pick(ICE, 0.5, x, y), 0];
  return [pick(SEA, clamp(0.5 - 0.0011 * deep + 0.3 * (wave - 0.5) + 0.24 * (chop - 0.5) + 0.5 * path * wave), x, y), shimmer || (path * wave > 0.4 && chop > 0.6 ? L.glint.lo + ((Math.floor(wx * 0.2) % 12) + 12) % 12 : 0)];
}

/* ---------- the whale ---------- */
export function behind(b) {
  // icebergs, each with its keel showing blue through the water
  for (const [x, w, h, s] of [[92, 88, 92, 3], [846, 58, 74, 7], [1010, 40, 42, 11]]) b.fill(x - w, LINE - h, x + w, LINE + 46, (a, c) => { const u = (a - x) / w, top = LINE + 14 - h * Math.max(0, 1 - Math.abs(u + 0.16 * Math.sin(s)) ** 1.3) * (0.62 + 0.6 * ridged(a * 0.03 + s, 1, 2, 3)); if (Math.abs(u) > 1 || c < top) return null; if (c > LINE + 18) return (1 - Math.abs(u)) * 34 > c - LINE - 18 ? [ICE, 0.3 - 0.006 * (c - LINE)] : null; const f = ridged(a * 0.024 + c * 0.012 + s, c * 0.03, 4, 3); return c - top < 6 ? [SNOW, 0.96] : [f > 0.66 ? SNOW : ICE, 0.8 - 0.3 * u - 0.004 * (c - top)]; });
  // up through the sea, higher than the cliffs
  const back = [[330, 742], [300, 470], [560, 262]], w = (t) => 22 + 92 * Math.sin(Math.PI * Math.min(1, 0.12 + 0.78 * t)) ** 0.9 * (t > 0.8 ? Math.sqrt(Math.max(0, 1 - ((t - 0.8) / 0.2) ** 2 * 0.94)) : 1);
  limb(b, [330, 520], [212, 560], [150, 470], (t) => 25 * (1 - t ** 3) + 5, (t, s) => [HIDE, 0.36 + 0.2 * s - 0.2 * t]);
  limb(b, ...back, w, (t, side, x, y) => {
    if (y > 728 + 6 * Math.sin(x * 0.07) + 8 * noise3(x * 0.05, 1, 1)) return null; // the rest of it is still under water
    const belly = side > 0.06 + 0.2 * (1 - t), groove = Math.abs(fract(side * 11) - 0.5) < 0.13 && t > 0.42, barnacle = hash3(Math.floor(x / 5), Math.floor(y / 5), 4) > 0.985 - 0.02 * smooth(0.8, 1, t) && Math.hypot(fract(x / 5) - 0.5, fract(y / 5) - 0.5) < 0.4, wet = noise3(x * 0.03, y * 0.05, 5) - 0.5;
    if (belly) return [R.white, (groove ? 0.46 : 0.84) - 0.4 * (side - 0.2) + 0.14 * wet];
    if (barnacle) return [R.white, 0.8];
    return [HIDE, 0.56 + 0.5 * Math.max(0, -side - 0.3) * (side > -0.8 ? 1 : 0.4) - 0.3 * (side + 0.4) + 0.2 * wet + (Math.abs(side + 0.62) < 0.05 && noise3(x * 0.06, y * 0.06, 2) > 0.45 ? 0.3 : 0)];
  });
  // its mouth, its eye, and the long white wing
  limb(b, [578, 304], [500, 322], [430, 402], (t) => 1.2 + 1.8 * t, () => [HIDE, 0.04]);
  b.disc(436, 414, 8, 6.4, () => [HIDE, 0.05]); b.disc(434, 412, 2.4, 2.2, () => [R.white, 1]); limb(b, [420, 402], [434, 396], [450, 404], () => 1.8, () => [HIDE, 0.8]);
  limb(b, [404, 500], [560, 520], [668, 392], (t) => (30 - 6 * t) * Math.sin(Math.PI * (0.24 + 0.72 * t)) + 3, (t, s, x) => [s < -0.1 ? HIDE : R.white, (s < -0.1 ? 0.5 : 0.8) - 0.24 * s + (s < -0.78 && Math.abs(fract(t * 9) - 0.5) < 0.2 ? 0.3 : 0) + 0 * x]);
  // the sea it brought up with it
  for (let i = 0; i < 1500; i++) {
    const a = -Math.PI * (0.04 + 0.92 * hash1(i + 10)), q = hash1(i + 2010) ** 0.7, side = Math.cos(a), x = 336 + side * (110 + 250 * q), y = 700 - 40 * hash1(i + 4010) + Math.sin(a) * 300 * q * (0.35 + 0.65 * Math.abs(side)) + 160 * q * q, r = (0.7 + 3.4 * hash1(i + 6010) ** 3) * (1.2 - 0.5 * q);
    if (Math.abs(x - 330) < 70 && y < 640) continue;
    b.disc(x, y, r, r, (u, v) => [R.white, 0.96 - 0.2 * (u + v)]);
  }
  b.glaze(40, 470, 660, 800, (x, y, X, Y) => { const u = (x - 338) / 300, base = 724 - 168 * Math.exp(-(((Math.abs(u) - 0.42) / 0.2) ** 2)) * (0.45 + 0.95 * fbm(x * 0.03, 4, 7, 4)), fall = fbm(x * 0.045, y * 0.02, 4, 4); return Math.abs(u) < 1 && y > base && y < 752 + 20 * (1 - u * u) && fall * 1.5 * (1 - Math.abs(u) * 0.5) > bayer(X, Y) + 0.12 ? L.spray.lo + ((Math.floor(-y * 0.16 + fall * 14) % 12) + 12) % 12 : null; });
  for (let k = 0; k < 5; k++) b.glaze(-60, 690, 760, 860, (x, y, X, Y) => { const q = Math.hypot((x - 338) / (270 + k * 66), (y - 742) / (34 + k * 15)); return Math.abs(q - 1) < 0.045 - k * 0.005 && noise3(x * 0.04, y * 0.1, k) > 0.34 + k * 0.05 && bayer(X, Y) < 0.9 - k * 0.12 ? L.spray.lo + ((Math.floor(Math.atan2(y - 742, x - 338) * 14 + 60) % 12) + 12) % 12 : null; });
}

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
export const crew = [
  { name: "bear", kind: "bears", id: 4, x: 926, y: 812, box: [52, 92, 44, 6], n: 7, play: { rest: [0, 0, 0, 1, 0, 0], fps: 2, enter: [2, 3], loop: [4, 5, 6, 5], leave: [3, 2], act: 6 }, draw: (b, i) => bear(b, 926, 812, 1.95, { rise: i > 2 ? 1 : 0, wave: [0, 0, 0, 0, 0.3, 1, 0.6][i], nod: i === 1 ? 2 : i === 2 ? -2 : 0 }) },
  { name: "cub", kind: "bears", id: 4, x: 858, y: 836, box: [28, 50, 26, 4], n: 7, play: { rest: [0, 0, 1, 0, 0, 0, 0], fps: 2, enter: [2, 3], loop: [6, 5, 4, 5], leave: [3, 2], act: 7 }, draw: (b, i) => bear(b, 858, 836, 1.06, { rise: i > 2 ? 1 : 0, wave: [0, 0, 0, 0, 0.3, 1, 0.6][i], nod: i === 1 ? 2 : 0 }) },
  tux(1006, 866, 1.7, WARM, 1), tux(966, 880, 1.35, PINE, 2), tux(1332, 872, 1.5, WARM, 3),
  dog((b, x, y) => { b.limbs([[8, 10, 4.6, -6, 13, 4.4, WARM, 9], [4, 13, 3.8, 10, 24, 3, WARM, 9]], x, y, 1); hat(b, x + 1, y - 6, 9.6, WARM); }), cat((b, x, y) => hat(b, x + 0.5, y - 6, 10, HIDE)),
];
