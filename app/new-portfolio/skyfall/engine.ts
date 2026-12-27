/**
 * Draws a scenery by colour cycling. Each pixel stores a colour number, never a
 * colour; the only thing that changes from frame to frame is the palette.
 * Runs on a plain 2D canvas (about 2 ms a frame); CSS does the scaling and placing.
 */
type PaletteData = { colors: string; cycles: [lo: number, count: number, speed: number][] };
type SceneryFile = { width: number; height: number; base: PaletteData; over: PaletteData };
type Palette = { colors: Uint8Array; cycles: Float32Array };
type World = { width: number; height: number; base: Uint8Array; over: Uint8Array; palettes: [Palette, Palette] };

const TIMES = 4;
const PAINT_MS = 1000 / 30;

const BAYER = Uint8Array.from({ length: 64 }, (_, i) => {
  let v = 0;
  for (let b = 0; b < 3; b++) {
    const x = (i >> b) & 1, y = (i >> (b + 3)) & 1;
    v = v * 4 + (x ^ y) * 2 + y;
  }
  return v;
});

const bytes = (base64: string) => Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));

function readPalette(data: PaletteData): Palette {
  const cycles = new Float32Array(256 * 3);
  for (const cycle of data.cycles) for (let i = cycle[0]; i < cycle[0] + cycle[1]; i++) cycles.set(cycle, i * 3);
  return { colors: bytes(data.colors), cycles };
}

async function loadWorld(name: string): Promise<World> {
  const get = async (ext: string) => {
    const r = await fetch(`/scenery/${name}.${ext}`);
    if (!r.ok || !r.body) throw new Error(`Could not load ${name}.${ext}: ${r.status}`);
    return r;
  };
  const [file, pixels] = await Promise.all([
    get("json").then((r) => r.json() as Promise<SceneryFile>),
    get("bin").then((r) => new Response(r.body!.pipeThrough(new DecompressionStream("deflate"))).arrayBuffer()),
  ]);
  const { width, height } = file, size = width * height;
  if (pixels.byteLength !== size * 2) throw new Error(`${name}.bin is damaged`);
  return {
    width, height,
    base: new Uint8Array(pixels, 0, size), over: new Uint8Array(pixels, size, size),
    palettes: [readPalette(file.base), readPalette(file.over)],
  };
}

/** Works out this moment's 256 colours as [r, g, b, a] rows. */
function mixPalette({ colors, cycles }: Palette, time: number, clock: number, out: Float32Array) {
  const day = ((time % TIMES) + TIMES) % TIMES, from = Math.floor(day) % TIMES, to = (from + 1) % TIMES, blend = day - Math.floor(day);
  const rowA = from * 1024, rowB = to * 1024;
  for (let i = 0; i < 256; i++) {
    let a = i, b = i, step = 0;
    const count = cycles[i * 3 + 1];
    if (count) {
      const lo = cycles[i * 3], p = (((i - lo - clock * cycles[i * 3 + 2]) % count) + count) % count, s = Math.floor(p) % count;
      const f = Math.min(1, Math.max(0, (p - s - 0.2) / 0.6));
      a = lo + s; b = lo + ((s + 1) % count); step = f * f * (3 - 2 * f);
    }
    for (let j = 0; j < 4; j++) {
      const x = colors[rowA + a * 4 + j] * (1 - blend) + colors[rowB + a * 4 + j] * blend;
      const y = colors[rowA + b * 4 + j] * (1 - blend) + colors[rowB + b * 4 + j] * blend;
      out[i * 4 + j] = x + (y - x) * step;
    }
  }
}

/** Where a scenery is shown: a canvas, and which rows of the picture it holds. */
export type Target = { canvas: HTMLCanvasElement; top: number; rows: number; enlarge: number };
export type Scenery = ReturnType<typeof createScenery>;

const VEIL_COLOR = 0xff2a0f0a; // #0a0f2a, stored back to front

export function createScenery({ still }: { still: boolean }) {
  const small = document.createElement("canvas"), art = small.getContext("2d", { alpha: false })!;
  let image = new ImageData(1, 1), output = new Uint32Array(image.data.buffer);

  const worlds = new Map<string, Promise<World>>();
  const load = (name: string) => {
    let w = worlds.get(name);
    if (!w) {
      w = loadWorld(name);
      worlds.set(name, w);
      w.catch(() => worlds.delete(name)); // let a failed download be tried again
    }
    return w;
  };

  let world: World | null = null, targets: Target[] = [];
  let time = 0, timeGoal = 0, clock = 0, last = 0, painted = 0, raf = 0, awake = true, dead = false, stale = true;
  let veil = 0, fade: { from: number; to: number; start: number; ms: number; done: () => void } | null = null;

  const mixed = new Float32Array(1024);
  const colors = new Uint32Array(256), tint = new Uint32Array(256), keep = new Uint16Array(256);
  function fillLookup(w: World) {
    mixPalette(w.palettes[0], time, clock, mixed);
    for (let i = 0; i < 256; i++) colors[i] = (255 << 24) | (Math.round(mixed[i * 4 + 2]) << 16) | (Math.round(mixed[i * 4 + 1]) << 8) | Math.round(mixed[i * 4]);
    mixPalette(w.palettes[1], time, clock, mixed);
    for (let i = 0; i < 256; i++) {
      const a = mixed[i * 4 + 3] / 255;
      keep[i] = 256 - Math.round(a * 256);
      tint[i] = (255 << 24) | (Math.floor(mixed[i * 4 + 2] * a) << 16) | (Math.floor(mixed[i * 4 + 1] * a) << 8) | Math.floor(mixed[i * 4] * a);
    }
  }

  function paint(w: World) {
    if (!targets.length) return;
    if (small.width !== w.width || small.height !== w.height) {
      small.width = w.width; small.height = w.height;
      image = art.createImageData(w.width, w.height);
      output = new Uint32Array(image.data.buffer);
    }
    fillLookup(w);
    const top = Math.max(0, Math.floor(Math.min(...targets.map((t) => t.top))));
    const end = Math.min(w.height, Math.ceil(Math.max(...targets.map((t) => t.top + t.rows))));
    const { base, over, width } = w, limit = veil * 64;
    for (let y = top; y < end; y++) for (let x = 0, i = y * width; x < width; x++, i++) {
      if (limit > 0 && BAYER[(x & 7) | ((y & 7) << 3)] < limit) { output[i] = VEIL_COLOR; continue; }
      const c = colors[base[i]], o = over[i], k = keep[o];
      output[i] = k === 256 ? c : tint[o] + (((((c & 0xff00ff) * k) >>> 8) & 0xff00ff) | (((((c >>> 8) & 0xff) * k) >>> 8) << 8));
    }
    art.putImageData(image, 0, 0, 0, top, width, end - top);
    for (const t of targets) {
      const cw = Math.round(w.width * t.enlarge), ch = Math.round(t.rows * t.enlarge);
      if (t.canvas.width !== cw || t.canvas.height !== ch) { t.canvas.width = cw; t.canvas.height = ch; }
      const screen = t.canvas.getContext("2d", { alpha: false })!;
      screen.imageSmoothingEnabled = false;
      screen.drawImage(small, 0, t.top, w.width, t.rows, 0, 0, cw, ch);
    }
  }

  function frame(now: number) {
    raf = 0;
    if (dead || !awake || !world) return;
    const dt = Math.min(0.1, last ? (now - last) / 1000 : 0);
    last = now;
    if (!still) clock += dt;
    time += (timeGoal - time) * (still ? 1 : 1 - Math.exp(-dt * 5));
    if (fade) {
      const k = Math.min(1, (now - fade.start) / fade.ms);
      veil = fade.from + (fade.to - fade.from) * k;
      if (k === 1) { const { done } = fade; fade = null; stale = true; done(); }
    }
    if (stale || now - painted >= PAINT_MS - 4) {
      painted = now; stale = false;
      paint(world);
    }
    if (!still || fade) request();
  }
  const request = () => { if (!raf && !dead) raf = requestAnimationFrame(frame); };
  const refresh = () => { stale = true; request(); };

  return {
    load,
    /** Switches to a scenery on the canvases given, once it has loaded. */
    async show(name: string, on: Target[]) {
      const w = await load(name);
      if (dead) return;
      world = w; targets = on;
      refresh();
    },
    setTargets(on: Target[]) { targets = on; refresh(); },
    /** Covers (1) or uncovers (0) the picture, one dither step at a time. */
    veil(to: number, ms: number) {
      return new Promise<void>((done) => {
        fade?.done();
        if (still || !awake || !world) { veil = to; refresh(); done(); return; }
        fade = { from: veil, to, start: performance.now(), ms, done };
        request();
      });
    },
    /** 0 dawn, 1 day, 2 dusk, 3 night; takes the shortest way round. */
    setTime(t: number, instant = false) {
      timeGoal += ((((t - timeGoal) % TIMES) + TIMES * 1.5) % TIMES) - TIMES / 2;
      if (instant) time = timeGoal;
      refresh();
    },
    /** Seconds the colours have been cycling, for sounds that follow the picture. */
    clock: () => clock,
    setAwake(on: boolean) {
      awake = on; last = 0;
      if (!on && fade) { veil = fade.to; fade.done(); fade = null; }
      if (on) refresh();
    },
    destroy() { dead = true; cancelAnimationFrame(raf); },
  };
}
