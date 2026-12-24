// Paints a scenery: node scripts/scenery/build.mjs <name> [previewDir]
// Writes public/scenery/<name>.bin (colour numbers, deflated) and <name>.json (palettes).
import { Worker, isMainThread, parentPort, workerData } from "node:worker_threads";
import { availableParallelism } from "node:os";
import { fileURLToPath } from "node:url";
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { deflateSync } from "node:zlib";
import { W, H, TIMES, png } from "./lib.mjs";

const load = (name) => import(`./${name}.mjs`);

if (!isMainThread) {
  const scene = await load(workerData.name);
  const { from, step } = workerData;
  for (let y = from; y < H; y += step) {
    const row = new Uint8Array(W * 2);
    for (let x = 0; x < W; x++) {
      const [base, over] = scene.pixel(x, y);
      row[x] = base; row[W + x] = over;
    }
    parentPort.postMessage({ y, row });
  }
} else {
  const [name, previewDir] = process.argv.slice(2);
  const scene = await load(name);
  const t0 = Date.now(), n = Math.max(1, Math.min(6, availableParallelism() - 2));
  const data = new Uint8Array(W * H * 2);
  await Promise.all(Array.from({ length: n }, (_, from) => new Promise((ok, bad) => {
    const w = new Worker(fileURLToPath(import.meta.url), { workerData: { name, from, step: n } });
    w.on("message", ({ y, row }) => { data.set(row.subarray(0, W), y * W); data.set(row.subarray(W), (H + y) * W); });
    w.on("error", bad); w.on("exit", ok);
  })));
  const base = data.subarray(0, W * H), over = data.subarray(W * H);
  scene.finish?.(base, over);
  const out = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../public/scenery");
  mkdirSync(out, { recursive: true });
  const file = deflateSync(data, { level: 9 });
  writeFileSync(path.join(out, name + ".bin"), file);
  const pack = (p) => ({ colors: Buffer.concat(p.rows.map((r) => Buffer.from(r))).toString("base64"), cycles: p.cycles });
  writeFileSync(path.join(out, name + ".json"), JSON.stringify({ width: W, height: H, base: pack(scene.basePalette), over: pack(scene.overPalette) }));
  console.log(`${name}: ${(file.length / 1024).toFixed(0)} KB, ${scene.basePalette.next}+${scene.overPalette.next} colours, ${Date.now() - t0} ms`);
  if (previewDir) TIMES.forEach((time, k) => {
    const rgb = new Uint8Array(W * H * 3);
    const A = scene.basePalette.rows[k], B = scene.overPalette.rows[k];
    for (let i = 0; i < W * H; i++) {
      const a = B[over[i] * 4 + 3] / 255;
      for (let j = 0; j < 3; j++) rgb[i * 3 + j] = A[base[i] * 4 + j] * (1 - a) + B[over[i] * 4 + j] * a;
    }
    writeFileSync(path.join(previewDir, `${name}-${time}.png`), png(rgb, W, H));
  });
}
