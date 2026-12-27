import * as make from "./sounds";

// Making the sounds takes a moment of hard work, so it happens off the main thread.
self.onmessage = ({ data: rate }: MessageEvent<number>) => {
  const sounds = {
    breeze: [make.hush(rate, 11, 1, false), make.hush(rate, 11, 2, false)],
    rain: [make.hush(rate, 9, 5, true), make.hush(rate, 9, 6, true)],
    stream: [make.stream(rate, 7, 3), make.stream(rate, 7, 4)],
    crickets: [make.crickets(rate, 5, 9), make.crickets(rate, 5, 10)],
    songs: [1, 2, 3, 4, 5].map((n) => make.song(rate, n * 47)),
    owl: [make.owl(rate)],
  };
  self.postMessage(sounds, { transfer: Object.values(sounds).flat().map((s) => s.buffer) });
};
export type Sounds = Record<"breeze" | "rain" | "stream" | "crickets" | "songs" | "owl", Float32Array<ArrayBuffer>[]>;
