/**
 * Draws the painted scenes. Each pixel stores a colour number, never a colour: what
 * changes is the palette, which has a row for every hour in sun and in rain. Another
 * layer says which object a pixel belongs to, and small frames bring the animals,
 * the train and the coffee cup to life.
 */
import type { Act } from "./acts";
import { TRIP, drawDust, drawFar, drawFire, tripAt } from "./rocket";

type PaletteData = { colors: string; cycles: [lo: number, count: number, speed: number][] };
export type Rect = { x: number; y: number; w: number; h: number };
export type Region = Rect & { id: number };
type Sprite = Rect & {
  name: string; id: number; n: number; at: number; fps: number; rest: number[];
  /** What it does when pointed at. */
  enter?: number[]; loop?: number[]; leave?: number[]; act?: number;
  cross?: { from: number; to: number; secs: number; wait: number }; drift?: { x: number; y: number; secs: number }; mirrored?: boolean; hug?: boolean; /** Seen behind whatever stands near. */ far?: boolean;
  /** It follows this way for ever: step by step where it is and how large, then out of sight for a while. fast = the frames for when it is hurried. */
  route?: { fps: number; gone: number; from?: number; path: [x: number, y: number, size: number][]; fast?: number[] };
};
type Mirror = { meet: number; peak: number; curve: number; bend: number };
type Ramp = { lo: number; n: number };
/** What a moving world needs to know; the rest depends on which world it is. sky marks the dots it paints itself. */
export type Stage = { kind?: "clash" | "valley"; sky: number | number[] };
/** A tree that can be shaken: where it is rooted, the colours of its petals, and how low they can fall, every 16 columns. */
type Tree = { id: number; root: [number, number]; petals: Ramp; ground: number[] };
type SceneFile = { /** Steps back into the dark, not into white, behind whatever you hold. */ dark?: boolean; steam?: Ramp; /** The lightest white of the scene, whatever the hour. */ white: number; quads?: Record<string, number[]>; width: number; height: number; base: PaletteData; over: PaletteData; regions?: Record<string, Region>; frames?: Record<string, Rect>; sprites?: Sprite[]; mirror?: Mirror; /** A world that can be set in motion. */ stage?: Stage; /** The number of what stands near and is nothing in particular. */ still?: number; tree?: Tree; /** The ways things go when they are clicked. */ trips?: Record<string, Path> };
type Shot = Rect & { at: number; k: number };
/** Frames of one thing on the move. k is how much each is enlarged. */
type Frames<T> = T & { sprites: Shot[]; data: Uint8Array };
export type Lift = Frames<{ frames: Record<string, Rect>; /** Where its page lies, frame by frame. */ quads: number[][] }>;
export type Sip = Frames<{ lift: number; tip: number; back: number; sips: number; steps: number[] }>;
export type Pour = Frames<{ move: number; tip: number }>;
/** Something that sets off when it is clicked, and comes back to where it was. of = its name in the scene. */
export type Trip = Frames<{ of: string; fps: number; /** The same trip made by several, each in its own place and time. */ spots?: { of: string; dx: number; dy: number; size: number; wait: number }[] }>;
/** The same, for something that only needs its own frames: which one, how far from its place, and how large, step by step. */
export type Path = { fps: number; path: [frame: number, dx: number, dy: number, size: number][] };
export type Eat = Frames<{ back: number; go: number; down: number; up: number; mouth: number; in: number; out: number; surface: number[] }>;
type Palette = { colors: Uint8Array; cycles: Float32Array };
export type Scene = {
  width: number; height: number; base: Uint8Array; over: Uint8Array; map: Uint8Array | null; palettes: [Palette, Palette];
  regions: Record<string, Region>; frames: Record<string, Rect>; sprites: Sprite[]; cells: Uint8Array | null; mirror: Mirror | null; steam: Ramp | null; dark: boolean; white: number; quads: Record<string, number[]>; stage: Stage | null; /** Which numbers the moving world paints. */ open: Set<number>; tree: Tree | null; still: number; trips: Record<string, Path>;
  /** Pixels that change by themselves, and the pixels of each object. */
  live: Uint32Array; parts: Map<number, Uint32Array>;
};
/** What falls or drifts through a scene, and how far down the picture it may go. */
export type Air = { rain: number; petals: number; floor: number; /** Shooting stars, many more of them in place of rain. */ meteors?: number; /** Small things that fill the air, and how many. */ motes?: [kind: "bubbles" | "snow" | "sparks" | "embers", much: number] };

/** A 4 by 4 order for thinning a thing out dot by dot. */
const FADE = [0.5, 8.5, 2.5, 10.5, 12.5, 4.5, 14.5, 6.5, 3.5, 11.5, 1.5, 9.5, 15.5, 7.5, 13.5, 5.5].map((v) => v / 16);
const HOURS = 4, PAINT_MS = 1000 / 30, ABOVE = new Set([2, 8]);
const bytes = (base64: string) => Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
const pack = (r: number, g: number, b: number) => (255 << 24) | (Math.min(255, b) << 16) | (Math.min(255, g) << 8) | Math.min(255, r);

function readPalette(data: PaletteData): Palette {
  const cycles = new Float32Array(256 * 3);
  for (const cycle of data.cycles) for (let i = cycle[0]; i < cycle[0] + cycle[1]; i++) cycles.set(cycle, i * 3);
  return { colors: bytes(data.colors), cycles };
}
async function get(file: string) {
  const r = await fetch(`/scenery/${file}`);
  if (!r.ok || !r.body) throw new Error(`Could not load ${file}: ${r.status}`);
  return r;
}
const unpack = async (file: string) => new Response((await get(file)).body!.pipeThrough(new DecompressionStream("deflate"))).arrayBuffer();

async function loadScene(name: string): Promise<Scene> {
  const [file, pixels] = await Promise.all([get(`${name}.json`).then((r) => r.json() as Promise<SceneFile>), unpack(`${name}.bin`)]);
  const { width, height } = file, size = width * height;
  if (pixels.byteLength < size * 2) throw new Error(`${name}.bin is damaged`);
  const cells = file.sprites ? new Uint8Array(await unpack(`${name}-sprites.bin`)) : null;
  const base = new Uint8Array(pixels, 0, size), over = new Uint8Array(pixels, size, size), map = pixels.byteLength >= size * 3 ? new Uint8Array(pixels, size * 2, size) : null;
  const palettes: [Palette, Palette] = [readPalette(file.base), readPalette(file.over)], turns = palettes[0].cycles;
  const open = new Set([file.stage?.sky ?? []].flat()), live: number[] = [], parts = new Map<number, number[]>();
  for (let i = 0; i < size; i++) {
    if (over[i] || turns[base[i] * 3 + 1]) live.push(i);
    const id = map?.[i];
    if (id && !ABOVE.has(id) && !open.has(id) && id !== file.still) { const list = parts.get(id); if (list) list.push(i); else parts.set(id, [i]); }
  }
  return { width, height, base, over, map, palettes, regions: file.regions ?? {}, frames: file.frames ?? {}, sprites: file.sprites ?? [], cells, mirror: file.mirror ?? null, steam: file.steam ?? null, dark: file.dark ?? false, white: file.white, quads: file.quads ?? {}, stage: file.stage ?? null, open, tree: file.tree ?? null, still: file.still ?? -1, trips: file.trips ?? {}, live: Uint32Array.from(live), parts: new Map([...parts].map(([k, v]) => [k, Uint32Array.from(v)])) };
}

/** This moment's 256 colours, as rows of r, g, b, a. */
function mixPalette({ colors, cycles }: Palette, time: number, wet: number, clock: number, out: Float32Array) {
  const hour = ((time % HOURS) + HOURS) % HOURS, from = Math.floor(hour) % HOURS, to = (from + 1) % HOURS, blend = hour - Math.floor(hour);
  const rows = [from, to, from + 4, to + 4].map((r) => r * 1024), share = [(1 - blend) * (1 - wet), blend * (1 - wet), (1 - blend) * wet, blend * wet];
  const at = (i: number) => { let v = 0; for (let k = 0; k < 4; k++) if (share[k]) v += colors[rows[k] + i] * share[k]; return v; };
  for (let i = 0; i < 256; i++) {
    let a = i, b = i, step = 0;
    const count = cycles[i * 3 + 1];
    if (count) {
      const lo = cycles[i * 3], p = (((i - lo - clock * cycles[i * 3 + 2]) % count) + count) % count, s = Math.floor(p) % count, f = Math.min(1, Math.max(0, (p - s - 0.2) / 0.6));
      a = lo + s; b = lo + ((s + 1) % count); step = f * f * (3 - 2 * f);
    }
    for (let j = 0; j < 4; j++) { const x = at(a * 4 + j); out[i * 4 + j] = step ? x + (at(b * 4 + j) - x) * step : x; }
  }
}

const scenes = new Map<string, Promise<Scene>>();
export function loadCached(name: string) {
  let s = scenes.get(name);
  if (!s) { s = loadScene(name); scenes.set(name, s); s.catch(() => scenes.delete(name)); }
  return s;
}
const reels = new Map<string, Promise<unknown>>();
export function loadReel<T>(name: string) {
  let r = reels.get(name) as Promise<T> | undefined;
  if (!r) {
    r = Promise.all([get(`${name}.json`).then((f) => f.json()), unpack(`${name}-sprites.bin`)]).then(([file, data]) => ({ ...file, data: new Uint8Array(data) }) as T);
    reels.set(name, r);
    r.catch(() => reels.delete(name));
  }
  return r;
}

type Acting = { mode: "rest" | "enter" | "loop" | "leave"; i: number; next: number; wanted: boolean; until: number };

/** Seconds since something began. A frame can be stamped a moment before the click that caused it, so never less than none. */
const since = (start: number, now: number) => Math.max(0, now - start) / 1000;
/** How full the cup is: 0 is the last drop, FULL is the brim. */
const FULL = 9;
type Cup = { fill: number; /** Bites taken from the croissant, up to four. */ bites: number };
const LIFT_FPS = 30;
/** For its first few frames a thing is still among the others on the table. */
const UNDER = 4;
type Held = { name: string; reel: Lift; /** What it looks like now, once it has been opened. */ open?: Lift; start: number; down: boolean; done: () => void };
type Drinking = { reel: Sip; sip: number; start: number; done: () => void };
/** A croissant on its way round: which frame to show at each step, and when the bite happens. */
type Eating = { reel: Eat; steps: { i: number; cut?: number }[]; bite: number; to: number; start: number; done: () => void };
const EAT_FPS = 20;
/** The world in motion: it paints itself on another canvas, which is laid behind whatever stands near. */
export type Show = Act;
type Showing = Show & { begun: number; turned: number | null; t: number; done: () => void };
type Away = { of: string; reel: Trip | Path; start: number; done: () => void };
type Pouring = { reel: Pour; from: number; start: number; done: () => void };

/** The picture, a veil that quietens it, and a clear sheet on top for whatever is in your hands. */
export type Panes = { picture: HTMLCanvasElement; veil: HTMLElement; hands: HTMLCanvasElement };
/** Told where the thing in your hands is at every frame, so its page can go with it; -1 is back on the table. */
export type Follow = (name: string, frame: number) => void;
/** The scene on one set of panes. */
function createLayer({ picture: canvas, veil: curtain, hands: sheet }: Panes, still: boolean, mug: Cup, follow: Follow) {
  const screen = canvas.getContext("2d", { alpha: false })!, small = document.createElement("canvas"), art = small.getContext("2d")!;
  const over2 = sheet.getContext("2d")!, cell = document.createElement("canvas"), stamp = cell.getContext("2d")!;
  let image = new ImageData(1, 1), output = new Uint32Array(image.data.buffer), clean = new Uint32Array(1);
  let scene: Scene | null = null, enlarge = 1, columns: [number, number] = [0, 0], air: Air = { rain: 0, petals: 0, floor: 0 }, whole = true, key = "";
  const warmth = new Float32Array(16), warmthGoal = new Float32Array(16), acting = new Map<string, Acting>();
  const mixed = new Float32Array(1024), sunny = new Float32Array(1024), over = new Float32Array(1024), colors = new Uint32Array(256), hazy = new Uint32Array(256), tint = new Uint32Array(256), keep = new Uint16Array(256);
  const bright = Array.from({ length: 16 }, () => new Uint32Array(256));
  let held: Held | null = null, sipping: Drinking | null = null, pouring: Pouring | null = null, eating: Eating | null = null, showing: Showing | null = null, away: Away | null = null, solid: Uint32Array | null = null, flight: { begun: number; done: () => void } | null = null, steam = 1;
  /* what the clear sheet shows: which frames, and a note of it so it is only redrawn when that changes */
  let inHand: [r: { sprites: Shot[]; data: Uint8Array }, i: number, cut?: number][] = [], shownNote = "", papered = "", beat = 0;

  function fillLookups(s: Scene, time: number, wet: number, clock: number) {
    mixPalette(s.palettes[0], time, wet, clock, mixed);
    // the world above is a little further away, so a little paler
    const air = [mixed[3 * 4], mixed[3 * 4 + 1], mixed[3 * 4 + 2]], far = 0.15;
    for (let i = 0; i < 256; i++) {
      const r = mixed[i * 4], g = mixed[i * 4 + 1], b = mixed[i * 4 + 2];
      colors[i] = pack(Math.round(r), Math.round(g), Math.round(b));
      hazy[i] = pack(Math.round(r + (air[0] - r) * far), Math.round(g + (air[1] - g) * far), Math.round(b + (air[2] - b) * far));
    }
    // Pointing at something lets a little sun onto it. Middle tones rise and colours deepen, but
    // nothing passes the white of the hour, so folds, plates and paper keep their shading.
    if (warmth.some((k) => k >= 0.01)) mixPalette(s.palettes[0], time, wet * 0.65, clock, sunny);
    const top = [0, 1, 2].map((j) => Math.max(1, mixed[s.white * 4 + j]));
    const lift = (at: number, k: number) => {
      const c = top.map((w, j) => { const v = mixed[at + j] + (sunny[at + j] - mixed[at + j]) * k; return w * Math.min(1, v / w) ** (1 - 0.24 * k); }), grey = c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11;
      const [red, green, blue] = c.map((v, j) => Math.round(Math.min(top[j], Math.max(0, grey + (v - grey) * (1 + 0.16 * k)))));
      return pack(red, green, blue);
    };
    for (let r = 1; r < 16; r++) {
      const k = warmth[r];
      if (k < 0.01) continue;
      for (let i = 0; i < 256; i++) bright[r][i] = lift(i * 4, k);
    }
    mixPalette(s.palettes[1], time, wet, clock, over);
    if (s.steam) for (let i = s.steam.lo; i < s.steam.lo + s.steam.n; i++) over[i * 4 + 3] *= steam;
    for (let i = 0; i < 256; i++) {
      const a = over[i * 4 + 3] / 255;
      keep[i] = 256 - Math.round(a * 256);
      tint[i] = pack(Math.floor(over[i * 4] * a), Math.floor(over[i * 4 + 1] * a), Math.floor(over[i * 4 + 2] * a));
    }
  }
  /** Firelight, and the dark, on everything that stands in front of the sky. */
  function glare(show: Showing) {
    const { warm, dark } = show.story.lightAt(show.t), fire = [255, 140, 60];
    for (let i = 0; i < 256; i++) {
      const [r, g, b] = [0, 1, 2].map((j) => { const v = (colors[i] >> (8 * j)) & 255; return Math.round(Math.min(255, v * (1 - dark) + fire[j] * warm * 0.35 * (v / 255 + 0.2))); });
      colors[i] = pack(r, g, b);
    }
  }
  function endShow() { const s = showing; showing = null; solid = null; whole = true; key = ""; s?.done(); }
  const lookup = (id: number) => (id && ABOVE.has(id) ? hazy : id && warmth[id] > 0.01 ? bright[id] : colors);
  /** Things that move are never part of the world above, whatever their number. */
  const lit = (id: number) => (id && warmth[id] > 0.01 ? bright[id] : colors);
  function settle(s: Scene, i: number) {
    if (showing && s.open.has(s.map![i])) { clean[i] = 0; return; } // left open for the world behind
    const c = lookup(s.map ? s.map[i] : 0)[s.base[i]], o = s.over[i], k = keep[o];
    clean[i] = k === 256 ? c : tint[o] + (((((c & 0xff00ff) * k) >>> 8) & 0xff00ff) | (((((c >>> 8) & 0xff) * k) >>> 8) << 8));
  }

  function blend(i: number, r: number, g: number, b: number, a: number) {
    const c = output[i], k = 1 - a;
    // nothing painted here yet: the world behind it comes later
    if (!c && scene?.tree) { output[i] = ((Math.round(a * 255) << 24) | (Math.round(b) << 16) | (Math.round(g) << 8) | Math.round(r)) >>> 0; return; }
    if (!c && a < 0.5) return;
    output[i] = pack(Math.round((c & 255) * k + r * a), Math.round(((c >> 8) & 255) * k + g * a), Math.round(((c >> 16) & 255) * k + b * a));
  }
  function blit(s: Scene, data: Uint8Array, at: number, box: Rect, x0: number, y0: number, zoom: number, colorsOf: Uint32Array, clip: [number, number] = columns, flip = false, hug = false, fade = 0, behind = false, far = false) {
    const nearBy = (i: number) => s.map![i] === s.still || s.map![i] === 1;
    const m = s.mirror;
    for (let j = 0; j < box.h * zoom; j++) for (let i = 0; i < box.w * zoom; i++) {
      const c = data[at + ((j / zoom) | 0) * box.w + ((i / zoom) | 0)];
      if (c === 255 || (fade && FADE[(j & 3) * 4 + (i & 3)] < fade)) continue;
      const x = x0 + i;
      if (x < clip[0] || x >= clip[1] || x < columns[0] || x >= columns[1]) continue;
      let y = y0 + j;
      if (hug && m) y = Math.round(y + m.bend * (x - m.peak) ** 2);
      if (flip && m) y = Math.round(2 * m.meet - y + m.curve * (x - m.peak) ** 2);
      if (y >= 0 && y < s.height && (!behind || s.open.has(s.map![y * s.width + x])) && !(far && nearBy(y * s.width + x))) output[y * s.width + x] = colorsOf[c];
    }
  }
  const shot = (s: Scene, r: { sprites: Shot[]; data: Uint8Array }, i: number) => { const f = r.sprites[i]; blit(s, r.data, f.at, f, f.x * f.k, f.y * f.k, f.k, colors); };
  /* something in your hands: which frame it is on, 0 on the table */
  const reach = (h: Held, now: number) => { const last = h.reel.sprites.length - 1, i = Math.floor(since(h.start, now) * LIFT_FPS); return still ? (h.down ? -1 : last) : h.down ? last - 1 - i : Math.min(last, i); };
  /* the kettle: how far through the pour it is */
  function pourAt(p: Pouring, now: number) {
    const { move, tip } = p.reel, t = since(p.start, now), over = move / 20, full = over + tip / 16, stay = (FULL - p.from) * 0.17 + 0.12, end = full + stay;
    if (t < over) return { i: Math.floor(t * 20), level: p.from, stream: false };
    if (t < full) return { i: move + Math.floor((t - over) * 16), level: p.from, stream: false };
    if (t < end) return { i: move + tip - 1, level: Math.min(FULL, p.from + Math.floor((t - full) / 0.17)), stream: true };
    const back = t - end, i = back < tip / 16 ? move + tip - 1 - Math.floor(back * 16) : move - 1 - Math.floor((back - tip / 16) * 20);
    return { i, level: FULL, stream: false };
  }
  function company(s: Scene, now: number, clock: number) {
    if (!s.cells) return;
    for (const q of s.sprites) {
      let a = acting.get(q.name);
      if (!a) acting.set(q.name, (a = { mode: "rest", i: Math.floor(Math.random() * q.rest.length), next: 0, wanted: false, until: 0 }));
      const list = a.mode === "rest" ? q.rest : (q[a.mode] ?? q.rest), wants = a.wanted || now < a.until;
      if (!still && now >= a.next) {
        a.next = now + 1000 / (a.mode === "rest" ? q.fps : (q.act ?? q.fps));
        a.i++;
        if (a.mode === "rest" && wants && q.enter) { a.mode = "enter"; a.i = 0; }
        else if (a.i >= list.length) { a.i = 0; if (a.mode === "enter") a.mode = "loop"; else if (a.mode === "loop" && !wants) a.mode = "leave"; else if (a.mode === "leave") a.mode = "rest"; }
      }
      // things in your hands are not on the table, and their shadows go with them
      const [what, shade] = q.name.split("-shadow"), lifted = shade !== undefined;
      if (q.name === "behind-tree" || q.name === away?.of || leftAt(q.name, now)) continue;
      if (q.route) { onRoute(s, q, now); continue; }
      if (flight && what === "rocket") continue; // on its way, and drawn after the rest
      if (what === "coffee" && sipping && !lifted) continue;
      let gone = 0, push = [0, 0], lower = 0;
      if (held?.name === what) { const i = reach(held, now); gone = Math.min(1, (i + 1) / 9); if (!lifted) { if (i >= 0 && i < UNDER) shot(s, held.reel, i); if (i >= 0) continue; } }
      if (pouring && what === "kettle") { const { i } = pourAt(pouring, now); gone = Math.min(1, (i + 1) / 6); if (!lifted) { if (i >= 0 && i < 5) shot(s, pouring.reel, i); if (i >= 0) continue; } }
      if (sipping && lifted && what === "coffee") gone = 1;
      if (eating && what === "croissant") { if (!lifted) continue; gone = 1; }
      if (what === "croissant" && lifted && mug.bites) gone = 1;
      if (showing && (q.drift || q.cross)) { const [dx, dy, lost] = showing.story.shoved(q.x + q.w / 2, q.y + q.h / 2, showing.t); push = [Math.round(dx), Math.round(dy)]; gone = Math.max(gone, lost); lower = Math.round(showing.story.sunk?.(showing.t) ?? 0); }
      if (gone >= 1) continue;
      const frames = a.mode === "rest" ? q.rest : (q[a.mode] ?? q.rest), cell = q.name === "coffee" ? mug.fill : q.name === "croissant" ? mug.bites : frames[a.i % frames.length], at = q.at + cell * q.w * q.h;
      let x = q.x + push[0], y = q.y + push[1], clip: [number, number] | undefined;
      if (q.cross) {
        const t = (clock % (q.cross.secs + q.cross.wait)) / q.cross.secs;
        if (t > 1) continue;
        x = Math.round(q.cross.from + (q.cross.to - q.w - q.cross.from) * t); clip = [q.cross.to, q.cross.from];
      }
      if (q.drift) { const t = (clock / q.drift.secs) * Math.PI * 2; x += Math.round(q.drift.x * Math.sin(t)); y += Math.round(q.drift.y * Math.sin(t * 2.3)); }
      blit(s, s.cells, at, q, x, y, 1, lit(q.id), clip, false, q.hug, gone, !!s.stage && !!q.drift, !!q.far); // what floats stays behind whatever stands near
      if (q.mirrored) blit(s, s.cells, at, q, x, y - lower, 1, hazy, clip, true, q.hug, gone);
    }
  }
  type Going = { step: number; last: number; hurry: number; x: number; y: number; size: number; seen: boolean };
  const going = new Map<string, Going>();
  /** Where something on a route is by now. Hurried, it takes a moment to fire up and is then gone in no time. */
  function onRoute(s: Scene, q: Sprite, now: number) {
    const { fps, gone, path, from = 0, fast } = q.route!, all = path.length + gone * fps;
    let g = going.get(q.name);
    if (!g) going.set(q.name, (g = { step: still ? path.length * 0.3 : from, last: now, hurry: 0, x: 0, y: 0, size: 0, seen: false }));
    const burn = g.hurry ? since(g.hurry, now) : -1, dt = Math.min(0.1, since(g.last, now));
    if (!still) g.step += dt * fps * (burn < 0 ? 1 : burn < 0.7 ? 0.25 : 1 + 13 * Math.min(1, (burn - 0.7) / 0.9) ** 2);
    g.last = now;
    if (g.step >= path.length && g.hurry) g.hurry = 0;
    if (g.step >= all) g.step %= all;
    const i = Math.floor(g.step), at = path[i];
    g.seen = !!at;
    if (!at) return;
    const next = path[Math.min(path.length - 1, i + 1)], part = g.step - i, beat = Math.floor(now / (1000 / q.fps)), frame = burn < 0 || !fast ? q.rest[beat % q.rest.length] : burn < 0.3 ? fast[0] : fast[1 + (Math.floor(now / 60) % (fast.length - 1))];
    g.size = at[2]; g.x = at[0] + (next[0] - at[0]) * part - (q.w * g.size) / 2; g.y = at[1] + (next[1] - at[1]) * part - q.h * g.size;
    blit(s, s.cells!, q.at + frame * q.w * q.h, q, Math.round(g.x), Math.round(g.y), g.size, lit(q.id), columns, false, false, 0, false, !!q.far);
  }
  /** Has this one of several set off? */
  const leftAt = (name: string, now: number) => { if (!away || !("spots" in away.reel) || !away.reel.spots) return false; const spot = away.reel.spots.find((p) => p.of === name), t = spot ? since(away.start, now) - spot.wait : -1; return t >= 0 && t < away.reel.sprites.length / away.reel.fps; };
  /** Whatever has set off: one frame of its way, behind everything that stands near. */
  function outing(s: Scene, now: number) {
    if (!away) return;
    const { of, reel, start, done } = away, own = s.sprites.find((q) => q.name === of), i = Math.floor(since(start, now) * reel.fps), last = ("path" in reel ? reel.path : reel.sprites).length - 1;
    if ("spots" in reel && reel.spots) {
      let left = false;
      for (const p of reel.spots) {
        const n = Math.floor((since(start, now) - p.wait) * reel.fps), f = reel.sprites[n];
        if (n < reel.sprites.length) left = true;
        if (f) blit(s, reel.data, f.at, f, Math.round(f.x * p.size + p.dx), Math.round(f.y * p.size + p.dy), p.size * f.k, colors, columns, false, false, 0, false, true);
      }
      if (!left) { away = null; done(); }
      return;
    }
    if ("path" in reel) {
      if (!own || !s.cells) { away = null; done(); return; }
      const [frame, dx, dy, size] = reel.path[Math.min(i, last)];
      blit(s, s.cells, own.at + frame * own.w * own.h, own, Math.round(own.x + dx - (own.w * (size - 1)) / 2), Math.round(own.y + dy - (own.h * (size - 1)) / 2), size, colors, columns, false, false, 0, false, !!own.far);
    } else { const f = reel.sprites[Math.min(i, last)]; blit(s, reel.data, f.at, f, f.x, f.y, f.k, colors, columns, false, false, 0, false, !!own?.far); }
    if (i > last) { away = null; done(); }
  }
  /** The rocket away from its place: fire under it, dust around it, or a speck going round the Earths. */
  function flying(s: Scene, now: number) {
    if (!flight || !s.cells) return;
    const t = since(flight.begun, now), ship = s.sprites.find((q) => q.name === "rocket")!, shadow = s.sprites.find((q) => q.name === "rocket-shadow"), cells = s.cells;
    if (t >= TRIP) { const { done } = flight; flight = null; for (const q of [shadow, ship]) if (q) blit(s, cells, q.at, q, q.x, q.y, 1, lit(q.id)); done(); return; }
    const trip = tripAt(t), [x0, x1] = columns, dot = (x: number, y: number, r: number, g: number, b: number, a: number) => { if (x >= x0 && x < x1 && y >= 0 && y < s.height) { const i = (y | 0) * s.width + (x | 0); if (a >= 1) output[i] = pack(r | 0, g | 0, b | 0); else blend(i, r, g, b, a); } };
    if (trip.tour !== null) {
      drawDust(dot, t);
      drawFar(dot, trip.tour, (x, y) => { const c = x < 0 || y < 0 || x >= ship.w || y >= ship.h ? 255 : cells[ship.at + (y | 0) * ship.w + (x | 0)]; if (c === 255) return null; const v = colors[c]; return [v & 255, (v >> 8) & 255, (v >> 16) & 255]; }, ship.w, ship.h);
      return;
    }
    const beat = Math.floor(now / 50), wobble = still ? 0 : Math.round(trip.shiver * (beat % 2 ? 1 : -1));
    if (shadow && trip.high < 130) blit(s, cells, shadow.at, shadow, shadow.x, shadow.y, 1, colors, columns, false, false, trip.high / 130);
    drawFire(dot, trip, now);
    blit(s, cells, ship.at, ship, ship.x + wobble, Math.round(ship.y - trip.high), 1, lit(ship.id));
    drawDust(dot, t);
  }
  /** Whatever is off the table is drawn last, in front of everything. */
  function hands(now: number) {
    inHand = [];
    const show = (r: { sprites: Shot[]; data: Uint8Array }, i: number) => { inHand.push([r, i]); };
    if (held) {
      const h = held, i = reach(h, now), last = h.reel.sprites.length - 1;
      if (h.open) show(h.open, 0); else if (i >= UNDER) show(h.reel, i);
      follow(h.name, i);
      if (h.down ? i < 0 : i === last) { if (h.down) held = null; h.done(); }
    }
    if (pouring) {
      const p = pouring, { i, level, stream } = pourAt(p, now);
      mug.fill = level;
      if (stream) show(p.reel, p.reel.move + p.reel.tip + level);
      if (i >= 5) show(p.reel, i);
      if (i < 0) { pouring = null; p.done(); }
    }
    if (eating) {
      const { reel: r, steps, bite, start, done } = eating, n = Math.floor(since(start, now) * EAT_FPS);
      if (n >= bite) mug.bites = eating.to;
      if (n < steps.length) { const step = steps[n]; if (step.i >= 0) inHand.push([r, step.i, step.cut]); } else { eating = null; done(); }
    }
    if (sipping) {
      const { reel: r, sip, start, done } = sipping, t = since(start, now), up = r.lift / 18, tip = up + r.tip / 13, hold = tip + 0.5, back = hold + r.back / 14, turn = (r.sips + 1) * r.lift + sip * (r.tip + r.back);
      if (t < up) show(r, sip * r.lift + Math.floor(t * 18));
      else if (t < tip) show(r, turn + Math.floor((t - up) * 13));
      else if (t < hold) show(r, turn + r.tip - 1);
      else {
        mug.fill = r.steps[sip + 1];
        const i = r.lift - 1 - Math.floor((t - back) * 18);
        if (t < back) show(r, turn + r.tip + Math.floor((t - hold) * 14));
        else if (i >= 0) show(r, (sip + 1) * r.lift + i);
        else { sipping = null; show(r, (sip + 1) * r.lift); done(); }
      }
    }
  }

  /** Puts those frames on the clear sheet, with a soft shadow under anything held still. */
  function lay(s: Scene, mark: string) {
    const note = inHand.length ? `${inHand.map(([r, i]) => `${r.data.length}.${i}`).join()} ${mark} ${enlarge}` : "";
    if (note === shownNote) return;
    shownNote = note;
    const size = inHand[0]?.[0].sprites[inHand[0][1]].k === 1 || !inHand.length ? enlarge : 1, w = s.width * size, h = s.height * size; // frames in motion are half size already
    if (sheet.width !== w || sheet.height !== h) { sheet.width = w; sheet.height = h; } else over2.clearRect(0, 0, w, h);
    over2.imageSmoothingEnabled = false;
    for (const [r, i, cut] of inHand) {
      const f = r.sprites[i], tall = cut === undefined ? f.h : Math.max(1, Math.min(f.h, Math.round(cut / f.k) - f.y)), // what is under the coffee is not seen
         bit = stamp.createImageData(f.w, tall), out = new Uint32Array(bit.data.buffer), n = f.w * tall;
      for (let p = 0; p < n; p++) { const c = r.data[f.at + p]; if (c !== 255) out[p] = colors[c]; }
      cell.width = f.w; cell.height = tall;
      stamp.putImageData(bit, 0, 0);
      if (held) { over2.shadowColor = "rgba(28, 42, 92, 0.34)"; over2.shadowBlur = 26 * size; over2.shadowOffsetY = 12 * size; } else over2.shadowColor = "transparent";
      over2.drawImage(cell, f.x * f.k * size, f.y * f.k * size, f.w * f.k * size, tall * f.k * size);
    }
  }

  /* ---------- the tree ---------- */
  const CALM = { lean: 0, push: 0, rustle: 0, shed: 0 }, sway = { ...CALM };
  type Petal = { x: number; y: number; vy: number; turn: number; land: number; rest: number; tone: number; near: number };
  const loose: Petal[] = [];
  /** Bends the tree as it stands in the picture: more the higher up, with every clump of blossom a little on its own. */
  function bend(s: Scene, tree: Tree, dt: number, at: number) {
    const gust = showing?.story.gust?.(showing.t) ?? 0, box = s.sprites.find((q) => q.name === "behind-tree"), map = s.map!, step = Math.min(dt, 0.05);
    if (gust) { sway.push += (Math.sin(at * 2.1) + 0.7 * Math.sin(at * 5.3 + 1)) * 30 * gust * step - 14 * gust * step; sway.rustle = Math.max(sway.rustle, gust); sway.shed = Math.min(300, sway.shed + 150 * gust * step); }
    sway.push += (-26 * sway.lean - 2.1 * sway.push) * step; sway.lean += sway.push * step; sway.rustle *= Math.exp(-step * 1.05);
    if (!box || !s.cells || (Math.abs(sway.lean) < 0.03 && sway.rustle < 0.03)) return;
    const [rx, ry] = tree.root, W = s.width, tall = ry - box.y, phase = (x: number, y: number) => ((Math.imul(x * 73 + y * 179, 40503) >>> 8) & 255) / 40.6;
    for (let j = 0; j < box.h; j++) {
      const y = box.y + j, h = Math.max(0, (ry - y) / tall), lean = sway.lean * 17 * h ** 1.6, loosely = sway.rustle * Math.min(1, Math.max(0, h * 2 - 0.62));
      for (let i = Math.max(0, columns[0] - box.x), end = Math.min(box.w, columns[1] - box.x); i < end; i++) {
        const x = box.x + i, k = y * W + x, p = loosely ? phase((x + ((y >> 4) & 1) * 9) >> 4, y >> 4) : 0;
        const sx = Math.round(x - lean - (loosely ? 3.4 * loosely * Math.sin(at * 13 + p) : 0)), sy = Math.round(y - (loosely ? 2.8 * loosely * Math.sin(at * 11 + p * 1.7) : 0) + (lean * (rx - x)) / 620), from = sy * W + sx;
        if (sx >= 0 && sx < W && sy >= 0 && sy < s.height && map[from] === tree.id) output[k] = clean[from];
        else if (map[k] === tree.id) { const c = s.cells[box.at + j * box.w + i]; output[k] = showing && y < tree.ground[x >> 4] ? 0 : c === 255 ? clean[k] : colors[c]; }
      }
    }
  }
  /** Petals let go of the crown, flutter down, and lie in the grass for a while. */
  function shed(s: Scene, tree: Tree, dt: number) {
    const { id, petals: ramp, ground, root } = tree, r = s.regions.tree, W = s.width, map = s.map!;
    if (r && sway.shed > 0) {
      const many = Math.min(sway.shed, sway.shed * dt * 1.5 + dt * 14);
      sway.shed -= many;
      for (let n = many + Math.random(); n >= 1 && loose.length < 1100; n--) for (let tries = 0; tries < 6; tries++) {
        const x = r.x + Math.random() * r.w, y = r.y + Math.random() * (root[1] - r.y) * 0.62;
        if (map[(y | 0) * W + (x | 0)] !== id) continue;
        const near = Math.random(), low = ground[Math.min(ground.length - 1, (x | 0) >> 4)];
        loose.push({ x, y, vy: 4 + Math.random() * 14, turn: Math.random() * 6.283, land: Math.max(y + 30, low + 8 + (s.height - low - 12) * near ** 1.3), rest: 4 + Math.random() * 7, tone: Math.random(), near }); break;
      }
    }
    const wind = -11 + sway.lean * 6 - 90 * (showing?.story.gust?.(showing.t) ?? 0);
    for (let n = loose.length - 1; n >= 0; n--) {
      const p = loose[n], down = p.y >= p.land;
      if (down) { p.rest -= dt; if (p.rest <= 0) { loose.splice(n, 1); continue; } }
      else { p.turn += dt * (2.2 + 2.6 * p.near); p.vy += (34 + 30 * p.near - p.vy) * Math.min(1, dt * 1.6); p.y = Math.min(p.land, p.y + dt * p.vy * (0.55 + 0.75 * Math.abs(Math.sin(p.turn)))); p.x += dt * (wind * (0.7 + 0.6 * p.near) + 30 * Math.cos(p.turn)); }
      const X = Math.round(p.x), Y = Math.round(p.y), flat = down ? 1 : Math.abs(Math.sin(p.turn)), big = 2 + Math.round(2.4 * p.near), wide = flat > 0.45 ? big + 1 : Math.max(1, big - 2), tall = down ? Math.max(1, big - 2) : flat > 0.45 ? big - 1 : big;
      if (down && p.rest < 1.2 && FADE[(n & 3) * 4 + (X & 3)] > p.rest / 1.2) continue;
      for (let j = 0; j < tall; j++) for (let i = 0; i < wide; i++) { const x = X + i, y = Y + j; if (big > 2 && wide > 2 && tall > 1 && (i === 0 ? j === 0 : i === wide - 1 && j === tall - 1)) continue; if (x >= columns[0] && x < columns[1] && y >= 0 && y < s.height) output[y * W + x] = colors[ramp.lo + Math.round((ramp.n - 1) * Math.min(1, 0.2 + 0.5 * p.tone * p.tone - 0.1 * (j + i / 2 - 1) + 0.1 * flat))]; }
    }
  }

  const drops = Array.from({ length: 820 }, (_, i) => ({ x: Math.random(), y: Math.random(), near: i % 3 === 0 ? 1 : 0.45 + 0.4 * Math.random() }));
  const meteors = Array.from({ length: 24 }, () => ({ t: -Math.random() * 5, x: Math.random(), y: 0, near: Math.random() }));
  const motes = Array.from({ length: 240 }, () => ({ x: Math.random(), y: Math.random(), near: Math.random(), turn: Math.random() * 6.283 }));
  const petals = Array.from({ length: 70 }, () => ({ x: Math.random(), y: Math.random(), turn: Math.random() * 6, near: 0.5 + 0.8 * Math.random() }));
  function weather(s: Scene, dt: number, wet: number) {
    const [x0, x1] = columns, w = x1 - x0, floor = Math.min(s.height, air.floor), W = s.width;
    const rain = air.rain * wet, lum = 0.55 + 0.45 * Math.min(1, ((colors[2] & 255) + ((colors[2] >> 8) & 255)) / 420);
    if (rain > 0.02) for (let n = 0, total = Math.round(drops.length * rain * Math.min(1, w / 1536 + 0.15)); n < total; n++) {
      const d = drops[n];
      d.y += dt * (1.4 + 0.9 * d.near); d.x -= dt * 0.12 * d.near;
      if (d.y > 1.05) { d.y = -0.05; d.x = Math.random() * 1.15; }
      if (d.x < 0) d.x += 1;
      const px = x0 + d.x * w, py = d.y * floor, long = Math.round(8 + 17 * d.near), a = (0.3 + 0.36 * d.near) * lum;
      for (let j = 0; j < long; j++) { const X = Math.round(px + j * 0.13), Y = Math.round(py - j); if (X >= x0 && X < x1 && Y >= 0 && Y < floor) blend(Y * W + X, 246, 252, 255, a * (1 - j / long)); }
    }
    if (air.meteors) for (let n = 0; n < 2 + Math.round(20 * wet); n++) {
      const m = meteors[n], long = 60 + 130 * m.near, run = 760;
      m.t += dt * (0.7 + 0.7 * m.near);
      if (m.t > 1.25) { m.t = -Math.random() * (wet > 0.3 ? 1.4 : 9); m.x = 0.25 + Math.random() * 1.05; m.y = Math.random() * 0.5 - 0.15; m.near = Math.random(); }
      if (m.t < 0) continue;
      const hx = x0 + m.x * w - m.t * run, hy = m.y * floor + m.t * run * 0.52, show = Math.min(1, m.t * 6) * Math.min(1, (1.25 - m.t) * 4);
      for (let j = 0; j < long; j++) { const X = Math.round(hx + j), Y = Math.round(hy - j * 0.52), a = show * (1 - j / long) ** 1.6; for (let i = 0; i <= (j < 5 + 5 * m.near ? 1 : 0); i++) if (X >= x0 && X < x1 && Y + i >= 0 && Y + i < floor) blend((Y + i) * W + X, 255, 226 + 29 * a, 255, a); }
    }
    if (air.motes) {
      const [kind, much] = air.motes, total = Math.round((kind === "snow" ? 90 + 150 * wet : kind === "sparks" ? 54 * (1 - 0.6 * wet) : kind === "embers" ? 150 * (showing ? 1 - showing.story.hushed(showing.t) : 1) : 60) * much);
      const dot = (X: number, Y: number, r: number, g: number, b: number, a: number) => { if (X >= x0 && X < x1 && Y >= 0 && Y < floor) blend(Y * W + X, r, g, b, a); };
      for (let n = 0; n < total; n++) {
        const m = motes[n];
        m.turn += dt * (0.8 + 1.6 * m.near);
        if (kind === "snow") { m.y += dt * (0.035 + 0.07 * m.near) * (1 + 0.8 * wet); m.x += dt * (0.014 * Math.sin(m.turn) - 0.012 - 0.03 * wet); if (m.y > 1.02) { m.y = -0.02; m.x = Math.random() * 1.1; } if (m.x < -0.02) m.x += 1.04; }
        else if (kind === "bubbles") { m.y -= dt * (0.03 + 0.06 * m.near); m.x += dt * 0.012 * Math.sin(m.turn * 1.7); if (m.y < -0.03) { m.y = 1.02; m.x = Math.random(); } }
        else if (kind === "embers") { m.x += dt * (0.012 + 0.03 * m.near); m.y += dt * (0.004 + 0.012 * m.near) * (n % 2 ? 1 : -1.6); if (m.x > 1.02 || m.y > 1.02 || m.y < -0.02) { m.x = Math.random() * 0.96; m.y = 0.68 - 0.54 * m.x + (Math.random() - 0.5) * 0.2; } }
        else { m.x += dt * 0.016 * Math.sin(m.turn * 0.7 + n); m.y += dt * 0.022 * Math.cos(m.turn * 0.53 + n * 2); m.x = (m.x + 1) % 1; m.y = Math.min(1, Math.max(0.1, m.y)); }
        const X = Math.round(x0 + m.x * w), Y = Math.round(m.y * floor);
        if (kind === "snow") { const size = m.near > 0.86 ? 3 : m.near > 0.45 ? 2 : 1; for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) if (size < 3 || (i + j) % 4 !== 0 || (i === 0 && j === 0 ? false : i + j !== 4)) dot(X + i, Y + j, 255, 255, 255, (0.5 + 0.5 * m.near) * Math.max(0.72, lum)); }
        else if (kind === "bubbles") { const size = 1 + Math.round(4.2 * m.near ** 2.4), rim = Math.round(size * 6.3) + 2; for (let i = 0; i < rim; i++) { const a = (i / rim) * 6.283; dot(Math.round(X + Math.cos(a) * size), Math.round(Y + Math.sin(a) * size), 236, 255, 255, 0.62); } if (size > 2) dot(X - 1, Y - 1, 255, 255, 255, 0.95); }
        else if (kind === "embers") { const glow = 0.35 + 0.65 * Math.abs(Math.sin(m.turn * 1.3)), long = 1 + Math.round(3 * m.near ** 3); for (let i = 0; i <= long; i++) { const a = glow * (0.35 + 0.65 * (i / long)); dot(X + i, Y, 255, 120 + 110 * glow * m.near, 40 + 90 * glow * m.near, a); if (m.near > 0.8) dot(X + i, Y + 1, 255, 150, 60, a * 0.8); } }
        else { const glow = Math.max(0, Math.sin(m.turn * 1.1 + n)) ** 1.6; if (glow < 0.04) continue; const reach = 3 + Math.round(3 * m.near); for (let j = -reach; j <= reach; j++) for (let i = -reach; i <= reach; i++) { const q = Math.hypot(i, j) / (reach + 0.5); if (q < 1) dot(X + i, Y + j, 255, 236, 130, glow * 0.4 * (1 - q) ** 1.5); } dot(X, Y, 255, 255, 214, glow); dot(X + 1, Y, 255, 255, 190, glow * 0.9); }
      }
    }
    const calm = air.petals * (1 - 0.7 * wet);
    if (calm > 0.02) for (let n = 0; n < Math.round(petals.length * calm); n++) {
      const l = petals[n];
      l.turn += dt * 2; l.y += dt * 0.045 * l.near; l.x -= dt * (0.02 + 0.018 * Math.sin(l.turn)) * l.near;
      if (l.y > 1.02 || l.x < -0.02) { l.y = 0.3 + Math.random() * 0.4; l.x = 0.7 + Math.random() * 0.35; }
      const X = Math.round(x0 + l.x * w), Y = Math.round(l.y * floor), wide = Math.abs(Math.sin(l.turn)) > 0.4 ? 2 : 1;
      for (let j = 0; j < 2; j++) for (let i = 0; i <= wide; i++) if (X + i >= x0 && X + i < x1 && Y + j < floor && Y >= 0) blend((Y + j) * W + X + i, 255 * lum, (n % 3 ? 250 : 214) * lum, (n % 3 ? 253 : 230) * lum, 0.95);
    }
  }

  return {
    canvas,
    get scene() { return scene; },
    get busy() { return !!sipping || !!pouring || !!eating || !!held || !!showing || !!flight || !!away; },
    set(s: Scene, inAir: Air) {
      if (showing) endShow();
      if (flight) { flight.done(); flight = null; }
      if (away) { away.done(); away = null; }
      scene = s; air = inAir; columns = [0, s.width]; whole = true;
      warmth.fill(0); warmthGoal.fill(0); acting.clear(); loose.length = 0; Object.assign(sway, CALM); going.clear(); held = null; sipping = null; pouring = null; eating = null; steam = 1; inHand = []; curtain.style.opacity = "0"; curtain.style.background = s.dark ? "#000" : "";
      if (small.width !== s.width || small.height !== s.height) { small.width = s.width; small.height = s.height; image = art.createImageData(s.width, s.height); output = new Uint32Array(image.data.buffer); clean = new Uint32Array(output.length); }
    },
    /** plain skips the doubling, for pictures that are about to be shown small. */
    frame(scale: number, from: number, to: number, plain = false) {
      if (!scene) return;
      // enlarge by a whole number first so the dither stays even; CSS does the rest
      enlarge = !plain && scale * Math.min(devicePixelRatio || 1, 2) > 1.12 ? 2 : 1;
      columns = [Math.max(0, Math.floor(from) - 2), Math.min(scene.width, Math.ceil(to) + 2)];
      whole = true;
      if (scene.steam && sheet.width !== scene.width * enlarge) { sheet.width = scene.width * enlarge; sheet.height = scene.height * enlarge; shownNote = ""; } // ready before it is needed
    },
    touch(x: number, y: number) {
      if (!scene || held) return 0;
      const { sprites, cells, map } = scene;
      for (const r of [0, 5, 11]) for (const [dx, dy] of [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r]]) {
        const X = Math.round(x + dx), Y = Math.round(y + dy);
        if (X < 0 || Y < 0 || X >= scene.width || Y >= scene.height) continue;
        for (let n = sprites.length - 1; cells && n >= 0; n--) { const q = sprites[n], g = q.route && going.get(q.name), i = g ? Math.floor((X - g.x) / g.size) : X - q.x, j = g ? Math.floor((Y - g.y) / g.size) : Y - q.y; if (q.route && !g?.seen) continue; if (g && q.id && Math.abs(X - g.x - (q.w * g.size) / 2) < Math.max(14, (q.w * g.size) / 2) && Math.abs(Y - g.y - (q.h * g.size) / 2) < Math.max(14, (q.h * g.size) / 2)) return q.id; if (q.id && i >= 0 && j >= 0 && i < q.w && j < q.h && cells[q.at + q.rest[0] * q.w * q.h + j * q.w + i] !== 255) return q.id; }
        const id = map?.[Y * scene.width + X];
        if (id && !ABOVE.has(id) && !scene.open.has(id) && id !== scene.still) return id;
      }
      return 0;
    },
    warm(id: number, k: number) { warmthGoal[id] = k; if (k && id === scene?.tree?.id) sway.rustle = Math.max(sway.rustle, 0.3); },
    /** A good shake: it bends, springs back, and lets go of its petals. */
    shake() { if (still) return; sway.push += (sway.lean > 0 ? 1 : -1) * 9; sway.rustle = 1; sway.shed = Math.min(900, sway.shed + 520); },
    /** Gets every animal of a kind to do its thing; ms keeps it going after a tap. */
    stir(id: number, on: boolean, now: number, ms = 0) {
      for (const q of scene?.sprites ?? []) if (q.id === id && q.enter) { const a = acting.get(q.name); if (a) { a.wanted = on; if (ms) a.until = now + ms; if (on && a.mode === "rest") a.next = 0; } }
    },
    /** Is this spot on the thing you are holding? */
    holding(x: number, y: number) {
      if (!held) return false;
      const reel = held.open ?? held.reel, f = reel.sprites[reel.sprites.length - 1], i = Math.floor(x / f.k) - f.x, j = Math.floor(y / f.k) - f.y;
      return i >= 0 && j >= 0 && i < f.w && j < f.h && reel.data[f.at + j * f.w + i] !== 255;
    },
    pickUp(name: string, reel: Lift, now: number) { return new Promise<void>((done) => { held = { name, reel, start: now, down: false, done }; }); },
    /** Opens what you are holding, or with null closes it again. */
    open(reel: Lift | null) { if (held) held = { ...held, open: reel ?? undefined }; },
    putDown(now: number) { return new Promise<void>((done) => { if (held) held = { ...held, open: undefined, start: now, down: true, done }; else done(); }); },
    /** One sip of three. */
    drink(reel: Sip, now: number) { return new Promise<void>((done) => { const sip = reel.steps.indexOf(mug.fill); if (sip < 0 || sip >= reel.sips) done(); else sipping = { reel, sip, start: now, done }; }); },
    /** One bite of four: by way of the coffee when there is some, straight up when there is none. */
    eat(reel: Eat, now: number) {
      return new Promise<void>((done) => {
        const b = mug.bites, trip = reel.go + reel.down + reel.up + reel.mouth, way = 4 * reel.back + b * trip, into = 4 * (reel.back + trip), away = into + 8 * reel.in, wet = mug.fill > 0, steps: { i: number; cut?: number }[] = [];
        if (b > 3) { done(); return; }
        if (wet) for (let i = 0; i < trip; i++) {
          const dip = i >= reel.go && i < reel.go + reel.down + reel.up, step = { i: way + i, cut: dip ? reel.surface[mug.fill] : undefined };
          for (let n = i === reel.go + reel.down - 1 ? 8 : 1; n > 0; n--) steps.push(step); // let it soak a moment
        } else for (let i = reel.back - 1; i >= 0; i--) steps.push({ i: b * reel.back + i });
        for (let i = 0; i < reel.in; i++) steps.push({ i: into + (wet ? 0 : 4 * reel.in) + b * reel.in + i });
        for (let n = 0; n < 5; n++) steps.push(steps[steps.length - 1]);
        const bite = steps.length;
        if (b < 3) { for (let i = 0; i < reel.out; i++) steps.push({ i: away + (b + 1) * reel.out + i }); for (let n = 0; n < 5; n++) steps.push(steps[steps.length - 1]); for (let i = 1; i < reel.back; i++) steps.push({ i: (b + 1) * reel.back + i }); }
        eating = { reel, steps, bite, to: b + 1, start: now, done };
      });
    },
    /** Sends the rocket off; done once it stands in its place again. */
    launch(now: number) { return new Promise<void>((done) => { if (flight || !scene?.regions.rocket) done(); else flight = { begun: now, done }; }); },
    /** Hurries something along its route. */
    boost(name: string, now: number) { const g = going.get(name); if (g?.seen && !g.hurry && !still) g.hurry = now; },
    /** Off it goes; done once it is back in its place. */
    setOff(of: string, reel: Trip | Path, now: number) { return new Promise<void>((done) => { if (away) done(); else away = { of, reel, start: now, done }; }); },
    /** Sets the sky going; done once the wallpaper is back. */
    perform(show: Show, now: number) { return new Promise<void>((done) => {
      const { map, open } = scene!, stands: number[] = [];
      for (let i = 0; i < map!.length; i++) if (!open.has(map![i])) stands.push(i);
      solid = Uint32Array.from(stands); // the only dots that still have to be worked out here
      showing = { ...show, begun: now, turned: null, t: 0, done }; whole = true;
    }); },
    /** Enough: on to the wallpaper, whichever way is shorter. */
    halt(now: number) { if (showing && showing.turned === null) showing.turned = now; },
    refill(reel: Pour, now: number) { return new Promise<void>((done) => { pouring = { reel, from: mug.fill, start: now, done }; }); },
    paint(now: number, dt: number, time: number, wet: number, clock: number) {
      const s = scene;
      if (!s) return;
      // while something large is moving in front, the table behind it is redrawn less often
      const rushing = sipping ? since(sipping.start, now) > 0.1 : eating ? since(eating.start, now) > 0.15 : held ? !still && (held.down ? reach(held, now) > UNDER : reach(held, now) > UNDER && reach(held, now) < held.reel.sprites.length - 1) : false;
      if (!rushing) beat = 0; else if (beat++ % 8) { hands(now); lay(s, key); return; }
      const moved: number[] = [];
      for (let r = 1; r < 16; r++) { const gap = warmthGoal[r] - warmth[r]; if (Math.abs(gap) > 0.004) { warmth[r] += gap * (still ? 1 : 1 - Math.exp(-dt * 11)); moved.push(r); } else warmth[r] = warmthGoal[r]; }
      const near = (goal: number, v: number, speed: number) => (still || Math.abs(goal - v) < 0.004 ? goal : v + (goal - v) * (1 - Math.exp(-dt * speed)));
      steam = near(sipping || mug.fill === 0 ? 0 : 1, steam, 4);
      if (showing) { const t = showing.sky.lost() ? null : showing.story.secondAt(now, showing.begun, showing.turned); if (t === null) endShow(); else showing.t = t; }
      fillLookups(s, time, wet, clock);
      if (showing) glare(showing);
      const mark = `${time.toFixed(3)} ${wet.toFixed(3)}${showing ? ` ${showing.t}` : ""}`, [x0, x1] = columns;
      if (showing && solid && !whole) { for (const i of solid) settle(s, i); key = mark; }
      else if (whole || mark !== key) { for (let y = 0; y < s.height; y++) for (let i = y * s.width + x0, end = y * s.width + x1; i < end; i++) settle(s, i); whole = false; key = mark; }
      else { for (const i of s.live) settle(s, i); for (const r of moved) for (const i of s.parts.get(r) ?? []) settle(s, i); }
      output.set(clean);
      if (s.tree && !still) bend(s, s.tree, dt, now / 1000);
      company(s, now, clock);
      outing(s, now);
      flying(s, now);
      if (s.tree && !still) shed(s, s.tree, dt);
      if (!still) weather(s, dt, wet);
      hands(now); lay(s, mark);
      // the veil and the paper cards are the same white as everything else in the scene
      const paper = `rgb(${[0, 1, 2].map((j) => Math.round(mixed[s.white * 4 + j])).join()})`;
      if (paper !== papered) { papered = paper; curtain.parentElement!.style.setProperty("--paper", paper); }
      curtain.style.opacity = held && !held.down ? (s.dark ? "0.56" : "0.46") : "0";
      art.putImageData(image, 0, 0, x0, 0, x1 - x0, s.height);
      if (showing) {
        showing.sky.draw(showing.t, mixed, over, x0, x1, wet);
        art.globalCompositeOperation = "destination-over";
        art.drawImage(showing.sky.canvas, x0, 0, x1 - x0, s.height, x0, 0, x1 - x0, s.height);
        art.globalCompositeOperation = "source-over";
        // smoke that has come nearer than the table
        if (showing.sky.veil?.(showing.t, x0, x1)) art.drawImage(showing.sky.canvas, x0, 0, x1 - x0, s.height, x0, 0, x1 - x0, s.height);
      }
      const w = s.width * enlarge, h = s.height * enlarge;
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
      screen.imageSmoothingEnabled = false;
      screen.drawImage(small, x0, 0, x1 - x0, s.height, x0 * enlarge, 0, (x1 - x0) * enlarge, h);
    },
  };
}
export type Layer = ReturnType<typeof createLayer>;
export type Engine = ReturnType<typeof createEngine>;

/** Two layers, so one scene can grow out of another, and a third for the distance in between. Only the one in use keeps moving. */
export function createEngine(panes: [Panes, Panes, Panes], still: boolean, follow: Follow) {
  const mug: Cup = { fill: FULL, bites: 0 }, layers = panes.map((c) => createLayer(c, still, mug, follow)) as [Layer, Layer, Layer];
  let front = 0, time = 0, timeGoal = 0, wet = 0, wetGoal = 0, clock = 0, last = 0, painted = 0, raf = 0, awake = true, dead = false, stale = true;
  function frame(now: number) {
    raf = 0;
    if (dead || !awake) return;
    const dt = Math.min(0.1, last ? (now - last) / 1000 : 0);
    last = now;
    if (!still) clock += dt;
    const ease = (goal: number, v: number, speed: number) => (still || Math.abs(goal - v) < 0.0015 ? goal : v + (goal - v) * (1 - Math.exp(-dt * speed)));
    time = ease(timeGoal, time, 3); wet = ease(wetGoal, wet, 1.2);
    if (stale || now - painted >= PAINT_MS - 4) {
      const gap = Math.min(0.1, painted ? (now - painted) / 1000 : 0);
      painted = now; stale = false;
      layers[front].paint(now, gap, time, wet, clock);
    }
    if (!still || time !== timeGoal || layers[front].busy) request();
  }
  const request = () => { if (!raf && !dead) raf = requestAnimationFrame(frame); };
  return {
    layers,
    /** Puts a scene on the layer behind and paints it once, ready to be zoomed into. */
    async prepare(i: number, name: string, air: Air) {
      const s = await loadCached(name);
      if (!dead) { layers[i].set(s, air); layers[i].paint(performance.now(), 0, time, wet, clock); }
      return s;
    },
    /** A full cup and a whole croissant again. */
    serve() { mug.fill = FULL; mug.bites = 0; },
    use(i: number) { front = i; stale = true; request(); },
    refresh() { stale = true; request(); },
    setTime(t: number, instant = false) { timeGoal += ((((t - timeGoal) % HOURS) + HOURS * 1.5) % HOURS) - HOURS / 2; if (instant) time = timeGoal; stale = true; request(); },
    setRain(on: boolean, instant = false) { wetGoal = on ? 1 : 0; if (instant) wet = wetGoal; stale = true; request(); },
    setAwake(on: boolean) { awake = on; last = 0; if (on) { stale = true; request(); } },
    destroy() { dead = true; cancelAnimationFrame(raf); },
  };
}
