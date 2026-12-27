/**
 * Draws the painted scenes. Each pixel stores a colour number, never a colour: what
 * changes is the palette, which has a row for every hour in sun and in rain. Another
 * layer says which object a pixel belongs to, and small frames bring the animals,
 * the train and the coffee cup to life.
 */
type PaletteData = { colors: string; cycles: [lo: number, count: number, speed: number][] };
export type Rect = { x: number; y: number; w: number; h: number };
export type Region = Rect & { id: number };
type Sprite = Rect & {
  name: string; id: number; n: number; at: number; fps: number; rest: number[];
  /** What it does when pointed at. */
  enter?: number[]; loop?: number[]; leave?: number[]; act?: number;
  cross?: { from: number; to: number; secs: number; wait: number }; drift?: { x: number; y: number; secs: number }; mirrored?: boolean; hug?: boolean;
};
type Mirror = { meet: number; peak: number; curve: number; bend: number };
type SceneFile = { width: number; height: number; base: PaletteData; over: PaletteData; regions?: Record<string, Region>; frames?: Record<string, Rect>; sprites?: Sprite[]; mirror?: Mirror };
type Reel = { lift: number; tip: number; down: number; sprites: (Rect & { at: number })[]; data: Uint8Array };
type Palette = { colors: Uint8Array; cycles: Float32Array };
export type Scene = {
  width: number; height: number; base: Uint8Array; over: Uint8Array; map: Uint8Array | null; palettes: [Palette, Palette];
  regions: Record<string, Region>; frames: Record<string, Rect>; sprites: Sprite[]; cells: Uint8Array | null; mirror: Mirror | null;
  /** Pixels that change by themselves, and the pixels of each object. */
  live: Uint32Array; parts: Map<number, Uint32Array>;
};
/** What falls or drifts through a scene, and how far down the picture it may go. */
export type Air = { rain: number; petals: number; floor: number };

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
  const live: number[] = [], parts = new Map<number, number[]>();
  for (let i = 0; i < size; i++) {
    if (over[i] || turns[base[i] * 3 + 1]) live.push(i);
    const id = map?.[i];
    if (id && !ABOVE.has(id)) { const list = parts.get(id); if (list) list.push(i); else parts.set(id, [i]); }
  }
  return { width, height, base, over, map, palettes, regions: file.regions ?? {}, frames: file.frames ?? {}, sprites: file.sprites ?? [], cells, mirror: file.mirror ?? null, live: Uint32Array.from(live), parts: new Map([...parts].map(([k, v]) => [k, Uint32Array.from(v)])) };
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
let reel: Promise<Reel> | null = null;
export function loadSip() {
  reel ??= Promise.all([get("sip.json").then((r) => r.json()), unpack("sip-sprites.bin")]).then(([file, data]) => ({ ...file, data: new Uint8Array(data) }));
  reel.catch(() => { reel = null; });
  return reel;
}

type Acting = { mode: "rest" | "enter" | "loop" | "leave"; i: number; next: number; wanted: boolean; until: number };

/** One canvas and the scene on it. */
function createLayer(canvas: HTMLCanvasElement, still: boolean) {
  const screen = canvas.getContext("2d", { alpha: false })!, small = document.createElement("canvas"), art = small.getContext("2d", { alpha: false })!;
  let image = new ImageData(1, 1), output = new Uint32Array(image.data.buffer), clean = new Uint32Array(1);
  let scene: Scene | null = null, enlarge = 1, columns: [number, number] = [0, 0], air: Air = { rain: 0, petals: 0, floor: 0 }, whole = true, key = "";
  const warmth = new Float32Array(16), warmthGoal = new Float32Array(16), acting = new Map<string, Acting>();
  const mixed = new Float32Array(1024), over = new Float32Array(1024), colors = new Uint32Array(256), hazy = new Uint32Array(256), tint = new Uint32Array(256), keep = new Uint16Array(256);
  const bright = Array.from({ length: 16 }, () => new Uint32Array(256));
  let sipping: { reel: Reel; start: number; done: () => void } | null = null, rested: { reel: Reel; until: number } | null = null;

  function fillLookups(s: Scene, time: number, wet: number, clock: number) {
    mixPalette(s.palettes[0], time, wet, clock, mixed);
    // the world above is a little further away, so a little paler
    const air = [mixed[3 * 4], mixed[3 * 4 + 1], mixed[3 * 4 + 2]], far = 0.15;
    for (let i = 0; i < 256; i++) {
      const r = mixed[i * 4], g = mixed[i * 4 + 1], b = mixed[i * 4 + 2];
      colors[i] = pack(Math.round(r), Math.round(g), Math.round(b));
      hazy[i] = pack(Math.round(r + (air[0] - r) * far), Math.round(g + (air[1] - g) * far), Math.round(b + (air[2] - b) * far));
    }
    for (let r = 1; r < 16; r++) {
      const k = warmth[r];
      if (k < 0.01) continue;
      for (let i = 0; i < 256; i++) bright[r][i] = pack(Math.round(mixed[i * 4] * (1 + 0.12 * k) + 26 * k), Math.round(mixed[i * 4 + 1] * (1 + 0.1 * k) + 22 * k), Math.round(mixed[i * 4 + 2] * (1 + 0.04 * k) + 8 * k));
    }
    mixPalette(s.palettes[1], time, wet, clock, over);
    for (let i = 0; i < 256; i++) {
      const a = over[i * 4 + 3] / 255;
      keep[i] = 256 - Math.round(a * 256);
      tint[i] = pack(Math.floor(over[i * 4] * a), Math.floor(over[i * 4 + 1] * a), Math.floor(over[i * 4 + 2] * a));
    }
  }
  const lookup = (id: number) => (id && ABOVE.has(id) ? hazy : id && warmth[id] > 0.01 ? bright[id] : colors);
  function settle(s: Scene, i: number) {
    const c = lookup(s.map ? s.map[i] : 0)[s.base[i]], o = s.over[i], k = keep[o];
    clean[i] = k === 256 ? c : tint[o] + (((((c & 0xff00ff) * k) >>> 8) & 0xff00ff) | (((((c >>> 8) & 0xff) * k) >>> 8) << 8));
  }

  function blend(i: number, r: number, g: number, b: number, a: number) {
    const c = output[i], k = 1 - a;
    output[i] = pack(Math.round((c & 255) * k + r * a), Math.round(((c >> 8) & 255) * k + g * a), Math.round(((c >> 16) & 255) * k + b * a));
  }
  function blit(s: Scene, data: Uint8Array, at: number, box: Rect, x0: number, y0: number, zoom: number, colorsOf: Uint32Array, clip: [number, number] = columns, flip = false, hug = false) {
    const m = s.mirror;
    for (let j = 0; j < box.h * zoom; j++) for (let i = 0; i < box.w * zoom; i++) {
      const c = data[at + ((j / zoom) | 0) * box.w + ((i / zoom) | 0)];
      if (c === 255) continue;
      const x = x0 + i;
      if (x < clip[0] || x >= clip[1] || x < columns[0] || x >= columns[1]) continue;
      let y = y0 + j;
      if (hug && m) y = Math.round(y + m.bend * (x - m.peak) ** 2);
      if (flip && m) y = Math.round(2 * m.meet - y + m.curve * (x - m.peak) ** 2);
      if (y >= 0 && y < s.height) output[y * s.width + x] = colorsOf[c];
    }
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
      if (q.name === "cup" && (sipping || rested)) continue;
      const frames = a.mode === "rest" ? q.rest : (q[a.mode] ?? q.rest), at = q.at + frames[a.i % frames.length] * q.w * q.h;
      let { x, y } = q, clip: [number, number] | undefined;
      if (q.cross) {
        const t = (clock % (q.cross.secs + q.cross.wait)) / q.cross.secs;
        if (t > 1) continue;
        x = Math.round(q.cross.from + (q.cross.to - q.w - q.cross.from) * t); clip = [q.cross.to, q.cross.from];
      }
      if (q.drift) { const t = (clock / q.drift.secs) * Math.PI * 2; x += Math.round(q.drift.x * Math.sin(t)); y += Math.round(q.drift.y * Math.sin(t * 2.3)); }
      blit(s, s.cells, at, q, x, y, 1, lookup(q.id), clip, false, q.hug);
      if (q.mirrored) blit(s, s.cells, at, q, x, y, 1, hazy, clip, true, q.hug);
    }
  }
  /* the cup on its way to your mouth and back */
  function sip(s: Scene, now: number) {
    if (rested && now > rested.until) rested = null;
    const draw = (r: Reel, i: number) => { const f = r.sprites[i]; blit(s, r.data, f.at, f, f.x * 2, f.y * 2, 2, colors); };
    if (!sipping) { if (rested) draw(rested.reel, rested.reel.sprites.length - 1); return; }
    const { reel: r, start, done } = sipping, t = (now - start) / 1000, up = r.lift / 17, tip = r.tip / 13, hold = 0.55, all = r.sprites.length;
    if (t < up) draw(r, Math.min(r.lift - 1, Math.floor(t * 17)));
    else if (t < up + tip) draw(r, r.lift + Math.min(r.tip - 1, Math.floor((t - up) * 13)));
    else if (t < up + tip + hold) draw(r, r.lift + r.tip - 1);
    else {
      const i = r.lift + r.tip + Math.floor((t - up - tip - hold) * 17);
      draw(r, Math.min(all - 1, i));
      if (i >= all) { sipping = null; rested = { reel: r, until: now + 4000 }; done(); }
    }
  }

  const drops = Array.from({ length: 820 }, (_, i) => ({ x: Math.random(), y: Math.random(), near: i % 3 === 0 ? 1 : 0.45 + 0.4 * Math.random() }));
  const petals = Array.from({ length: 70 }, () => ({ x: Math.random(), y: Math.random(), turn: Math.random() * 6, near: 0.5 + 0.8 * Math.random() }));
  const rubble = Array.from({ length: 90 }, () => ({ a: Math.random() * 6.283, p: Math.random(), size: 1 + Math.random() * 3.4, far: 150 + Math.random() * 260, hot: Math.random() }));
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
    const calm = air.petals * (1 - 0.7 * wet);
    if (calm > 0.02) for (let n = 0; n < Math.round(petals.length * calm); n++) {
      const l = petals[n];
      l.turn += dt * 2; l.y += dt * 0.045 * l.near; l.x -= dt * (0.02 + 0.018 * Math.sin(l.turn)) * l.near;
      if (l.y > 1.02 || l.x < -0.02) { l.y = 0.3 + Math.random() * 0.4; l.x = 0.7 + Math.random() * 0.35; }
      const X = Math.round(x0 + l.x * w), Y = Math.round(l.y * floor), wide = Math.abs(Math.sin(l.turn)) > 0.4 ? 2 : 1;
      for (let j = 0; j < 2; j++) for (let i = 0; i <= wide; i++) if (X + i >= x0 && X + i < x1 && Y + j < floor && Y >= 0) blend((Y + j) * W + X + i, 255 * lum, (n % 3 ? 250 : 214) * lum, (n % 3 ? 253 : 230) * lum, 0.95);
    }
    // both worlds are being drawn into the point where they touch, and never run out
    const m = s.mirror;
    if (m) for (const r of rubble) {
      r.p += dt * (0.05 + 0.32 * r.p * r.p);
      if (r.p > 1) { r.p = 0; r.a = Math.random() * 6.283; }
      const reach = r.far * (1 - r.p) ** 0.8 + 6, swirl = r.a + r.p * 1.5, X = Math.round(m.peak + Math.cos(swirl) * reach * 1.35), Y = Math.round(m.meet + Math.sin(swirl) * reach * 0.62), size = Math.max(1, Math.round(r.size * (1 - 0.6 * r.p))), show = Math.min(1, r.p * 6), glow = Math.max(0, r.p - 0.45) * 1.8;
      for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) { const x = X + i, y = Y + j; if (x >= x0 && x < x1 && y >= 0 && y < s.height) { const shade = (i + j) / (2 * size); blend(y * W + x, 120 + 135 * glow - 40 * shade * (1 - glow), 140 + 90 * glow - 40 * shade, 176 - 40 * glow, show); } }
    }
  }

  return {
    canvas,
    get scene() { return scene; },
    get busy() { return !!sipping; },
    set(s: Scene, inAir: Air) {
      scene = s; air = inAir; columns = [0, s.width]; whole = true;
      warmth.fill(0); warmthGoal.fill(0); acting.clear(); sipping = null; rested = null;
      if (small.width !== s.width || small.height !== s.height) { small.width = s.width; small.height = s.height; image = art.createImageData(s.width, s.height); output = new Uint32Array(image.data.buffer); clean = new Uint32Array(output.length); }
    },
    frame(scale: number, from: number, to: number) {
      if (!scene) return;
      // enlarge by a whole number first so the dither stays even; CSS does the rest
      enlarge = scale * Math.min(devicePixelRatio || 1, 2) > 1.12 ? 2 : 1;
      columns = [Math.max(0, Math.floor(from) - 2), Math.min(scene.width, Math.ceil(to) + 2)];
      whole = true;
    },
    touch(x: number, y: number) {
      if (!scene?.map) return 0;
      for (const r of [0, 5, 11]) for (const [dx, dy] of [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r]]) {
        const X = Math.round(x + dx), Y = Math.round(y + dy);
        if (X < 0 || Y < 0 || X >= scene.width || Y >= scene.height) continue;
        const id = scene.map[Y * scene.width + X];
        if (id && !ABOVE.has(id)) return id;
      }
      return 0;
    },
    warm(id: number, k: number) { warmthGoal[id] = k; },
    /** Gets every animal of a kind to do its thing; ms keeps it going after a tap. */
    stir(id: number, on: boolean, now: number, ms = 0) {
      for (const q of scene?.sprites ?? []) if (q.id === id && q.enter) { const a = acting.get(q.name); if (a) { a.wanted = on; if (ms) a.until = now + ms; if (on && a.mode === "rest") a.next = 0; } }
    },
    drink(r: Reel, now: number) { return new Promise<void>((done) => { sipping = { reel: r, start: now, done }; rested = null; }); },
    paint(now: number, dt: number, time: number, wet: number, clock: number) {
      const s = scene;
      if (!s) return;
      const moved: number[] = [];
      for (let r = 1; r < 16; r++) { const gap = warmthGoal[r] - warmth[r]; if (Math.abs(gap) > 0.004) { warmth[r] += gap * (still ? 1 : 1 - Math.exp(-dt * 11)); moved.push(r); } else warmth[r] = warmthGoal[r]; }
      fillLookups(s, time, wet, clock);
      const mark = `${time.toFixed(3)} ${wet.toFixed(3)}`, [x0, x1] = columns;
      if (whole || mark !== key) { for (let y = 0; y < s.height; y++) for (let i = y * s.width + x0, end = y * s.width + x1; i < end; i++) settle(s, i); whole = false; key = mark; }
      else { for (const i of s.live) settle(s, i); for (const r of moved) for (const i of s.parts.get(r) ?? []) settle(s, i); }
      output.set(clean);
      company(s, now, clock);
      if (!still) weather(s, dt, wet);
      sip(s, now);
      art.putImageData(image, 0, 0, x0, 0, x1 - x0, s.height);
      const w = s.width * enlarge, h = s.height * enlarge;
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
      screen.imageSmoothingEnabled = false;
      screen.drawImage(small, x0, 0, x1 - x0, s.height, x0 * enlarge, 0, (x1 - x0) * enlarge, h);
    },
  };
}
export type Layer = ReturnType<typeof createLayer>;
export type Engine = ReturnType<typeof createEngine>;

/** Two layers, so one scene can grow out of another. Only the one in use keeps moving. */
export function createEngine(canvases: [HTMLCanvasElement, HTMLCanvasElement], still: boolean) {
  const layers = canvases.map((c) => createLayer(c, still)) as [Layer, Layer];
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
      const since = Math.min(0.1, painted ? (now - painted) / 1000 : 0);
      painted = now; stale = false;
      layers[front].paint(now, since, time, wet, clock);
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
    use(i: number) { front = i; stale = true; request(); },
    refresh() { stale = true; request(); },
    setTime(t: number, instant = false) { timeGoal += ((((t - timeGoal) % HOURS) + HOURS * 1.5) % HOURS) - HOURS / 2; if (instant) time = timeGoal; stale = true; request(); },
    setRain(on: boolean, instant = false) { wetGoal = on ? 1 : 0; if (instant) wet = wetGoal; stale = true; request(); },
    setAwake(on: boolean) { awake = on; last = 0; if (on) { stale = true; request(); } },
    destroy() { dead = true; cancelAnimationFrame(raf); },
  };
}
