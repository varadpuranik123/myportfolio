// Three Earths falling into each other, seen from a small moon.
import { clamp, mix, smooth, fract, hash1, hash3, noise3, fbm, ridged, bayer, gradient, pick, norm, dot } from "./lib.mjs";
import { land } from "./atlas.mjs";
import { view } from "./land.mjs";
import { R, O, basePalette, overPalette } from "./world.mjs";
import { WIDE, CENTRE, TABLE, spot } from "./seat.mjs";
export { basePalette, overPalette };

export const W = 1536, H = 864, LIFT = 44;
/** Where all three meet, and the Earths around it: middle and radius. */
export const MEET = [650, 318];
const around = (deg, far, r) => { const a = (deg * Math.PI) / 180; return [MEET[0] + Math.cos(a) * far, MEET[1] + Math.sin(a) * far, r]; };
export const EARTHS = [
  { at: around(-118, 386, 352), lon: 30, lat: 4, roll: Math.PI - 0.5, seed: 3, land: 0 }, // Africa and Europe, hanging upside down
  { at: around(122, 418, 384), lon: -82, lat: 22, roll: 0.3, seed: 19, land: 1 }, // the Americas
  { at: around(2, 334, 300), lon: 112, lat: 6, roll: -0.24, seed: 41, land: 2 }, // Asia and Australia
];

/* ---------- colours. Everything on the table keeps its own; the valley's are painted over ---------- */
const B = basePalette, V = overPalette;
const run = (r, n = r.n, from = 0) => ({ lo: r.lo + from, n });
/** No hours and no weather out here: one light, always. */
const paint = (ramp, stops) => { B.fill(ramp.lo, ramp.n, (_, t) => gradient(stops, t)); return ramp; };
export const S = {
  // from nothing at all to the heart of the Milky Way
  sky: paint(run(R.sky, 32), ["#000003", "#04030c", "#120e28", "#332850", "#6c5478", "#b8968c", "#f0d8b8", "#fffaf0"]),
  moon: paint(run(R.rock, 17), ["#100e16", "#4c4a58", "#96949f", "#d6d4dc", "#ffffff"]),
  sea: paint(run(R.bark, 15), ["#071448", "#0c3490", "#1868c8", "#46a4ec", "#a4e2fc"]),
  lands: [paint(run(R.woodFar), ["#1c4c30", "#3c8c44", "#8cb858", "#dcc888", "#f8ecc4"]), paint(run(R.grassFar), ["#24502c", "#5c9440", "#b0b454", "#ecc87c", "#fcecc0"]), paint(run(R.tileRed), ["#1c5444", "#44a074", "#b4c878", "#f0dca4"])],
  fire: (() => { const r = run(R.soil); B.fill(r.lo, r.n, (_, t) => gradient(["#4c1070", "#b8249c", "#ff58b8", "#ffb0e0", "#ffffff"], t)); return r; })(),
  cloud: paint(run(R.bloom), ["#7888c4", "#bccaf0", "#eef4ff", "#ffffff"]),
  city: (() => { const r = run(R.hide); B.fill(r.lo, r.n, (_, t) => gradient(["#0c1240", "#4c3868", "#ffa848", "#fff0b0"], t)); return r; })(),
  air: paint(run(R.thatch), ["#4c78ec", "#84c4ff", "#ccf0ff", "#ffffff"]),
};
const pulse = (i, n, p) => Math.pow(0.5 + 0.5 * Math.cos((i / n) * Math.PI * 2), p);
V.fill(O.ring.lo, 16, (_, __, i) => [255, 226, 250, 0.7 * pulse(i, 16, 5)]);
V.fill(O.ringSoft.lo, 16, (_, __, i) => [240, 200, 255, 0.32 * pulse(i, 16, 4)]);
V.fill(O.bolt.lo, 20, (_, __, i) => [...gradient(["#ff4cc0", "#ffffff"], pulse(i, 20, 5)), pulse(i, 20, 3)]);
V.fill(O.star.lo, 8, (_, __, i) => [255, 255, 255, [1, 0.8, 0.5, 0.25, 0.4, 0.7, 1, 0.6][i]]);
V.fill(O.bulb.lo, 8, (_, __, i) => [255, 232, 160, [1, 0.92, 0.85, 0.95, 1, 0.9, 0.96, 0.88][i]]);
V.fill(O.halo.lo, 4, (_, __, i) => [255, 208, 124, [0.1, 0.22, 0.36, 0.5][i]]);
export const F = {
  sea: V.ramp(16, (_, __, i) => [...gradient(["#8ce0ff", "#ffffff"], pulse(i, 16, 2)), 0.16 + 0.8 * pulse(i, 16, 2.2)], 9),
  dust: V.ramp(16, (_, __, i) => [...gradient(["#ff74cc", "#fff0fc"], pulse(i, 16, 2)), 0.1 + 0.75 * pulse(i, 16, 2.6)], 7),
  seam: V.ramp(14, (_, __, i) => [255, 236, 252, 0.75 * pulse(i, 14, 2)], 10),
  city: V.ramp(8, (_, __, i) => [255, 220, 140, [1, 0.7, 0.3, 0.6, 1, 0.8, 0.5, 0.9][i]], 2),
};

/* ---------- the Earths ---------- */
const SUN = norm([-0.64, -0.42, 0.64]);
/** Finer grain the closer the picture is taken from. */
const fine = () => Math.round(Math.log2(view.z));
const DEG = 180 / Math.PI;
function globe(e, nx, ny, nz, x, y) {
  // which spot on the map is this?
  const c0 = Math.cos(e.roll), s0 = Math.sin(e.roll), u = nx * c0 - ny * s0, v = -(nx * s0 + ny * c0), la = e.lat / DEG, sinLat = clamp(nz * Math.sin(la) + v * Math.cos(la), -1, 1), lat = Math.asin(sinLat) * DEG, lon = e.lon + Math.atan2(u, nz * Math.cos(la) - v * Math.sin(la)) * DEG;
  const cl = Math.cos(lat / DEG), px = cl * Math.cos(lon / DEG), pz = cl * Math.sin(lon / DEG), py = sinLat, s = e.seed, more = fine();
  const lam = dot([nx, ny, nz], SUN), light = clamp(0.2 + 0.95 * lam), night = smooth(0.1, -0.12, lam), g = bayer(x, y);
  // weather: thin bands that curl, with a few great storms
  let wx = px, wy = py, wz = pz, eye = 0;
  for (let k = 0; k < 4; k++) {
    const a = (e.lon + (hash1(s + k) - 0.5) * 130) / DEG, b = ((hash1(s + k + 9) > 0.5 ? 1 : -1) * (14 + 30 * hash1(s + k + 5))) / DEG, q = [Math.cos(b) * Math.cos(a), Math.sin(b), Math.cos(b) * Math.sin(a)], d = Math.hypot(px - q[0], py - q[1], pz - q[2]);
    if (d < 0.34) { const w = (1 - d / 0.34) ** 2 * 5.5, cw = Math.cos(w), sw = Math.sin(w), ax = wx - q[0], ay = wy - q[1]; wx = q[0] + ax * cw - ay * sw; wy = q[1] + ax * sw + ay * cw; eye = Math.max(eye, smooth(0.3, 0.08, d) * smooth(0.012, 0.03, d)); }
  }
  const bend = fbm(wx * 2.4 + s, wy * 3, wz * 2.4, 4), c = fbm(wx * 4.4 + bend * 2.2, wy * 8.6 + bend * 2 + s, wz * 4.4, 7 + more), cover = Math.max(smooth(0.545, 0.68, c + 0.16 * (bend - 0.5)), eye * smooth(0.4, 0.56, c));
  if (cover * (1 - night) > g * 0.94 + 0.05) return [pick(S.cloud, (0.24 + 0.82 * light) * (0.74 + 0.38 * smooth(0.52, 0.76, c)), x, y), 0];
  const rough = fbm(px * 7 + s, py * 7, pz * 7, 6 + more) - 0.5, h = land(lon, lat) + 0.72 * rough, ice = lat < -66 + 40 * rough || lat > 79 + 30 * rough;
  if (h > 0.5 || ice) {
    if (night > g * 0.9 + 0.1) { const spark = noise3(px * 150, py * 150, pz * 150) > 0.7 && fbm(px * 14, py * 14, pz * 14, 2) > 0.52; return [pick(S.city, spark ? 0.95 : 0.04, x, y), spark ? F.city.lo + Math.floor(hash3(x >> 1, y >> 1, 3) * 8) : 0]; }
    const hill = fbm(px * 16 + s, py * 16, pz * 16, 5 + more) - fbm(px * 16 + s + 0.12, py * 16 + 0.12, pz * 16, 3), high = Math.abs(lat) + 34 * rough;
    if (ice || high > 66) return [pick(S.cloud, 0.34 + 0.66 * light + hill, x, y), 0];
    // rainforest by the equator, desert either side of it, woods, then tundra
    const dry = Math.exp(-(((Math.abs(lat) - 24) / 11) ** 2)) * smooth(0.34, 0.6, fbm(px * 3 + 9, py * 3, pz * 3, 3) + 0.16), cold = smooth(46, 64, high), v2 = 0.24 + 0.62 * dry + 0.26 * cold + 0.4 * rough + 0.7 * hill;
    return [pick(S.lands[e.land], v2 * (0.42 + 0.66 * light) + 0.1 * light, x, y), 0];
  }
  const shore = smooth(0.12, 0.5, h), glint = Math.pow(clamp(dot([nx, ny, nz], norm([SUN[0], SUN[1], SUN[2] + 1]))), 90);
  return [pick(S.sea, (0.1 + 0.6 * light) * (0.62 + 0.52 * shore * shore) + 0.5 * glint, x, y), 0];
}

/* ---------- the rest of the solar system, a long way behind ---------- */
/** middle, radius, and how each is painted: u across, v down, both -1 to 1, n the noise-ready spot on it. */
const WORLDS = [
  { name: "mars", x: 1238, y: 96, r: 11, skin: (u, v) => (v < -0.82 ? [S.cloud, 0.9] : [R.toy, 0.5 + 0.5 * (fbm(u * 2.4 + 3, v * 2.4, 5, 4) - 0.4)]) },
  { name: "jupiter", x: 1312, y: 158, r: 50, skin(u, v) {
    const bend = 0.05 * (fbm(u * 3, v * 9, 3, 4) - 0.5) * 2, w = v + bend, band = fbm(1.5, w * 7.5, 11, 3), spot = Math.hypot((u - 0.34) / 0.24, (v - 0.36) / 0.12);
    if (spot < 1) return [R.toy, 0.42 + 0.3 * spot];
    return [R.oak, 0.28 + 1.05 * (band - 0.18) + 0.1 * Math.sin(w * 26) + (spot < 1.3 ? 0.16 : 0)];
  } },
  { name: "saturn", x: 1456, y: 226, r: 35, ring: [1.32, 2.2, 0.3, -0.36], skin: (u, v) => [R.oak, 0.82 + 0.5 * (fbm(2, (v * Math.cos(-0.36) - u * Math.sin(-0.36)) * 6, 4, 3) - 0.3)] },
  { name: "uranus", x: 1502, y: 118, r: 13, ring: [1.6, 1.72, 0.2, 1.3], skin: () => [S.air, 0.5] },
  { name: "neptune", x: 1229, y: 630, r: 7.5, skin: (u, v) => [S.sea, 0.6 + 0.12 * Math.sin(v * 9) + 0.5 * (fbm(u * 2 + 3, v * 7, 2, 4) - 0.5) + (Math.hypot((u + 0.2) / 0.2, (v - 0.2) / 0.09) < 1 ? -0.24 : 0)] },
  { name: "venus", x: 176, y: 288, r: 4, skin: () => [R.gold, 0.9] },
];
function planet(wx, wy, g) {
  for (const p of WORLDS) {
    const u = (wx - p.x) / p.r, v = (wy - p.y) / p.r, q = u * u + v * v;
    let ring = null;
    if (p.ring && q < 7) {
      const [from, to, flat, tilt] = p.ring, c = Math.cos(tilt), n = Math.sin(tilt), a = u * c + v * n, b = (v * c - u * n) / flat, d = Math.hypot(a, b);
      // the far half goes behind, the near half across; a dark gap divides it
      if (d > from && d < to && (q > 1 || b > 0) && !(p.r > 20 && Math.abs(d - 1.88) < 0.05)) { const k = 0.55 + 0.4 * noise3(d * 13, 1, 3) - 0.2 * smooth(1.95, 2.2, d); if (k > g * 0.7) ring = [R.oak, 0.42 + 0.6 * k * (q < 1.7 && a > 0 && b < 0 ? 0.3 : 1)]; }
    }
    if (ring) return ring;
    if (q < 1) { const z = Math.sqrt(1 - q), lam = clamp(dot([u, v, z], SUN)), [ramp, tone] = p.skin(u, v); return lam < 0.05 + 0.1 * g ? [S.sky, 0.03] : [ramp, tone * (0.24 + 0.92 * lam)]; }
  }
  return null;
}
/** The Sun, small from here and still too bright to look at. */
const SOL = [66, 322, 20];
/** Deep space: black, then dust, then more stars than anyone could count. */
function heavens(wx, wy, x, y, g) {
  const far = planet(wx, wy, g);
  if (far) return [pick(far[0], far[1], x, y), 0];
  const sx = wx - SOL[0], sy = wy - SOL[1], sr = Math.hypot(sx, sy), ray = Math.max(Math.exp(-Math.abs(sx) / 46 - Math.abs(sy) / 1.5), Math.exp(-Math.abs(sy) / 46 - Math.abs(sx) / 1.5), 0.6 * Math.exp(-Math.abs(sx + sy) / 34 - Math.abs(sx - sy) / 2)), sol = sr < SOL[2] ? 1.4 : 1.05 * Math.exp(-(sr - SOL[2]) / 15) + 0.24 * Math.exp(-(sr - SOL[2]) / 70) + ray;
  if (sol > 0.32 + 0.5 * g) return [pick(sol > 0.9 ? S.cloud : R.gold, sol > 0.9 ? 1 : 0.35 + 0.7 * sol, x, y), 0];
  // the Milky Way leans across everything
  const along = wx * 0.86 + wy * 0.51, across = (wy - 196) * 0.86 - (wx - 1300) * 0.51 + 26 * (fbm(along * 0.004, 3, 6, 3) - 0.5) * 2, warp = fbm(wx * 0.006 + 4, wy * 0.006, 2, 4), dust = fbm(wx * 0.011 + warp * 2.4, wy * 0.011 + warp * 2, 9, 6), lane = smooth(0.46, 0.64, ridged(along * 0.0052 + warp * 1.2, across * 0.013, 5, 5)) * Math.exp(-((across / 52) ** 2));
  const body = Math.exp(-((across / 118) ** 2)), heart = Math.exp(-((across / 58) ** 2)) * Math.exp(-(((along - 1330) / 420) ** 2)), way = clamp(body * (0.3 + 0.62 * smooth(0.36, 0.66, dust)) + 0.42 * heart * (0.5 + smooth(0.34, 0.6, dust))) * (1 - 0.8 * lane);
  // stars: a few you could name, many you could not
  const cell = 26, cx = Math.floor(wx / cell), cy = Math.floor(wy / cell);
  for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
    const k = hash3(cx + i, cy + j, 71);
    if (k < 0.62) continue;
    const px = (cx + i + hash3(cx + i, cy + j, 72)) * cell, py = (cy + j + hash3(cx + i, cy + j, 73)) * cell, u = Math.abs(wx - px), v = Math.abs(wy - py), size = k > 0.985 ? 5.5 : k > 0.94 ? 2.6 : k > 0.82 ? 1.1 : 0.62, hue = [S.cloud, S.air, S.cloud, R.gold][Math.floor(hash3(cx + i, cy + j, 74) * 4)];
    if (u + v < size * 0.5 + 0.35 || (size > 2 && ((u < 0.6 && v < size) || (v < 0.6 && u < size)))) return [pick(hue, 1 - 0.5 * ((u + v) / (size + 1)), x, y), size > 2 && u + v < 1.2 ? O.star.lo + Math.floor(k * 997) % 8 : 0];
  }
  const speck = hash3(Math.floor(wx), Math.floor(wy), 5), small = view.z === 1 || Math.hypot(fract(wx) - 0.5, fract(wy) - 0.5) < 0.34;
  if (small && speck > 0.9925 - 0.05 * way) return [pick(S.cloud, 0.24 + 0.76 * hash3(Math.floor(wx), Math.floor(wy), 8), x, y), speck > 0.9985 ? O.star.lo + (Math.floor(speck * 99991) % 8) : 0];
  return [pick(S.sky, 0.02 + 0.86 * way, x, y), 0];
}

/** One pixel of everything beyond the moon. */
export function field(x, y) {
  const wx = view.x + x / view.z, wy = view.y + y / view.z, g = bayer(x, y), dx = wx - MEET[0], dy = wy - MEET[1], far = Math.hypot(dx, dy);
  let best = null, next = -1e9, halo = 1e9, whose = null;
  for (const e of EARTHS) {
    const [cx, cy, r] = e.at, ex = wx - cx, ey = wy - cy, d = Math.hypot(ex, ey), q = r * r - d * d;
    if (q > 0) { const depth = Math.sqrt(q); if (!best || depth > best.depth) { next = best ? best.depth : next; best = { e, depth, nx: ex / r, ny: ey / r, nz: depth / r, r }; } else next = Math.max(next, depth); }
    if (d - r > 0 && d - r < halo) { halo = d - r; whose = e; }
  }
  const core = Math.exp(-far / 34) * 1.5 + 0.4 * Math.exp(-far / 90);
  if (!best) {
    // the thin air around each world, then open space
    if (core > g * 0.9 + 0.2) return [pick(S.fire, 0.4 + core * 0.6, x, y), 0];
    if (halo < 34) { const [cx, cy, r] = whose.at, side = clamp(0.55 + 0.6 * dot([(wx - cx) / r, (wy - cy) / r, 0.2], SUN)), a = Math.pow(1 - halo / 34, 2.2) * side * 1.25; if (a > g) return [pick(S.air, 0.25 + 0.8 * a, x, y), 0]; }
    return heavens(wx, wy, x, y, g);
  }
  const { e, depth, nx, ny, nz } = best, gap = next > -1e8 ? depth - next : 1e9, torn = 0.75 + 0.7 * noise3(wx * 0.05, wy * 0.05, 4) + 0.35 * (noise3(wx * 0.23, wy * 0.23, 9) - 0.5);
  // where two worlds cut into each other: a white-hot line, then burning crust, then cracks running inland
  const heat = Math.max(1.25 - gap / (30 * torn), core * 1.1);
  if (heat > 0.16 + g * 0.8) return [pick(S.fire, 0.28 + 0.75 * heat, x, y), heat > 0.75 ? F.seam.lo + ((Math.floor(wx * 0.4 + wy * 0.55 + torn * 9) % 14) + 14) % 14 : 0];
  const near = Math.max(smooth(150, 14, gap === 1e9 ? 1e9 : gap), smooth(270, 60, far)), twist = 1.7 * fbm(wx * 0.013, wy * 0.013, e.seed, 3), crack = near > 0.02 ? ridged((wx * 0.8 + wy * 0.6) * 0.019 + e.seed + twist, (wy * 0.8 - wx * 0.6) * 0.019 + twist * 0.7, 3 + twist, 4 + fine()) : 0;
  if (crack > 0.93 - 0.2 * near && near > 0.05) return [pick(S.fire, 0.24 + 0.5 * near + 2.4 * (crack - 0.93 + 0.2 * near), x, y), 0];
  // the edge of the disc is seen through its own air
  const edge = smooth(0.36, 0.06, nz) * clamp(0.5 + 0.75 * dot([nx, ny, nz], SUN));
  if (edge > g * 1.05) return [pick(S.air, 0.2 + 0.6 * edge, x, y), 0];
  // the glare of it all, on the ground nearby
  if (0.8 * smooth(190, 30, far) > g + 0.08) return [pick(S.fire, 0.62 + 0.3 * smooth(190, 30, far), x, y), 0];
  return globe(e, nx, ny, nz, x, y);
}

/* ---------- things flying through the gap ---------- */
const placed = (s, f) => { const put = [s.dx, s.dy], z = view.z; s.dx = -view.x * z; s.dy = -view.y * z; f(z); [s.dx, s.dy] = put; };
/** Rings, lightning, oceans pulled off their worlds, and what is left of the ground. */
export function storm(s) {
  const { over } = s, z = view.z, [mx, my] = MEET, sees = (x, y, m = 40) => x > view.x - m && x < view.x + W / z + m && y > view.y - m && y < view.y + H / z + m;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const wx = view.x + x / z, wy = view.y + y / z, r = Math.hypot(wx - mx, (wy - my) * 1.25);
    if (r < 26 || r > 520) continue;
    const phase = -Math.log(r) * 1.7, band = fract(phase), strong = r < 150, k = y * W + x;
    if (band > 0.36 || over[k] || (!strong && smooth(520, 130, r) * 0.8 < bayer(x, y))) continue;
    over[k] = (strong ? O.ring : O.ringSoft).lo + Math.floor(band * 16 + Math.floor(phase) * 5 + 160) % 16;
  }
  placed(s, () => {
    for (let b = 0; b < 30; b++) {
      let x = mx, y = my, a = (b / 30) * 6.283 + 0.2;
      const len = 50 + 190 * hash1(b + 40);
      for (let i = 0; i < len * z; i++) { a += ((hash1(b * 900 + i) - 0.5) * 1.05) / Math.sqrt(z); x += (Math.cos(a) * 1.9) / z; y += (Math.sin(a) * 1.7) / z; if (sees(x, y)) for (let w = 0; w < (i < 60 * z ? 2 : 1); w++) s.glaze(x * z + w, y * z, O.bolt.lo + ((Math.floor(i / z) + b * 5) % 20)); }
    }
    // each world loses its sea and its dust in long threads that wind into the middle
    EARTHS.forEach((e, n) => {
      const [cx, cy, r] = e.at, to = Math.atan2(my - cy, mx - cx);
      for (let k = 0; k < 11; k++) {
        const side = k / 10 - 0.5, a = to + side * 1.9 + 0.1 * (hash1(n * 20 + k) - 0.5), q = r * (0.62 + 0.3 * hash1(n * 20 + k + 7)), x0 = cx + Math.cos(a) * q, y0 = cy + Math.sin(a) * q, turn = 0.5 + 0.35 * hash1(k + n * 9), ramp = k % 3 === 1 ? F.dust : F.sea;
        const px = mix(x0, mx, 0.55) - (my - y0) * turn, py = mix(y0, my, 0.55) + (mx - x0) * turn, steps = Math.ceil(Math.hypot(mx - x0, my - y0) * 1.7 * z), wide = 3 + 6 * hash1(k * 3 + n);
        for (let i = 0; i < steps; i++) {
          const t = i / steps, u = 1 - t, x = u * u * x0 + 2 * u * t * px + t * t * mx, y = u * u * y0 + 2 * u * t * py + t * t * my;
          if (!sees(x, y)) continue;
          const dx = 2 * u * (px - x0) + 2 * t * (mx - px), dy = 2 * u * (py - y0) + 2 * t * (my - py), l = Math.hypot(dx, dy) || 1, half = (wide * smooth(0, 0.16, t) * (1 - 0.72 * t) + 0.6) * z;
          for (let w = -half; w <= half; w++) { const X = Math.round(x * z - (dy / l) * w), Y = Math.round(y * z + (dx / l) * w); if ((1 - Math.abs(w / half)) * (0.5 + 0.9 * noise3(t * 40, w / z * 0.6 + k * 7, n)) > bayer(X, Y) * 0.8) s.glaze(X, Y, ramp.lo + (Math.floor(t * l * 0.09 + (w / half) * 2 + k * 3) % 16 + 16) % 16); }
        }
      }
    });
    // broken ground: some pieces still have grass on them
    const slabs = [[420, 318, 34], [826, 150, 38], [560, 478, 28], [778, 500, 44], [300, 356, 20], [934, 380, 24], [676, 150, 25], [600, 590, 19], [1000, 250, 16], [330, 300, 14], [702, 640, 15]].map(([x, y, size], i) => ({ i: i * 4 + 4000, d: Math.hypot(x - mx, y - my), x, y, size, a: Math.atan2(y - my, x - mx), slab: true }));
    const bits = Array.from({ length: 330 }, (_, i) => { const a = hash1(i + 5) * 6.283, d = 60 + 640 * Math.pow(hash1(i + 505), 1.35), size = (1.6 + 0.021 * d * Math.pow(hash1(i + 905), 2.2) * (i % 9 === 0 ? 2.1 : 1)); return { i, d, x: mx + Math.cos(a) * d * 1.18, y: my + Math.sin(a) * d * 0.74, size, a }; }).concat(slabs).filter((b) => sees(b.x, b.y, b.size)).sort((a, b) => a.size - b.size);
    for (const { i, d, x, y, size, a, slab } of bits) {
      const R0 = size * z, tilt = hash1(i + 77) * 6.283, green = slab || (i % 4 === 0 && size > 5), hot = smooth(420, 60, d);
      for (let v = -R0; v <= R0; v++) for (let u = -R0; u <= R0; u++) {
        const t = Math.atan2(v, u) + tilt, edge = 0.62 + 0.36 * noise3(Math.cos(t) * 1.7 + i, Math.sin(t) * 1.7, i) - (slab ? 0.16 * (1 - Math.min(1, Math.abs(u / z) / 9 % 1 * 2)) * (v > 0 ? 1 : 0) : 0), q = slab ? Math.hypot(u, v < 0 ? v * 2.7 : v * (1.15 + 0.7 * Math.abs(u / R0))) / R0 : Math.hypot(u, v * 1.25) / R0;
        if (q > edge) continue;
        const X = Math.round(x * z + u), Y = Math.round(y * z + v), nx = u / R0, ny = v / R0, face = 0.5 - 0.45 * nx * 0.6 - 0.5 * ny + 0.5 * (noise3(u / z * 0.5 + i, v / z * 0.5, 7) - 0.5), toward = -(Math.cos(a) * nx + Math.sin(a) * ny);
        if (q > edge - 0.22 && toward > 0.12 && hot > 0.1) s.dab(X, Y, S.fire, 0.45 + 0.6 * hot);
        else if (green && ny < (slab ? 0.0 : -0.12) + 0.14 * noise3(u / z * 0.5, i, 2)) s.dab(X, Y, S.lands[0], slab ? 0.24 + 0.5 * noise3(u / z * 0.35 + i, v / z * 0.8, 4) - 0.9 * ny * 0.4 : 0.55 + 0.5 * face);
        else s.dab(X, Y, S.moon, 0.08 + 0.62 * face);
      }
    }
  });
}

/* ---------- the small moon ---------- */
export const front = (x) => 706 + (x - 1176) ** 2 / 1750 + 4 * noise3(x * 0.03, 5, 5);
const CRATERS = [[1010, 846, 62, 17], [1330, 852, 88, 24], [1215, 884, 46, 12], [905, 838, 34, 9], [1452, 806, 40, 10], [1395, 772, 22, 5], [860, 890, 70, 20], [1095, 900, 30, 8], [1500, 872, 50, 15], [1032, 766, 24, 5], [1350, 744, 26, 5], [1262, 760, 15, 3.4], [958, 800, 16, 4]];
export function ground(s) {
  const z = view.z, put = [s.dx, s.dy];
  s.dx = -view.x * z; s.dy = -(view.y + LIFT) * z;
  const x0 = view.x * z, x1 = (view.x + W / z) * z, y1 = (view.y + LIFT + H / z) * z, y0 = (view.y + LIFT) * z;
  const at = (x, y) => {
    let v = 0;
    for (const [cx, cy, rx, ry] of CRATERS) {
      const u = (x - cx) / rx, w = (y - cy) / ry, q = Math.hypot(u, w) + 0.1 * (noise3(x * 0.09, y * 0.2, cx) - 0.5);
      if (q > 1.5) continue;
      const lean = (u * 0.62 + w * 0.78) / (q || 1);
      v += q < 0.82 ? -0.13 + 0.3 * lean * q : q < 1 ? 0.12 - 0.34 * lean : 0.14 * (1.5 - q) * (0.4 - lean);
    }
    return v;
  };
  for (let X = x0; X < x1; X++) for (let x = X / z, edge = front(x), Y = Math.max(y0, Math.floor(edge * z)); Y < y1; Y++) {
    const y = Y / z, run = y - edge, n = fbm(x * 0.022, y * 0.07, 6, 5), glow = 0.5 * smooth(1050, 620, x) * smooth(90, 0, run);
    if (run < 1.6) { s.put(X, Y, pick(S.moon, 1, X, Y)); continue; }
    const v = 0.72 + 0.2 * smooth(46, 0, run) + 0.36 * (n - 0.5) + at(x, y) + 0.05 * (hash3(X, Y, 2) - 0.5) - 0.0016 * run - 0.12 * smooth(1260, 1536, x);
    s.put(X, Y, glow > bayer(X, Y) * 1.4 + 0.06 ? pick(S.fire, 0.75 + 0.2 * v, X, Y) : pick(S.moon, v, X, Y));
  }
  const [tx, ty] = spot([CENTRE[0], -TABLE.floor, CENTRE[2]], WIDE), cy = ty + LIFT;
  for (let Y = Math.floor((cy - 44) * z); Y <= (cy + 46) * z; Y++) for (let X = Math.floor((tx - 104) * z); X <= (tx + 118) * z; X++) { const q = Math.min(((X / z - tx - 9) / 108) ** 2 + ((Y / z - cy) / 42) ** 2, 9); if (Y / z > front(X / z) + 2 && q < 1 && (1 - q) * 1.7 > bayer(X, Y)) s.dab(X, Y, S.moon, 0.3 + 0.08 * hash3(X, Y, 1)); }
  // loose stones, each with its own small shadow
  for (let i = 0; i < 620; i++) {
    const x = 640 + 896 * hash1(i + 300), y = front(x) + 5 + 200 * Math.pow(hash1(i + 1300), 1.4), r = (0.7 + 2.6 * Math.pow(hash1(i + 2300), 5) + 0.006 * (y - 700)) * z;
    if (x * z < x0 - 9 * z || x * z > x1 + 9 * z || y * z > y1 + 9 * z) continue;
    for (let v = -r; v <= r; v++) for (let u = -r * 1.3; u <= r * 1.3; u++) { const q = Math.hypot(u / 1.3, v) / (r || 1); if (q <= 1) { s.dab(x * z + u + r * 1.1, y * z + v * 0.5 + r * 0.6, S.moon, 0.28); s.dab(x * z + u, y * z + v, S.moon, 0.86 - 0.34 * (u / r) - 0.3 * (v / r)); } }
  }
  // footprints, from the rocket to the chair
  for (let i = 0; i < 26; i++) { const t = i / 25, x = mix(1424, 1322, t) + (i % 2 ? 4 : -4), y = mix(832, 792, t) + 7 * Math.sin(t * 5) + (i % 2 ? 2.4 : 0); for (let v = -1.7 * z; v <= 1.7 * z; v++) for (let u = -3.4 * z; u <= 3.4 * z; u++) if (Math.hypot(u / (3.4 * z), v / (1.7 * z)) < 1) s.dab(x * z + u, y * z + v, S.moon, v < 0 ? 0.3 : 0.62); }
  [s.dx, s.dy] = put;
}

/** Where the rocket stands: its middle, its foot and its tip. */
export const SHIP = { x: 1436, foot: 790, top: 372 };
/** A white rocket with red fins, standing on the moon where the tree would be. It can fly, so it is painted on its own. */
export function ship(s, z = 1) {
  const { x: cx, foot, top } = SHIP, tall = foot - top, half = (t) => 47 * Math.pow(Math.sin(Math.PI * Math.min(1, 0.5 * Math.min(1, t / 0.62) )), 0.82) * (t > 0.62 ? 1 - 0.34 * ((t - 0.62) / 0.38) ** 1.6 : 1);
  // far fin, near fin
  const fin = (k, shade) => s.poly([[cx + k * 30, foot - 128], [cx + k * 82, foot - 34], [cx + k * 92, foot + 22], [cx + k * 70, foot + 22], [cx + k * 58, foot - 14], [cx + k * 30, foot - 32]].map(([a, b]) => [a * z, b * z]), R.toy, (px, py) => shade - 0.24 * ((px / z - cx - k * 30) / 62) * k + 0.1 * ((foot - py / z) / 150));
  fin(1, 0.36); fin(-1, 0.7);
  for (let Y = top * z; Y <= (foot - 6) * z; Y++) {
    const t = (Y / z - top) / tall, hw = half(t);
    for (let X = Math.floor((cx - hw) * z); X <= (cx + hw) * z; X++) {
      const u = (X / z - cx) / (hw || 1), lam = 0.86 - 0.36 * u - 0.36 * Math.max(0, u - 0.35) + 0.16 * Math.max(0, -u - 0.62), nose = t < 0.17, band = Math.abs(t - 0.2) < 0.012 || Math.abs(t - 0.72) < 0.02, panel = Math.abs(fract(t * 7.5) - 0.5) > 0.488 || Math.abs(Math.abs(u) - 0.5) < 0.012 && t > 0.24;
      s.dab(X, Y, nose || band ? R.toy : R.white, nose || band ? lam - 0.14 : lam - (panel ? 0.2 : 0) + 0.05 * (noise3(X * 0.1, Y * 0.06, 3) - 0.5));
    }
  }
  // the flame has only just gone out: a dark bell, still warm
  s.poly([[cx - 20, foot - 8], [cx + 20, foot - 8], [cx + 29, foot + 15], [cx - 29, foot + 15]].map(([a, b]) => [a * z, b * z]), R.dark, (px, py) => 0.62 - 0.5 * ((px / z - cx) / 30) - 0.3 * ((py / z - foot) / 20));
  s.poly([[cx - 8, foot - 122], [cx + 8, foot - 122], [cx + 11, foot + 24], [cx - 11, foot + 24]].map(([a, b]) => [a * z, b * z]), R.toy, (px) => 0.74 - 0.5 * Math.abs((px / z - cx) / 10));
  // round windows with a light on
  for (const [t, r] of [[0.34, 17], [0.47, 11]]) { const wy = top + t * tall; for (let v = -(r + 5) * z; v <= (r + 5) * z; v++) for (let u = -(r + 5) * z; u <= (r + 5) * z; u++) { const q = Math.hypot(u, v) / z; if (q > r + 5) continue; if (q > r) s.dab((cx - 4) * z + u, wy * z + v, R.silver, 0.6 - 0.5 * ((u + v) / z / (r * 2))); else { s.dab((cx - 4) * z + u, wy * z + v, S.city, 0.86 - 0.2 * (v / z / r)); s.glaze((cx - 4) * z + u, wy * z + v, O.bulb.lo + 2); if (u < -r * 0.2 * z && v < -r * 0.2 * z && q < r * 0.75 && q > r * 0.5) s.dab((cx - 4) * z + u, wy * z + v, R.white, 1); } } }
}
/** Its shadow stays on the ground. */
export function shipShadow(s, z = 1) {
  const { x: cx, foot } = SHIP;
  for (let i = 0; i < 100 * z; i++) for (let j = -9 * z; j <= 9 * z; j++) { const q = Math.hypot(i / (100 * z) - 0, j / (9 * z)); if (q < 1 && (1 - q) * 1.6 > bayer(i | 0, j | 0)) s.dab((cx + 8) * z + i, (foot + 16) * z + j, S.moon, 0.24); }
}
/** What stands around it: scorched ground, a line of bulbs between two poles, and a telescope. */
export function rig(s) {
  const z = view.z, put = [s.dx, s.dy], { x: cx, foot } = SHIP;
  s.dx = -view.x * z; s.dy = -(view.y + LIFT) * z;
  for (let j = -26 * z; j <= 26 * z; j++) for (let i = -118 * z; i <= 118 * z; i++) { const X = Math.round(cx * z + i), Y = Math.round((foot + 14) * z + j), q = Math.hypot(i / (118 * z), j / (26 * z)) + 0.34 * (noise3((X / z) * 0.12, (Y / z) * 0.3, 8) - 0.5); if (q < 1 && (1 - q) * 1.15 > bayer(X, Y) && Y / z > front(X / z) + 2) s.dab(X, Y, S.moon, 0.2 + 0.3 * q + 0.08 * hash3(X, Y, 4)); }
  // a line of bulbs, from one pole to the other
  s.branch(1352 * z, 786 * z, 1.7 * z, 1352 * z, 548 * z, 1.2 * z, R.silver, 7);
  s.branch(1000 * z, 800 * z, 1.7 * z, 1000 * z, 588 * z, 1.2 * z, R.silver, 4);
  const wire = [[1000, 590], [1128, 602], [1246, 596], [1352, 550]];
  for (let k = 0; k + 1 < wire.length; k++) for (let i = 0; i <= 44; i++) {
    const t = i / 44, x = mix(wire[k][0], wire[k + 1][0], t), y = mix(wire[k][1], wire[k + 1][1], t) + 22 * Math.sin(t * Math.PI);
    for (let q = 0; q < 3 * z; q += 0.8) s.dab(x * z + q, (y + (q / (3 * z)) * 0.6) * z, R.dark, 0.2);
    if (i % 11 !== 5) continue;
    for (let j = -14 * z; j <= 14 * z; j++) for (let l = -14 * z; l <= 14 * z; l++) { const v = (1 - Math.hypot(j, l) / (14 * z)) * 4 + bayer(x * z + l | 0, y * z + j | 0) - 0.5; if (v > 0.4 && Math.hypot(j, l) < 14 * z) s.glaze(x * z + l, (y + 4) * z + j, O.halo.lo + clamp(Math.floor(v), 0, 3)); }
    s.limbs([[0, 2.4, 2.2, 0, 4.6, 2.6, R.white]], x * z, y * z, z);
    for (let j = z; j < 7 * z; j++) for (let l = -2 * z; l <= 2 * z; l++) s.glaze(x * z + l, y * z + j, O.bulb.lo + ((i + k * 3 + Math.floor(j / z)) % 8));
  }
  // a telescope, pointed at all of it
  const L = (a, b, r1, c, d, r2, ramp, dz = 0, sh = 0) => [a, b, r1, c, d, r2, ramp, dz, sh];
  s.limbs([L(0, -30, 1.3, -11, 0, 1, R.dark), L(0, -30, 1.3, 11, 0, 1, R.dark), L(0, -30, 1.3, 2, 2, 1, R.dark, 1), L(9, -27, 3.4, -20, -45, 5, R.white, 2), L(-20, -45, 5.6, -23, -47, 5.8, R.gold, 3), L(9, -27, 2.6, 14, -24, 2.2, R.dark, 2)], 962 * z, 814 * z, z);
  [s.dx, s.dy] = put;
}
export { R, O };
