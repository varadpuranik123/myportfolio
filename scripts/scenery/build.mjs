// Paints a scenery: node scripts/scenery/build.mjs <name> [previewDir]
// Writes public/scenery/<name>.bin (colour numbers, deflated) and <name>.json (palettes).
import { Worker, isMainThread, parentPort, workerData } from "node:worker_threads";
import { availableParallelism } from "node:os";
import { fileURLToPath } from "node:url";
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { deflateSync } from "node:zlib";
import { W as WIDE, H as TALL, TIMES, png } from "./lib.mjs";

/** Worlds made with the kit have one file and three pictures: name, name-table and name-middle. */
const WORLDS = ["ocean", "sky", "forest", "north", "clash"];
async function load(name) {
  const [world, part] = name.split("-");
  if (world === "trip") return (await import("./trips.mjs")).load(part);
  if (!WORLDS.includes(world)) return import(`./${name}.mjs`);
  const kit = await import("./kit.mjs"), made = await import(`./${world}.mjs`);
  return part === "table" ? kit.seat(made) : part === "middle" ? kit.middle(made) : kit.wide(made);
}

/** The box around each touchable thing. */
function outline(map, names, W, H, moving) {
  return Object.fromEntries(Object.entries(names).map(([name, id]) => {
    let x0 = W, y0 = H, x1 = 0, y1 = 0;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (map[y * W + x] === id) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    for (const q of moving) if (q.id === id) for (let y = 0; y < q.h; y++) for (let x = 0; x < q.w; x++) if (q.data[y * q.w + x] !== 255) { x0 = Math.min(x0, q.x + x); x1 = Math.max(x1, q.x + x); y0 = Math.min(y0, q.y + y); y1 = Math.max(y1, q.y + y); }
    return [name, { id, x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 }];
  }));
}

/** Every frame of a reel, small, on one sheet. */
function reelSheet(file, list, row) {
  const cols = 6, s = 6, w = 1536 / s, h = 864 / s, W = w * cols, H = h * Math.ceil(list.length / cols), rgb = new Uint8Array(W * H * 3).fill(150);
  list.forEach((q, i) => { const k = q.k ?? 2; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const u = Math.floor((x * s) / k) - q.x, v = Math.floor((y * s) / k) - q.y; if (u < 0 || v < 0 || u >= q.w || v >= q.h) continue; const c = q.data[v * q.w + u]; if (c !== 255) for (let j = 0; j < 3; j++) rgb[((Math.floor(i / cols) * h + y) * W + (i % cols) * w + x) * 3 + j] = row[c * 4 + j]; } });
  writeFileSync(file, png(rgb, W, H));
}

process.env.SCENE = isMainThread ? process.argv[2] : workerData.name;

if (!isMainThread) {
  const scene = await load(workerData.name);
  const W = scene.width ?? WIDE, H = scene.height ?? TALL;
  const { from, step } = workerData;
  for (let y = from; y < H * (scene.passes ?? 1); y += step) {
    const row = new Uint8Array(W * 3);
    for (let x = 0; x < W; x++) {
      const [base, over, region = 0] = scene.pixel(x, y);
      row[x] = base; row[W + x] = over; row[2 * W + x] = region;
    }
    parentPort.postMessage({ y, row });
  }
} else {
  const [name, previewDir] = process.argv.slice(2);
  const scene = await load(name);
  const W = scene.width ?? WIDE, H = scene.height ?? TALL;
  const t0 = Date.now(), n = +process.env.THREADS || Math.max(1, Math.min(6, availableParallelism() - 2)), TALLER = H * (scene.passes ?? 1); // some scenes are painted in several goes
  const raw = new Uint8Array(W * TALLER * 3);
  await Promise.all(Array.from({ length: n }, (_, from) => new Promise((ok, bad) => {
    const w = new Worker(fileURLToPath(import.meta.url), { workerData: { name, from, step: n } });
    w.on("message", ({ y, row }) => { raw.set(row.subarray(0, W), y * W); raw.set(row.subarray(W, 2 * W), (TALLER + y) * W); raw.set(row.subarray(2 * W), (2 * TALLER + y) * W); });
    w.on("error", bad); w.on("exit", ok);
  })));
  const planes = [0, 1, 2].map((i) => raw.subarray(i * W * TALLER, (i + 1) * W * TALLER));
  const extra = scene.finish?.(...planes);
  if (extra?.file) { // not a picture but the parts of one
    const packed = deflateSync(extra.file, { level: 9 }), at = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../public/scenery", name + ".bin");
    writeFileSync(at, packed);
    console.log(`${name}: ${extra.note}, ${(packed.length / 1024).toFixed(0)} KB, ${((Date.now() - t0) / 1000).toFixed(0)} s`);
    process.exit();
  }
  const [base, over, region] = planes.map((p) => p.subarray(0, W * H)), mapped = scene.regions && region.some((v) => v), data = Buffer.concat(mapped ? [base, over, region] : [base, over]);
  const out = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../public/scenery");
  mkdirSync(out, { recursive: true });
  // Scenes with things to touch also carry a map of which thing each pixel belongs to.
  const file = scene.reel ? Buffer.alloc(0) : deflateSync(data, { level: 9 });
  if (!scene.reel) writeFileSync(path.join(out, name + ".bin"), file);
  // moving things travel in a file of their own
  const moving = extra?.sprites ?? [];
  const sprites = extra?.sprites?.map((q, i) => ({ ...q, data: undefined, at: extra.sprites.slice(0, i).reduce((n, p) => n + p.data.length, 0) }));
  if (sprites) {
    const all = deflateSync(Buffer.concat(extra.sprites.map((q) => Buffer.from(q.data))), { level: 9 });
    writeFileSync(path.join(out, name + "-sprites.bin"), all);
    extra.sprites = sprites;
    console.log(`  ${sprites.length} moving things, ${(all.length / 1024).toFixed(0)} KB`);
  }
  const pack = (p) => ({ colors: Buffer.concat(p.rows.map((r) => Buffer.from(r))).toString("base64"), cycles: p.cycles });
  writeFileSync(path.join(out, name + ".json"), JSON.stringify(scene.reel ? extra : { width: W, height: H, base: pack(scene.basePalette), over: pack(scene.overPalette), ...(scene.regions && { regions: outline(region, scene.regions, W, H, moving) }), ...extra }));
  console.log(`${name}: ${(file.length / 1024).toFixed(0)} KB, ${scene.basePalette.next}+${scene.overPalette.next} colours, ${Date.now() - t0} ms`);
  if (previewDir && scene.reel) reelSheet(path.join(previewDir, `${name}-reel.png`), moving, scene.basePalette.rows[1]);
  if (previewDir && !scene.reel) scene.basePalette.rows.forEach((_, k) => {
    const time = TIMES[k % 4] + (k > 3 ? "-rain" : "");
    const rgb = new Uint8Array(W * H * 3);
    const A = scene.basePalette.rows[k], B = scene.overPalette.rows[k];
    for (let i = 0; i < W * H; i++) {
      const a = B[over[i] * 4 + 3] / 255;
      for (let j = 0; j < 3; j++) rgb[i * 3 + j] = A[base[i] * 4 + j] * (1 - a) + B[over[i] * 4 + j] * a;
    }
    writeFileSync(path.join(previewDir, `${name}-${time}.png`), png(rgb, W, H));
  });
}
