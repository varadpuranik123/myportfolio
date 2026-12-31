// One table, looked at from one direction. The valley and the seat are the same view of the
// same solid things, only nearer, so walking up to the table changes nothing but the detail.
import { clamp, mix, norm, dot, hash3, fract, smooth, fbm, bayer, pick } from "./lib.mjs";
import { R } from "./world.mjs";
import { look, scene, props, weave, keyAt, rim, LCD, SPOT, TABLE } from "./still.mjs";

/** How much closer the seat is than the valley, and the corner of the valley it shows. */
export const NEAR = { x: 1076, y: 618, z: 8 };
const TILT = 0.47, DIST = 60, C = Math.cos(TILT), S = Math.sin(TILT);
export const CENTRE = [TABLE.x, 0, TABLE.z];
export const AXES = { right: [1, 0, 0], up: [0, C, S], back: [0, S, -C] };
const FAR = { per: 9.8, sx: 1172, sy: 678 };
/** Pixels to a unit and where the middle of the table lands, for a view enlarged by z. */
export const lens = (v) => ({ per: FAR.per * v.z, sx: (FAR.sx - v.x) * v.z, sy: (FAR.sy - v.y) * v.z });
export const WIDE = lens({ x: 0, y: 0, z: 1 }), SEAT = lens(NEAR);
/** Halfway there, on the straight line between the two. */
const HALF = Math.sqrt(NEAR.z), PART = (1536 - 1536 / HALF) / (1536 - 1536 / NEAR.z);
export const MIDDLE = { x: NEAR.x * PART, y: NEAR.y * PART, z: HALF };

const add = (a, b, k) => a.map((v, i) => v + b[i] * k);
/** Where a point on the table lands in the picture: x, y, pixels per unit there, distance. */
export function spot(p, { per, sx, sy }) {
  const v = add(p, CENTRE, -1), depth = DIST - dot(v, AXES.back), k = (per * DIST) / depth;
  return [sx + dot(v, AXES.right) * k, sy - dot(v, AXES.up) * k, k, depth];
}
/** A camera described by one thing it sees: how far, how large, and where that thing sits in the picture. */
export function eyeOn(anchor, { right, up, back, far, per, sx, sy, px, py }) {
  const o = add(add(add(anchor, back, far), right, -(sx - px) / per), up, -(py - sy) / per), f = per * far;
  return (x, y) => ({ o, d: norm([0, 1, 2].map((i) => right[i] * (x + 0.5 - px) + up[i] * (py - y - 0.5) - back[i] * f)) });
}
/** The table's own camera, described by a thing on it. */
export function seen(anchor, l = SEAT) {
  const [sx, sy, per, far] = spot(anchor, l);
  return { ...AXES, far, per, sx, sy, px: l.sx, py: l.sy };
}

/* turning a camera smoothly from one direction to another */
const quat = ({ right: r, up: u, back: b }) => {
  const m = [[r[0], u[0], -b[0]], [r[1], u[1], -b[1]], [r[2], u[2], -b[2]]], t = m[0][0] + m[1][1] + m[2][2];
  if (t > 0) { const s = Math.sqrt(t + 1) * 2; return [s / 4, (m[2][1] - m[1][2]) / s, (m[0][2] - m[2][0]) / s, (m[1][0] - m[0][1]) / s]; }
  const i = m[0][0] > m[1][1] && m[0][0] > m[2][2] ? 0 : m[1][1] > m[2][2] ? 1 : 2, j = (i + 1) % 3, k = (i + 2) % 3, s = Math.sqrt(1 + m[i][i] - m[j][j] - m[k][k]) * 2, q = [(m[k][j] - m[j][k]) / s, 0, 0, 0];
  q[i + 1] = s / 4; q[j + 1] = (m[j][i] + m[i][j]) / s; q[k + 1] = (m[k][i] + m[i][k]) / s;
  return q;
};
const axes = ([w, x, y, z]) => ({ right: [1 - 2 * (y * y + z * z), 2 * (x * y + z * w), 2 * (x * z - y * w)], up: [2 * (x * y - z * w), 1 - 2 * (x * x + z * z), 2 * (y * z + x * w)], back: [2 * (x * z + y * w), 2 * (y * z - x * w), 1 - 2 * (x * x + y * y)].map((v) => -v) });
function between(a, b, t) {
  const p = quat(a), q = quat(b);
  let c = p.reduce((n, v, i) => n + v * q[i], 0);
  if (c < 0) { c = -c; q.forEach((v, i) => { q[i] = -v; }); }
  const w = Math.acos(clamp(c, -1, 1)), s = Math.sin(w), [i, j] = s < 0.001 ? [1 - t, t] : [Math.sin((1 - t) * w) / s, Math.sin(t * w) / s];
  return axes(norm4(p.map((v, k) => v * i + q[k] * j)));
}
const norm4 = (q) => { const l = Math.hypot(...q); return q.map((v) => v / l); };
/** A camera part of the way from one to another. rise lifts the thing a little on its way; spin turns it about its own upright. */
export function blend(a, b, k, { rise = 0, spin = 0 } = {}) {
  let x = between(a, b, k);
  if (spin) { const c = Math.cos(spin), s = Math.sin(spin); x = { up: x.up, right: x.right.map((v, i) => v * c + x.back[i] * s), back: x.back.map((v, i) => v * c - x.right[i] * s) }; }
  const per = a.per * (b.per / a.per) ** k, along = Math.abs(b.per / a.per - 1) < 0.01 ? k : (per / a.per - 1) / (b.per / a.per - 1);
  return { ...x, per, far: 1 / mix(1 / a.far, 1 / b.far, k), sx: mix(a.sx, b.sx, mix(k, along, 0.5)), sy: mix(a.sy, b.sy, mix(k, along, 0.5)) - rise * Math.sin(k * Math.PI), px: mix(a.px, b.px, k), py: mix(a.py, b.py, k) };
}

/* ---------- colour ---------- */
/* small letters for the keys, three dots by five */
const FONT = Object.fromEntries("A25755 B65656 C34443 D65556 E74647 F74644 G34553 H55755 I72227 J11152 K55655 L44447 M57755 N65555 O25552 P65644 Q25531 R65655 S34216 T72222 U55557 V55552 W55775 X55255 Y55222 Z71247".split(" ").map((c) => [c[0], [...c.slice(1)].map(Number)]));
Object.assign(FONT, { 0: [7, 5, 5, 5, 7], 1: [2, 6, 2, 2, 7], 2: [7, 1, 7, 4, 7], 3: [7, 1, 3, 1, 7], 4: [5, 5, 7, 1, 1], 5: [7, 4, 7, 1, 7], 6: [7, 4, 7, 5, 7], 7: [7, 1, 2, 2, 2], 8: [7, 5, 7, 5, 7], 9: [7, 5, 7, 1, 7], "-": [0, 0, 7, 0, 0], "=": [0, 7, 0, 7, 0], "[": [6, 4, 4, 4, 6], "]": [3, 1, 1, 1, 3], ";": [0, 2, 0, 2, 4], "'": [2, 2, 0, 0, 0], ",": [0, 0, 0, 2, 4], ".": [0, 0, 0, 0, 2], "/": [1, 1, 2, 4, 4], "\\": [4, 4, 2, 1, 1], "`": [4, 2, 0, 0, 0], "<": [1, 2, 4, 2, 1], ">": [4, 2, 1, 2, 4], "^": [2, 5, 0, 0, 0] });
function legend(k) {
  if (!k.name) return false;
  const single = k.name.length === 1, size = single ? 0.62 : 0.34, cell = (size * k.tall) / 5, total = (k.name.length * 4 - 1) * cell, x0 = (k.wide - total) / 2, col = (k.u * k.wide - x0) / cell, row = ((k.v - (1 - size) / 2) * k.tall) / cell;
  if (col < 0 || row < 0 || row >= 5) return false;
  const i = Math.floor(col / 4), c = Math.floor(col - i * 4), glyph = FONT[k.name[i]];
  return !!glyph && c < 3 && !!(glyph[Math.floor(row)] & (4 >> c));
}
/** The written side of the postcard: a line down the middle, a stamp of Fuji and a wavy postmark. u, v run 0..1. */
function written(u, v, light, blank) {
  const x = u * 838, y = v * 576, edge = Math.min(x, y, 838 - x, 576 - y);
  // airmail stripes, so a white card shows on a white cloth
  if (edge < 15) { const s = fract((x + y) / 96); return edge < 3 ? [R.white, 0.9] : s < 0.27 ? [R.toy, 0.3] : s > 0.5 && s < 0.77 ? [R.tileBlue, 0.25] : [R.white, 0.9]; }
  const sx = x - 700, sy = y - 26, i = sx, j = sy, sw = 108, sh = 128;
  if (i > 0 && j > 0 && i < sw && j < sh) {
    const e = Math.min(i, j, sw - i, sh - j), hole = Math.hypot(((i + 4.5) % 9) - 4.5, Math.min(j, sh - j)) < 3 || Math.hypot(((j + 4.5) % 9) - 4.5, Math.min(i, sw - i)) < 3;
    if (!hole) {
      if (e < 8) return [R.white, 0.95];
      const a = (i - sw / 2) / (sw / 2), b = j / sh, top = 0.74 - 0.42 * Math.exp(-Math.abs(a) * 2.6), snow = b < top + 0.13 + 0.05 * Math.sin(i * 0.5);
      if (b > 0.84) return [R.grass, 0.5]; if (b > top) return snow ? [R.white, 0.95] : [R.sky, 0.72 - 0.2 * a];
      return Math.hypot(i - 78, j - 34) < 12 ? [R.toy, 0.62] : [R.heat, 0.95 - 0.5 * b];
    }
  }
  const wave = (y - 80 - 4 * Math.sin(x * 0.16)) / 11, q = Math.hypot(x - 628, y - 102);
  if (x > 596 && x < 746 && wave > -0.1 && wave < 4.2 && fract(wave + 0.1) < 0.18) return [R.dark, 0.7];
  if (Math.abs(q - 38) < 1.2 || Math.abs(q - 31) < 1.2) return [R.dark, 0.7];
  if (Math.abs(x - 444) < 1.2 && y > 60 && y < 536) return [R.white, 0.2];
  // from far away: the message and the four addresses
  if (!blank) {
    const line = (x0, x1, y0, h) => x > x0 && x < x1 && y > y0 && y < y0 + h;
    if (line(48, 320, 62, 20) || line(48, 230, 96, 20)) return [R.dark, 0.2];
    if (line(48, 390, 140, 11) || line(48, 330, 166, 11) || line(48, 110, 210, 11)) return [R.dark, 0.7];
    for (let k = 0; k < 4; k++) if (line(486, 486 + [130, 40, 100, 110][k], 226 + k * 58, 16)) return [R.toy, 0.2];
  }
  return [R.white, 0.62 + 0.4 * light];
}
/** The board's printed tracks: straight runs that turn at the crossings, with a dot where they meet. */
function tracks(x, z) {
  const g = 0.082, cx = Math.floor(x / g), cz = Math.floor(z / g), u = x / g - cx - 0.5, v = z / g - cz - 0.5, k = hash3(Math.floor(cx / 3), Math.floor(cz / 2), 41);
  if (Math.hypot(u, v) < 0.3 && hash3(cx, cz, 42) > 0.84) return 1;
  return Math.abs(k > 0.5 ? u : v) < 0.17 && hash3(k > 0.5 ? cx : cz, Math.floor((k > 0.5 ? cz : cx) / 6), 43) > 0.42 ? 0.8 : 0;
}
/** Clear violet plastic: thick and deep where you look along it, thin where you look straight through. */
function clear(h, light) {
  const { inside: q, face, a, b, c: y } = h, [x, , z] = q.at, e = rim(a, b), g = h.grain ?? 0.5, lit = q.lit, top = smooth(0.35, 0.8, h.n[1]), pass = q.what === "back" ? 1 : 0;
  if (h.shine > 0.3 + 0.4 * g) return [R.white, 1];
  if (smooth(0.9, 0.995, h.bounce) * (1 - face) * 1.6 > 0.35 + g * 0.8) return [R.white, 0.95];
  if (top < 0.5) {
    // the side: light runs along the plastic and gathers at its edges
    if (Math.abs(y - 0.205) < 0.013) return [R.violet, 0.16];
    if (y > 0.34 || y < 0.05) return [R.violet, 0.8];
    return [R.violet, 0.36 + 0.3 * light - 0.12 * Math.abs(y - 0.2) / 0.2 + 0.1 * pass - (Math.abs(y - 0.12) < 0.018 ? 0.16 : 0)];
  }
  // the wall seen edge on, a line of sun, a bright inner lip, then the thinning plastic
  if (e < 0.06) return e > 0.022 && e < 0.038 && h.sun > 0.62 ? [R.white, 0.95] : [R.violet, 0.26 + 0.26 * light];
  if (e < 0.08) return [R.violet, 0.92];
  if (e < 0.12) return [R.violet, 0.56 + 0.1 * light];
  // holes over the speaker: one in the middle, a ring of six, a ring of twelve
  const sx = a - 0.68, sz = b + 1.3, sr = Math.hypot(sx, sz), st = Math.atan2(sz, sx) / 6.2832;
  for (const [ring, n] of [[0.115, 6], [0.225, 12]]) { const t = fract(st * n) - 0.5; if (Math.hypot(sr - ring, (t * 6.2832 * ring) / n) < 0.03) return [R.violet, 0.02]; }
  if (sr < 0.026) return [R.violet, 0.02];
  const slant = fract((a * 0.8 + b * 0.55) * 0.42 + 0.3), shine = Math.abs(slant - 0.47) < 0.085 || Math.abs(slant - 0.625) < 0.022, up = (shine ? 0.12 : 0) + 0.12 * (light - 0.85);
  switch (q.what) {
    case "board": return [R.board, (tracks(x, z) ? 0.74 : 0.34) * (0.75 + 0.25 * lit) + up];
    case "chip": return [R.board, lit < 0.7 ? 0.14 : 0.03];
    case "rubber": return lit < 0.62 ? [R.violet, 0.34] : [R.silver, 0.6 + 0.12 * lit + up];
    case "metal": return [R.white, 0.4 + 0.6 * lit];
    case "post": return [R.violet, 0.36 + 0.12 * lit];
    case "speaker": { const s = Math.hypot(x - 0.68, z + 1.3); return s > 0.29 ? [R.silver, 0.5 + 0.3 * lit] : s < 0.09 ? [R.silver, 0.74 - 2 * s] : [R.violet, 0.3 + 0.12 * Math.sin(s * 70)]; }
    case "shield": { const fold = Math.abs(fract(z * 1.6 + 0.2) - 0.5) < 0.02 || Math.abs(Math.abs(x) - 0.88) < 0.012; return [R.violet, (fold ? 0.58 : 0.74 + 0.05 * Math.sin(x * 5 + z * 3)) + 0.06 * lit + up]; }
    default: return [R.violet, 0.8 + up];
  }
}
/** The name along the chin of the screen, five colours for five letters. */
const NAME = "VARAD", INKS = [["silver", 0.95], ["bloom", 0.9], ["gold", 0.8], ["water", 0.7], ["silver", 0.95]];
function glass(h, light) {
  const cell = 0.0225, col = (h.a + (NAME.length * 4 - 1) * cell / 2) / cell, row = (0.142 - h.b) / cell, i = Math.floor(col / 4), c = Math.floor(col - i * 4);
  if (h.sharp !== false && i >= 0 && i < NAME.length && c < 3 && row >= 0 && row < 5 && FONT[NAME[i]][Math.floor(row)] & (4 >> c)) return [R[INKS[i][0]], INKS[i][1]];
  const slant = fract((h.a * 0.8 + h.b * 0.55) * 0.42 + 0.3);
  return [R.dark, 0.1 + 0.16 * light + h.shine * 0.8 + (Math.abs(slant - 0.47) < 0.085 ? 0.12 : 0)];
}
const radius = (y) => 0.62 + 0.34 * Math.sqrt(clamp(y / 1.12));

/** What a ray has met, as a set of colours and a place in it, 0 to 1. blank leaves pages and screens clear for real words. */
export function tint(h, blank = false) {
  const light = 0.3 + 0.22 * h.ao + 0.52 * h.sun, { a, b } = h, P = R;
  switch (h.mat) {
    case "cloth": return [P.white, h.c ? 0.2 + 0.36 * h.ao + 0.42 * h.sun : 0.4 + 0.32 * h.ao + 0.3 * h.sun + weave(a, b)];
    case "china": return [P.white, 0.2 + 0.34 * h.ao + 0.52 * h.sun + h.shine * 0.4 - (Math.abs(Math.hypot(h.a, h.c) - 1.5) < 0.035 && h.b < 0.4 ? 0.45 : 0)];
    case "coffee": {
      // crema: a pale ring against the cup, a slow swirl, a few bubbles
      const q = Math.hypot(a, h.c), t = Math.atan2(h.c, a) + q * 3.4, edge = radius(b) - 0.05 - q, sx = Math.cos(t) * q, sz = Math.sin(t) * q;
      const swirl = fbm(sx * 2.6 + 5, sz * 2.6, 4, 4), ring = smooth(0.2, 0.02, edge + 0.22 * (fbm(a * 6, h.c * 6, 2, 3) - 0.5)), milk = smooth(0.52, 0.66, swirl) * smooth(0.02, 0.3, edge);
      const cell = 11, cx = Math.floor(a * cell), cz = Math.floor(h.c * cell), bub = hash3(cx, cz, 8) > 0.86 && Math.abs(Math.hypot(fract(a * cell) - 0.5, fract(h.c * cell) - 0.5) - 0.32) < 0.12 && edge < 0.4;
      return [P.coffee, 0.16 + 0.12 * h.sun + 0.5 * ring + 0.32 * milk + (bub ? 0.2 : 0) + h.shine * 0.8];
    }
    case "silver": { const m = 0.5 + 0.5 * Math.sin(h.n[1] * 5 + h.n[0] * 4); return [P.silver, 0.26 + 0.5 * m * h.ao + 0.3 * h.sun + h.shine]; }
    case "bread": return [P.bread, 0.16 + 0.72 * light + 0.12 * Math.sin(Math.atan2(h.a, 1.9 - h.c) * 17)];
    case "soaked": return [P.bread, 0.02 + 0.44 * light + 0.08 * Math.sin(Math.atan2(h.a, 1.9 - h.c) * 17)];
    case "crumb": case "soakedcrumb": { const hole = fbm(h.b * 9, h.c * 9, 3, 3); return h.mat === "crumb" ? [P.bread, 0.74 + 0.26 * light - (hole > 0.56 ? 0.2 : 0)] : [P.bread, 0.3 + 0.24 * light - (hole > 0.56 ? 0.16 : 0)]; }
    case "glass": return [P.water, 0.5 + 0.4 * h.sun + h.shine];
    case "stem": return [P.wood, 0.34 + 0.5 * light];
    case "seed": return [P.gold, 0.4 + 0.4 * light];
    case "gold": return [P.gold, 0.3 + 0.7 * light];
    case "white": return [P.white, 0.4 + 0.7 * light];
    case "red": return [P.toy, 0.3 + 0.64 * light];
    case "shell": return [P.silver, 0.44 + 0.5 * light + h.shine * 0.5];
    case "hinge": return [P.dark, 0.35 + 0.3 * light];
    case "well": return [P.silver, 0.24 + 0.3 * light];
    case "pad2": return [P.silver, 0.62 + 0.4 * light - (Math.min(0.86 - Math.abs(a), b + 1.6, -0.48 - b) < 0.02 ? 0.4 : 0)];
    case "key": { const k = keyAt(a, b); return k && h.sharp && legend(k) ? [P.dark, 0.62] : [P.white, 0.56 + 0.42 * light - (k && k.v > 0.9 ? 0.25 : 0)]; }
    case "screen": {
      const u = (a + 2.2) / 4.4, v = 1 - (b - 0.16) / 2.82;
      if (u < 0 || u > 1 || v < 0 || v > 1) return [P.dark, Math.hypot(a, b - 3.0) < 0.025 ? 0.9 : 0.12];
      if (blank) return [P.white, 1];
      // the list of projects: a heading and two tiles, the first one chosen
      if (v < 0.17) return [P.white, v > 0.06 && v < 0.115 && u > 0.04 && u < 0.3 ? 0 : 1];
      const right = u > 0.5, x = right ? (u - 0.52) / 0.43 : (u - 0.05) / 0.43, y = (v - 0.18) / 0.75;
      if (x < 0 || x > 1 || y > 1) return [P.white, 1];
      if (y > 0.8) return Math.abs(y - 0.9) < 0.035 && x > 0.1 && x < 0.75 ? [P.white, right ? 0 : 1] : right ? [P.white, 0.94] : [P.tileBlue, 0];
      if (right) return Math.abs(y - 0.5) < 0.03 && x > 0.2 && x < 0.8 || Math.abs(y - 0.7) < 0.03 && x > 0.3 && x < 0.7 ? [P.white, 1] : [P.dark, 0.06];
      return Math.abs(fract(x * 3) - 0.5) < 0.36 && y > 0.1 && y < 0.95 ? [P.white, Math.abs(fract(y * 6) - 0.5) < 0.12 ? 0.5 : 1] : [P.toy, 0.98];
    }
    case "cover": return [P.oak, 0.34 + 0.5 * light];
    case "leaves": return [P.white, 0.5 + 0.42 * light - (Math.abs(fract(a * 24) - 0.5) < 0.2 ? 0.24 : 0)];
    case "page": {
      const fold = smooth(0.16, 0, Math.abs(a));
      if (blank) return [P.white, 0.62 + 0.42 * light - 0.36 * fold];
      // his portrait on the left, a heading and a few lines on the right
      const px = (a + 1.06) * Math.cos(0.05) + (b - 0.32) * Math.sin(0.05), py = (b - 0.32) * Math.cos(0.05) - (a + 1.06) * Math.sin(0.05);
      if (Math.abs(px) < 0.62 && py < 0.66 && py > -0.8) { if (Math.abs(px) > 0.54 || py > 0.58 || py < -0.52) return [P.white, py < -0.6 && py > -0.68 && Math.abs(px) < 0.34 ? 0 : 0.98]; const f = Math.hypot(px, (py + 0.02) * 0.86); return [P.dark, f < 0.26 ? 0.95 : f < 0.4 && py > 0 ? 0.35 : hash3(Math.floor(px * 14), Math.floor(py * 14), 4) > 0.86 ? 0.9 : 0.02]; }
      const row = (1.12 - b) / 0.155, i = Math.floor(row), line = a > 0.3 && i >= 0 && i < 11 && ![2, 5].includes(i) && a < 0.3 + [1.25, 1.05, 0, 1.5, 0.9, 0, 0.95, 1.5, 1.42, 1.5, 1.2][i] && Math.abs(fract(row) - 0.4) < (i < 2 || i === 6 ? 0.3 : 0.17);
      return [P.white, 0.6 + 0.44 * light - (line ? 0.7 : 0) - 0.4 * fold];
    }
    case "pen": return [P.dark, 0.3 + 0.5 * light + h.shine];
    case "case": return clear(h, light);
    case "bezel": return glass(h, light);
    case "lcd": { if (blank) return [P.grass, 0.9]; const u = (a + LCD.w) / (2 * LCD.w), v = (LCD.z + LCD.h - b) / (2 * LCD.h); const pile = [[0.42, 0.42, -0.2, 1], [0.6, 0.42, 0.22, 2], [0.62, 0.62, -0.12, 3], [0.38, 0.6, 0.16, 0]].map(([cx, cy, t, k]) => { const p = (u - cx) * Math.cos(t) + (v - cy) * 0.82 * Math.sin(t), q = (v - cy) * 0.82 * Math.cos(t) - (u - cx) * Math.sin(t); return Math.abs(p) < 0.17 && Math.abs(q) < 0.11 ? [k, p, q] : null; }).filter(Boolean).pop(); return pile ? (Math.abs(pile[1]) > 0.15 || Math.abs(pile[2]) > 0.09 ? [P.white, 1] : [[P.white, 0.8], [P.board, 0.7], [P.white, 0.95], [P.dark, 0.3]][pile[0]]) : [P.grass, 0.9]; }
    case "pad": return [P.dark, 0.2 + 0.4 * light + h.shine];
    case "button": return [P.dark, 0.24 + 0.4 * light + h.shine];
    case "card": {
      const u = (a + 1.6) / 3.2, v = 1 - b / 2.2, e = Math.min(u * 3.2, (1 - u) * 3.2, v * 2.2, (1 - v) * 2.2);
      if (e < 0.13) return [P.white, 1];
      if (Math.abs(u - 0.84) < 0.075 && Math.abs(v - 0.22) < 0.12) return [P.toy, 0.62];
      const top = 0.74 - 0.44 * Math.exp(-Math.abs(u - 0.42) * 5.4);
      return v > 0.82 ? [P.grass, 0.55] : v > top ? [P.cloud, v < top + 0.14 ? 0.95 : 0.12] : [P.sky, 0.75 - 0.6 * v];
    }
    case "back": return written((a + 1.6) / 3.2, 1 - b / 2.2, light, blank);
    case "block": return [P.oak, 0.5 + 0.5 * light];
    default: return [P.white, 0.7];
  }
}
export const paint = (h, x, y, blank) => { h.grain = bayer(x, y); const [ramp, v] = tint(h, blank); return pick(ramp, v, x, y, 0.75); };

/* ---------- looking at the table ---------- */
/** The part of the wide picture the table and both chairs can reach, with room to spare so nothing is ever sliced off. */
export const nearby = (x, y) => x > 990 && x < 1354 && y > 596 && y < 802;
export const MOVE = ["pot", "postcard", "laptop", "croissant", "notebook", "console", "mug"]; // far to near
export const STAY = ["dish", "plate", "jar", "cup2", "stand", "chairL", "chairR"];
const fields = new Map();
const field = (names) => { const key = names.join(); if (!fields.has(key)) { const set = props(names); fields.set(key, (x, y, z) => scene(x, y, z, set)); } return fields.get(key); };
/** What is at this pixel, with these things on the table. */
export function glance(x, y, l, names, fine) {
  const { o, d } = eyeOn(CENTRE, seen(CENTRE, l))(x, y);
  return look(o, d, field(names), { from: DIST - 16, far: DIST + 22, fine, floor: -TABLE.floor });
}
/** The same from far away: four looks for every pixel, so small things stay tidy. */
export function glimpse(x, y, l, names) {
  const votes = new Map();
  let id = 0, met = 0;
  for (const [i, j] of [[-0.25, -0.25], [0.25, -0.25], [-0.25, 0.25], [0.25, 0.25]]) {
    const h = glance(x + i, y + j, l, names, 0.03);
    if (!h) continue;
    met++; id = Math.max(id, h.id);
    const [ramp, v] = tint(h), n = votes.get(ramp) ?? [0, 0];
    votes.set(ramp, [n[0] + 1, n[1] + clamp(v)]);
  }
  if (met < 2) return null;
  const [ramp, [n, sum]] = [...votes].sort((a, b) => b[1][0] - a[1][0])[0];
  return { c: pick(ramp, sum / n, x, y, 0.6), id };
}
export { bayer, SPOT, TABLE };
