import * as make from "./sounds";

// Making the sounds takes a moment of hard work, so it happens off the main thread.
self.onmessage = ({ data: rate }: MessageEvent<number>) => {
  const sounds = {
    waterfall: [make.waterfall(rate, 9, 1), make.waterfall(rate, 9, 2)],
    stream: [make.stream(rate, 7, 3), make.stream(rate, 7, 4)],
    fire: [make.fire(rate, 6, 7), make.fire(rate, 6, 8)],
    crickets: [make.crickets(rate, 5, 9), make.crickets(rate, 5, 10)],
    songs: [1, 2, 3, 4, 5].map((n) => make.song(rate, n * 47)),
    owl: [make.owl(rate)],
  };
  self.postMessage(sounds, { transfer: Object.values(sounds).flat().map((s) => s.buffer) });
};
export type Sounds = Record<"waterfall" | "stream" | "fire" | "crickets" | "songs" | "owl", Float32Array<ArrayBuffer>[]>;
