/**
 * Two Earths falling into each other. This paints the same sky as scripts/scenery/clash.mjs,
 * number for number, but on the graphics card, where it can move: at second 0 it is the
 * wallpaper itself. The two break where they touch, and the burning rubble eats its way into both.
 * Then the wreck comes to pieces: every fragment lets go at its own moment, from the inside and
 * from the edges at once, drifts, splits, and falls round and down into a churning knot in the
 * middle that feeds on it and grows. Nothing is ever made smaller; it is only broken and pulled in.
 * When there is nothing left the knot goes too, two new worlds come in from above and below, and
 * where they touch it is the wallpaper again.
 */
export type Stage = { /** The number that marks sky in the scene's map. */ sky: number; ramps: Record<string, [lo: number, n: number]>; /** Land or sea, 360 by 180, as base64. */ map: string };

const W = 1536, H = 864, BACK = 2.05, TILT = (-17 * Math.PI) / 180, HIT = [566, 396] as const, UP = [Math.sin(TILT), -Math.cos(TILT)], ALONG = [Math.cos(TILT), Math.sin(TILT)];
/* when they are done grinding; when the wreck starts to crumble, and how long until the last of it has come loose;
   when nothing is left; and how long two new worlds take to arrive */
const GRIND = 11, LOOSE = 9.8, CRUMBLE = 6, END = 20.2, ARRIVE = 7.6, ROUND = END + ARRIVE;
/** How far out of the picture the new worlds start, and how far apart they are, in dots, when they first touch. */
const AWAY = 660, TOUCH = 84;
/** The fragments: how large they are, in dots, and how long the last ones take to arrive. */
const SHARD = 25, FALL = 3.2;

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = (a: number, b: number, v: number) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const hash1 = (n: number) => { let h = (Math.imul(n, 374761393) + Math.imul(17, 668265263) + Math.imul(91, 0x242e166a)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16; return (h >>> 0) / 4294967296; };

/** How hard the loose pieces are swept round: hardly at all when the first ones go, and more with every one that follows. */
const swept = (t: number) => 0.3 + 1.75 * clamp((t - LOOSE) / CRUMBLE) ** 1.2;
/** Two new worlds on their way in, x from 0 to 1: fast at first, slower and heavier the closer they get. At 1 this is the wallpaper. */
function arriving(x: number) {
  const apart = AWAY * (1 - x) ** 2.6, beyond = (by: number, side: number, out: number) => [HIT[0] + (UP[0] * by + ALONG[0] * side) / BACK + UP[0] * out, HIT[1] + (UP[1] * by + ALONG[1] * side) / BACK + UP[1] * out];
  return { a: beyond(438, 40, apart), b: beyond(-398, 20, -apart), stretch: 0, fat: 1, hot: 0, crack: 0, lift: 0, boil: 0, fly: 0, now: 0, front: -1e4, knot: 0, feed: 0, flow: 0, /** How much of the burning seam between them is there: none before they touch. */ born: 1 - clamp(apart / TOUCH) };
}
/** Where everything stands at t seconds into the story. The worlds never spin, nor does their wreck; only what has come off it does. */
function at(t: number) {
  if (t >= END) return arriving(clamp((t - END) / ARRIVE));
  const f = clamp(t / GRIND), start = smooth(0, 1.4, t), pull = f ** 1.5, gap = 1 - 0.7 * pull, u = clamp((t - 6.8) / 11), eaten = clamp((t - LOOSE - 0.4) / (CRUMBLE + FALL - 0.8)), alight = smooth(LOOSE, LOOSE + 2, t) * smooth(END - 0.6, END - 1.1, t);
  const beyond = (by: number, side: number) => [HIT[0] + (UP[0] * by + ALONG[0] * side) / BACK, HIT[1] + (UP[1] * by + ALONG[1] * side) / BACK];
  return {
    a: beyond(438 * gap, 40 * gap), b: beyond(-398 * gap, 20 * gap),
    stretch: 0.16 * smooth(0.05, 0.5, f) * (1 - f), fat: 1 + 1.9 * pull + 1.2 * smooth(0.1, 0.6, u), hot: 0.1 * pull + 0.2 * smooth(0.4, 0.9, u),
    crack: 0.5 * smooth(0.04, 0.9, f), lift: smooth(0.16, 1, f), boil: 0.26 * t * start + 0.9 * pull, fly: pull,
    now: t, /** Whether it has started to come to pieces. */ front: t < LOOSE - 1.2 ? -1e4 : 0,
    /** The knot in the middle: how large it has grown on what fell into it. Every bit makes it hungrier, until there is nothing left and it goes too. */
    knot: (9 + 62 * eaten ** 1.7) * smooth(LOOSE + 0.8, LOOSE + 2.6, t) * (1 - clamp((t - (END - 1.4)) / 1.25) ** 2.6),
    feed: alight, flow: Math.max(0, t - LOOSE), born: 1,
  };
}
export type Light = { /** Firelight on whatever stands on the moon, and the dark afterwards. */ warm: number; dark: number };

const COMMON = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
uniform ivec2 NIGHT, FIRE, SEA, CRUST, LAND, AIR, CLOUD, CRACK, EMBER, SEAM, CITY, RING, STAR;
uniform sampler2D pal;
uniform int unit; // always 1, but the compiler cannot know, so it keeps loops as loops and is ready far sooner
uniform vec2 eA, eB;
uniform float stretch, fat, hot, crack, lift, boil, fly, now, front, knot, feed, flow, born;
const vec2 HIT = vec2(566., 396.), UP0 = vec2(-.29237170472, -.95630475596), ALONG0 = vec2(.95630475596, -.29237170472);
const float BACK = 2.05; const vec3 SUN = vec3(.84967, -.41394, -.32680);
float hash3(int x, int y, int z) { uint a = uint(x) * 374761393u + uint(y) * 668265263u + uint(z) * 0x242e166au; a = (a ^ (a >> 13)) * 1274126177u; a ^= a >> 16; return float(a) / 4294967296.; }
float hash1(int n) { return hash3(n, 17, 91); }
float noise3(vec3 p) {
  vec3 f = floor(p), u = p - f; ivec3 i = ivec3(f); u = u * u * (3. - 2. * u);
  return mix(mix(mix(hash3(i.x, i.y, i.z), hash3(i.x + 1, i.y, i.z), u.x), mix(hash3(i.x, i.y + 1, i.z), hash3(i.x + 1, i.y + 1, i.z), u.x), u.y),
             mix(mix(hash3(i.x, i.y, i.z + 1), hash3(i.x + 1, i.y, i.z + 1), u.x), mix(hash3(i.x, i.y + 1, i.z + 1), hash3(i.x + 1, i.y + 1, i.z + 1), u.x), u.y), u.z);
}
float fbm(vec3 p, int oct) { float s = 0., a = .5, t = 0.; for (int i = 0; i < oct * unit; i++) { s += a * noise3(p); t += a; a *= .5; p = p * vec3(2.03, 2.01, 2.02) + vec3(11.3, 5.7, 3.1); } return s / t; }
float ridged(vec3 p, int oct) { float s = 0., a = .5, t = 0.; for (int i = 0; i < oct * unit; i++) { s += a * (1. - abs(2. * noise3(p) - 1.)); t += a; a *= .5; p = p * vec3(2.07, 2.03, 2.05) + vec3(1.7, 9.2, 4.4); } return s / t; }
float sm(float a, float b, float v) { float t = clamp((v - a) / (b - a), 0., 1.); return t * t * (3. - 2. * t); }
const int B4[16] = int[16](0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5);
float bayer(ivec2 p) { return (float(B4[(p.y & 3) * 4 + (p.x & 3)]) + .5) / 16.; }
int pickBy(ivec2 r, float v, float g, float strength) { float n = float(r.y - 1); return r.x + int(floor(clamp(clamp(v, 0., 1.) * n + (g - .5) * strength, 0., n) + .5)); }
/** The middle of a fragment, from the middle of it all. */
vec2 shardAt(ivec2 k) { return (vec2(k) + .5 + .8 * (vec2(hash3(k.x, k.y, 221), hash3(k.x, k.y, 222)) - .5)) * ${SHARD}.; }
/** When what is here lets go, in seconds: mostly from the inside out, but the edges fray at the same time, in clumps. */
float goes(vec2 p) {
  float e = length(vec2(dot(p, ALONG0) * .6, dot(p, UP0) * 1.04)), inner = .04 + .92 * e / 330., limb = 1.02 - .86 * sm(130., 350., e), clump = fbm(vec3(p * .013 + 4., 17.), 3);
  return ${LOOSE.toFixed(1)} + ${CRUMBLE.toFixed(1)} * pow(clamp(mix(inner, min(inner, limb), sm(.43, .53, clump)) + .5 * (fbm(vec3(p * .022, 31.), 3) - .5), 0., 1.), .9);
}
vec2 spin(vec2 p, float a) { float c = cos(a), s = sin(a); return vec2(p.x * c - p.y * s, p.x * s + p.y * c); }
/** How hard the loose pieces are swept round: hardly at all when the first ones go, and more with every one that follows. */
float swept() { return .3 + 1.75 * pow(clamp((now - ${LOOSE.toFixed(1)}) / ${CRUMBLE.toFixed(1)}, 0., 1.), 1.2); }
/** What falls winds in: the closer, the faster round. */
float winding(float from, float r, float luck) { return swept() * (.62 + .4 * luck) * (pow(from / (r + 16.), .72) - pow(from / (from + 16.), .72)); }
/** A free fall from r, age seconds in: slow, then faster and faster. y is how far along it is, 0 to 1. */
vec2 drop(float r, float age, float luck) { float y = clamp(age / ((1.2 + 1.2 * pow(r / 300., .8)) * (.72 + .62 * luck)), 0., 1.); return vec2(r * pow(1. - y * y, .667), y); }
int wrap(float v, int n) { int i = int(floor(v)) % n; return i < 0 ? i + n : i; }
vec4 paint(int base, int over) { vec3 c = texelFetch(pal, ivec2(base, 0), 0).rgb; vec4 o = texelFetch(pal, ivec2(over, 1), 0); return vec4(over > 0 ? mix(c, o.rgb, o.a) : c, 1.); }
`;
const HERE = `ivec2 dot0() { return ivec2(int(gl_FragCoord.x), ${H - 1} - int(gl_FragCoord.y)); }`;
const FULL = `#version 300 es
void main() { gl_Position = vec4(vec2(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1.), 0., 1.); }`;

/* the ground and weather of both worlds, worked out once: a square of 600 dots for each */
const BAKE = `${COMMON}
uniform sampler2D landMap;
layout(location = 0) out vec4 A; layout(location = 1) out vec4 B;
void main() {
  ivec2 q = ivec2(gl_FragCoord.xy); bool second = q.x >= 600; if (second) q.x -= 600;
  vec2 c = second ? eB : eA; float r = (second ? 560. : 600.) / BACK, seed = second ? 19. : 3., la = radians(second ? 6. : 16.), lon0 = second ? -74. : 52., roll = second ? .5 : -.42;
  vec2 n = (vec2(q) - 300. + floor(c) - c) / r; float nz = sqrt(max(0., 1. - dot(n, n)));
  float u = n.x * cos(roll) - n.y * sin(roll), v = -(n.x * sin(roll) + n.y * cos(roll)), py = clamp(nz * sin(la) + v * cos(la), -1., 1.), lat = asin(py), lon = radians(lon0) + atan(u, nz * cos(la) - v * sin(la));
  vec3 p = vec3(cos(lat) * cos(lon), py, cos(lat) * sin(lon)), s = vec3(seed, 0., 0.);
  float bendy = fbm(p * vec3(2.4, 3., 2.4) + s, 4), cl = fbm(p * vec3(4.2, 8.4, 4.2) + vec3(bendy * 2.4, bendy * 2. + seed, 0.), 6), rough = fbm(p * 7. + s, 5) - .5;
  vec2 where = degrees(vec2(lon, lat)) + 26. * (vec2(fbm(p * 9. + vec3(0., 0., seed), 4), fbm(p * 9. + vec3(7., 0., 0.), 4)) - .5);
  float h = texture(landMap, vec2(where.x / 360. + .5, clamp(.5 - where.y / 180., .003, .997))).r + .9 * rough, hill = fbm(p * 17. + s, 4) - fbm(p * 17. + vec3(seed + .12, .12, 0.), 3), town = sm(.5, .72, fbm(p * 13., 3));
  A = vec4(cl, bendy, rough + .5, h * .5 + .25); B = vec4(hill + .5, town, 0., 1.);
}`;

/* lumps of every size, packed together, with the gaps between them */
const LUMPS = `
vec2 scales(vec2 p, float size) {
  ivec2 c = ivec2(floor(p / size)); float a = 9., b = 9., id = 0.;
  for (int i = -1; i <= unit; i++) for (int j = -1; j <= unit; j++) { ivec2 k = c + ivec2(i, j); float d = distance(p / size, vec2(k) + .5 + .7 * (vec2(hash3(k.x, k.y, 21), hash3(k.x, k.y, 22)) - .5)); if (d < a) { b = a; a = d; id = hash3(k.x, k.y, 23); } else if (d < b) b = d; }
  return vec2(1. - clamp((b - a) * 3.4, 0., 1.), id);
}
float coals(vec2 a, vec2 b, vec2 c, out float solid) { vec2 x = scales(a, 34.), y = scales(b, 14.), z = scales(c, 6.); solid = (x.y > .42 ? .34 : 0.) + (y.y > .5 ? .26 : 0.) + (z.y > .5 ? .12 : 0.); return .62 * sm(.45, 1., x.x) + .5 * sm(.4, 1., y.x) + .26 * sm(.35, 1., z.x); }
`;
/* the sky with both worlds in it, always whole. raw writes colour numbers, for the fragments to be cut from */
const HEAVENS = `
float g; ivec2 px;
int pick(ivec2 r, float v) { return pickBy(r, v, g, .95); }
const ivec2 OPEN = ivec2(-1, 0); // nothing here but stars
ivec2 heavens(vec2 w, vec2 q) {
  for (int e = 0; e < 2; e++) { vec2 c = e == 0 ? eA : eB; float r = (e == 0 ? 600. : 560.) / BACK * (1. + .16 * lift), o = distance(q, c) - r; if (o > 0. && o < 30.) { float side = sm(-.1, .7, dot((q - c) / r, SUN.xy)), a = pow(1. - o / 30., 2.6) * side * 1.3; if (a > g * .96 + .03) return ivec2(pick(AIR, .15 + .85 * a), 0); } }
  ivec2 c = ivec2(floor(w / 30.));
  for (int i = -1; i <= unit; i++) for (int j = -1; j <= unit; j++) {
    ivec2 n = c + ivec2(i, j); float k = hash3(n.x, n.y, 171);
    if (k < .5) continue;
    vec2 p = (vec2(n) + vec2(hash3(n.x, n.y, 172), hash3(n.x, n.y, 173))) * 30., d = abs(w - p); float size = k > .985 ? 5. : k > .93 ? 2.4 : k > .8 ? 1.1 : .6;
    if (d.x + d.y < size * .5 + .35 || (size > 2. && ((d.x < .6 && d.y < size) || (d.y < .6 && d.x < size)))) return ivec2(pick(CLOUD, 1. - .55 * ((d.x + d.y) / (size + 1.))), size > 2. && d.x + d.y < 1.2 ? STAR.x + int(k * 997.) % 8 : 0);
  }
  ivec2 k = ivec2(floor(w + .5)); float speck = hash3(k.x, k.y, 5);
  if (speck > .9935) return ivec2(pick(CLOUD, .2 + .6 * hash3(k.x, k.y, 8)), speck > .9985 ? STAR.x + int(speck * 99991.) % 8 : 0);
  return ivec2(pick(NIGHT, .5 * sm(.5, .74, fbm(vec3(w.x * .005 + 3., w.y * .007, 6.), 5))), 0);
}
`;
const SKY = `${COMMON}${HERE}${LUMPS}${HEAVENS}
uniform sampler2D skinA, skinB; uniform int raw;
out vec4 col;
struct Belt { float s, t, d, life, heat, wide, core, bulk, clot; };
Belt belt(vec2 w) {
  Belt b; vec2 r = (w - HIT) * BACK; float s = dot(r, ALONG0), t = dot(r, UP0);
  float sway = 78. * (fbm(vec3(s * .0046 + 3., 7., 1. + boil * .3), 3) - .5) + 34. * (fbm(vec3(s * .021, 2., t * .004 + boil * .4), 3) - .5), off = t - sway, d = abs(off), life = sm(1420., 430., abs(s) / max(born, .02)) * sm(0., .2, born);
  float bulk = fbm(vec3(s * .013, off * .017, 4. + boil * .7), 4), clot = fbm(vec3(s * .03 + 9., off * .036, 2. + boil), 4), lace = ridged(vec3(s * .024 + 1.5 * bulk, off * .029 + 1.3 * bulk, 8. + boil * .8), 5), e = d / (fat * mix(.3, 1., born));
  float core = exp(-pow(e / (74. + 84. * bulk), 1.8)) * life, wide = exp(-pow(e / (128. + 120. * bulk), 1.5)) * life, heart = exp(-(e / 46.) * (e / 46.)) * life, coal = 0., solid = 0.;
  if (wide > .06) { float bx = 34. * (clot - .5), by = 34. * (bulk - .5); coal = coals(vec2(s + bx + 3., off * 1.25 + by), vec2(s * 1.03 - by + 17., off * 1.3 + bx), vec2(s + .4 * bx + 5., off * 1.2 - .4 * by), solid); }
  float glow = sm(.36, .62, bulk);
  b.heat = core * (.2 + .62 * glow + .8 * coal * (.5 + glow) + .7 * sm(.68, .94, lace) - solid * (.95 - .6 * glow) + hot) + wide * (.6 * coal * sm(.38, .6, clot) + .6 * sm(.74, .95, lace) - .42 * solid) + heart * (.3 + hot) * (glow + coal * .6);
  b.s = s; b.t = off; b.d = d; b.life = life; b.wide = wide; b.core = core; b.bulk = bulk; b.clot = clot;
  return b;
}
float line(vec2 w, float q, float k, float o, float seed) { return 1. - abs(2. * fbm(vec3(w.x * k + q + o, w.y * k - q, seed + o), 3) - 1.); }
/** One world. n is the way it faces here, home the same spot in the wallpaper. */
ivec2 globe(vec3 n, vec2 home, bool second, Belt b) {
  vec2 w = HIT + (home - HIT) * BACK; float seed = second ? 19. : 3., lam = dot(n, SUN), day = sm(-.03, .42, lam);
  float glare = min(1.3, exp(-b.d / (150. * mix(1., fat, .5))) * b.life * mix(1., .72, fly) + .04 * lift), ash = sm(.62, .2, glare), reach = max(exp(-b.d / (124. * mix(1., fat, .5))) * b.life, crack * .8 * exp(-b.d / (90. + 420. * crack)));
  // the crust comes off in plates, and what is under it shows
  if (lift > .01) {
    vec2 wob = 95. * (vec2(fbm(vec3(w * .011, seed), 4), fbm(vec3(w * .011 + 50., seed), 4)) - .5) + 26. * (vec2(noise3(vec3(w * .06, seed)), noise3(vec3(w * .06 + 9., seed))) - .5), p = scales(w + wob, 150.), q = scales(w * 1.03 - wob * .8 + 31., 58.); float open = sm(0., 1., lift * 2.05 - b.d / 430.) * (.55 + .45 * exp(-b.d / 260.));
    float split = max(p.x - (1.01 - .5 * open), min(q.x - (1.02 - .42 * open), p.x - .25 + open * .4) * .9), lost = p.y * .45 + q.y * .55 - (open * .5 - .1);
    if (split > 0. || lost < 0.) {
      float m = fbm(vec3(w * .021 + wob * .02, seed + boil), 4), rim = split > 0. ? sm(0., .1, split) : sm(0., -.12, lost), deep = ridged(vec3(w * .03 + wob * .03, seed + 3. + boil), 3), h = .1 + .2 * rim + .3 * m * rim + .34 * sm(.66, .95, deep) + .3 * exp(-b.d / (120. * fat)) + .45 * hot * hot;
      return ivec2(pick(FIRE, h), hash3(px.x >> 1, px.y >> 1, 6) > .66 ? CRACK.x + wrap(m * 60. + b.d * .05, 16) : 0);
    }
  }
  if (reach > .07) {
    float bend = fbm(vec3(w * .012, seed), 4), q = 2.6 * bend, patchy = fbm(vec3(w.x * .011 + 40., w.y * .011, seed + 2.), 3), far = line(w, q, .0125, 1., seed), near = line(w, q, .034, 5., seed);
    float split = max(far - (.992 - .034 * reach), min(near - (.994 - .075 * reach), far - .8)) + (.07 * reach + .02) * (patchy - .55);
    if (split > 0.) { float h = clamp(.3 + .36 * reach + split * 14., 0., 1.); return ivec2(pick(FIRE, h), h > .4 && hash3(px.x >> 1, px.y >> 1, 6) > .6 ? CRACK.x + wrap(b.d * .16 + bend * 40., 16) : 0); }
  }
  ivec2 at = clamp(ivec2(floor(home + .5) - floor(second ? vec2(HIT + (UP0 * -398. + ALONG0 * 20.) / BACK) : vec2(HIT + (UP0 * 438. + ALONG0 * 40.) / BACK))) + 300, ivec2(0), ivec2(599)); if (second) at.x += 600;
  vec4 A = texelFetch(skinA, at, 0), B = texelFetch(skinB, at, 0); float c = A.r, rough = A.b - .5, h = (A.a - .25) * 2., hill = B.r - .5; bool dry = h > .5;
  float cover = sm(.47, .64, c + .2 * (A.g - .5)) * ash, lit = glare * (.42 + 1.5 * (c - .34) + (dry ? .9 * hill + .1 : 0.));
  if (lit > .07 + g * .3) return ivec2(pick(FIRE, .1 + .6 * lit), 0);
  if (cover > g * .9 + .08) return ivec2(pick(CLOUD, .1 + .95 * day * (.72 + .4 * sm(.5, .74, c)) + .05 * c), 0);
  if (dry) {
    float town = day < .1 && glare < .34 ? B.g : 0.; ivec2 k = ivec2(floor(home + .5));
    if (town > 0. && hash3(k.x, k.y, 12) > .97 - .3 * town + crack * .3) return ivec2(pick(FIRE, .44 + .3 * town), CITY.x + int(hash3(k.x >> 1, k.y >> 1, 3) * 8.));
    return ivec2(pick(LAND, .1 + .85 * day * (.62 + .5 * rough + .8 * hill) + .12 * hill), 0);
  }
  return ivec2(pick(SEA, .1 + .74 * day * (.72 + .5 * sm(.1, .5, h)) + .05 * c), 0);
}
ivec2 falling(vec2 w, vec2 q) {
  Belt b = belt(q);
  if (b.heat > .2 + .1 * g) { float h = clamp(.1 + .72 * b.heat, 0., 1.); bool white = h > .8; return ivec2(pick(FIRE, h), white && hash3(px.x >> 1, px.y >> 1, 9) > .45 ? SEAM.x + wrap(b.s * .12 + b.t * .2 + b.bulk * 30., 14) : !white && h > .46 && hash3(px.x >> 1, px.y >> 1, 4) > .74 ? CRACK.x + wrap(b.bulk * 60. + b.t * .1, 16) : 0); }
  if (b.wide > .34 + .34 * g + .4 * (.6 - b.clot)) { float lit = max(0., b.heat) * 1.3 + .62 * b.core * sm(.36, .7, b.clot) + .12 * b.wide; return lit > .06 + .26 * g ? ivec2(pick(FIRE, .1 + .55 * lit), 0) : ivec2(pick(CRUST, .02 + .8 * (b.clot - .36)), 0); }
  float best = 0.; vec3 n; vec2 home; bool second = false;
  for (int e = 0; e < 2; e++) {
    // each world is drawn out towards the other, and swells as its crust lifts
    vec2 c = e == 0 ? eA : eB, d = q - c, to = e == 0 ? -UP0 : UP0; float r = (e == 0 ? 600. : 560.) / BACK, a = dot(d, to);
    d -= to * (a - a / (1. + stretch * sm(-r, r, a))); d /= 1. + .16 * lift;
    float z = r * r - dot(d, d);
    if (z > 0. && sqrt(z) > best) { best = sqrt(z); n = vec3(d, best) / r; second = e == 1; home = HIT + (e == 0 ? UP0 * 438. + ALONG0 * 40. : UP0 * -398. + ALONG0 * 20.) / BACK + d; }
  }
  if (best > 0.) return globe(n, home, second, b);
  if (b.wide * (.3 + b.bulk) > .12 + .4 * g) return ivec2(pick(FIRE, .05 + .3 * b.wide * b.bulk), 0);
  return OPEN;
}
void main() {
  px = dot0(); g = bayer(px); vec2 w = vec2(px); ivec2 c = falling(w, w); bool solid = c.x >= 0;
  if (!solid) c = heavens(w, w);
  if (c.y == 0) { vec2 k = (w - HIT) * BACK; float s = dot(k, ALONG0), o = abs(dot(k, UP0)) + .00035 * s * s; if (o > 60. && o < 300. && sm(300., 60., o) * .34 * born > g) c.y = RING.x + wrap(-o * .13, 16); }
  col = raw == 1 ? vec4(vec2(c) / 255., solid ? 1. : 0., 1.) : paint(c.x, c.y);
}`;
/* which fragment every dot breaks off with, which third of it, and when that is; worked out once */
const SHATTER = `${COMMON}${HERE}
out vec4 col;
void main() {
  vec2 p = vec2(dot0()) - HIT, q = p + 15. * (vec2(fbm(vec3(p * .05, 71.), 3), fbm(vec3(p * .05, 72.), 3)) - .5) + 5. * (vec2(noise3(vec3(p * .3, 73.)), noise3(vec3(p * .3, 74.))) - .5);
  ivec2 c = ivec2(floor(q / ${SHARD}.)), k = c; float best = 1e9;
  for (int i = -1; i <= unit; i++) for (int j = -1; j <= unit; j++) { float d = distance(q, shardAt(c + ivec2(i, j))); if (d < best) { best = d; k = c + ivec2(i, j); } }
  vec2 o = q - shardAt(k);
  col = vec4(vec2(k + 64) / 255., floor(fract(atan(o.y, o.x) / 6.2832 + hash3(k.x, k.y, 5)) * 3.) / 255., (goes(shardAt(k)) - ${LOOSE.toFixed(1)}) / ${CRUMBLE.toFixed(1)});
}`;
const CUT = `uniform sampler2D shards, whole;
ivec2 up(ivec2 p) { return ivec2(p.x, ${H - 1} - p.y); }
`;
/* what is still in its place, and the hollow where the rest was */
const LEFT = `${COMMON}${HERE}${HEAVENS}${CUT}
out vec4 col;
void main() {
  px = dot0(); g = bayer(px); vec2 w = vec2(px), p = w - HIT; float r = length(p); vec4 m = texelFetch(whole, up(px), 0), s = texelFetch(shards, up(px), 0); ivec2 c = ivec2(m.rg * 255. + .5);
  float left = ${LOOSE.toFixed(1)} + ${CRUMBLE.toFixed(1)} * s.a - 1. - now;
  if (m.b > .5 && left > 0.) {
    // it cracks round the edge before it goes
    if (left < 1.5) { vec4 a = texelFetch(shards, up(px + ivec2(1, 0)), 0), b = texelFetch(shards, up(px + ivec2(0, 1)), 0); if (a.rg != s.rg || b.rg != s.rg) c = ivec2(left < .7 + .6 * g ? pick(FIRE, .95 - .3 * left) : pick(CRUST, .05), 0); }
  } else if (left <= 0. && c.x >= AIR.x && c.x < AIR.x + AIR.y) c = heavens(w, vec2(-9e3)); // the air goes with the ground
  else if (m.b > .5) {
    // hollow: stars again, through a brown haze that thins out
    c = heavens(w, vec2(-9e3)); vec2 k = spin(p, -.03 * pow(flow, 1.9) * (1. + 170. / (r + 60.))), z = spin(k, 1.5 * log(r * .01 + .4)); float cloud = fbm(vec3(z * .0085 * (1. + .06 * flow), 5. + flow * .1), 5), haze = feed * sm(520., 90., r) * (.2 + 1.1 * sm(.34, .72, cloud)) * (.45 + 1.1 * fbm(vec3(k * .045, 12.), 3)) * sm(10.4, 4., flow);
    if (haze > .06 + .6 * g) c = ivec2(pick(FIRE, .02 + .2 * haze), 0);
  }
  col = paint(c.x, c.y);
}`;
/* the fragments, each in three parts that go their own way once it is falling */
const SHARD_V = `${COMMON}
layout(location = 0) in vec3 one;
flat out vec4 it; flat out vec4 own; flat out vec2 home;
void main() {
  ivec2 k = ivec2(one.xy); vec2 c = shardAt(k); int id = (k.x + 64) * 131 + k.y + 64, part = id * 3 + int(one.z); float r = length(c), age = now - goes(c) + 1., luck = hash1(id + 9000);
  gl_Position = vec4(2., 2., 2., 1.);
  if (front < -9e3 || age <= 0.) return;
  float fall = max(0., age - 1.), life = 1.5 + 1.1 * luck + .6 * r / 330., y = clamp(fall / life, 0., 1.), apart = sm(.12, .5, y);
  // the three parts stay together at first, then one gets ahead and another falls behind
  y = clamp(fall / (life * mix(1., .78 + .44 * hash1(part + 100), apart)), 0., 1.); luck = mix(luck, hash1(part + 200), apart);
  if (y >= .995) return;
  float loose = clamp(age, 0., 1.), from = r - 10. * loose * loose, to = from * pow(1. - y * y, .62), turn = winding(from, to, luck);
  if (to < knot * .55 && y > .3) return;
  vec2 way = c / max(r, .5), stray = (vec2(hash1(part + 300), hash1(part + 400)) - .5) * (10. * loose + 74. * sm(0., .45, y) * sm(1., .5, y));
  it = vec4(HIT + spin(way, turn) * to + stray, 0., 0.); float a = (hash1(id + 500) - .5) * .3 * loose + turn * .7 + (hash1(part + 600) - .5) * 7. * y * y; it.zw = vec2(cos(a), sin(a));
  own = vec4(vec2(k), one.z, y); home = c;
  vec2 s = it.xy + .5 + (vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2. - 1.) * 31.;
  gl_Position = vec4(s.x / ${W / 2}. - 1., 1. - s.y / ${H / 2}., 0., 1.);
}`;
const SHARD_F = `${COMMON}${HERE}${CUT}
flat in vec4 it; flat in vec4 own; flat in vec2 home; out vec4 col;
bool mine(ivec2 p) { vec3 s = floor(texelFetch(shards, up(p), 0).rgb * 255. + .5); return s.xy == own.xy + 64. && s.z == own.z; }
void main() {
  ivec2 px = dot0(); float g = bayer(px); vec2 d = vec2(px) - it.xy; d = vec2(d.x * it.z + d.y * it.w, d.y * it.z - d.x * it.w); ivec2 at = ivec2(floor(HIT + home + d + .5));
  if (at.x < 1 || at.y < 1 || at.x > ${W - 2} || at.y > ${H - 2} || !mine(at)) discard;
  vec4 m = texelFetch(whole, up(at), 0); if (m.b < .5) discard;
  // it is eaten away as it falls, never shrunk
  float y = own.w, bite = noise3(vec3(vec2(at) * .3, 3.)) * .7 + noise3(vec3(vec2(at) * .9, 5.)) * .3; if (bite < sm(.28, 1., y) * .86) discard;
  ivec2 c = ivec2(m.rg * 255. + .5); bool rim = !mine(at + ivec2(1, 0)) || !mine(at - ivec2(1, 0)) || !mine(at + ivec2(0, 1)) || !mine(at - ivec2(0, 1)) || bite < sm(.28, 1., y) * .86 + .06 * y;
  if (rim) c = ivec2(pickBy(FIRE, .62 + .36 * y, g, .9), 0);
  else if (c.x >= FIRE.x && c.x < FIRE.x + FIRE.y) c.x = min(c.x + int(float(FIRE.y) * .3 * y * y + g), FIRE.x + FIRE.y - 1);
  else if (hash3(at.x >> 1, at.y >> 1, 8) < y * 1.1) c = ivec2(pickBy(FIRE, .3 + .5 * y, g, .9), 0);
  col = paint(c.x, c.y);
}`;

/* the knot in the middle, in a square of its own */
const KNOT_V = `${COMMON}
void main() { vec2 s = HIT + (vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2. - 1.) * (knot * 2.8 + 1.); gl_Position = vec4(s.x / ${W / 2}. - 1., 1. - s.y / ${H / 2}., 0., 1.); }`;
const KNOT_F = `${COMMON}${HERE}${LUMPS}
out vec4 col;
void main() {
    ivec2 px = dot0(), c = ivec2(-1); float g = bayer(px); vec2 p = vec2(px) - HIT; float r = length(p); if (r > knot * 2.8) discard;
    // what falls in keeps flowing inwards and round: two takes of the same stream, each fading out before it has to start over
    vec2 dir = p / max(r, .5); float x = r / (knot * (.6 + .8 * fbm(vec3(dir * 1.35, 2. + now * .42), 3))), heat = 0., bulk = 0., crust = 0.;
    for (int i = 0; i <= unit; i++) {
      float t = now * .8 + .5 * float(i), at = fract(t), take = floor(t) * 5.3 + float(i) * 41., share = 1. - abs(2. * at - 1.);
      vec2 k = spin(p, -(1.5 * at + .5) / (.3 + x)) * (1. + 1.3 * at) * mix(1.5, 1., clamp(knot / 60., 0., 1.)) + take;
      float lump = fbm(vec3(k * .045, take + now * .2), 4), solid, coal = coals(k * 2.6 + 40. * lump, k * 2.7 + 17., k * 2.6 + 5., solid), lace = ridged(vec3(k * .06 + 2. * lump, take + now * .25), 4);
      heat += share * (.24 + .6 * sm(.36, .62, lump) + .85 * coal + .7 * sm(.68, .94, lace) - .9 * solid); bulk += share * lump;
    }
    // thick in the middle, torn into tongues further out
    float thick = 1.15 * exp(-pow(x, 2.6)) + .5 * exp(-x * x * .7); heat = heat * thick * 1.12 + .42 * exp(-x * x * 5.) - .1;
    if (heat > .24 + .1 * g) { float h = clamp(.1 + .72 * heat, 0., 1.); c = ivec2(pickBy(FIRE, h, g, .95), h > .8 ? (hash3(px.x >> 1, px.y >> 1, 9) > .45 ? SEAM.x + wrap(bulk * 60. + x * 9., 14) : 0) : h > .4 && hash3(px.x >> 1, px.y >> 1, 4) > .6 ? CRACK.x + wrap(bulk * 60., 16) : 0); }
    else if (thick * (.6 + bulk) > .56 + .12 * g) c = ivec2(pickBy(CRUST, .06 + .9 * (bulk - .3), g, .95), 0);
    if (c.x < 0) discard;
    col = paint(c.x, c.y);
}`;

/* every broken piece, one square each; what it looks like is worked out inside the square */
const MOVE = `
/** Where a piece that began at p is now. far: 0 to 1, how far from the belt it was. */
vec2 moved(vec2 p, float key, float out0, bool still, out float heat) {
  vec2 rel = p - HIT; float t = dot(rel, UP0), s = dot(rel, ALONG0); int k = int(key);
  // squeezed out sideways along the line they meet on, and thrown off it
  if (born < 1. && !still) rel = ALONG0 * s * pow(born, .55) + UP0 * t * pow(born, .8);
  else if (!still) rel = ALONG0 * s * (1. + .2 * fly) + UP0 * (t * (1. + .3 * fly) + sign(t) * fly * (14. + 120. * hash1(k + 71)) * (.3 + out0));
  // it stays where it is until the crumbling gets to it, and then it falls
  float was = length(rel), age = now - goes(rel) - .5 * hash1(k + 4400), luck = hash1(k + 4300); heat = 0.;
  if (age > 0. && !still) { vec2 d = drop(was, age * 1.08, luck); rel = spin(rel * d.x / max(was, 1.), winding(was, d.x, luck)); heat = d.y * d.y; }
  return HIT + rel;
}`;
const PIECE_V = `${COMMON}${MOVE}
layout(location = 0) in vec4 one; layout(location = 1) in vec2 two;
flat out vec4 it; flat out vec4 own; flat out vec2 lie;
void main() {
  bool loose = two.y > .5; float heat; vec2 p = moved(one.xy, one.w, two.x, loose, heat); bool thrown = loose && born < 1.;
  // new ones are thrown out of the place where the two worlds touch, still glowing
  if (thrown) { p = HIT + (one.xy - HIT) * pow(born, .85 + .5 * hash1(int(one.w) + 91)); heat = 0.; } float far = distance(p, HIT);
  // gone once it is all the way in
  float r = one.z * (loose ? 1. : 1. + .55 * fly) * (heat > 0. ? sm(3., 60., far) : 1.) * (thrown ? sm(12., 90., far) : loose ? 1. - sm(${(LOOSE + 0.6).toFixed(1)}, ${(LOOSE + 2.4).toFixed(1)}, now) : sm(.02, .75, born));
  it = vec4(p, r, one.w); own = vec4(one.xy, one.z, min(1., two.x + (loose ? 0. : .4 * fly) + heat + (thrown ? .8 * (1. - born) : 0.)));
  lie = vec2(hash1(int(one.w) + 77) * 6.283 + (loose ? 0. : (hash1(int(one.w) + 79) - .5) * (.5 * fly + 7. * heat)), .55 + .4 * hash1(int(one.w) + 5));
  vec2 c = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2. - 1., s = p + .5 + c * (r + 1.);
  gl_Position = r < .3 ? vec4(2., 2., 2., 1.) : vec4(s.x / ${W / 2}. - 1., 1. - s.y / ${H / 2}., 0., 1.);
}`;
const PIECE_F = `${COMMON}${HERE}
flat in vec4 it; flat in vec4 own; flat in vec2 lie; out vec4 col;
void main() {
  ivec2 px = dot0(); float g = bayer(px), r = it.z, seed = it.w, hot = own.w; vec2 w = vec2(px), d = (w - it.xy) / r;
  if (abs(d.x) > 1. || abs(d.y) > 1.) discard;
  float a = d.x * cos(lie.x) + d.y * sin(lie.x), c = (d.y * cos(lie.x) - d.x * sin(lie.x)) / lie.y, q = max(max(length(vec2(a, c)) * .86, abs(a) * .96), abs(c + .45 * a) * .98), edge = .6 + .4 * noise3(vec3(a * 2.1 + seed, c * 2.1, seed));
  if (q > edge) discard;
  vec2 from = it.xy - HIT, to = now > ${(LOOSE + 2).toFixed(1)} ? -normalize(from + .001) : -UP0 * (dot(from, UP0) < 0. ? -1. : 1.), was = own.xy + d * own.z;
  float facing = dot(d, to), grain = fbm(vec3(was * .16 + vec2(seed, 0.), seed), 4), seam = ridged(vec3(was * .05 + vec2(seed, 0.), seed), 4), skin = edge - q, sun = clamp(dot(d, SUN.xy), 0., 1.); ivec2 ramp = CRUST; float v;
  if (own.z > 5. && seam > .88 - .05 * hot && facing > -.35) { ramp = FIRE; v = .38 + .5 * hot + 2. * (seam - .88); }
  else if (skin < .2 && facing > .15) { ramp = FIRE; v = clamp((.34 + .6 * hot) * (1.1 - skin * 2.4), 0., 1.); }
  else if (sun > .3 && skin < .17) { ramp = CLOUD; v = .32 + .5 * sun - skin; }
  else v = facing > .05 && hot > .3 ? .16 + .55 * grain + .25 * facing : .04 + .6 * grain + .3 * sun;
  col = paint(pickBy(ramp, v, g, .7), 0);
}`;
/* sparks: a short row of dots each */
const SPARK_V = `${COMMON}${MOVE}
layout(location = 0) in vec4 one; layout(location = 1) in vec4 two;
flat out vec4 it; flat out vec4 own;
void main() {
  float heat; vec2 p, way = two.zw; float far = one.z * (1. + 2.5 * fly), bright = two.x, hidden = 0.;
  p = moved(one.xy, one.w + 20000., two.y, false, heat); vec2 rel = p - HIT; hidden = 1. - sm(.1, 1., born); far *= mix(3., 1., born);
  if (heat > 0.) { way = spin(normalize(rel + .001), -.25 - .95 * heat); far += 26. * heat * sm(0., 60., length(rel)); bright = min(1., bright + heat); if (length(rel) < 4.) hidden = 1.; }
  it = vec4(p, far, one.w); own = vec4(way, bright, hidden);
  vec2 a = p - 2., b = p + way * far, lo = min(a, b) - 2., hi = max(a, b) + 3., s = mix(lo, hi, vec2(gl_VertexID & 1, gl_VertexID >> 1));
  gl_Position = vec4(s.x / ${W / 2}. - 1., 1. - s.y / ${H / 2}., 0., 1.);
}`;
const SPARK_F = `${COMMON}${HERE}
flat in vec4 it; flat in vec4 own; out vec4 col;
void main() {
  ivec2 px = dot0(); vec2 w = vec2(px); int n = int(it.w); float g = bayer(px), j = floor(dot(w - it.xy, own.xy) / dot(own.xy, own.xy) + .5);
  bool on = false; for (float k = -1.; k <= 1.; k++) { float i = j + k; if (i >= 0. && i < it.z && all(equal(floor(it.xy + own.xy * i + .5), w))) { on = true; j = i; break; } }
  if (!on || (own.w > 0. && own.w >= hash1(n + 5200))) discard;
  col = paint(pickBy(FIRE, .42 + .45 * (j / it.z) * own.z + .1, g, .7), n % 2 == 1 ? EMBER.x + wrap(float(n * 5) + j, 16) : 0);
}`;

/* the wreck as grains: each one waits in its place until that comes loose, and then falls in by itself */
const GRAIN_V = `${COMMON}
layout(location = 0) in vec3 one;
flat out vec4 it; flat out vec3 own;
void main() {
  vec2 rel = one.xy - HIT; int k = int(one.z); float luck = hash1(k + 1), age = (now - goes(rel) - .1 - .5 * hash1(k + 2) * hash1(k + 3)) * 1.32; float was = length(rel); vec2 d = drop(was, age, luck);
  if (front < -9e3 || age <= 0. || d.y >= .999 || (d.x < knot * .5 && d.y > .4)) { gl_Position = vec4(2., 2., 2., 1.); return; }
  float wide = hash1(k + 5) > .97 ? 4. : hash1(k + 5) > .88 ? 3. : hash1(k + 5) > .55 ? 2. : 1.; vec2 out1 = rel / max(was, 1.), e = drop(was, max(0., age - .04), luck);
  // drifting a little before it goes
  vec2 stray = (vec2(hash1(k + 6), hash1(k + 7)) - .5) * 46. * sm(0., .5, d.y) * sm(1., .6, d.y), p = HIT + spin(out1, winding(was, d.x, luck)) * d.x + stray, before = HIT + spin(out1, winding(was, e.x, luck)) * e.x + stray, dir = before - p; float quick = length(dir); dir = quick > .001 ? dir / quick : out1;
  float tail = clamp(quick * .62, 0., 13.) * luck * sm(.3, .75, d.y);
  it = vec4(p, dir); own = vec3(tail, wide, d.y + (hash1(k + 8) > .74 ? 2. : 0.));
  vec2 b = p + dir * tail, lo = min(p, b) - wide - 1., hi = max(p, b) + wide + 2., s = mix(lo, hi, vec2(gl_VertexID & 1, gl_VertexID >> 1));
  gl_Position = vec4(s.x / ${W / 2}. - 1., 1. - s.y / ${H / 2}., 0., 1.);
}`;
const GRAIN_F = `${COMMON}${HERE}
flat in vec4 it; flat in vec3 own; out vec4 col;
void main() {
  ivec2 px = dot0(); float g = bayer(px); vec2 d = vec2(px) - floor(it.xy + .5); float t = clamp(dot(d, it.zw), 0., own.x), back = t / max(own.x, 1.), wide = own.y * (1. - .6 * back) * .5; vec2 off = abs(d - floor(it.zw * t + .5));
  if (max(off.x, off.y) > max(.5, wide) || back > g * .75 + .35) discard;
  // most of them glow, brighter as they fall; some are only dark crust, lit from in front
  if (own.z > 1.5) { float fall = own.z - 2.; col = own.y > 1.5 && dot(d, it.zw) < -.2 ? paint(pickBy(FIRE, .4 + .5 * fall, g, .7), 0) : paint(pickBy(CRUST, .3 + .5 * fall, g, .7), 0); return; }
  col = paint(pickBy(FIRE, .3 + .22 * hash3(int(it.x), int(it.y), 7) * (1. - own.z) + .68 * own.z - .3 * back, g, .7), 0);
}`;

/** Every piece and every spark, where the wallpaper has them. */
function wreckage() {
  const beyond = (by: number, side: number) => [HIT[0] + (UP[0] * by + ALONG[0] * side) / BACK, HIT[1] + (UP[1] * by + ALONG[1] * side) / BACK];
  const pieces = Array.from({ length: 1100 }, (_, i) => {
    const s = (hash1(i + 11) * 2 - 1) * 1250 * hash1(i + 211) ** 0.35, out = 6 + 330 * hash1(i + 411) ** 2.3, [x, y] = beyond((hash1(i + 611) > 0.5 ? 1 : -1) * out, s);
    return [x, y, 0.8 + 0.62 * (2.6 * hash1(i + 811) ** 2 + (0.07 * out + 10) * hash1(i + 1011) ** 7 + (i % 90 === 7 ? 13 + 14 * hash1(i) : 0)), i, smooth(300, 20, out), 0];
  }).filter(([x, y]) => Math.abs(x - 1436) > 60 || y < 290).sort((a, b) => a[2] - b[2]);
  const near = [[1084, 639, 4.6, 9100], [1196, 652, 5, 9111], [1252, 626, 9, 9127], [1160, 628, 3, 9140], [1229, 668, 3.4, 9155], [1034, 566, 11, 9163], [1310, 548, 13, 9171]].map((p) => [...p, 0.45, 1]);
  const sparks = Array.from({ length: 1500 }, (_, i) => {
    const s = (hash1(i + 3000) * 2 - 1) * 1300 * hash1(i + 4500) ** 0.5, side = hash1(i + 6000) > 0.5 ? 1 : -1, out = 40 + 300 * hash1(i + 7500) ** 2, lean = 0.4 * (hash1(i + 10500) - 0.5) + s * 0.0005, [x, y] = beyond(side * out, s);
    return hash1(i + 12000) > smooth(1300, 500, Math.abs(s)) ? null : [x, y, 1.5 + 6 * hash1(i + 9000) ** 3, i, smooth(340, 60, out), out / 340, UP[0] * side + ALONG[0] * lean, UP[1] * side + ALONG[1] * lean];
  }).filter((s) => s !== null);
  // grains, wherever there will be something to crumble
  const worlds = at(GRIND), grains: number[] = [];
  for (let i = 0; grains.length < 3 * 21_000 && i < 90_000; i++) {
    const a = hash1(i + 60_000) * 2 - 1, b = hash1(i + 160_000) * 2 - 1, x = HIT[0] + 610 * a * ALONG[0] + 360 * b * UP[0], y = HIT[1] + 610 * a * ALONG[1] + 360 * b * UP[1];
    if (Math.hypot(x - worlds.a[0], y - worlds.a[1]) < 296 || Math.hypot(x - worlds.b[0], y - worlds.b[1]) < 276 || (Math.abs(b) < 0.62 && hash1(i + 260_000) > Math.abs(a) ** 3)) grains.push(x, y, i * 8);
  }
  return { pieces: new Float32Array([...near, ...pieces].flat()), sparks: new Float32Array(sparks.flat()), grains: new Float32Array(grains) };
}

export type Collision = ReturnType<typeof build>;
function build(gl: WebGL2RenderingContext, stage: Stage, made: Record<"bake" | "sky" | "piece" | "spark" | "grain" | "knot" | "shatter" | "left" | "shard", WebGLProgram>) {
  const uniforms = new Map(Object.values(made).map((p) => [p, new Map<string, WebGLUniformLocation | null>()]));
  const where = (p: WebGLProgram, name: string) => { const known = uniforms.get(p)!; if (!known.has(name)) known.set(name, gl.getUniformLocation(p, name)); return known.get(name)!; };
  const picture = (unit: number, w: number, h: number, inner: number, format: number, type: number, data: ArrayBufferView | null, soft = false) => {
    const t = gl.createTexture()!;
    gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texImage2D(gl.TEXTURE_2D, 0, inner, w, h, 0, format, type, data);
    for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, soft ? gl.LINEAR : gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, soft ? gl.REPEAT : gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  };
  const colours = new Uint8Array(2048);
  picture(0, 256, 2, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, colours);
  const settle = (p: WebGLProgram) => { gl.useProgram(p); for (const [name, r] of Object.entries(stage.ramps)) gl.uniform2i(where(p, name), r[0], r[1]); gl.uniform1i(where(p, "pal"), 0); gl.uniform1i(where(p, "unit"), 1); gl.uniform1i(where(p, "skinA"), 1); gl.uniform1i(where(p, "skinB"), 2); gl.uniform1i(where(p, "shards"), 4); gl.uniform1i(where(p, "whole"), 5); };
  Object.values(made).forEach(settle);
  const set = (p: WebGLProgram, s: ReturnType<typeof at>) => {
    gl.useProgram(p);
    gl.uniform2f(where(p, "eA"), s.a[0], s.a[1]); gl.uniform2f(where(p, "eB"), s.b[0], s.b[1]);
    for (const k of ["stretch", "fat", "hot", "crack", "lift", "boil", "fly", "now", "front", "knot", "feed", "flow", "born"] as const) gl.uniform1f(where(p, k), s[k]);
  };
  // the skins of both worlds
  const skinA = picture(1, 1200, 600, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, null), skinB = picture(2, 1200, 600, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, null);
  picture(3, 360, 180, gl.R8, gl.RED, gl.UNSIGNED_BYTE, Uint8Array.from(atob(stage.map), (c) => c.charCodeAt(0)), true);
  const target = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, target);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, skinA, 0); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT1, gl.TEXTURE_2D, skinB, 0);
  gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]);
  gl.viewport(0, 0, 1200, 600);
  const blank = gl.createVertexArray();
  gl.bindVertexArray(blank);
  set(made.bake, at(0)); gl.uniform1i(where(made.bake, "landMap"), 3);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  // which fragment each dot belongs to, and a place to paint the whole wreck they are cut from
  const canvasFor = (unit: number) => { const t = picture(unit, W, H, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, null), f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); return f; };
  gl.viewport(0, 0, W, H);
  canvasFor(4); set(made.shatter, at(0)); gl.drawArrays(gl.TRIANGLES, 0, 3);
  const wreck = canvasFor(5);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  // the wreckage
  const { pieces, sparks, grains } = wreckage();
  const list = (data: Float32Array, sizes: number[]) => {
    const v = gl.createVertexArray(), stride = sizes.reduce((a, b) => a + b) * 4;
    gl.bindVertexArray(v); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    sizes.reduce((from, size, i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, size, gl.FLOAT, false, stride, from); gl.vertexAttribDivisor(i, 1); return from + size * 4; }, 0);
    return { v, n: data.length / (stride / 4) };
  };
  const rocks = list(pieces, [4, 2]), embers = list(sparks, [4, 4]), crumbs = list(grains, [3]), broken = list(Float32Array.from(Array.from({ length: 57 * 37 * 3 }, (_, i) => [Math.floor(i / 111) - 28, (Math.floor(i / 3) % 37) - 18, i % 3]).flat()), [3]);
  gl.viewport(0, 0, W, H);
  return {
    canvas: gl.canvas as HTMLCanvasElement,
    /** Paints second t, between two columns, in the colours of this moment. */
    draw(t: number, base: Float32Array, over: Float32Array, from: number, to: number) {
      const s = at(t);
      for (let i = 0; i < 1024; i++) { colours[i] = i % 4 === 3 ? 255 : base[i]; colours[1024 + i] = over[i]; }
      gl.activeTexture(gl.TEXTURE0); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 256, 2, gl.RGBA, gl.UNSIGNED_BYTE, colours);
      gl.enable(gl.SCISSOR_TEST); gl.scissor(from, 0, to - from, H);
      const torn = s.front > -9e3;
      if (torn) gl.bindFramebuffer(gl.FRAMEBUFFER, wreck);
      set(made.sky, s); gl.uniform1i(where(made.sky, "raw"), torn ? 1 : 0); gl.bindVertexArray(blank); gl.drawArrays(gl.TRIANGLES, 0, 3);
      if (torn) {
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        set(made.left, s); gl.drawArrays(gl.TRIANGLES, 0, 3);
        set(made.shard, s); gl.bindVertexArray(broken.v); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, broken.n);
      }
      set(made.spark, s); gl.bindVertexArray(embers.v); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, embers.n);
      if (s.knot > 0.5) { set(made.knot, s); gl.bindVertexArray(blank); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
      if (s.front > -9e3) { set(made.grain, s); gl.bindVertexArray(crumbs.v); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, crumbs.n); }
      set(made.piece, s); gl.bindVertexArray(rocks.v); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, rocks.n);
    },
    lost: () => gl.isContextLost(),
    destroy() { gl.getExtension("WEBGL_lose_context")?.loseContext(); },
  };
}

/** Makes everything ready without holding up the page; null when this browser cannot. */
export async function createCollision(stage: Stage): Promise<Collision | null> {
  const canvas = document.createElement("canvas");
  canvas.width = W; canvas.height = H;
  const gl = canvas.getContext("webgl2", { alpha: false, antialias: false, depth: false, powerPreference: "high-performance", preserveDrawingBuffer: true });
  if (!gl) return null;
  const failed = () => { gl.getExtension("WEBGL_lose_context")?.loseContext(); return null; };
  const quiet = gl.getExtension("KHR_parallel_shader_compile");
  const program = (vertex: string, fragment: string) => { const p = gl.createProgram()!; for (const [type, text] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const) { const s = gl.createShader(type)!; gl.shaderSource(s, text); gl.compileShader(s); gl.attachShader(p, s); } gl.linkProgram(p); return p; };
  const made = { bake: program(FULL, BAKE), sky: program(FULL, SKY), shatter: program(FULL, SHATTER), left: program(FULL, LEFT), shard: program(SHARD_V, SHARD_F), piece: program(PIECE_V, PIECE_F), spark: program(SPARK_V, SPARK_F), grain: program(GRAIN_V, GRAIN_F), knot: program(KNOT_V, KNOT_F) };
  const done = (p: WebGLProgram) => !quiet || !!gl.getProgramParameter(p, quiet.COMPLETION_STATUS_KHR);
  for (const p of Object.values(made)) {
    while (!gl.isContextLost() && !done(p)) await new Promise((r) => setTimeout(r, 60));
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) { console.warn("The collision could not be prepared", gl.getProgramInfoLog(p), ...(gl.getAttachedShaders(p) ?? []).map((s) => gl.getShaderInfoLog(s))); return failed(); }
  }
  try { return build(gl, stage, made); } catch { return failed(); }
}

/**
 * Once through, until the new worlds have touched and the wallpaper is back. begun and
 * turned (when it was told to stop early) are moments in milliseconds; null once it is over.
 */
export function secondAt(now: number, begun: number, turned: number | null) {
  const here = Math.max(0, (turned ?? now) - begun) / 1000;
  if (here >= ROUND) return null;
  if (turned === null) return here;
  const since = Math.max(0, now - turned) / 1000;
  if (!here) return null;
  // already on their way in: they only hurry up. Before that it runs back to how it was
  const on = here > END, long = on ? Math.max(0.4, 0.4 * (ROUND - here)) : Math.max(0.5, 4.8 * (here / END) ** 0.6), u = since / long;
  if (u >= 1) return null;
  return on ? here + (ROUND - here) * (1 - (1 - u) ** 2) : here * (1 - (u < 0.5 ? 2 * u * u : 1 - (2 - 2 * u) ** 2 / 2));
}
/** How far the drifting embers are kept back at t: they belong to the wallpaper. */
export const hushed = (t: number) => (t < END ? smooth(0, 0.9, t) : smooth(ROUND, ROUND - 1.2, t));
/** What it does to the moon and everyone on it. */
export function lightAt(t: number): Light {
  const f = clamp(t / GRIND), { knot } = at(t), eaten = smooth(LOOSE + 2, LOOSE + CRUMBLE, t), out = smooth(END - 2, END - 0.6, t) * smooth(END + ARRIVE * 0.75, END + 1.5, t);
  return { warm: 0.46 * f ** 1.6 * (1 - eaten) + 0.14 * (knot / 60), dark: 0.12 * eaten * (t < END ? 1 : 0) + (t < END ? 0.24 : 0.36) * out };
}
/** The loose rocks are dragged in too: how far they have moved, and how much of them is gone. */
export function shoved(x: number, y: number, t: number): [dx: number, dy: number, gone: number] {
  const dx = x - HIT[0], dy = y - HIT[1], far = Math.hypot(dx, dy) || 1;
  // after everything is gone, new ones are thrown out of the place where the next two touch
  if (t >= END) { const out = at(t).born ** (0.85 + 0.5 * hash1(Math.round(x + y))); return [dx * (out - 1), dy * (out - 1), smooth(90, 24, far * out)]; }
  // the ones over the moon fade before the pull ever gets to them
  if (x > 980) return [0, 0, smooth(LOOSE + 0.6, LOOSE + 2.4, t)];
  const luck = hash1(Math.round(x + y)), age = t - LOOSE - CRUMBLE * (0.2 + 0.5 * luck), k = clamp(age / ((0.8 + 1.3 * (far / 300) ** 0.8) * (0.9 + 0.3 * luck))), now = (1 - k * k) ** 0.667;
  const a = swept(t) * (0.62 + 0.4 * luck) * ((far / (far * now + 16)) ** 0.72 - (far / (far + 16)) ** 0.72), c = Math.cos(a) * now, s = Math.sin(a) * now;
  return k > 0 ? [dx * c - dy * s - dx, dx * s + dy * c - dy, smooth(80, 24, far * now)] : [0, 0, 0];
}
export const MIDDLE_OF_IT = HIT[0], BANG = GRIND;
