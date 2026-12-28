import { HEIGHTS, SAID, motor, note, robot, type Voice } from "./sounds";

// Making the instruments takes a moment of hard work, so it happens off the main thread.
self.onmessage = ({ data: { rate, voices } }: MessageEvent<{ rate: number; voices: Voice[] }>) => {
  const all = {
    notes: voices.map((voice) => ({ voice, at: HEIGHTS[voice].map((height) => ({ height, data: note(rate, voice, height) })) })),
    says: SAID.map((what) => ({ what, data: robot(rate, what) })),
    motors: [motor(rate, true), motor(rate, false)],
  };
  self.postMessage(all, { transfer: [...all.notes.flatMap((v) => v.at.map((a) => a.data.buffer)), ...all.says.map((s) => s.data.buffer), ...all.motors.map((m) => m.buffer)] });
};
export type Sounds = { notes: { voice: Voice; at: { height: number; data: Float32Array<ArrayBuffer> }[] }[]; says: { what: (typeof SAID)[number]; data: Float32Array<ArrayBuffer> }[]; motors: Float32Array<ArrayBuffer>[] };
