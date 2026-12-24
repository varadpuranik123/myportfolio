/**
 * Draws a scenery by colour cycling. Each pixel stores a colour number, never a
 * colour; the only thing that changes from frame to frame is the palette.
 * Runs on a plain 2D canvas (about 2 ms a frame); CSS does the scaling and panning.
 */
type PaletteData = { colors: string; cycles: [lo: number, count: number, speed: number][] };
type SceneryFile = { width: number; height: number; base: PaletteData; over: PaletteData };
type Palette = { colors: Uint8Array; cycles: Float32Array };
type World = { width: number; height: number; base: Uint8Array; over: Uint8Array; palettes: [Palette, Palette] };

const TIMES = 4;
const DISSOLVE_MS = 900;
const PAINT_MS = 1000 / 30;
const MAX_ENLARGE = 3;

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

export type Scenery = ReturnType<typeof createScenery>;

export function createScenery(canvas: HTMLCanvasElement, options: { still: boolean }) {
  const screen = canvas.getContext("2d", { alpha: false })!;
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

  let current: World | null = null, previous: World | null = null, revealedAt = 0, wanted = "";
  let time = 0, timeGoal = 0, clock = 0, pan = 0, panGoal = 0;
  let last = 0, painted = 0, raf = 0, awake = true, dead = false, stale = true;
  let stageW = 0, stageH = 0, roomX = 0, roomY = 0;

  const mixed = new Float32Array(1024);
  const lookups = [0, 1].map(() => ({ base: new Uint32Array(256), over: new Uint32Array(256), keep: new Uint16Array(256) }));
  function fillLookup(w: World, L: (typeof lookups)[0]) {
    mixPalette(w.palettes[0], time, clock, mixed);
    for (let i = 0; i < 256; i++) L.base[i] = (255 << 24) | (Math.round(mixed[i * 4 + 2]) << 16) | (Math.round(mixed[i * 4 + 1]) << 8) | Math.round(mixed[i * 4]);
    mixPalette(w.palettes[1], time, clock, mixed);
    for (let i = 0; i < 256; i++) {
      const a = mixed[i * 4 + 3] / 255;
      L.keep[i] = 256 - Math.round(a * 256);
      L.over[i] = (255 << 24) | (Math.floor(mixed[i * 4 + 2] * a) << 16) | (Math.floor(mixed[i * 4 + 1] * a) << 8) | Math.floor(mixed[i * 4] * a);
    }
  }

  function paintWorld(w: World, L: (typeof lookups)[0], reveal: number) {
    fillLookup(w, L);
    const { base, over, width } = w, { base: colors, over: tint, keep } = L, limit = reveal * 64;
    for (let i = 0, n = base.length; i < n; i++) {
      if (limit < 64 && BAYER[(i % width & 7) | ((((i / width) | 0) & 7) << 3)] >= limit) continue;
      const c = colors[base[i]], o = over[i], k = keep[o];
      output[i] = k === 256 ? c : tint[o] + (((((c & 0xff00ff) * k) >>> 8) & 0xff00ff) | (((((c >>> 8) & 0xff) * k) >>> 8) << 8));
    }
  }

  function layout() {
    if (!current || !stageW || !stageH) return;
    const scale = Math.max(stageW / current.width, stageH / current.height) * 1.03;
    // Whole-number enlargement first, so the dither stays even; CSS scales the rest.
    const enlarge = Math.min(MAX_ENLARGE, Math.ceil(scale * Math.min(devicePixelRatio || 1, 2)));
    const w = current.width * enlarge, h = current.height * enlarge;
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    canvas.style.width = `${current.width * scale}px`;
    canvas.style.height = `${current.height * scale}px`;
    roomX = current.width * scale - stageW;
    roomY = current.height * scale - stageH;
    stale = true;
  }

  function paint(now: number) {
    if (!current) return;
    if (small.width !== current.width || small.height !== current.height) {
      small.width = current.width; small.height = current.height;
      image = art.createImageData(current.width, current.height);
      output = new Uint32Array(image.data.buffer);
    }
    const reveal = options.still || !previous ? 1 : Math.min(1, (now - revealedAt) / DISSOLVE_MS);
    if (reveal < 1 && previous) paintWorld(previous, lookups[1], 1); else previous = null;
    paintWorld(current, lookups[0], reveal);
    art.putImageData(image, 0, 0);
    screen.imageSmoothingEnabled = false;
    screen.drawImage(small, 0, 0, canvas.width, canvas.height);
  }

  function frame(now: number) {
    raf = 0;
    if (dead || !awake || !current) return;
    const dt = Math.min(0.1, last ? (now - last) / 1000 : 0);
    last = now;
    if (!options.still) clock += dt;
    const ease = options.still ? 1 : 1 - Math.exp(-dt * 5);
    time += (timeGoal - time) * ease;
    pan += (panGoal - pan) * ease;
    canvas.style.transform = `translate3d(${-roomX * (0.5 + pan * 0.5)}px, ${-roomY / 2}px, 0)`;
    if (stale || now - painted >= PAINT_MS - 4) {
      painted = now; stale = false;
      paint(now);
    }
    if (!options.still) request();
  }
  const request = () => { if (!raf && !dead) raf = requestAnimationFrame(frame); };
  const refresh = () => { stale = true; request(); };

  return {
    async show(name: string) {
      wanted = name;
      const w = await load(name);
      if (dead || wanted !== name || w === current) return;
      previous = current; current = w; revealedAt = performance.now();
      layout();
      refresh();
    },
    preload: (name: string) => void load(name).catch(() => {}),
    /** 0 dawn, 1 day, 2 dusk, 3 night; takes the shortest way round. */
    setTime(t: number, instant = false) {
      timeGoal += ((((t - timeGoal) % TIMES) + TIMES * 1.5) % TIMES) - TIMES / 2;
      if (instant) time = timeGoal;
      refresh();
    },
    /** -1 looks left, 1 looks right. */
    lookAt(x: number) { panGoal = Math.max(-1, Math.min(1, x)); request(); },
    /** Drags the view by a number of CSS pixels. */
    lookBy(px: number) { if (roomX > 1) panGoal = Math.max(-1, Math.min(1, panGoal + (2 * px) / roomX)); request(); },
    resize(w: number, h: number) { stageW = w; stageH = h; layout(); request(); },
    setAwake(on: boolean) { awake = on; last = 0; if (on) refresh(); },
    destroy() { dead = true; cancelAnimationFrame(raf); },
  };
}
