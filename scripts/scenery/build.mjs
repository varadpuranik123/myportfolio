// Paints a scenery: node scripts/scenery/build.mjs <name> [previewDir]
// Writes public/scenery/<name>.bin (colour numbers, deflated) and <name>.json (palettes).
import { Worker, isMainThread, parentPort, workerData } from "node:worker_threads";
import { availableParallelism } from "node:os";
import { fileURLToPath } from "node:url";
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { deflateSync } from "node:zlib";
import { W as WIDE, H as TALL, TIMES, png } from "./lib.mjs";

const load = (name) => import(`./${name}.mjs`);

/** The box around each touchable thing. */
function outline(map, names, W, H) {
  return Object.fromEntries(Object.entries(names).map(([name, id]) => {
    let x0 = W, y0 = H, x1 = 0, y1 = 0;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (map[y * W + x] === id) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    return [name, { id, x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 }];
  }));
}

process.env.SCENE = isMainThread ? process.argv[2] : workerData.name;

if (!isMainThread) {
  const scene = await load(workerData.name);
  const W = scene.width ?? WIDE, H = scene.height ?? TALL;
  const { from, step } = workerData;
  for (let y = from; y < H; y += step) {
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
  const t0 = Date.now(), n = Math.max(1, Math.min(6, availableParallelism() - 2));
  const data = new Uint8Array(W * H * 3);
  await Promise.all(Array.from({ length: n }, (_, from) => new Promise((ok, bad) => {
    const w = new Worker(fileURLToPath(import.meta.url), { workerData: { name, from, step: n } });
    w.on("message", ({ y, row }) => { data.set(row.subarray(0, W), y * W); data.set(row.subarray(W, 2 * W), (H + y) * W); data.set(row.subarray(2 * W), (2 * H + y) * W); });
    w.on("error", bad); w.on("exit", ok);
  })));
  const base = data.subarray(0, W * H), over = data.subarray(W * H, 2 * W * H), region = data.subarray(2 * W * H);
  const extra = scene.finish?.(base, over, region);
  const out = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../public/scenery");
  mkdirSync(out, { recursive: true });
  // Scenes with things to touch also carry a map of which thing each pixel belongs to.
  const file = scene.reel ? Buffer.alloc(0) : deflateSync(scene.regions ? data : data.subarray(0, W * H * 2), { level: 9 });
  if (!scene.reel) writeFileSync(path.join(out, name + ".bin"), file);
  // moving things travel in a file of their own
  const sprites = extra?.sprites?.map((q, i) => ({ ...q, data: undefined, at: extra.sprites.slice(0, i).reduce((n, p) => n + p.data.length, 0) }));
  if (sprites) {
    const all = deflateSync(Buffer.concat(extra.sprites.map((q) => Buffer.from(q.data))), { level: 9 });
    writeFileSync(path.join(out, name + "-sprites.bin"), all);
    extra.sprites = sprites;
    console.log(`  ${sprites.length} moving things, ${(all.length / 1024).toFixed(0)} KB`);
  }
  const pack = (p) => ({ colors: Buffer.concat(p.rows.map((r) => Buffer.from(r))).toString("base64"), cycles: p.cycles });
  writeFileSync(path.join(out, name + ".json"), JSON.stringify(scene.reel ? extra : { width: W, height: H, base: pack(scene.basePalette), over: pack(scene.overPalette), ...(scene.regions && { regions: outline(region, scene.regions, W, H) }), ...extra }));
  console.log(`${name}: ${(file.length / 1024).toFixed(0)} KB, ${scene.basePalette.next}+${scene.overPalette.next} colours, ${Date.now() - t0} ms`);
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
