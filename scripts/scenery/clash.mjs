// Space, the second version: two Earths grinding into each other, and the crust of both
// torn into one long burning belt. Seen from the same small moon.
import { land } from "./atlas.mjs";
import * as moon from "./cosmos.mjs"; // paints its own colours first; the ones below go over them
import { rover } from "./crew.mjs";
import { FREE, dye, pulse, finer, scales, helmet, cat, dog, view, W, H, O, overPalette as V, clamp, smooth, hash1, hash3, noise3, fbm, ridged, bayer, gradient, pick, norm, dot } from "./kit.mjs";

export const dark = true;
/** Everything beyond the moon carries this number, so the page can move it (app/new-portfolio/collision.ts). */
export const sky = 9;
/* ---------- colours: black, fire, and a little blue daylight on the far side ---------- */
const always = (ramp, stops) => dye(ramp, stops, null), part = (r, n, from) => ({ lo: r.lo + from, n });
const NIGHT = always(part(FREE.air, 8, 0), ["#000002", "#05050c", "#0c0c1a", "#1a1828"]);
const FIRE = always(part(FREE.air, 24, 8), ["#0c0204", "#240508", "#560c0a", "#941a0c", "#d23a10", "#f46c1c", "#ffa038", "#ffd070", "#fff2bc", "#ffffff"]);
always(FREE.stone, ["#08070c", "#3a3640", "#827c84", "#c8c2c4", "#ffffff"]); // the moon we sit on
const SEA = always(FREE.a, ["#02040c", "#06102a", "#0e2c5e", "#2460a4", "#64a8dc", "#c4e8fa"]);
const CRUST = always(FREE.b, ["#040204", "#140c10", "#2c1e20", "#563e3a", "#94766a"]);
const LAND = always(FREE.c, ["#04060a", "#18221e", "#465440", "#968a66", "#dccca4"]);
const AIR = always(FREE.d, ["#0c2c74", "#2c78dc", "#84c8ff", "#f0fbff"]);
always(part(FREE.e, 7, 0), ["#5c1408", "#c83c10", "#ff8030", "#ffc070", "#fff0c8"]); // firelight on the ground
const CLOUD = always(part(FREE.e, 12, 7), ["#080a14", "#222c44", "#5c6c8c", "#a8bcd4", "#e8f2fc", "#ffffff"]);
const beat = (n, stops, floor, high, sharp) => (_, __, i) => [...gradient(stops, pulse(i, n, sharp)), floor + (high - floor) * pulse(i, n, sharp)];
V.fill(moon.F.sea.lo, 16, beat(16, ["#ff5c14", "#ffe08c"], 0, 0.8, 2)); // light running along the cracks
V.fill(moon.F.dust.lo, 16, beat(16, ["#ff4a10", "#ffc458"], 0, 0.95, 2.6)); // embers that come and go
V.fill(moon.F.seam.lo, 14, beat(14, ["#ffb040", "#ffffff"], 0, 0.85, 1.8)); // the white heart, boiling
V.fill(moon.F.city.lo, 8, (_, __, i) => [255, 190, 104, [1, 0.7, 0.3, 0.6, 1, 0.8, 0.5, 0.9][i]]);
V.fill(O.ringSoft.lo, 16, beat(16, ["#ff6a24", "#ffb870"], 0, 0.3, 4));

/** What the page needs to paint the same sky by itself: which colours are which, and a small map of the land. */
export function also() {
  const map = new Uint8Array(360 * 180);
  for (let j = 0; j < 180; j++) for (let i = 0; i < 360; i++) map[j * 360 + i] = Math.round(255 * land(i - 179.5, 89.5 - j));
  const ramps = { NIGHT, FIRE, SEA, CRUST, LAND, AIR, CLOUD, CRACK: { lo: moon.F.sea.lo, n: 16 }, EMBER: { lo: moon.F.dust.lo, n: 16 }, SEAM: { lo: moon.F.seam.lo, n: 14 }, CITY: { lo: moon.F.city.lo, n: 8 }, RING: { lo: O.ringSoft.lo, n: 16 }, STAR: { lo: O.star.lo, n: 8 } };
  return { stage: { sky, ramps: Object.fromEntries(Object.entries(ramps).map(([k, r]) => [k, [r.lo, r.n]])), map: Buffer.from(map).toString("base64") } };
}

/* ---------- where it all is ---------- */
/** How far back we stand: the Earths, the belt and everything thrown out of it shrink by this, the moon does not. */
const BACK = 2.05, TILT = (-17 * Math.PI) / 180, HIT = [566, 396], ALONG = [Math.cos(TILT), Math.sin(TILT)], UP = [Math.sin(TILT), -Math.cos(TILT)];
const beyond = (by, side = 0) => [HIT[0] + (UP[0] * by + ALONG[0] * side) / BACK, HIT[1] + (UP[1] * by + ALONG[1] * side) / BACK];
export const EARTHS = [
  { at: beyond(438, 40), r: 600 / BACK, lon: 52, lat: 16, roll: -0.42, seed: 3 },
  { at: beyond(-398, 20), r: 560 / BACK, lon: -74, lat: 6, roll: 0.5, seed: 19 },
];
const SUN = norm([0.78, -0.38, -0.3]), DEG = 180 / Math.PI;
const wrap = (v, n) => ((Math.floor(v) % n) + n) % n;

/** How hot it is here, and how thick the smoke: the belt runs along s, and t is how far off it we are. */
function belt(wx, wy) {
  const rx = (wx - HIT[0]) * BACK, ry = (wy - HIT[1]) * BACK, s = rx * ALONG[0] + ry * ALONG[1], t = rx * UP[0] + ry * UP[1], far = Math.abs(s), more = finer() - 1;
  const sway = 78 * (fbm(s * 0.0046 + 3, 7, 1, 3) - 0.5) + 34 * (fbm(s * 0.021, 2, t * 0.004, 3) - 0.5), off = t - sway, d = Math.abs(off), life = smooth(1420, 430, far);
  const bulk = fbm(s * 0.013, off * 0.017, 4, 5 + more), clot = fbm(s * 0.03 + 9, off * 0.036, 2, 5 + more), lace = ridged(s * 0.024 + 1.5 * bulk, off * 0.029 + 1.3 * bulk, 8, 6 + more);
  const core = Math.exp(-((d / (74 + 84 * bulk)) ** 1.8)) * life, wide = Math.exp(-((d / (128 + 120 * bulk)) ** 1.5)) * life, heart = Math.exp(-((d / 46) ** 2)) * life;
  // burning crust: lumps of every size with the fire showing between them
  let coal = 0, solid = 0;
  if (wide > 0.06) {
    const bx = 34 * (clot - 0.5), by = 34 * (bulk - 0.5), [e1, i1] = scales(s + bx + 3, off * 1.25 + by, 34), [e2, i2] = scales(s * 1.03 - by + 17, off * 1.3 + bx, 14), [e3, i3] = scales(s + 0.4 * bx + 5, off * 1.2 - 0.4 * by, 6);
    coal = 0.62 * smooth(0.45, 1, e1) + 0.5 * smooth(0.4, 1, e2) + 0.26 * smooth(0.35, 1, e3); solid = (i1 > 0.42 ? 0.34 : 0) + (i2 > 0.5 ? 0.26 : 0) + (i3 > 0.5 ? 0.12 : 0);
  }
  const glow = smooth(0.36, 0.62, bulk), heat = core * (0.2 + 0.62 * glow + 0.8 * coal * (0.5 + glow) + 0.7 * smooth(0.68, 0.94, lace) - solid * (0.95 - 0.6 * glow)) + wide * (0.6 * coal * smooth(0.38, 0.6, clot) + 0.6 * smooth(0.74, 0.95, lace) - 0.42 * solid) + heart * 0.3 * (glow + coal * 0.6);
  return { s, t: off, d, life, heat, wide, core, bulk, clot, coal };
}
/** One world by night: a rim of daylight, cities, and the crust coming apart towards the fire. */
function globe(e, nx, ny, nz, b, sx, sy, x, y, g) {
  const wx = HIT[0] + (sx - HIT[0]) * BACK, wy = HIT[1] + (sy - HIT[1]) * BACK;
  const c0 = Math.cos(e.roll), s0 = Math.sin(e.roll), u = nx * c0 - ny * s0, v = -(nx * s0 + ny * c0), la = e.lat / DEG, py = clamp(nz * Math.sin(la) + v * Math.cos(la), -1, 1), lat = Math.asin(py) * DEG, lon = e.lon + Math.atan2(u, nz * Math.cos(la) - v * Math.sin(la)) * DEG;
  const cl = Math.cos(lat / DEG), px = cl * Math.cos(lon / DEG), pz = cl * Math.sin(lon / DEG), more = finer() - 1;
  const lam = dot([nx, ny, nz], SUN), day = smooth(-0.03, 0.42, lam), glare = Math.exp(-b.d / 150) * b.life, ash = smooth(0.62, 0.2, glare);
  // the plates part along glowing lines, far inland near the fire and hardly at all further out
  const reach = Math.exp(-b.d / 124) * b.life;
  if (reach > 0.07) {
    const bend = fbm(wx * 0.012, wy * 0.012, e.seed, 4), q = 2.6 * bend, line = (k, o) => 1 - Math.abs(2 * fbm(wx * k + q + o, wy * k - q, e.seed + o, 4 + more) - 1), patch = fbm(wx * 0.011 + 40, wy * 0.011, e.seed + 2, 3);
    // long cracks, and the finer ones that leave them
    const long = line(0.0125, 1), short = line(0.034, 5), split = Math.max(long - (0.992 - 0.034 * reach), Math.min(short - (0.994 - 0.075 * reach), long - 0.8)) + (0.07 * reach + 0.02) * (patch - 0.55);
    if (split > 0) { const h = clamp(0.3 + 0.36 * reach + split * 14); return [pick(FIRE, h, x, y), h > 0.4 && hash3(x >> 1, y >> 1, 6) > 0.6 ? moon.F.sea.lo + wrap(b.d * 0.16 + bend * 40, 16) : 0]; }
  }
  const bendy = fbm(px * 2.4 + e.seed, py * 3, pz * 2.4, 4), c = fbm(px * 4.2 + bendy * 2.4, py * 8.4 + bendy * 2 + e.seed, pz * 4.2, 7 + more), cover = smooth(0.47, 0.64, c + 0.2 * (bendy - 0.5)) * ash;
  const rough = fbm(px * 7 + e.seed, py * 7, pz * 7, 6 + more) - 0.5, h = land(lon + 26 * (fbm(px * 9, py * 9, pz * 9 + e.seed, 4) - 0.5), lat + 26 * (fbm(px * 9 + 7, py * 9, pz * 9, 4) - 0.5)) + 0.9 * rough, dry = h > 0.5, hill = fbm(px * 17 + e.seed, py * 17, pz * 17, 5 + more) - fbm(px * 17 + e.seed + 0.12, py * 17 + 0.12, pz * 17, 3);
  // the fire lights the ground from the side, and only the high parts of it
  const lit = glare * (0.42 + 1.5 * (c - 0.34) + (dry ? 0.9 * hill + 0.1 : 0));
  if (lit > 0.07 + g * 0.3) return [pick(FIRE, 0.1 + 0.6 * lit, x, y), 0];
  if (cover > g * 0.9 + 0.08) return [pick(CLOUD, 0.1 + 0.95 * day * (0.72 + 0.4 * smooth(0.5, 0.74, c)) + 0.05 * c, x, y), 0];
  if (dry) {
    const town = day < 0.1 && glare < 0.34 ? smooth(0.5, 0.72, fbm(px * 13, py * 13, pz * 13, 3)) : 0, spark = town > 0 && hash3(Math.floor(sx * Math.min(view.z, 2)), Math.floor(sy * Math.min(view.z, 2)), 12) > 0.97 - 0.3 * town;
    if (spark) return [pick(FIRE, 0.44 + 0.3 * town, x, y), moon.F.city.lo + Math.floor(hash3(x >> 1, y >> 1, 3) * 8)];
    return [pick(LAND, 0.1 + 0.85 * day * (0.62 + 0.5 * rough + 0.8 * hill) + 0.12 * hill, x, y), 0];
  }
  return [pick(SEA, 0.1 + 0.74 * day * (0.72 + 0.5 * smooth(0.1, 0.5, h)) + 0.05 * c, x, y), 0];
}
function heavens(wx, wy, x, y, g) {
  // the thin air of the nearer world, bright where the sun comes round
  for (const { at: [cx, cy], r } of EARTHS) { const out = Math.hypot(wx - cx, wy - cy) - r; if (out > 0 && out < 30) { const side = smooth(-0.1, 0.7, dot([(wx - cx) / r, (wy - cy) / r, 0], SUN)), a = Math.pow(1 - out / 30, 2.6) * side * 1.3; if (a > g * 0.96 + 0.03) return [pick(AIR, 0.15 + 0.85 * a, x, y), 0]; } }
  const cell = 30, cx = Math.floor(wx / cell), cy = Math.floor(wy / cell);
  for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
    const k = hash3(cx + i, cy + j, 171);
    if (k < 0.5) continue;
    const px = (cx + i + hash3(cx + i, cy + j, 172)) * cell, py = (cy + j + hash3(cx + i, cy + j, 173)) * cell, u = Math.abs(wx - px), v = Math.abs(wy - py), size = k > 0.985 ? 5 : k > 0.93 ? 2.4 : k > 0.8 ? 1.1 : 0.6;
    if (u + v < size * 0.5 + 0.35 || (size > 2 && ((u < 0.6 && v < size) || (v < 0.6 && u < size)))) return [pick(CLOUD, 1 - 0.55 * ((u + v) / (size + 1)), x, y), size > 2 && u + v < 1.2 ? O.star.lo + (Math.floor(k * 997) % 8) : 0];
  }
  const speck = hash3(Math.floor(wx), Math.floor(wy), 5);
  if (speck > 0.9935) return [pick(CLOUD, 0.2 + 0.6 * hash3(Math.floor(wx), Math.floor(wy), 8), x, y), speck > 0.9985 ? O.star.lo + (Math.floor(speck * 99991) % 8) : 0];
  const haze = 0.5 * smooth(0.5, 0.74, fbm(wx * 0.005 + 3, wy * 0.007, 6, 5));
  return [pick(NIGHT, haze, x, y), 0];
}
export function field(wx, wy, x, y) {
  const g = bayer(x, y), b = belt(wx, wy);
  if (b.heat > 0.2 + 0.1 * g) {
    const h = clamp(0.1 + 0.72 * b.heat), hot = h > 0.8;
    return [pick(FIRE, h, x, y), hot && hash3(x >> 1, y >> 1, 9) > 0.45 ? moon.F.seam.lo + wrap(b.s * 0.12 + b.t * 0.2 + b.bulk * 30, 14) : !hot && h > 0.46 && hash3(x >> 1, y >> 1, 4) > 0.74 ? moon.F.sea.lo + wrap(b.bulk * 60 + b.t * 0.1, 16) : 0];
  }
  // blackened crust hanging in the belt, lit from inside
  if (b.wide > 0.34 + 0.34 * g + 0.4 * (0.6 - b.clot)) { const lit = Math.max(0, b.heat) * 1.3 + 0.62 * b.core * smooth(0.36, 0.7, b.clot) + 0.12 * b.wide; return lit > 0.06 + 0.26 * g ? [pick(FIRE, 0.1 + 0.55 * lit, x, y), 0] : [pick(CRUST, 0.02 + 0.8 * (b.clot - 0.36), x, y), 0]; }
  let best = null;
  for (const e of EARTHS) { const ex = wx - e.at[0], ey = wy - e.at[1], q = e.r * e.r - ex * ex - ey * ey; if (q > 0 && (!best || Math.sqrt(q) > best.z)) best = { e, z: Math.sqrt(q), nx: ex / e.r, ny: ey / e.r }; }
  if (best) return globe(best.e, best.nx, best.ny, best.z / best.e.r, b, wx, wy, x, y, g);
  if (b.wide * (0.3 + b.bulk) > 0.12 + 0.4 * g) return [pick(FIRE, 0.05 + 0.3 * b.wide * b.bulk, x, y), 0];
  return heavens(wx, wy, x, y, g);
}

/* ---------- what was thrown out ---------- */
/** One broken piece of a world: a dark lump, molten where it tore, with day on its other side. */
function chunk(b, x, y, r, seed, hot) {
  const turn = hash1(seed + 77) * 6.283, flat = 0.55 + 0.4 * hash1(seed + 5), cos = Math.cos(turn), sin = Math.sin(turn), side = Math.sign((x - HIT[0]) * UP[0] + (y - HIT[1]) * UP[1]) || 1, to = [-UP[0] * side, -UP[1] * side];
  b.fill(x - r, y - r, x + r, y + r, (px, py) => {
    const u = (px - x) / r, v = (py - y) / r, a = u * cos + v * sin, c = (v * cos - u * sin) / flat, q = Math.max(Math.hypot(a, c) * 0.86, Math.abs(a) * 0.96, Math.abs(c + 0.45 * a) * 0.98), edge = 0.6 + 0.4 * noise3(a * 2.1 + seed, c * 2.1, seed);
    if (q > edge) return null;
    const facing = u * to[0] + v * to[1], grain = fbm(px * 0.16 + seed, py * 0.16, seed, 4), seam = ridged(px * 0.05 + seed, py * 0.05, seed, 4), skin = edge - q;
    if (r > 5 && seam > 0.88 - 0.05 * hot && facing > -0.35) return [FIRE, 0.38 + 0.5 * hot + 2 * (seam - 0.88)];
    if (skin < 0.2 && facing > 0.15) return [FIRE, clamp((0.34 + 0.6 * hot) * (1.1 - skin * 2.4))];
    const sun = clamp(u * SUN[0] + v * SUN[1]);
    if (sun > 0.3 && skin < 0.17) return [CLOUD, 0.32 + 0.5 * sun - skin];
    return facing > 0.05 && hot > 0.3 ? [CRUST, 0.16 + 0.55 * grain + 0.25 * facing] : [CRUST, 0.04 + 0.6 * grain + 0.3 * sun];
  });
}
/** Where the pieces are: thick in the belt, thinner and larger the further they flew. */
const piece = (i) => { const s = (hash1(i + 11) * 2 - 1) * 1250 * Math.pow(hash1(i + 211), 0.35), out = 6 + 330 * Math.pow(hash1(i + 411), 2.3), t = (hash1(i + 611) > 0.5 ? 1 : -1) * out, [x, y] = beyond(t, s); return { x, y, r: 0.8 + 0.62 * ( 2.6 * hash1(i + 811) ** 2 + (0.07 * out + 10) * Math.pow(hash1(i + 1011), 7) + (i % 90 === 7 ? 13 + 14 * hash1(i) : 0)), hot: smooth(300, 20, out), i }; };
export function behind(b) {
  const z = view.z, sees = (x, y, m) => x > view.x - m && x < view.x + W / z + m && y > view.y - m && y < view.y + H / z + m;
  // a slow wave of light still travelling out over both worlds
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const k = y * W + x; if (b.s.over[k]) continue; const wx = view.x + x / z, wy = view.y + y / z, c = belt.cheap(wx, wy); if (c > 60 && c < 300 && smooth(300, 60, c) * 0.34 > bayer(x, y)) b.s.over[k] = O.ringSoft.lo + wrap(-c * 0.13, 16); }
  // sparks thrown straight out, each a short streak
  for (let i = 0; i < 1500; i++) {
    const s = (hash1(i + 3000) * 2 - 1) * 1300 * Math.pow(hash1(i + 4500), 0.5), up = hash1(i + 6000) > 0.5 ? 1 : -1, out = 40 + 300 * Math.pow(hash1(i + 7500), 2), long = 1.5 + 6 * hash1(i + 9000) ** 3, lean = 0.4 * (hash1(i + 10500) - 0.5) + s * 0.0005, show = smooth(1300, 500, Math.abs(s));
    const [x, y] = beyond(up * out, s);
    if (!sees(x, y, 20) || hash1(i + 12000) > show) continue;
    for (let j = 0; j < long * z; j++) { const k = j / z, X = (x + (UP[0] * up + ALONG[0] * lean) * k - view.x) * z, Y = (y + (UP[1] * up + ALONG[1] * lean) * k - view.y) * z; b.s.dab(X, Y, FIRE, 0.42 + 0.45 * (j / (long * z)) * smooth(340, 60, out) + 0.1); if (i % 2) b.s.glaze(Math.round(X), Math.round(Y), moon.F.dust.lo + wrap(i * 5 + j, 16)); }
  }
  // a few came all the way here, and hang behind the table
  for (const [x, y, r, n] of [[1084, 639, 4.6, 9100], [1196, 652, 5, 9111], [1252, 626, 9, 9127], [1160, 628, 3, 9140], [1229, 668, 3.4, 9155], [1034, 566, 11, 9163], [1310, 548, 13, 9171]]) if (sees(x, y, r)) chunk(b, x, y, r, n, 0.45);
  for (const p of Array.from({ length: 1100 }, (_, i) => piece(i)).filter((p) => sees(p.x, p.y, p.r) && (Math.abs(p.x - 1436) > 60 || p.y < 290)).sort((a, c) => a.r - c.r)) chunk(b, p.x, p.y, p.r, p.i, p.hot);
}
belt.cheap = (wx, wy) => { const rx = (wx - HIT[0]) * BACK, ry = (wy - HIT[1]) * BACK, s = rx * ALONG[0] + ry * ALONG[1]; return Math.abs(rx * UP[0] + ry * UP[1]) + 0.00035 * s * s; };
export const ground = (b) => moon.ground(b.s);
export const landmark = (b) => moon.rig(b.s);

/* ---------- company ---------- */
const glass = (b, x, y) => helmet(b, x, y, 17.5), ROVER = [872, 846];
const afloat = (n, x, y, r, seed, secs) => ({ name: `rock-${n}`, far: true, x, y, box: [r + 1, r + 1, r + 1, r + 1], n: 1, play: { rest: [0] }, draw: (b) => chunk(b, x, y, r, seed, 0.55), drift: { x: 5 + r * 0.5, y: 3 + r * 0.3, secs } });
export const crew = [
  { name: "rover", id: 4, x: ROVER[0], y: ROVER[1], box: [48, 92, 62, 4], n: 7, play: { rest: [0, 0, 0, 0, 6, 0, 0, 0, 0, 0], enter: [1], loop: [2, 4, 3, 4], leave: [5], act: 7 }, draw: (b, i) => b.at(...ROVER, 1.9, (s, X, Y, K) => rover(s, X, Y, K, { up: [0, 0.5, 1, 1, 1, 0.5, 0][i], wave: [0, 0, 1, -1, 0, 0, 0][i], roll: i, blink: i === 6 ? 1 : 0 })) },
  dog(glass, [0, 14, 24, 28, 24, 14]), cat((b, x, y) => helmet(b, x, y, 18.5)),
  afloat(1, 1046, 196, 19, 8101, 34), afloat(2, 268, 330, 15, 8177, 41), afloat(3, 300, 640, 24, 8230, 47), afloat(4, 1262, 330, 22, 8344, 29), afloat(5, 868, 470, 15, 8405, 38), afloat(6, 118, 420, 16, 8466, 31), afloat(7, 812, 212, 13, 8590, 26), afloat(8, 1160, 470, 16, 8644, 43),
  // the rocket comes last, so that no loose rock is ever drawn over it
  { name: "rocket-shadow", x: moon.SHIP.x, y: moon.SHIP.foot + 16, box: [-4, 10, 112, 11], n: 1, play: { fps: 1, rest: [0] }, draw: (b) => b.at(0, 0, 1, (s, X, Y, K) => { s.dx += X; s.dy += Y; moon.shipShadow(s, K); s.dx -= X; s.dy -= Y; }) },
  { name: "rocket", id: 7, x: moon.SHIP.x, y: moon.SHIP.foot, box: [94, moon.SHIP.foot - moon.SHIP.top + 2, 95, 26], n: 1, play: { fps: 1, rest: [0] }, draw: (b) => b.at(0, 0, 1, (s, X, Y, K) => { s.dx += X; s.dy += Y; moon.ship(s, K); s.dx -= X; s.dy -= Y; }) },
];
