/**
 * Two Earths falling into each other. This paints the same sky as scripts/scenery/clash.mjs,
 * number for number, but on the graphics card, where it can move: at second 0 it is the
 * wallpaper itself. The story is one function of time, so it can also be run backwards,
 * and that is how both worlds come back.
 */
export type Stage = { /** The number that marks sky in the scene's map. */ sky: number; ramps: Record<string, [lo: number, n: number]>; /** Land or sea, 360 by 180, as base64. */ map: string };

const W = 1536, H = 864, BACK = 2.05, TILT = (-17 * Math.PI) / 180, HIT = [566, 396] as const, UP = [Math.sin(TILT), -Math.cos(TILT)], ALONG = [Math.cos(TILT), Math.sin(TILT)];
/* how long they grind into each other, and how long the wreckage flies before time turns round */
const BOOM = 10.5, END = 17.6, REWIND = 4.4;

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = (a: number, b: number, v: number) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const hash1 = (n: number) => { let h = (Math.imul(n, 374761393) + Math.imul(17, 668265263) + Math.imul(91, 0x242e166a)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16; return (h >>> 0) / 4294967296; };

/** Where everything stands at t seconds into the story. Nothing turns: they only ever come closer. */
function at(t: number) {
  const f = clamp(t / BOOM), start = smooth(0, 1.4, t), pull = f ** 1.5, white = smooth(BOOM - 2.6, BOOM, t), gap = 1 - 0.8 * pull;
  const beyond = (by: number, side: number) => [HIT[0] + (UP[0] * by + ALONG[0] * side) / BACK, HIT[1] + (UP[1] * by + ALONG[1] * side) / BACK];
  return {
    a: beyond(438 * gap, 40 * gap), b: beyond(-398 * gap, 20 * gap),
    stretch: 0.16 * smooth(0.05, 0.5, f) * (1 - f), fat: 1 + 0.55 * pull + 0.9 * white ** 2, hot: 0.26 * pull + 0.9 * white ** 2,
    crack: smooth(0.04, 0.85, f), lift: smooth(0.12, 1, f), boil: 0.26 * t * start + 0.9 * pull, fly: pull, boom: t < BOOM ? -1 : t - BOOM,
  };
}
/** A light that swells until nothing else can be seen, and then lets go. */
const flashAt = (t: number, calm: boolean) => (t < BOOM ? smooth(BOOM - 2.2, BOOM, t) ** 2.4 : Math.exp(-1.15 * (t - BOOM))) * (calm ? 0.35 : 1);
export type Light = { /** Firelight on whatever stands on the moon, the flash, and the dark afterwards. */ warm: number; flash: number; dark: number; /** Ground trembling, in dots. */ shake: number };

const COMMON = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
uniform ivec2 NIGHT, FIRE, SEA, CRUST, LAND, AIR, CLOUD, CRACK, EMBER, SEAM, CITY, RING, STAR;
uniform sampler2D pal;
uniform int unit; // always 1, but the compiler cannot know, so it keeps loops as loops and is ready far sooner
uniform vec2 eA, eB;
uniform float stretch, fat, hot, crack, lift, boil, fly, boom, flash;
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

const SKY = (falling: boolean) => `${COMMON}${falling ? "#define FALLING" : ""}
${HERE}
uniform sampler2D skinA, skinB;
out vec4 col;
float g; ivec2 px;
int pick(ivec2 r, float v) { return pickBy(r, v, g, .95); }
const ivec2 OPEN = ivec2(-1, 0); // nothing here but stars
ivec2 heavens(vec2 w, vec2 q) {
  if (boom < 0.) for (int e = 0; e < 2; e++) { vec2 c = e == 0 ? eA : eB; float r = (e == 0 ? 600. : 560.) / BACK * (1. + .16 * lift), o = distance(q, c) - r; if (o > 0. && o < 30.) { float side = sm(-.1, .7, dot((q - c) / r, SUN.xy)), a = pow(1. - o / 30., 2.6) * side * 1.3; if (a > g * .96 + .03) return ivec2(pick(AIR, .15 + .85 * a), 0); } }
  ivec2 c = ivec2(floor(w / 30.));
  for (int i = -1; i <= unit; i++) for (int j = -1; j <= unit; j++) {
    ivec2 n = c + ivec2(i, j); float k = hash3(n.x, n.y, 171);
    if (k < .5) continue;
    vec2 p = (vec2(n) + vec2(hash3(n.x, n.y, 172), hash3(n.x, n.y, 173))) * 30., d = abs(w - p); float size = k > .985 ? 5. : k > .93 ? 2.4 : k > .8 ? 1.1 : .6;
    if (d.x + d.y < size * .5 + .35 || (size > 2. && ((d.x < .6 && d.y < size) || (d.y < .6 && d.x < size)))) return ivec2(pick(CLOUD, 1. - .55 * ((d.x + d.y) / (size + 1.))), size > 2. && d.x + d.y < 1.2 ? STAR.x + int(k * 997.) % 8 : 0);
  }
  float speck = hash3(px.x, px.y, 5);
  if (speck > .9935) return ivec2(pick(CLOUD, .2 + .6 * hash3(px.x, px.y, 8)), speck > .9985 ? STAR.x + int(speck * 99991.) % 8 : 0);
  return ivec2(pick(NIGHT, .5 * sm(.5, .74, fbm(vec3(w.x * .005 + 3., w.y * .007, 6.), 5))), 0);
}
/** Light is only ever added: fire that is brighter already stays as it is. */
ivec2 add(ivec2 c, float tone) { int i = pick(FIRE, tone); return c.x >= FIRE.x && c.x < FIRE.x + FIRE.y && c.x >= i ? c : ivec2(i, 0); }
#ifdef FALLING
vec2 scales(vec2 p, float size) {
  ivec2 c = ivec2(floor(p / size)); float a = 9., b = 9., id = 0.;
  for (int i = -1; i <= unit; i++) for (int j = -1; j <= unit; j++) { ivec2 k = c + ivec2(i, j); float d = distance(p / size, vec2(k) + .5 + .7 * (vec2(hash3(k.x, k.y, 21), hash3(k.x, k.y, 22)) - .5)); if (d < a) { b = a; a = d; id = hash3(k.x, k.y, 23); } else if (d < b) b = d; }
  return vec2(1. - clamp((b - a) * 3.4, 0., 1.), id);
}
float coals(vec2 a, vec2 b, vec2 c, out float solid) { vec2 x = scales(a, 34.), y = scales(b, 14.), z = scales(c, 6.); solid = (x.y > .42 ? .34 : 0.) + (y.y > .5 ? .26 : 0.) + (z.y > .5 ? .12 : 0.); return .62 * sm(.45, 1., x.x) + .5 * sm(.4, 1., y.x) + .26 * sm(.35, 1., z.x); }
struct Belt { float s, t, d, life, heat, wide, core, bulk, clot; };
Belt belt(vec2 w) {
  Belt b; vec2 r = (w - HIT) * BACK; float s = dot(r, ALONG0), t = dot(r, UP0);
  float sway = 78. * (fbm(vec3(s * .0046 + 3., 7., 1. + boil * .3), 3) - .5) + 34. * (fbm(vec3(s * .021, 2., t * .004 + boil * .4), 3) - .5), off = t - sway, d = abs(off), life = sm(1420., 430., abs(s));
  float bulk = fbm(vec3(s * .013, off * .017, 4. + boil * .7), 4), clot = fbm(vec3(s * .03 + 9., off * .036, 2. + boil), 4), lace = ridged(vec3(s * .024 + 1.5 * bulk, off * .029 + 1.3 * bulk, 8. + boil * .8), 5), e = d / fat;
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
  float glare = min(1.3, exp(-b.d / (150. * fat)) * b.life + .1 * lift * lift), ash = sm(.62, .2, glare), reach = max(exp(-b.d / 124.) * b.life, crack * .74 * exp(-b.d / (90. + 620. * crack)));
  // the crust comes off in plates, and what is under it shows
  if (lift > .01) {
    vec2 wob = 95. * (vec2(fbm(vec3(w * .011, seed), 4), fbm(vec3(w * .011 + 50., seed), 4)) - .5) + 26. * (vec2(noise3(vec3(w * .06, seed)), noise3(vec3(w * .06 + 9., seed))) - .5), p = scales(w + wob, 150.), q = scales(w * 1.03 - wob * .8 + 31., 58.); float open = sm(0., 1., lift * 2.1 - b.d / 640.) * (.5 + .5 * exp(-b.d / 260.)) + .25 * hot * hot;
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
#else
ivec2 blast(vec2 w) {
  vec2 p = w - HIT; float r = length(p), grow = .98 + 1.9 * (1. - exp(-.4 * boom)) + .05 * boom, cool = exp(-.27 * boom) * sm(9., 5.4, boom); vec2 q = p / grow, dir = p / max(r, 1.);
  float bulk = fbm(vec3(q * .011, 4. + boom * .13), 5), ragged = 292. * (.62 + .5 * fbm(vec3(dir * 1.9, 7.), 4) + .3 * bulk), rho = length(q) / ragged, hole = sm(.0, 1., boom / 6.5) * .74, shell = sm(1., .72, rho) * sm(hole - .34, hole + .12, rho + .05);
  if (shell > .01) {
    float clot = fbm(vec3(q * .03 + 9., 2. + boom * .17), 4), lace = ridged(vec3(q * .015 + 1.6 * bulk, 8. + boom * .15), 5), wisp = ridged(vec3(q * .038 + 2.6 * clot, 3. + boom * .2), 5), grain = ridged(vec3(p * .05 / (1. + .35 * boom) + 3. * bulk, 6. + boom * .28), 3), glow = sm(.36, .62, bulk);
    float heat = shell * cool * (.1 + .62 * glow + .95 * sm(.62, .92, lace) + .75 * sm(.6, .9, wisp) * (.4 + glow) + .4 * sm(.62, .92, grain) - .55 * sm(.5, .36, clot) + 1.4 * exp(-.75 * boom));
    if (heat > .15 + .13 * g) { float h = clamp(.08 + .7 * heat, 0., 1.); return ivec2(pick(FIRE, h), h > .8 ? (hash3(px.x >> 1, px.y >> 1, 9) > .45 ? SEAM.x + wrap(r * .1 + bulk * 30., 14) : 0) : h > .4 && hash3(px.x >> 1, px.y >> 1, 4) > .7 ? CRACK.x + wrap(bulk * 60., 16) : 0); }
    float smoke = shell * sm(8.6, 3.4, boom) * (.25 + clot); if (smoke > .22 + .55 * g) return ivec2(pick(CRUST, .05 + .5 * (clot - .3) + .5 * heat), 0);
  }
  // the glow it leaves on the dust
  float haze = exp(-r / (260. + 300. * (1. - exp(-.5 * boom)))) * cool; if (haze > .1 + .75 * g) return ivec2(pick(FIRE, .02 + .3 * haze), 0);
  return OPEN;
}
#endif
void main() {
  px = dot0(); g = bayer(px); vec2 w = vec2(px), q = w, p = w - HIT; ivec2 c; float r = length(p);
#ifdef FALLING
  c = falling(w, q);
  if (c.x < 0) c = heavens(w, q);
  if (c.y == 0) { vec2 k = p * BACK; float s = dot(k, ALONG0), o = abs(dot(k, UP0)) + .00035 * s * s; if (o > 60. && o < 300. && sm(300., 60., o) * .34 > g) c.y = RING.x + wrap(-o * .13, 16); }
#else
  c = blast(w);
  if (c.x < 0) c = heavens(w, w);
  // a ring of light, thrown out flat along the line the two worlds met on
  vec2 flat2 = vec2(dot(p, ALONG0), dot(p, UP0) / .24); float ring = length(flat2), front = 240. + 1560. * (1. - exp(-.5 * boom)), rim = (ring - front) / (14. + 34. * boom), edge = exp(-rim * rim * (rim > 0. ? 6. : .5)) * exp(-.52 * boom) * (.75 + .5 * noise3(vec3(flat2 * .02, 3.)));
  if (edge > .1 + .24 * g) c = add(c, .12 + .95 * edge);
#endif
  if (flash > .001) {
    float rays = pow(noise3(vec3(normalize(p + .001) * 9., 5.)), 3.) * 1.5, a = flash * 1.7 * (exp(-r / 620.) + rays * exp(-r / 620.)) - .12;
    if (a > .1 + .2 * g) c = add(c, a);
  }
  col = paint(c.x, c.y);
}`;

/* every broken piece, one square each; what it looks like is worked out inside the square */
const MOVE = `
/** Where a piece that began at p is now. far: 0 to 1, how far from the belt it was. */
vec2 moved(vec2 p, float key, float out0, out float cooled) {
  vec2 rel = p - HIT; float t = dot(rel, UP0), s = dot(rel, ALONG0); int k = int(key);
  // squeezed out sideways along the line they meet on, and thrown off it
  rel = ALONG0 * s * (1. + .2 * fly) + UP0 * (t * (1. + .3 * fly) + sign(t) * fly * (12. + 84. * hash1(k + 71)) * (.3 + out0));
  cooled = exp(-.24 * max(0., boom));
  if (boom > 0.) { vec2 d = normalize(rel + 70. * (vec2(hash1(k + 4100), hash1(k + 4200)) - .5)); rel += d * (80. + 640. * pow(hash1(k + 4300), 1.3)) * (1. - exp(-.42 * boom) + .03 * boom); }
  return HIT + rel;
}`;
const PIECE_V = `${COMMON}${MOVE}
layout(location = 0) in vec4 one; layout(location = 1) in vec2 two;
flat out vec4 it; flat out vec4 own; flat out vec2 lie;
void main() {
  float cooled, big = 1. + .3 * fly + 1.3 * pow(hash1(int(one.w) + 4500), 3.) * (1. - exp(-.4 * max(0., boom))); bool loose = two.y > .5;
  vec2 p = moved(one.xy, one.w, two.x, cooled); if (loose) { cooled = 1.; big = 1.; p = one.xy; if (boom >= 0.) p += normalize(one.xy - HIT) * 700. * sm(0., 1., (240. + 1560. * (1. - exp(-.5 * boom)) - distance(one.xy, HIT)) / 1300.); }
  float r = one.z * big * sm(9.2, 6.4, boom);
  it = vec4(p, r, one.w); own = vec4(one.xy, one.z, min(1., two.x + (loose ? 0. : .5 * fly)) * cooled);
  lie = vec2(hash1(int(one.w) + 77) * 6.283 + (loose ? 0. : (hash1(int(one.w) + 79) - .5) * (.5 * fly + .22 * max(0., boom))), .55 + .4 * hash1(int(one.w) + 5));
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
  vec2 from = it.xy - HIT, to = boom < 0. ? -UP0 * (dot(from, UP0) < 0. ? -1. : 1.) : -normalize(from + .001), was = own.xy + d * own.z;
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
  float cooled; vec2 p = moved(one.xy, one.w + 20000., two.y, cooled), rel = p - HIT, way = two.zw; float far = one.z * (1. + 2.5 * fly);
  if (boom >= 0.) { way = normalize(rel + .001); far = 1.5 + (5. + 18. * hash1(int(one.w) + 90)) * exp(-.55 * boom); }
  it = vec4(p, far, one.w); own = vec4(way, boom < 0. ? two.x : .9 * cooled + .1, boom < 0. ? 0. : sm(3., 8.6, boom));
  vec2 a = p - 2., b = p + way * far, lo = min(a, b) - 2., hi = max(a, b) + 3., s = mix(lo, hi, vec2(gl_VertexID & 1, gl_VertexID >> 1));
  gl_Position = vec4(s.x / ${W / 2}. - 1., 1. - s.y / ${H / 2}., 0., 1.);
}`;
const SPARK_F = `${COMMON}${HERE}
flat in vec4 it; flat in vec4 own; out vec4 col;
void main() {
  ivec2 px = dot0(); vec2 w = vec2(px); int n = int(it.w); float g = bayer(px), j = floor(dot(w - it.xy, own.xy) / dot(own.xy, own.xy) + .5);
  bool on = false; for (float k = -1.; k <= 1.; k++) { float i = j + k; if (i >= 0. && i < it.z && all(equal(floor(it.xy + own.xy * i + .5), w))) { on = true; j = i; break; } }
  if (!on || own.w > hash1(n + 5200)) discard;
  col = paint(pickBy(FIRE, .42 + .45 * (j / it.z) * own.z + .1, g, .7), n % 2 == 1 ? EMBER.x + wrap(float(n * 5) + j, 16) : 0);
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
  return { pieces: new Float32Array([...near, ...pieces].flat()), sparks: new Float32Array(sparks.flat()) };
}

export type Collision = ReturnType<typeof build>;
function build(gl: WebGL2RenderingContext, stage: Stage, made: Record<"bake" | "fall" | "blast" | "piece" | "spark", WebGLProgram>) {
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
  for (const p of Object.values(made)) { gl.useProgram(p); for (const [name, r] of Object.entries(stage.ramps)) gl.uniform2i(where(p, name), r[0], r[1]); gl.uniform1i(where(p, "pal"), 0); gl.uniform1i(where(p, "unit"), 1); }
  const set = (p: WebGLProgram, s: ReturnType<typeof at>, flash: number) => {
    gl.useProgram(p);
    gl.uniform2f(where(p, "eA"), s.a[0], s.a[1]); gl.uniform2f(where(p, "eB"), s.b[0], s.b[1]);
    for (const k of ["stretch", "fat", "hot", "crack", "lift", "boil", "fly", "boom"] as const) gl.uniform1f(where(p, k), s[k]);
    gl.uniform1f(where(p, "flash"), flash);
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
  set(made.bake, at(0), 0); gl.uniform1i(where(made.bake, "landMap"), 3);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  gl.useProgram(made.fall); gl.uniform1i(where(made.fall, "skinA"), 1); gl.uniform1i(where(made.fall, "skinB"), 2);
  // the wreckage
  const { pieces, sparks } = wreckage();
  const list = (data: Float32Array, sizes: number[]) => {
    const v = gl.createVertexArray(), stride = sizes.reduce((a, b) => a + b) * 4;
    gl.bindVertexArray(v); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    sizes.reduce((from, size, i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, size, gl.FLOAT, false, stride, from); gl.vertexAttribDivisor(i, 1); return from + size * 4; }, 0);
    return { v, n: data.length / (stride / 4) };
  };
  const rocks = list(pieces, [4, 2]), embers = list(sparks, [4, 4]);
  gl.viewport(0, 0, W, H);
  return {
    canvas: gl.canvas as HTMLCanvasElement,
    /** Paints second t, between two columns, in the colours of this moment. */
    draw(t: number, base: Float32Array, over: Float32Array, from: number, to: number, calm: boolean) {
      const s = at(t), flash = flashAt(t, calm);
      for (let i = 0; i < 1024; i++) { colours[i] = i % 4 === 3 ? 255 : base[i]; colours[1024 + i] = over[i]; }
      gl.activeTexture(gl.TEXTURE0); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 256, 2, gl.RGBA, gl.UNSIGNED_BYTE, colours);
      gl.enable(gl.SCISSOR_TEST); gl.scissor(from, 0, to - from, H);
      set(s.boom < 0 ? made.fall : made.blast, s, flash); gl.bindVertexArray(blank); gl.drawArrays(gl.TRIANGLES, 0, 3);
      set(made.spark, s, flash); gl.bindVertexArray(embers.v); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, embers.n);
      set(made.piece, s, flash); gl.bindVertexArray(rocks.v); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, rocks.n);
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
  const quiet = gl.getExtension("KHR_parallel_shader_compile");
  const program = (vertex: string, fragment: string) => { const p = gl.createProgram()!; for (const [type, text] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const) { const s = gl.createShader(type)!; gl.shaderSource(s, text); gl.compileShader(s); gl.attachShader(p, s); } gl.linkProgram(p); return p; };
  const made = { bake: program(FULL, BAKE), fall: program(FULL, SKY(true)), blast: program(FULL, SKY(false)), piece: program(PIECE_V, PIECE_F), spark: program(SPARK_V, SPARK_F) };
  for (const p of Object.values(made)) {
    while (quiet && !gl.isContextLost() && !gl.getProgramParameter(p, quiet.COMPLETION_STATUS_KHR)) await new Promise((r) => setTimeout(r, 60));
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) { console.warn("The collision could not be prepared", gl.getProgramInfoLog(p), ...(gl.getAttachedShaders(p) ?? []).map((s) => gl.getShaderInfoLog(s))); return null; }
  }
  return build(gl, stage, made);
}

/** The whole show: forwards to the end, then back again. begun and turned are moments in milliseconds; null once it is over. */
export function secondAt(now: number, begun: number, turned: number | null) {
  const run = Math.max(0, now - begun) / 1000, back = turned === null ? run - END : (now - turned) / 1000, top = turned === null ? END : Math.min(END, (turned - begun) / 1000);
  if (back <= 0) return Math.min(run, END);
  const long = turned === null ? REWIND : Math.max(0.5, REWIND * (top / END) ** 0.6), u = back / long;
  return u >= 1 ? null : top * (1 - (u < 0.5 ? 2 * u * u : 1 - (2 - 2 * u) ** 2 / 2));
}
/** What it does to the moon and everyone on it. */
export function lightAt(t: number, calm: boolean): Light {
  const f = clamp(t / BOOM), b = t - BOOM, flash = 0.95 * flashAt(t, calm);
  if (b < 0) return { warm: 0.42 * f ** 1.6, flash, dark: 0, shake: calm ? 0 : 2.6 * smooth(0.1, 1, f) ** 1.6 };
  return { warm: 0.42 + 0.4 * (1 - Math.exp(-b)) - 0.82 * smooth(3, 8.6, b), flash, dark: 0.3 * smooth(3, 8, b), shake: calm ? 0 : 2.6 * Math.exp(-0.5 * b) + 5 * Math.exp(-1.1 * b) * smooth(0, 0.25, b) };
}
/** The blast reaches the loose rocks too: how far they are pushed, and how much of them is gone. */
export function shoved(x: number, y: number, t: number): [dx: number, dy: number, gone: number] {
  const b = t - BOOM, far = Math.hypot(x - HIT[0], y - HIT[1]) || 1;
  if (b < 0) return [0, 0, 0];
  const k = smooth(0, 1, (240 + 1560 * (1 - Math.exp(-0.5 * b)) - far) / 1300);
  return [((x - HIT[0]) / far) * 520 * k, ((y - HIT[1]) / far) * 520 * k, smooth(0.15, 0.9, k)];
}
export const MIDDLE_OF_IT = HIT[0], BANG = BOOM;
