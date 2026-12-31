/**
 * Two valleys falling into each other. Nothing explodes, and nothing breaks before it is touched:
 * the world above comes down slowly and in one piece, a little askew. Where it meets ours, summit
 * on summit and roof on roof, both are crushed, and only there. The dust is born in the crush, a
 * wisp at first; it swells, rolls outwards and joins up, until there is nothing else to see. When
 * it clears, the valley is as it was.
 *
 * The parts come from scripts/scenery/valley-parts.mjs: every dot of the picture knows which
 * piece it breaks off with. At second 0 this is the wallpaper itself, whatever the hour.
 */
import type { Light, Moving } from "./acts";

type Ramp = [lo: number, n: number];
type Valley = { sky: number[]; meet: number; peak: number; curve: number; soil: Ramp; cloud: Ramp; heat: Ramp; rock: Ramp; stone: Ramp };
/* the rows of the world above that are painted for it alone: from which one, and how many */
const ON = 752, MORE = 512;
const W = 1536, H = 864, MEET = 290, PEAK = 640, CURVE = 0.00011;
/* the world above sets off, and has come this far down when it stops; the dust has covered everything;
   behind it all is put back; and it has cleared again */
const SET_OFF = 0.8, COMING = 25, DEEP = 560, FULL = 29.4, SWAP = 29.7, CLEAR = 29.9, ROUND = 38.6;

/** It gives its own light, so it is the same at any hour: from the crust to the hottest part. */
const LAVA = [[74, 12, 10], [168, 24, 14], [226, 50, 16], [255, 96, 20], [255, 148, 30], [255, 200, 54], [255, 240, 150]];

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = (a: number, b: number, v: number) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const hash1 = (n: number) => { let h = (Math.imul(n, 374761393) + 1560283447) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16; return (h >>> 0) / 4294967296; };

/** How far along the fall is, from 0 to 1: it sets off gently, and then keeps the same slow pace. */
const pressed = (t: number) => (t >= SWAP ? 0 : clamp((t - SET_OFF) / COMING) ** 1.12);
export const sunk = (t: number) => DEEP * pressed(t);
/** It leans as it is crushed: the left goes first. */
const askew = (t: number) => (t >= SWAP ? 0 : -0.052 * smooth(2.5, 22, t));
/** The line where the two worlds meet, in each column. */
const middle = (x: number, t: number) => MEET + 0.5 * (CURVE * (x - PEAK) ** 2 + sunk(t) + askew(t) * (x - PEAK));

/* ---------- shaders ---------- */
const COMMON = `#version 300 es
precision highp float; precision highp int; precision highp usampler2D; precision highp sampler2D;
uniform float now, sunk, askew, dim, haze; uniform sampler2D colours, noise, fate, land; uniform usampler2D ground, things, skies, nearer;
const float MEET = ${MEET}., PEAK = ${PEAK}., CURVE = ${CURVE};
float sm(float a, float b, float v) { float t = clamp((v - a) / (b - a), 0., 1.); return t * t * (3. - 2. * t); }
float hash(float n) { return fract(sin(n * 127.1 + 3.7) * 43758.5453); }
float bayer(vec2 p) { ivec2 q = ivec2(p) & 3; int m[16] = int[16](0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5); return (float(m[q.y * 4 + q.x]) + .5) / 16.; }
float middle(float x) { float d = x - PEAK; return MEET + .5 * (CURVE * d * d + sunk + askew * d); }
vec3 ink(uint c) { return texelFetch(colours, ivec2(int(c), 0), 0).rgb; }
vec3 lit(uint base, uint over, bool far) { vec3 c = ink(base); if (far) c = mix(c, ink(3u), .15); vec4 o = texelFetch(colours, ivec2(int(over), 1), 0); return mix(c, o.rgb, o.a); }
/** Shades worked out for this moment: 0 to 15 dust, 16 to 31 torn earth, 32 to 47 broken stone, 48 to 63 lava. */
vec3 shade(float row, float v, vec2 p) { float q = clamp(v, 0., 1.) * 11. + (bayer(p) - .5) * .95; return texelFetch(colours, ivec2(int(row) * 16 + int(clamp(floor(q + .5), 0., 11.)), 2), 0).rgb; }
`;
const HERE = `vec2 here() { return vec2(gl_FragCoord.x - .5, ${H}. - .5 - gl_FragCoord.y); }
`;
const FULLSCREEN = `#version 300 es
void main() { vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); gl_Position = vec4(p * 2. - 1., .999, 1.); }`;
const place = "gl_Position = vec4(s.x / 768. - 1., 1. - s.y / 432.,";

/** Everything that has not come loose yet, and what is left where it has. */
const REST = `${COMMON}${HERE}
uniform vec2 heat; out vec4 dot4;
uint name(uvec4 c) { return c.b + c.a * 256u; }
float when(uint id, bool far) { vec4 f = texelFetch(fate, ivec2(int(id) & 63, int(id) >> 6), 0); return far ? f.g : f.r; }
vec4 look(ivec2 s, bool far, vec2 p) {
  // the world above goes on past the edge of our own picture
  if (far && s.y >= ${ON}) return vec4(lit(texelFetch(nearer, ivec2(s.x, min(s.y - ${ON}, ${MORE - 1})), 0).r, 0u, true), 1.);
  if (s.y < 0 || s.y >= ${H}) return vec4(0.);
  uvec4 t = texelFetch(things, s, 0); uint i = name(t);
  if (i > 0u && now < when(i, far)) return vec4(lit(t.r, far ? 0u : t.g, far), 1.);
  uvec4 k = texelFetch(skies, s, 0);
  if (k.a == 0u) return vec4(0.);
  uvec4 g = texelFetch(ground, s, 0); i = name(g); float w = when(i, far);
  if (now < w) {
    float open = clamp((now - w + 1.1) / 1.1, 0., 1.); vec3 c = lit(g.r, far ? 0u : g.g, far);
    if (open > 0.) { int wide = open > .55 ? 2 : 1; bool edge = name(texelFetch(ground, min(s + ivec2(wide, 0), ivec2(${W - 1}, ${H - 1})), 0)) != i || name(texelFetch(ground, min(s + ivec2(0, open > .8 ? 2 : 1), ivec2(${W - 1}, ${H - 1})), 0)) != i; if (edge && open > bayer(p) * .7) return vec4(shade(1., .04, p), 1.); }
    return vec4(c, 1.);
  }
  if (k.a == 2u) return vec4(0.);
  // torn earth: darkest under the edge that is still standing
  vec4 e = texture(noise, vec2(s) / vec2(210., 118.)), f = texture(noise, vec2(s) / vec2(64., 40.) + .37); float under = 0., n = .6 * e.r + .4 * f.r, seam = fract((float(s.y) + 26. * e.r + 5. * f.r) / 21.);
  for (int j = 1; j <= 3; j++) { ivec2 u = s - ivec2(0, j * 3); if (u.y >= 0 && now < when(name(texelFetch(ground, u, 0)), far)) under = max(under, 1. - float(j) * .25); }
  return vec4(shade(1., .06 + .3 * n + .55 * (.5 - e.b) + .3 * (.5 - f.b) + .2 * (.5 - f.g) + (seam < .16 ? .14 : 0.) - .2 * under, p), 1.);
}
/** How much of it glows here: most where the summits were, until the dust takes over. */
float molten(float x) { return sm(250., 50., abs(x - PEAK)) * sm(1.4, 4., now) * (1. - .8 * sm(16., 23., now)); }
/** Lava on its way down a mountain, in the mountain's own picture: how bright, or 0. */
float stream(vec2 q) {
  float down = q.y - MEET - 4., bright = 0.; if (down < 0. || now < 2. || q.y > 440. + 20. * texture(noise, vec2(q.x / 46., .3)).r) return 0.;
  for (int i = 0; i < 9; i++) {
    float n = float(i), len = (now - 1.8 - 3.4 * hash(n * 3.7 + 1.)) * (24. + 12. * hash(n + 3.)), lean = (n - 4.) * .235 + .14 * (hash(n + 9.) - .5), x = PEAK + lean * down * (1. + down * .0016) + 5. * sin(down * .075 + n * 1.9) + 2. * sin(down * .21 + n);
    if (down > len) continue;
    float w = (2.6 + 4.6 * texture(noise, vec2(down / 80., n * .17)).r + down * .022) * min(1., .35 + (len - down) / 16.), off = abs(q.x - x) / w;
    if (off < 1.35) bright = max(bright, off > 1.1 ? .04 : .2 + .56 * (1. - off * off) + .62 * (texture(noise, vec2(n * .3 + q.x / 60., down / 70. - now * .32)).r - .5));
  }
  return bright;
}
/** Half as high as the heap stands in this column, above the line or below it. */
float heap(float x, float up) {
  float ground = 0.; for (int i = -2; i <= 2; i++) ground = max(ground, texelFetch(land, ivec2(clamp(x + float(i) * 17., 0., ${W - 1}.), 0), 0).r);
  float pile = 2. * (middle(x) - ground); if (pile < 1.) return 0.;
  return min(3. + pile * .3, 54.) * (.25 + .95 * texture(noise, vec2(x / 420., .13 + up * .31)).r + .7 * texture(noise, vec2(x / 120., .57 + up * .22)).r);
}
/** The scattered point nearest to q: its cell in xy, and how far off we are in zw. */
vec4 lump(vec2 q, float seed) {
  vec2 at = floor(q); vec4 best = vec4(0.); float a = 9.;
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { vec2 n = at + vec2(i, j); float h = hash(dot(n, vec2(17.3, 59.7)) + seed); vec2 d = q - n - .1 - .8 * vec2(h, hash(h * 91. + 1.)); float t = h * 40., l = length(vec2(d.x * cos(t) + d.y * sin(t), (d.y * cos(t) - d.x * sin(t)) * (1. + h))); if (l < a) { a = l; best = vec4(n, d); } }
  return best;
}
/** Loose earth and dust, and in it whatever is left of the houses, trees and fields that stood here: always pushed outwards. */
vec4 wreck(vec2 p, float mid) {
  float up = p.y < mid ? 1. : 0., side = up > .5 ? -1. : 1., big = mix(9., 19., sm(330., 580., mid)), on = abs(p.y - mid) - now * 3.4; vec2 grain = vec2(5., 3.6);
  // the larger bits lie on top, here and there
  for (int k = 0; k < 2; k++) {
    vec2 size = big * (k == 0 ? vec2(1.5, 1.) : vec2(.72, .5)); vec4 c = lump(vec2(p.x, on) / size, up * 5. + float(k) * 11.); float id = hash(dot(c.xy, vec2(17.3, 59.7)) + up * 5. + float(k) * 11.), t = hash(id * 71.) * 3.14, x = (c.x + .5) * size.x, y = (c.y + .5) * size.y + now * 3.4;
    if (id > (k == 0 ? .42 : .6)) continue;
    vec2 d = vec2(c.z * cos(t) + c.w * sin(t), c.w * cos(t) - c.z * sin(t)); float l = max(abs(d.x) * (.7 + hash(id * 13.)), max(abs(d.y) * 1.7, abs(d.x * .6 + d.y) * 1.25));
    if (l > .44 || y > heap(x, up)) continue;
    float light = dot(vec2(c.z, c.w * side), vec2(-.5, -.85)) > .04 + .2 * (hash(id * 29.) - .5) ? .7 : .3; light += .22 * (hash(id * 37.) - .5);
    float kind = hash(id * 83.), warm = molten(x); if (light < .45 && warm > hash(id * 47.) * 1.3) return vec4(shade(3., .06 + .42 * warm, p), 1.);
    if (kind < .3) return vec4(shade(1., light + .06, p), 1.);
    if (kind < .5) return vec4(mix(shade(2., light, p), shade(1., light, p), .5), 1.);
    int column = int(clamp(x + c.z * size.x, 0., ${W - 1}.)); ivec2 from = ivec2(column, min(int(texelFetch(land, ivec2(int(clamp(x, 0., ${W - 1}.)), 0), 0).r + 6. + 120. * hash(id * 53.) + c.w * size.y), ${H - 1}));
    uvec4 g = texelFetch(things, from, 0); if (g.b + g.a == 0u) g = texelFetch(ground, from, 0);
    return vec4(mix(ink(g.r), shade(1., light, p), .3) * (.55 + .62 * light), 1.);
  }
  vec4 c = lump(vec2(p.x, on) / grain, up * 3. + 31.); vec2 at = (c.xy + .5) * grain + vec2(0., now * 3.4);
  float top = heap(at.x, up); if (at.y > top) return vec4(0.);
  // between the lumps it is still liquid
  float hot = molten(at.x), vein = abs(texture(noise, vec2(at.x / 170. + up * .3, on * side / 120. + now * .006)).r - .47); if (hot > 0. && vein < .15 * hot) return vec4(shade(3., .18 + .74 * hot * (1. - vein / (.15 * hot)) + .18 * sin(now * 2.6 + at.x * .06), p), 1.);
  vec4 n = texture(noise, vec2(at.x, on * side) / 150. + up * .4), f = texture(noise, vec2(at.x, on * side) / 52. + .3);
  // lit from above, dark in the seam and in the hollows, dusty where it has just come to rest
  float v = .44 + 1.1 * (.5 - n.b) * .6 + .5 * (.5 - f.b) + .3 * (.5 - f.g) + .5 * (f.r - .45) + .16 * (hash(c.x * 3.1 + c.y * 7.7) - .5) - .22 * c.w * side - .26 * sm(12., 0., at.y) + .1 * sm(.5, 1., at.y / top);
  return vec4(shade(n.r + .3 * f.r > .74 ? 0. : 1., v, p), 1.);
}
void main() {
  vec2 p = here(); ivec2 s = ivec2(p); float dx = p.x - PEAK, mid = middle(p.x), line = now < .5 ? MEET : mid;
  float over = floor(2. * MEET - p.y + sunk + askew * dx + CURVE * dx * dx + .5), pile = 2. * (mid - texelFetch(land, ivec2(s.x, 0), 0).r);
  vec4 c = vec4(0.);
  if (p.y >= line - 2.) c = look(s, false, p);
  if (c.a == 0. && p.y < line + (pile > 2. ? 1. : 60.)) c = look(ivec2(s.x, int(over)), true, p);
  // it runs down both mountains, until there is no mountain left
  if (now > 2.4 && now < 17. && c.a > 0. && abs(dx) < 260.) { float v = stream(vec2(p.x, p.y >= line - 2. ? p.y : over)); if (v > 0.) c.rgb = shade(3., v, p); }
  // the light hangs between the two summits, wherever those are now
  uvec4 k = texelFetch(skies, s, 0), high = texelFetch(skies, ivec2(s.x, max(0, s.y - int(middle(PEAK) - MEET + .5))), 0);
  if (c.a == 0.) c = vec4(lit(high.r, high.g, false), 1.);
  // and everything around the lava is lit by it, dot by dot
  float glow = molten(p.x) * exp(-length(vec2(dx, (p.y - mid) * 1.25)) / 84.) * (.86 + .14 * sin(now * 3.1) * sin(now * 1.7)); if (glow * 1.15 > bayer(p) + .04) c.rgb = mix(c.rgb, texelFetch(colours, ivec2(53, 2), 0).rgb, .5);
  // the light between the summits, until they are crushed
  float q = length(vec2(dx, (p.y - MEET) * 1.5)) / 72.; vec2 cell = vec2(p.x, p.y - MEET + 96.);
  bool heart = abs(dx) < 76.5 && abs(p.y - MEET) < 50.5 && 1.2 - q * 1.2 > bayer(cell) && bayer(p) > sm(.8, 3.4, now);
  if (heart) c.rgb = ink(uint(heat.x + clamp(floor(clamp(1.12 - q * .95, 0., 1.) * (heat.y - 1.) + (bayer(cell) - .5) * .95 + .5), 0., heat.y - 1.)));
  // what has been ground up between them, heaped along the line; it throws a shadow on the land
  if (pile > 1. && now > 1. && abs(p.y - mid) < 96.) {
    float up = p.y < floor(mid) ? 1. : 0., high = heap(p.x, up), off = abs(p.y - mid);
    vec4 w = off < high + 22. ? wreck(p, floor(mid)) : vec4(0.);
    if (w.a > 0.) c.rgb = w.rgb; else if (off < heap(p.x - 3., up) + 7. - 5. * bayer(p)) c.rgb *= .68;
  }
  if (k.b > 0u && bayer(p) > sm(1., 5., now)) { vec4 o = texelFetch(colours, ivec2(int(k.b), 1), 0); c.rgb = mix(c.rgb, o.rgb, o.a); }
  float thick = haze * (.5 + .5 * exp(-abs(p.y - mid) / 190.));
  dot4 = vec4(mix(c.rgb * (1. - dim), texelFetch(colours, ivec2(8, 2), 0).rgb, thick), 1.);
}`;

/** The pieces that have come loose, on their way to the other world. */
const PIECE_V = `${COMMON}
layout(location = 0) in vec4 box; layout(location = 1) in vec4 at; layout(location = 2) in vec4 who;
flat out vec4 turn, me; flat out vec2 home, centre;
void main() {
  float luck = who.w, age = now - who.z, life = 2.2 + 1.9 * luck, k = age / life;
  vec2 c = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2. - 1.;
  gl_Position = vec4(2., 2., 2., 1.);
  if (age <= 0. || k >= 1. || at.w < 1.5 && hash(who.x + 21. + who.y) > (at.w > .5 && abs(at.x - PEAK) < 210. ? .17 : .36)) return;
  // squeezed out sideways, then it drops back onto the ground it came from
  float side = at.x < PEAK - 200. ? (hash(who.x + 8.) > .5 ? 1. : -1.) : sign(at.x - PEAK + 40. * (luck - .5)), a = (hash(who.x + 3.) - .5) * 4.2 * k * k + side * .25 * k, size = 1., near = max(.35, 1. - at.z / 3200.);
  float x = at.x + side * (16. + 74. * hash(who.x + 5.)) * near * (.45 * k + .55 * k * k), y = max(at.y, middle(at.x) + 3.) + near * (-26. * luck * k + 128. * k * k), d = x - PEAK;
  bool far = who.y > .5; if (far) y = 2. * MEET - y + CURVE * d * d + sunk + askew * d;
  float thick = at.w < 1.5 ? min((box.w - box.y) * .4, 1.5 + 4. * clamp(300. / at.z, 0., 1.6)) : 0., r = (length(max(at.xy - box.xy, box.zw - at.xy)) + thick) * size + 1.5;
  turn = vec4(cos(a), sin(a), size, k); me = vec4(who.x, who.y, at.w, thick); home = at.xy; centre = floor(vec2(x, y) + .5);
  vec2 s = centre + .5 + c * r;
  ${place} (.36 + .4 * clamp(log(at.z / 84.) / 3.4, 0., 1.)) * 2. - 1., 1.);
}`;
const PIECE_F = `${COMMON}${HERE}
flat in vec4 turn, me; flat in vec2 home, centre; out vec4 dot4;
bool mine(ivec2 s) { if (s.x < 0 || s.y < 0 || s.x >= ${W} || s.y >= ${H}) return false; uvec4 c = me.z > 1.5 ? texelFetch(things, s, 0) : texelFetch(ground, s, 0); return c.b + c.a * 256u == uint(me.x); }
void main() {
  vec2 p = here(), o = p - centre; bool far = me.y > .5; if (far) o.y = -o.y;
  o = vec2(o.x * turn.x + o.y * turn.y, o.y * turn.x - o.x * turn.y) / turn.z;
  vec2 s = home + o; ivec2 q = ivec2(floor(s + .5));
  if (turn.w > .72 && bayer(p) < (turn.w - .72) * 3.6) discard;
  if (mine(q)) { uvec4 c = me.z > 1.5 ? texelFetch(things, q, 0) : texelFetch(ground, q, 0); vec3 is = lit(c.r, far ? 0u : c.g, far); if (me.z < 1.5) is = mix(is, shade(1., .2 + .7 * dot(is, vec3(.3, .5, .2)), p), .55 + .3 * turn.w); else is = mix(is, shade(1., .15 + .75 * dot(is, vec3(.3, .5, .2)), p), .12 + .4 * turn.w); dot4 = vec4(is * (1. - dim), 1.); }
  else {
    // a slab of land has earth under it
    if (me.w < .8) discard;
    float deep = 0.;
    for (int j = 1; j <= 6; j++) if (mine(q - ivec2(0, int(float(j) * me.w / 6. + .5)))) { deep = float(j) / 6.; break; }
    if (deep == 0.) discard;
    dot4 = vec4(shade(me.z > .5 ? 2. : 1., .52 - .3 * deep + .3 * (texture(noise, s / 34.).r - .5), p) * (1. - dim), 1.);
  }
}`;

/** Dust: every puff is a ball that swells, rolls and drifts; together they are one cloud. */
const PUFF_V = `${COMMON}
layout(location = 0) in vec4 a; layout(location = 1) in vec4 b; layout(location = 2) in vec4 c;
flat out vec4 ball, look; flat out float fresh;
void main() {
  vec2 q = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2. - 1.;
  float age = now - a.w, gone = clamp((now - c.w) / (c.y > 2. ? 2.2 : 3.4), 0., 1.);
  gl_Position = vec4(2., 2., 2., 1.);
  if (age <= 0. || gone >= 1.) return;
  if (c.y > 8.) {
    // a drop of lava: thrown out, and pulled back by the world it came from
    float k = age / (c.w - a.w); if (k >= 1.) return;
    vec2 at = a.xy + b.xy * age + vec2(0., .5 * b.w * age * age); float r = max(1.2, a.z * (1. - .55 * k));
    ball = vec4(floor(at + .5), r, c.x); look = vec4(c.y, c.z, k, 0.); fresh = 0.;
    vec2 s = at + .5 + q * (r + 1.); gl_Position = vec4(s.x / 768. - 1., 1. - s.y / 432., 0., 1.);
    return;
  }
  float slow = (1. - exp(-b.z * age)) / b.z, wind = max(0., now - ${CLEAR.toFixed(1)}), seed = c.x;
  vec2 o = a.xy + b.xy * slow + vec2(5. * sin(now * .5 + seed * 9.), b.w * age + 4. * cos(now * .43 + seed * 5.)) - vec2(9., 3.) * pow(wind, 1.6) * (.6 + 1.1 * hash(seed));
  float grown = 1. - exp(-age * (c.y > 2. ? 1.3 : .34)), r = a.z * (.05 + .95 * grown) * (1. + .012 * age + .3 * gone);
  ball = vec4(floor(o + .5), r, seed); look = vec4(c.y, c.z, gone, age * (b.x < 0. ? -1. : 1.)); fresh = 1. - sm(.2, 2.6, age);
  vec2 s = o + .5 + q * (r + 1.);
  ${place} 0., 1.);
}`;
const PUFF_F = `${COMMON}${HERE}
flat in vec4 ball, look; flat in float fresh; out vec4 dot4;
void main() {
  vec2 p = here(), d = (p - ball.xy) / ball.z;
  if (look.x > 8.) { float l = length(d); if (l >= 1.) discard; dot4 = vec4(shade(3., .98 - .4 * l * l - .7 * look.z, p), 1.); gl_FragDepth = look.y; return; }
  float roll = look.w * .1, cs = cos(roll), sn = sin(roll);
  vec2 t = vec2(d.x * cs + d.y * sn, d.y * cs - d.x * sn) * min(.3, .1 + ball.z * .0013) + vec2(fract(ball.w * 7.13), fract(ball.w * 3.71));
  vec4 n = texture(noise, t);
  float small = clamp(1.3 - ball.z / 46., 0., 1.), rim = mix(.7 + .42 * n.r, .34 + 1.02 * n.r, small), l = length(d) / rim;
  if (l >= 1.) discard;
  float h = sqrt(1. - l * l), g = bayer(p); bool thin = look.x > 2.; float tone = thin ? look.x - 4. : look.x;
  // the rim is never a line: it thins out, dot by dot
  if ((1. - l) * (thin ? .8 : 2.1 - 1.3 * fresh) < g * (thin ? 1.15 : 1.) + (thin ? .06 + 1.1 * look.z : 0.)) discard;
  if (look.z > 0. && n.r * .5 + .55 * h < look.z * 1.3 + .3 * (g - .5)) discard;
  vec2 lean = n.gb * 2. - 1.; lean = vec2(lean.x * cs - lean.y * sn, lean.y * cs + lean.x * sn);
  vec3 face = normalize(vec3(d / rim * .7 - lean * mix(.62, .34, clamp(ball.z / 110., 0., 1.)), h * .8 + .4));
  vec4 far = texture(noise, p / vec2(980., 700.) + vec2(now * .006, -now * .004));
  float v = .4 + .4 * dot(face, normalize(vec3(-.42, -.8, .42))) + .24 * (n.r - .45) - .16 * d.y + .66 * (far.r - .45) + tone;
  dot4 = vec4(shade(0., v, p), 1.);
  gl_FragDepth = clamp(look.y - h * ball.z * .0009 - n.r * .006, .001, .998);
}`;
/** The last of the gaps, once the dust is all there is. */
const FILL = `${COMMON}${HERE}
uniform float cover, reach; out vec4 dot4;
void main() {
  vec2 p = here(); float a = texture(noise, p / 620. + vec2(now * .012, -now * .008)).r, b = texture(noise, p / 230. + vec2(-now * .02, now * .006) + a * .3).r, n = .6 * a + .4 * b, g = bayer(p);
  float leave = sm(0., 1., (now - ${(CLEAR - 0.6).toFixed(1)} - 1.9 * (1. - p.x / ${W}.)) / 2.4);
  if (n < 1. - cover * 1.15 + .12 * (g - .5) || length((p - vec2(600., 430.)) * vec2(.8, 1.)) > reach * (.75 + .5 * a) + 30. * g || n * .9 + .1 * g < leave * 1.1) discard;
  vec4 e = texture(noise, p / 1100. + vec2(now * .01, 0.)); dot4 = vec4(shade(0., .36 + .3 * b + .3 * (.5 - e.b) + .2 * (.5 - e.g) + .6 * (texture(noise, p / vec2(980., 700.) + vec2(now * .006, -now * .004)).r - .45), p), 1.);
}`;

/* ---------- the parts ---------- */
async function parts() {
  const r = await fetch("/scenery/valley-parts.bin");
  if (!r.ok || !r.body) throw new Error("The valley's parts could not be loaded");
  const data = await new Response(r.body.pipeThrough(new DecompressionStream("deflate"))).arrayBuffer(), count = new Uint32Array(data, 0, 1)[0], cells = new Int16Array(data, 4, count * 8), from = 4 + count * 16, size = W * H;
  const planes = Array.from({ length: 12 }, (_, i) => new Uint8Array(data, from + i * size, size)), weave = (i: number) => { const out = new Uint8Array(size * 4); for (let j = 0; j < 4; j++) for (let k = 0, p = planes[i * 4 + j]; k < size; k++) out[k * 4 + j] = p[k]; return out; };
  // how high the land, or whatever is built on it, stands in each column
  const top = Array.from({ length: W }, (_, x) => { let y = 200; while (y < H - 1 && !planes[11][y * W + x] && !(planes[6][y * W + x] | planes[7][y * W + x])) y++; return y; });
  return { count, cells, ground: weave(0), things: weave(1), skies: weave(2), nearer: new Uint8Array(data, from + 12 * size, W * MORE), land: Float32Array.from(top, (_, x) => { let s = 0, n = 0; for (let i = Math.max(0, x - 2); i <= Math.min(W - 1, x + 2); i++) { s += top[i]; n++; } return s / n; }) };
}
type Parts = Awaited<ReturnType<typeof parts>>;
/** When the other world gets to this spot; 99 if it never does. */
function reached(x: number, y: number, land = 999) { for (let t = SET_OFF; t < FULL; t += 0.1) { const m = middle(x, t); if (m + 2 + Math.min(44, Math.max(0, 0.5 * (m - land))) > y) return t; } return 99; }
/** Each piece breaks when it is touched, and not before. */
function fates({ count, cells, land }: Parts) {
  const out = new Float32Array(64 * Math.ceil(count / 64) * 4).fill(99);
  for (let i = 1; i < count; i++) { const [, y0, , y1, x] = cells.subarray(i * 8, i * 8 + 8); for (const world of [0, 1]) out[i * 4 + world] = reached(x, y0 + (y1 - y0) * (0.2 + 0.4 * hash1(i * 2 + world + 90)), land[clamp(x, 0, W - 1)]); }
  return out;
}
/** Where all the dust comes from: the crush, and nowhere else. Each puff: x, y, size, birth; its speed, drag and rise; seed, shade, depth, when it goes. */
function dust({ count, cells, land }: Parts, fate: Float32Array) {
  const back: number[] = [], front: number[] = [], h = (() => { let n = 5000; return () => hash1(n++); })();
  const leaves = (x: number, y: number) => CLEAR + 0.4 + 2.2 * clamp(1 - Math.hypot((x - PEAK) * 0.75, y - 330) / 760) + 2.2 * h();
  const met = Array.from(land, (y, x) => reached(x, y));
  /** A place where the worlds are touching at second b, how far it is from the edge of that contact, and which way is out. */
  const contact = (b: number) => {
    let x = PEAK;
    for (let tries = 0; tries < 60; tries++) { const at = Math.floor(h() * W); if (met[at] < b) { x = at; break; } }
    let l = x, r = x;
    while (l > 0 && met[l - 1] < b && x - l < 260) l--;
    while (r < W - 1 && met[r + 1] < b && r - x < 260) r++;
    const wide = r - l + 1, u = ((x - l) / wide) * 2 - 1;
    return { x, y: middle(x, b), out: Math.abs(u) < 0.25 ? (h() - 0.5) * 2 : u, wide };
  };
  // squeezed out of every place where they touch: a wisp, then a cloud that hugs it, then more
  for (let i = 0; i < 1500; i++) {
    const b = 1.1 + 26.4 * h() ** 0.72, { x, y, out, wide } = contact(b), late = smooth(20, 27, b), brief = b < 21.5, low = h() > 0.42 ? 1 : -1, hot = Math.abs(x - PEAK) < 150 && b < 15 && h() < 0.72, R = (8 + 19 * h() + 0.09 * Math.min(wide, 260) * h()) * (0.8 + 1.9 * late);
    if (hot) continue; // where it glows, the dust stays thin
    back.push(x, y + (h() - 0.5) * 12, R, b, out * (3 + 15 * h()) * (1 + 0.9 * late), low * (2 + 9 * h()) * (1 + 0.5 * late), 0.16 + 0.1 * h(), brief ? 10 + 3 * h() : 0.8 * h(), h() * 50, (brief && (b > 13 || h() < 0.6) ? 4 : 0) + 0.14 * (h() - 0.5) - 0.05, 0.75 - 0.14 * late - 0.05 * h(), brief ? b + 0.8 + 2 * h() : leaves(x, y));
  }
  // lava, thrown out in fits and starts, by both mountains
  for (let i = 0; i < 760; i++) {
    const fit = [1.7, 3.6, 5.6, 7.7, 9.9, 12, 14][Math.floor(h() * 7)], b = fit + 1.5 * h() ** 1.8, x = PEAK + (h() - 0.5) * (18 + 11 * b), up = h() < 0.6 ? 1 : -1, fast = 80 + 150 * h(), pull = 175;
    back.push(x, middle(x, b), 1.5 + 3.4 * h() ** 2.4, b, (h() - 0.5) * 170, -up * fast, 0, up * pull, h() * 50, 10, 0.12 + 0.05 * h(), b + ((1.5 + 0.7 * h()) * fast) / pull + 0.4);
  }
  // and steam, where it runs into the lake
  for (let i = 0; i < 150; i++) {
    const n = Math.floor(h() * 9), b = 8 + 5.5 * h(), x = PEAK + (n - 4) * 0.235 * 150 * 1.24 + (h() - 0.5) * 34;
    if (middle(x, b) > 436) continue;
    back.push(x, 446, 7 + 15 * h(), b, (h() - 0.5) * 12, -8 * h(), 0.2, -9 - 8 * h(), h() * 50, 4.34, 0.42, b + 1.2 + 1.4 * h());
  }
  // crumbs of it where each piece breaks
  for (let i = 1; i < count; i++) for (const world of [0, 1]) {
    const b = fate[i * 4 + world];
    if (b > FULL || h() > 0.6) continue;
    const [x0, y0, x1, y1, x, , z] = cells.subarray(i * 8, i * 8 + 8), r = clamp(0.6 * Math.max(x1 - x0, y1 - y0) + 4, 6, 34);
    back.push(x, middle(x, b), r, b, (h() - 0.5) * 60, (world ? -1 : 1) * (6 + 16 * h()), 0.5, 0, h() * 50, 3.98 + 0.12 * (h() - 0.5), 0.33 + 0.36 * clamp(Math.log(z / 84) / 3.4), b + 0.3 + 1.1 * h());
  }
  // it keeps coming, and rolls out over both lands, the furthest reaching us last
  const roll = (list: number[], x: number, y: number, R: number, b: number, tx: number, ty: number, by: number, depth: number, gone: number) => { const drag = 0.15, slow = (1 - Math.exp(-drag * Math.max(1.5, by - b))) / drag; list.push(x, y, R, b, (tx - x) / slow, (ty - y) / slow, drag, 0, h() * 50, 0.14 * (h() - 0.5) - 0.02, depth, gone); };
  for (let i = 0; i < 780; i++) {
    const tx = -90 + 1720 * h(), up = i % 5 < 2, ty = up ? 380 - 440 * h() ** 0.9 : 400 + 500 * h() ** 0.9, far = clamp(Math.hypot((tx - PEAK) * 0.7, ty - 400) / 640), b = 19.6 + 4.4 * far + 2 * h(), { x, y } = contact(b);
    roll(back, x, y, (58 + 62 * h()) * (0.7 + 0.5 * far), b, tx, ty, 28.8, 0.56 - 0.32 * far - 0.03 * h(), leaves(tx, ty));
  }
  // until it comes over the hill, and over the table
  for (let i = 0; i < 210; i++) { const tx = -80 + 1700 * h(), ty = -20 + 920 * h(), far = clamp(Math.hypot(tx - 560, ty - 600) / 1000), b = 22.4 + 3.4 * far + 1.4 * h(); roll(front, 380 + 420 * h(), 560 + 170 * h(), 104 + 96 * h(), b, tx, ty, 29.2, 0.3 - 0.2 * h(), CLEAR + 1.9 * clamp(1 - tx / W) + 0.7 * h()); }
  return { back: Float32Array.from(back), front: Float32Array.from(front) };
}
/** Billows that tile: how high, and which way they lean. */
function billows() {
  const n = 256, high = new Float32Array(n * n), lattice = (s: number, x: number, y: number, o: number) => hash1(((x % s) + s) % s + (((y % s) + s) % s) * 131 + o * 7919);
  for (const [s, share, o] of [[5, 0.5, 1], [10, 0.27, 2], [21, 0.15, 3], [43, 0.08, 4]] as const) for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const u = (x / n) * s, v = (y / n) * s, i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, f = a * a * (3 - 2 * a), g = b * b * (3 - 2 * b);
    const k = (lattice(s, i, j, o) * (1 - f) + lattice(s, i + 1, j, o) * f) * (1 - g) + (lattice(s, i, j + 1, o) * (1 - f) + lattice(s, i + 1, j + 1, o) * f) * g;
    high[y * n + x] += share * Math.min(1, Math.abs(2 * k - 1) * 1.7);
  }
  const out = new Uint8Array(n * n * 4), at = (x: number, y: number) => high[((y + n) % n) * n + ((x + n) % n)];
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const k = (y * n + x) * 4; out[k] = clamp(at(x, y)) * 255; out[k + 1] = clamp(0.5 + 2.6 * (at(x + 2, y) - at(x - 2, y))) * 255; out[k + 2] = clamp(0.5 + 2.6 * (at(x, y + 2) - at(x, y - 2))) * 255; out[k + 3] = 255; }
  return out;
}

/** Makes everything ready without holding up the page; null when this browser cannot. */
export async function createIncursion(valley: Valley): Promise<Moving | null> {
  const canvas = document.createElement("canvas");
  canvas.width = W; canvas.height = H;
  const gl = canvas.getContext("webgl2", { alpha: true, antialias: false, depth: true, powerPreference: "high-performance", preserveDrawingBuffer: true });
  if (!gl) return null;
  const failed = () => { gl.getExtension("WEBGL_lose_context")?.loseContext(); return null; };
  try {
    const quiet = gl.getExtension("KHR_parallel_shader_compile"), waiting = parts();
    waiting.catch(() => {});
    const program = (vertex: string, fragment: string) => { const p = gl.createProgram()!; for (const [type, text] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const) { const s = gl.createShader(type)!; gl.shaderSource(s, text); gl.compileShader(s); gl.attachShader(p, s); } gl.linkProgram(p); return p; };
    const made = { rest: program(FULLSCREEN, REST), piece: program(PIECE_V, PIECE_F), puff: program(PUFF_V, PUFF_F), fill: program(FULLSCREEN, FILL) };
    for (const p of Object.values(made)) {
      while (quiet && !gl.isContextLost() && !gl.getProgramParameter(p, quiet.COMPLETION_STATUS_KHR)) await new Promise((r) => setTimeout(r, 60));
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) { console.warn("The valley could not be prepared", gl.getProgramInfoLog(p), ...(gl.getAttachedShaders(p) ?? []).map((s) => gl.getShaderInfoLog(s))); return failed(); }
    }
    return build(gl, valley, made, await waiting);
  } catch { return failed(); }
}
function build(gl: WebGL2RenderingContext, valley: Valley, made: Record<"rest" | "piece" | "puff" | "fill", WebGLProgram>, all: Parts): Moving {
  const spots = new Map<WebGLProgram, Record<string, WebGLUniformLocation | null>>(), UNITS = ["colours", "noise", "fate", "land", "ground", "things", "skies", "nearer"];
  const picture = (unit: number, kind: "bytes" | "numbers" | "one" | "floats", w: number, h: number, data: ArrayBufferView | null, soft = false) => {
    gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    if (kind === "bytes") gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, data); else if (kind === "numbers") gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8UI, w, h, 0, gl.RGBA_INTEGER, gl.UNSIGNED_BYTE, data);
    else if (kind === "one") gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8UI, w, h, 0, gl.RED_INTEGER, gl.UNSIGNED_BYTE, data); else if (h === 1) gl.texImage2D(gl.TEXTURE_2D, 0, gl.R32F, w, h, 0, gl.RED, gl.FLOAT, data); else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, w, h, 0, gl.RGBA, gl.FLOAT, data);
    for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, soft ? gl.LINEAR : gl.NEAREST);
    for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, soft ? gl.REPEAT : gl.CLAMP_TO_EDGE);
  };
  const fate = fates(all), colours = new Uint8Array(256 * 3 * 4), puffs = dust(all, fate);
  picture(0, "bytes", 256, 3, colours); picture(1, "bytes", 256, 256, billows(), true); picture(2, "floats", 64, fate.length / 256, fate); picture(3, "floats", W, 1, all.land);
  picture(4, "numbers", W, H, all.ground); picture(5, "numbers", W, H, all.things); picture(6, "numbers", W, H, all.skies); picture(7, "one", W, MORE, all.nearer);
  for (const p of Object.values(made)) { gl.useProgram(p); const at: Record<string, WebGLUniformLocation | null> = {}; for (const u of ["now", "sunk", "askew", "dim", "haze", "cover", "reach", "heat"]) at[u] = gl.getUniformLocation(p, u); UNITS.forEach((u, i) => gl.uniform1i(gl.getUniformLocation(p, u), i)); spots.set(p, at); }
  const list = (data: Float32Array) => { const v = gl.createVertexArray(); gl.bindVertexArray(v); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW); for (let i = 0; i < 3; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 48, i * 16); gl.vertexAttribDivisor(i, 1); } return { v, n: data.length / 12 }; };
  const pieces: number[] = [];
  for (let i = 1; i < all.count; i++) for (const world of [0, 1]) { const c = all.cells.subarray(i * 8, i * 8 + 8); pieces.push(c[0], c[1], c[2], c[3], c[4], c[5], Math.max(84, c[6]), c[7], i, world, fate[i * 4 + world], hash1(i * 3 + world)); }
  const lumps = list(Float32Array.from(pieces)), back = list(puffs.back), front = list(puffs.front), blank = gl.createVertexArray();
  gl.viewport(0, 0, W, H); gl.disable(gl.BLEND); gl.disable(gl.DITHER);
  const set = (p: WebGLProgram, t: number) => {
    const at = spots.get(p)!, still = t >= SWAP;
    gl.useProgram(p);
    gl.uniform1f(at.now, p === made.rest || p === made.piece ? (still ? 0 : t) : t); gl.uniform1f(at.sunk, sunk(t)); gl.uniform1f(at.askew, askew(t)); gl.uniform2f(at.heat, ...valley.heat); gl.uniform1f(at.dim, lightAt(t).dark);
    gl.uniform1f(at.haze, still ? 0.6 * smooth(CLEAR + 6.6, CLEAR + 2, t) : 0.42 * smooth(22, 28.5, t));
  };
  return {
    canvas: gl.canvas as HTMLCanvasElement,
    draw(t, base, over, from, to) {
      for (let i = 0; i < 1024; i++) { colours[i] = Math.round(base[i]); colours[1024 + i] = Math.round(over[i]); }
      const from8 = ([lo, n]: Ramp, v: number, j: number) => { const p = clamp(v) * (n - 1), a = Math.floor(p), b = Math.min(n - 1, a + 1); return base[(lo + a) * 4 + j] + (base[(lo + b) * 4 + j] - base[(lo + a) * 4 + j]) * (p - a); };
      for (let i = 0; i < 12; i++) for (let j = 0; j < 4; j++) {
        const v = i / 11, put = (row: number, c: number) => { colours[2048 + (row * 16 + i) * 4 + j] = j === 3 ? 255 : Math.round(c); };
        { const p = Math.min(LAVA.length - 1.001, v * (LAVA.length - 1)), a = Math.floor(p); put(3, LAVA[a][Math.min(2, j)] + (LAVA[a + 1][Math.min(2, j)] - LAVA[a][Math.min(2, j)]) * (p - a)); }
        put(0, (from8(valley.soil, 0.06 + 0.86 * v, j) * (0.62 - 0.3 * v) + from8(valley.cloud, 0.8 * v, j) * (0.38 + 0.3 * v)) * (0.74 + 0.26 * v));
        put(1, from8(valley.soil, 0.02 + 0.66 * v, j)); put(2, from8(valley.stone, 0.02 + 0.8 * v, j) * 0.7 + from8(valley.soil, 0.2 + 0.7 * v, j) * 0.3);
      }
      gl.activeTexture(gl.TEXTURE0); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 256, 3, gl.RGBA, gl.UNSIGNED_BYTE, colours);
      gl.enable(gl.SCISSOR_TEST); gl.scissor(from, 0, to - from, H);
      gl.disable(gl.DEPTH_TEST); gl.clear(gl.DEPTH_BUFFER_BIT);
      set(made.rest, t); gl.bindVertexArray(blank); gl.drawArrays(gl.TRIANGLES, 0, 3);
      if (t > FULL + 0.2 && t < CLEAR) return; // nobody can see it now
      gl.enable(gl.DEPTH_TEST);
      if (t < SWAP) { set(made.piece, t); gl.bindVertexArray(lumps.v); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, lumps.n); }
      set(made.puff, t); gl.bindVertexArray(back.v); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, back.n);
    },
    veil(t, from, to) {
      if (t < 22.2 || t > CLEAR + 6.2) return false;
      gl.enable(gl.SCISSOR_TEST); gl.scissor(from, 0, to - from, H);
      gl.clearColor(0, 0, 0, 0); gl.enable(gl.DEPTH_TEST); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      set(made.puff, t); gl.bindVertexArray(front.v); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, front.n);
      if (t > 27) { set(made.fill, t); gl.uniform1f(spots.get(made.fill)!.cover, smooth(27, FULL - 0.2, t)); gl.uniform1f(spots.get(made.fill)!.reach, 1700 * smooth(25.4, FULL, t)); gl.bindVertexArray(blank); gl.drawArrays(gl.TRIANGLES, 0, 3); }
      return true;
    },
    lost: () => gl.isContextLost(),
    destroy() { gl.getExtension("WEBGL_lose_context")?.loseContext(); },
  };
}

/* ---------- the story ---------- */
/** Once through; told to stop, it runs back to how it was, or lets the dust clear a little sooner. */
export function secondAt(now: number, begun: number, turned: number | null) {
  const here = Math.max(0, (turned ?? now) - begun) / 1000;
  if (here >= ROUND) return null;
  if (turned === null) return here;
  const since = Math.max(0, now - turned) / 1000, on = here > FULL, long = on ? Math.max(0.4, 0.45 * (ROUND - here)) : Math.max(0.5, 4.6 * (here / FULL) ** 0.6), u = since / long;
  if (u >= 1 || !here) return null;
  return on ? here + (ROUND - here) * u : here * (1 - (u < 0.5 ? 2 * u * u : 1 - (2 - 2 * u) ** 2 / 2));
}
export const hushed = () => 0;
/** The near hill stands in the shade of the dust. */
export const lightAt = (t: number): Light => ({ warm: 0, dark: 0.24 * smooth(18, 27.5, t) * smooth(CLEAR + 6.5, CLEAR + 1, t) });
/** Balloons are blown clear before the dust gets to them. */
export function shoved(x: number, y: number, t: number): [dx: number, dy: number, gone: number] {
  if (t >= SWAP) return [0, 0, smooth(CLEAR + 7.6, CLEAR + 5.6, t)];
  const k = smooth(0.8, 11, t) ** 1.3;
  return y > 440 ? [0, 0, smooth(10, 13, t)] : [(x < PEAK ? -1 : 1) * 150 * k, 34 * k, smooth(7, 10.5, t)];
}
/** What the tree feels. */
export const gust = (t: number) => (t < SWAP ? 0.9 * smooth(5, 26, t) ** 1.5 : 0.16 * smooth(CLEAR + 5, CLEAR, t));
export const MIDDLE_OF_IT = PEAK, BANG = 20;
