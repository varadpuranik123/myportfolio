// The ocean floor. A turtle the size of a mountain swims past with a city on its back,
// and the table stands under a dome of glass.
import { FREE, R, W, clamp, smooth, fract, hash1, hash3, noise3, fbm, ridged, bayer, pick, mixRgb, hex, dye, pulse, ground as land, shade, lights, helmet, cat, dog, limb, scales, overPalette as V, finer } from "./kit.mjs";

/* ---------- colours ---------- */
const TINT = { dawn: ["#e0a8a8", 0.16], day: ["#58d4d4", 0.12], dusk: ["#c058a0", 0.24], night: ["#0c3078", 0.52] };
/** Everything down here is seen through water. */
const wet = (k = 1) => (c, time) => mixRgb(c, hex(TINT[time][0]), TINT[time][1] * k);
const SEA = dye(FREE.air, {
  dawn: ["#12163c", "#34407c", "#7c74a4", "#e0a0a0", "#ffd8b8", "#fff8e8"], day: ["#04284c", "#0a5484", "#1690b0", "#48ccd0", "#a4f0e4", "#f4fff8"],
  dusk: ["#180c38", "#48246c", "#983c84", "#ec7080", "#ffc090", "#fff0d0"], night: ["#020a20", "#06204c", "#0c4078", "#1c709c", "#54b0c0", "#c4f4ec"],
}, (c) => c);
const SAND = dye(FREE.stone, ["#34506c", "#7c9ca0", "#d4d8b8", "#fcf0d0", "#ffffff"], wet(0.55));
const PINK = dye(FREE.a, ["#5c1444", "#c8386c", "#ff7888", "#ffc4b0", "#fff2e4"], wet(0.8));
const PLUM = dye(FREE.b, ["#30206c", "#7c4cb0", "#cc94e8", "#f8dcff"], wet(0.8));
const MINT = dye(FREE.c, ["#0c4854", "#1c9c88", "#80e4ac", "#ecffd4"], wet(0.8));
const FISH = dye(FREE.d, ["#a43414", "#ff8428", "#ffd078", "#fff8e8"], wet(0.6));
const SHELL = dye(FREE.e, ["#122c34", "#2c6458", "#6c9c68", "#c8cc88", "#fff4c8"], wet());
const GLOW = dye(FREE.glow, ["#0c4058", "#28c8dc", "#a8fff0", "#fff4b0"], null);
const L = {
  ray: V.ramp(20, (time, _, i) => [...hex({ dawn: "#ffe0c8", day: "#e8fff8", dusk: "#ffc8a0", night: "#88d8f0" }[time]), 0.05 + 0.2 * pulse(i, 20, 1.6)], 1.3),
  glint: V.ramp(12, (_, __, i) => [255, 255, 255, 0.6 * pulse(i, 12, 3)], 4),
  lamp: V.ramp(8, (time, _, i) => [255, 240, 170, { dawn: 0.7, day: 0.35, dusk: 0.9, night: 1 }[time] * [1, 0.9, 0.8, 0.95, 1, 0.85, 0.95, 0.9][i]], 1.6),
  bio: V.ramp(12, (time, _, i) => [120, 255, 236, { dawn: 0.4, day: 0.15, dusk: 0.6, night: 0.95 }[time] * (0.35 + 0.65 * pulse(i, 12, 1.4))], 2),
  glass: V.ramp(12, (_, __, i) => [255, 255, 255, 0.34 + 0.3 * pulse(i, 12, 3)], 1.4),
};
const LIGHT = [600, -210];

/* ---------- the water, and the city far away in it ---------- */
/** A skyline of coral towers: how high it reaches here, and how lit it is. */
function towers(x, base, tall, step, seed) {
  let top = base, lit = 0, k = Math.floor(x / step);
  for (let i = k - 2; i <= k + 2; i++) {
    const cx = (i + 0.5 + 0.5 * (hash3(i, seed, 1) - 0.5)) * step, w = step * (0.3 + 0.5 * hash3(i, seed, 2)), h = tall * (0.25 + 0.75 * hash3(i, seed, 3) ** 1.5), u = (x - cx) / w;
    if (Math.abs(u) > 1) continue;
    const y = base - h * Math.pow(1 - Math.abs(u) ** (1.6 + 2 * hash3(i, seed, 4)), 0.55) - 5 * Math.sin(u * 9 + i);
    if (y < top) { top = y; lit = 0.5 - 0.5 * u; }
  }
  return [top, lit];
}
export function field(wx, wy, x, y) {
  const g = bayer(x, y), dx = wx - LIGHT[0], dy = wy - LIGHT[1], far = Math.hypot(dx * 0.8, dy), ang = Math.atan2(dx, dy);
  let v = 1.1 - far / 1080 + 0.05 * (fbm(wx * 0.006, wy * 0.012, 3, 4) - 0.5);
  // shafts of sun, wider the deeper they go
  const shaft = Math.max(0, fbm(ang * 13 + 4, 1, 2, 3) - 0.44) * 3.2 * smooth(1000, 120, far);
  v += 0.16 * shaft;
  // the surface, seen from below
  if (wy < 86) { const w = ridged(wx * 0.011 + 3, wy * 0.05 + 0.2, 4, 4); if (w > 0.8) v += (w - 0.8) * 3.4 * smooth(86, 0, wy); }
  // three rows of coral towers, paler with distance
  for (const [base, tall, step, seed, pale] of [[610, 330, 74, 5, 0.05], [700, 290, 112, 9, 0.11], [820, 260, 160, 14, 0.17]]) {
    const [top, lit] = towers(wx, base + 20 * Math.sin(wx * 0.006 + seed), tall, step, seed);
    if (wy > top) {
      const depth = wy - top, bumps = fbm(wx * 0.05 + seed, wy * 0.05, seed, 3 + finer()) - 0.5, rim = smooth(6, 0, depth), here = v - pale - 0.09 * bumps + 0.1 * (lit - 0.5) + 0.08 * rim;
      const cu = fract(wx / (step * 0.11)), cv = fract(wy / (step * 0.16)), k = hash3(Math.floor(wx / (step * 0.11)), Math.floor(wy / (step * 0.16)), seed), lamp = depth > 12 && depth < tall * 0.8 && k > 0.9 && Math.hypot((cu - 0.5) * 1.1, cv - 0.5) < 0.2;
      v = here;
      if (lamp && pale > 0.06) return [pick(GLOW, 0.5 + 0.4 * lit, x, y), k > 0.9 ? L.lamp.lo + Math.floor(k * 80) % 8 : 0];
    }
  }
  return [pick(SEA, clamp(v, 0, 1), x, y), shaft > 0.2 + 0.7 * g ? L.ray.lo + ((Math.floor(ang * 40 + 60) % 20) + 20) % 20 : 0];
}

/* ---------- the turtle and its city ---------- */
const T = [430, 372]; // the middle of the shell
const dome = (x) => { const u = (x - T[0]) / 372; return Math.abs(u) > 1 ? 1e9 : T[1] - 176 * Math.pow(1 - u * u, 0.62); };
function house(b, x, y, w, h, kind, i) {
  const ramp = [PINK, PLUM, MINT, R.white][kind], top = y - h;
  b.fill(x - w * 1.3, top - w * 1.5, x + w * 1.3, y + 6, (a, c) => {
    const u = (a - x) / w, t = (c - top) / h;
    if (c < top) { const q = Math.hypot(u * 0.94, (top - c) / (w * (kind === 1 ? 1.4 : 0.95))); return q < 1 ? [kind === 3 ? PINK : R.white, 0.86 - 0.34 * u - 0.2 * q] : null; }
    const flare = 1 + 0.18 * Math.sin(t * 7 + i) * (kind === 2 ? 1 : 0.3) + (t < 0.05 ? 0.22 : 0);
    if (Math.abs(u) > flare) return null;
    const row = fract(t * h / 9), col = fract((u + 1) * w / 5.4), lit = hash3(Math.floor(t * h / 9), Math.floor((u + 1) * w / 5.4), i) > 0.34;
    if (t > 0.08 && row > 0.3 && row < 0.78 && col > 0.28 && col < 0.74 && Math.abs(u) < 0.86) return [GLOW, lit ? 0.95 : 0.1];
    return [ramp, 0.66 - 0.36 * u + 0.12 * (noise3(a * 0.3, c * 0.3, i) - 0.5)];
  });
}
export function behind(b) {
  // skin: big plates along the leading edge, small scales behind it
  const skin = (tone, size = 17) => (t, side, x, y) => { const [e, id] = scales(x + 0.3 * y, y, size), lead = smooth(0.35, 0.8, -side); return [SHELL, tone + 0.3 * (id - 0.5) + 0.2 * (1 - Math.abs(side)) - 0.2 * side - (e > 0.72 ? -0.26 : 0) + 0.12 * lead - 0.12 * t]; };
  const paddle = (w) => (t) => w * (0.62 + 0.75 * Math.sin(Math.PI * Math.min(1, 0.16 + t * 0.74))) * (1 - t ** 5) + 2;
  // far flippers and the tail
  limb(b, [640, 420], [820, 470], [880, 690], paddle(36), skin(0.24)); limb(b, [210, 410], [110, 470], [20, 560], paddle(26), skin(0.24)); limb(b, [90, 400], [30, 408], [-30, 430], (t) => 22 * (1 - t) + 3, skin(0.34));
  // neck and head, turned towards the table
  limb(b, [700, 420], [800, 420], [890, 360], (t) => 74 - 24 * t, (t, side, x, y) => { const [e, id] = scales(x, y, 20), fold = Math.abs(fract(t * 7) - 0.5) < 0.05 ? -0.16 : 0; return [SHELL, 0.56 - 0.3 * side + 0.26 * (id - 0.5) + (e > 0.74 ? 0.2 : 0) + fold]; });
  const [hx, hy] = [918, 350], head = (x, y) => { const u = (x - hx) / 92, v = (y - hy) / 62, q = u > 0 ? Math.hypot(u, v * (1 + 0.5 * u) + 0.1 * u) : Math.hypot(u, v); return q; };
  b.fill(hx - 100, hy - 74, hx + 104, hy + 74, (x, y) => {
    const q = head(x, y), u = (x - hx) / 92, v = (y - hy) / 62;
    if (q > 1) return null;
    const [e, id] = scales(x * 1.1, y, 25), beak = u > 0.6, mouth = Math.abs(v - 0.42 + 0.3 * (u - 0.2) ** 2) < 0.022 && u > 0.12;
    if (mouth) return [SHELL, 0.04];
    return [SHELL, 0.7 - 0.3 * v - 0.1 * u + (beak ? 0.06 : 0.24 * (id - 0.5) + (e > 0.76 ? 0.2 : 0)) - 0.3 * smooth(0.86, 1, q)];
  });
  const [ex, ey] = [hx + 26, hy - 10];
  b.disc(ex, ey, 20, 17, () => [SHELL, 0.16]); b.disc(ex, ey + 1, 16, 13, (u, v) => [R.dark, u * u + v * v > 0.7 ? 0.45 : 0.06]); b.disc(ex - 5, ey - 4, 4.6, 4, () => [R.white, 1]); b.disc(ex + 6, ey + 5, 2, 1.8, () => [R.white, 0.8]);
  b.fill(ex - 22, ey - 20, ex + 22, ey - 8, (x, y) => (Math.abs(y - (ey - 13 + ((x - ex) / 22) ** 2 * 8)) < 2.4 ? [SHELL, 0.5] : null));
  // the belly, then the great shell
  b.disc(T[0], T[1] + 26, 366, 84, (u, v, x, y) => (v > -0.5 ? [SHELL, 0.62 - 0.36 * v - 0.12 * u + 0.12 * (noise3(x * 0.05, y * 0.12, 5) - 0.5) - (Math.abs(fract(x / 74 + 0.2) - 0.5) < 0.02 ? 0.2 : 0)] : null));
  b.fill(T[0] - 380, T[1] - 190, T[0] + 380, T[1] + 40, (x, y) => {
    const u = (x - T[0]) / 372, top = dome(x), low = T[1] + 26 * Math.sqrt(Math.max(0, 1 - u * u));
    if (Math.abs(u) > 1 || y < top || y > low) return null;
    const v = (y - top) / (low - top), bend = u * (1 + 0.24 * v), a = bend * 5.2, row = v * 2.5, off = Math.floor(row) & 1 ? 0.5 : 0, cu = fract(a + off) - 0.5, cv = fract(row) - 0.5, edge = Math.min(0.5 - Math.abs(cu), (0.5 - Math.abs(cv)) * 0.7), rings = Math.sin(edge * 74) * 0.035, light = 0.72 - 0.34 * u - 0.36 * v + (edge < 0.035 ? -0.24 : 0) + rings + 0.2 * (fbm(x * 0.03, y * 0.03, 4, 3 + finer()) - 0.5);
    return v > 0.93 ? [SHELL, 0.86 - 0.3 * u] : [SHELL, light];
  });
  // the city: gardens first, then towers, low ones in front
  for (let i = 0; i < 70; i++) { const x = T[0] - 330 + 660 * hash1(i + 11), y = dome(x) + 6 + 16 * hash1(i + 91); b.crown(x, y - 5, 9 + 12 * hash1(i + 31), 7 + 7 * hash1(i + 51), [MINT, PINK, PLUM][i % 3], i + 900, { size: 2, tone: 0.5, density: 1.4 }); }
  const homes = Array.from({ length: 46 }, (_, i) => { const x = T[0] - 300 + 600 * hash1(i + 300), mid = 1 - Math.abs(x - T[0]) / 330; return { i, x, y: dome(x) + 8 + 26 * hash1(i + 340), w: 6 + 8 * hash1(i + 380), h: 22 + 112 * mid * hash1(i + 420) ** 1.4 }; }).sort((p, q) => p.y - q.y);
  for (const { i, x, y, w, h } of homes) house(b, x, y, w, h, i % 4, i);
  house(b, T[0] - 14, dome(T[0]) + 20, 21, 172, 3, 77);
  b.fill(T[0] - 15, dome(T[0]) - 226, T[0] - 12, dome(T[0]) - 170, () => [R.gold, 0.7]);
  // near flippers, sweeping down in front of everything
  limb(b, [640, 436], [790, 520], [812, 792], paddle(56), skin(0.5, 21)); limb(b, [230, 430], [160, 520], [66, 640], paddle(38), skin(0.48, 18));
  // plankton lights up along its side
  b.glaze(T[0] - 380, T[1] - 120, T[0] + 560, T[1] + 440, (x, y) => { const n = hash3(Math.floor(x / 3), Math.floor(y / 3), 8), q = Math.hypot(fract(x / 3) - 0.5, fract(y / 3) - 0.5); return n > 0.9955 && q < 0.42 ? L.bio.lo + Math.floor(n * 9999) % 12 : null; });
  // a shoal turning in the light
  for (let i = 0; i < 230; i++) { const a = hash1(i + 700) * 6.283, q = Math.sqrt(hash1(i + 1000)), x = 1130 + Math.cos(a) * q * 230 + 40 * Math.sin(q * 5), y = 196 + Math.sin(a) * q * 74 + (x - 1130) * 0.14, r = 3 + 3.4 * hash1(i + 1300); b.fill(x - r * 1.8, y - r, x + r * 1.6, y + r, (u, v) => { const p = (u - x) / r, w = (v - y) / r; return Math.hypot(p / 1.25, w * 2) < 1 ? [FISH, 0.72 - 0.4 * w] : p > 0.9 && p < 1.6 && Math.abs(w) < (p - 0.8) * 0.6 ? [FISH, 0.5] : null; }); }
}

/* ---------- the sea bed ---------- */
const front = (x) => 930 - 228 * smooth(520, 1120, x) + 7 * Math.sin(x * 0.012) + 4 * noise3(x * 0.03, 5, 5);
/** A branching coral; every fork is thinner. */
function coral(b, x, y, len, a, r, ramp, seed, depth) {
  const x1 = x + Math.cos(a) * len, y1 = y + Math.sin(a) * len;
  b.limbs([[0, 0, r, x1 - x, y1 - y, r * 0.74, ramp, 0, 0.1]], x, y, 1);
  if (!depth) { b.dot(x1, y1, r * 1.15, ramp, 0.98); return; }
  const n = depth > 3 ? 3 : 2 + (hash1(seed) > 0.6 ? 1 : 0);
  for (let i = 0; i < n; i++) coral(b, x1, y1, len * (0.72 + 0.16 * hash1(seed + i)), a + (i - (n - 1) / 2) * (0.62 + 0.2 * hash1(seed + i + 5)) + 0.1 * (hash1(seed + i + 9) - 0.5), r * 0.72, ramp, seed * 3 + i + 1, depth - 1);
}
export function ground(b) {
  // the valley beyond the crest, with its own gardens
  b.fill(0, 744, 1000, 912, (x, y, X, Y) => { const edge = 806 + 30 * Math.sin(x * 0.007 + 1) + 14 * noise3(x * 0.02, 3, 3); return y < edge ? null : [SAND, 0.44 + 0.22 * (fbm(x * 0.02, y * 0.07, 4, 4) - 0.5) + 0.1 * smooth(30, 0, y - edge) + 0.04 * (hash3(X, Y, 2) - 0.5)]; });
  for (let i = 0; i < 54; i++) { const x = -20 + 860 * hash1(i + 60), y = 836 + 70 * hash1(i + 160) ** 0.8, ramp = [PINK, PLUM, MINT, FISH][i % 4], r = 16 + 24 * hash1(i + 260); if (i % 3 === 0) coral(b, x, y, r * 0.8, -1.57 + 0.3 * (hash1(i) - 0.5), r * 0.2, ramp, i + 40, 3); else b.crown(x, y - r * 0.5, r, r * 0.72, ramp, i + 500, { size: 3, tone: 0.56, density: 1.5 }); }
  land(b, front, (x, y, run, X, Y) => {
    // ripples left by the tide, and light that has come all the way down
    const wave = Math.sin((y - 700) * (0.9 - run * 0.0024) + 5 * fbm(x * 0.012, y * 0.03, 3, 3) + x * 0.02), net = ridged(x * 0.021, y * 0.062, 7, 3 + finer());
    return [SAND, 0.66 + 0.2 * smooth(40, 0, run) + 0.05 * wave + 0.26 * (fbm(x * 0.03, y * 0.09, 6, 4) - 0.5) + (net > 0.86 ? 0.18 : 0) - 0.0009 * run + 0.04 * (hash3(X, Y, 2) - 0.5)];
  });
  shade(b, front, SAND, 0.42);
  // shells, stars and small growth
  for (let i = 0; i < 150; i++) {
    const x = 640 + 896 * hash1(i + 20), y = front(x) + 8 + 190 * hash1(i + 420) ** 1.3, k = i % 6, r = 2 + 3 * hash1(i + 820);
    if (Math.hypot((x - 1172) / 150, (y - 790) / 60) < 1) continue;
    if (k === 0) b.disc(x, y, r * 1.6, r * 1.6, (u, v) => { const a = Math.atan2(v, u), q = Math.hypot(u, v); return q < 0.42 + 0.5 * Math.cos(a * 5 + i) ** 2 ? [FISH, 0.8 - 0.4 * q] : null; });
    else if (k === 1) b.disc(x, y, r * 1.3, r, (u, v) => (v < 0.4 ? [R.white, 0.9 - 0.2 * Math.abs(Math.sin(u * 8)) - 0.2 * v] : null));
    else if (k === 2) for (let j = 0; j < 5; j++) b.branch(x + j * 2.4 - 5, y, 0.9, x + j * 3.4 - 7, y - 10 - 9 * hash1(i + j), 0.4, MINT, i + j);
    else b.dot(x, y, r * 0.5, SAND, 0.95);
  }
}
export function landmark(b) {
  // a coral as big as a tree, and its smaller neighbours
  coral(b, 1440, 806, 92, -1.6, 27, PINK, 7, 5);
  coral(b, 1510, 830, 46, -1.3, 13, PLUM, 23, 4); coral(b, 1366, 822, 30, -1.8, 8, MINT, 31, 3);
  for (const [x, y, r, ramp] of [[1480, 842, 26, MINT], [1404, 846, 18, FISH], [1330, 852, 13, PLUM], [980, 866, 15, PINK]]) b.crown(x, y, r, r * 0.7, ramp, x, { size: 3, tone: 0.6, density: 1.6 });
  lights(b, [[996, 612], [1100, 620], [1240, 598], [1352, 560]], 18);
  b.limbs([[0, 0, 3, 0, -190, 2, R.silver]], 996, 802, 1);
}
/** The dome, over everything near the table. */
const DOME = [1180, 806, 236, 262];
export function above(b) {
  const [cx, cy, rx, ry] = DOME;
  b.glaze(cx - rx - 4, cy - ry - 4, cx + rx + 4, cy + 8, (x, y, X, Y) => {
    const u = (x - cx) / rx, v = (y - cy) / ry, q = Math.hypot(u, v), g = bayer(X, Y);
    if (v > 0.02) return null;
    if (q > 0.985 && q < 1.006) return L.glass.lo + (Math.floor(Math.atan2(v, u) * 12 + 60) % 12);
    if (q > 1) return null;
    const rib = [-0.55, 0, 0.55].some((m) => Math.abs(u - m * Math.sqrt(Math.max(0, 1 - v * v))) < 0.0035) || Math.abs(v + 0.52) < 0.003, shine = u < -0.34 && u > -0.74 && q > 0.9 && q < 0.93 && v < -0.36, haze = smooth(0.86, 1, q) * 0.3;
    return rib ? L.glass.lo + 6 : shine ? L.glass.lo + 1 : haze > g ? L.glass.lo + 5 : null;
  });
  b.fill(cx - rx - 8, cy - 6, cx + rx + 8, cy + 16, (x, y) => { const u = (x - cx) / (rx + 6), e = Math.abs(y - cy - 4); return Math.abs(u) < 1 && Math.abs(u) > 0.97 && e < 8 ? [R.silver, 0.6 - 0.3 * u] : null; });
}

/* ---------- who lives here ---------- */
function seahorse(b, x, y, k, { flip = 1, bob = 0, curl = 0 } = {}, ramp = FISH) {
  const f = flip, o = { flip: f };
  b.limbs([
    [0, -26, 4.6, 2, -14, 6.4, ramp], [2, -14, 6.4, 3, -4, 5, ramp], [3, -4, 4.8, 0, 6, 3, ramp], [0, 6, 3, -5 + curl, 13, 2.2, ramp], [-5 + curl, 13, 2.2, -10 + curl, 11, 1.7, ramp], [-10 + curl, 11, 1.7, -9 + curl, 7, 1.3, ramp],
    [0, -26, 4.4, -4, -33, 4.6, ramp, 1], [-4, -33, 4.4, -13, -30, 1.8, ramp, 2], [-3, -38, 1.6, -2, -42, 1, ramp, 1], [0, -36, 1.6, 3, -39, 0.8, ramp, 1], [7, -16, 1.4, 14, -17 + bob, 3.4, PLUM, -2, 0.1], [7, -12, 1.4, 13, -10 + bob, 2.4, PLUM, -2, 0.1],
  ], x, y, k, o);
  b.dot(x - f * 5 * k, y - 34 * k, 1.15 * k, R.dark, 0.05); b.dot(x - f * 5.4 * k, y - 34.4 * k, 0.4 * k, R.white, 1);
  for (let i = 0; i < 6; i++) b.fill(x - 4 * k, y + (-20 + i * 4) * k, x + 6 * k, y + (-19.3 + i * 4) * k, (a) => (Math.abs((a - x) / k - f * 1.4) < 4.4 - Math.abs(i - 2) * 0.5 ? [ramp, 0.34] : null));
}
function crab(b, x, y, k, { snap = 0, step = 0 } = {}) {
  const legs = [];
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { const a = 9 + i * 3.6, l = step ? (i % 2 ? 1.4 : -1.4) * s : 0; legs.push([s * 6, -5, 1.1, s * a, -7 + i, 1, PINK, -1], [s * a, -7 + i, 1, s * (a + 2.4) + l, 0, 0.7, PINK, -1]); }
  b.limbs([...legs, [-5, -6, 5, 5, -6, 5, PINK, 2], [-8, -9, 1.4, -13, -14 - 3 * snap, 1.3, PINK, 2], [8, -9, 1.4, 13, -14 - 3 * snap, 1.3, PINK, 2], [-14, -17 - 4 * snap, 3.4, -12 - snap, -21 - 4 * snap, 1.5, PINK, 3], [-14, -17 - 4 * snap, 3.2, -17 + snap, -20 - 4 * snap, 1.2, PINK, 3], [14, -17 - 4 * snap, 3.4, 12 + snap, -21 - 4 * snap, 1.5, PINK, 3], [14, -17 - 4 * snap, 3.2, 17 - snap, -20 - 4 * snap, 1.2, PINK, 3], [-2.6, -10, 0.7, -2.8, -14, 0.7, PINK, 3], [2.6, -10, 0.7, 2.8, -14, 0.7, PINK, 3]], x, y, k);
  for (const s of [-1, 1]) { b.dot(x + s * 2.8 * k, y - 15 * k, 1.7 * k, R.white, 1); b.dot(x + s * 2.6 * k, y - 15 * k, 0.8 * k, R.dark, 0); }
}
function clown(b, x, y, k, { flip = 1, tail = 0 } = {}) {
  b.limbs([[-5, 0, 5, 3, 0, 4.4, FISH], [3, 0, 3.6, 9, 0, 1.8, FISH], [9, 0, 1.6, 14, -3 + tail, 2.6, FISH, 0, 0.1], [9, 0, 1.6, 14, 3 + tail, 2.6, FISH, 0, 0.1], [-1, -5, 1.6, 4, -6, 1.2, FISH, 0], [0, 2, 1.4, 4, 5 - tail, 1.8, FISH, 3, 0.12]], x, y, k, { flip });
  for (const m of [-3.4, 4]) b.fill(x - 8 * k, y - 5 * k, x + 8 * k, y + 5 * k, (a, c) => { const u = ((a - x) * flip) / k, v = (c - y) / k; return Math.abs(u - m - 0.12 * v * v * 0.4) < 0.95 && Math.abs(v) < 4.7 - Math.abs(m) * 0.22 ? [R.white, 0.96 - 0.05 * v] : null; });
  b.dot(x - flip * 7 * k, y - 1.2 * k, 1.1 * k, R.dark, 0.04); b.dot(x - flip * 7.4 * k, y - 1.6 * k, 0.4 * k, R.white, 1);
}
const sea = (x, y, k, flip, ramp, n) => ({ name: `seahorse-${n}`, kind: "seahorses", id: 4, x, y, box: [26 * k, 46 * k, 26 * k, 18 * k], n: 5, play: { rest: [0, 0, 1, 1], fps: 2.4, enter: [2], loop: [3, 4], leave: [2], act: 8 }, draw: (b, i) => seahorse(b, x, y - [0, 2, 5, 12, 9][i], k, { flip, bob: [-1, 1, 3, -3, 3][i], curl: [0, 1, 2, -3, 3][i] }, ramp) });
const nemo = (x, y, k, flip, n) => ({ name: `fish-${n}`, kind: "fish", id: 6, x, y, box: [18 * k, 11 * k, 18 * k, 11 * k], n: 4, play: { rest: [0, 1], fps: 4, enter: [2], loop: [3, 2], leave: [2], act: 14 }, drift: { x: 22, y: 7, secs: 13 + n * 3 }, draw: (b, i) => clown(b, x, y, k, { flip, tail: [-1.2, 1.2, -3, 3][i] }) });
export const crew = [
  sea(930, 806, 1.9, -1, FISH, 1), sea(866, 816, 1.45, 1, PLUM, 2),
  { name: "crab", id: 7, x: 962, y: 872, box: [46, 58, 46, 6], n: 5, play: { rest: [0, 0, 0, 1, 0, 0], enter: [2], loop: [3, 4], leave: [2], act: 6 }, draw: (b, i) => crab(b, 962, 872, 2, { snap: [0, 0, 0.5, 1, 0.2][i], step: i % 2 }) },
  nemo(760, 730, 2.1, 1, 1), nemo(824, 690, 1.6, 1, 2), nemo(700, 776, 1.5, -1, 3),
  dog((b, x, y) => helmet(b, x, y, 17.5), [2, 8, 14, 14, 8, 2]), cat(),
  // a ray glides across, high up
  { name: "ray", far: true, x: 110, y: 120, box: [108, 60, 120, 56], n: 4, play: { rest: [0, 1, 2, 3], fps: 3 }, cross: { from: W, to: 0, secs: 66, wait: 5 }, draw(b, i) { const f = [0, 12, 0, -12][i]; b.limbs([[-34, 0, 12, 30, 2, 9, SHELL, 3, 0], [-20, 0, 12, -4, -34 + f, 4, SHELL, 0, -0.08], [10, 0, 10, -4, -34 + f, 4, SHELL, 0, -0.08], [-20, 2, 12, -2, 34 - f, 4, SHELL, 1, 0.06], [10, 2, 10, -2, 34 - f, 4, SHELL, 1, 0.06], [30, 2, 5, 60, 6, 2, SHELL], [60, 6, 2, 108, 2 + f * 0.4, 0.9, SHELL], [-44, -4, 3, -52, -7, 1.6, SHELL, 4], [-44, 5, 3, -52, 9, 1.6, SHELL, 4]], 110, 120, 1); for (const v of [-5, 6]) b.dot(76, 120 + v, 2, R.dark, 0.05); } },
];
