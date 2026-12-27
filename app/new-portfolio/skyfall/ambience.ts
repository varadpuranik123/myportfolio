import type { Sounds } from "./sounds.worker";

/** Quiet enough to forget about. */
const VOLUME = 0.18;

type Now = { sky: number; inside: boolean };

/** Plays the world's sounds and keeps them in step with the picture. */
export function createAmbience(now: () => Now) {
  const ctx = new AudioContext(), rate = ctx.sampleRate;
  const buffer = (...channels: Float32Array<ArrayBuffer>[]) => {
    const b = ctx.createBuffer(channels.length, channels[0].length, rate);
    channels.forEach((c, i) => b.copyToChannel(c, i));
    return b;
  };
  const gain = (value: number, to: AudioNode) => { const g = ctx.createGain(); g.gain.value = value; g.connect(to); return g; };
  const repeat = (b: AudioBuffer, to: AudioNode) => { const s = ctx.createBufferSource(); s.buffer = b; s.loop = true; s.connect(to); s.start(); return s; };

  // Nothing sharp gets out: the top end is rolled off before it reaches the ears.
  const soft = ctx.createBiquadFilter();
  soft.type = "lowpass"; soft.frequency.value = 2600; soft.Q.value = 0.4; soft.connect(ctx.destination);
  const master = gain(0, soft);
  // Everything outdoors passes one filter: open in the world, muffled by the castle walls.
  const walls = ctx.createBiquadFilter();
  walls.type = "lowpass"; walls.frequency.value = 16000; walls.connect(master);
  const outdoors = gain(1, walls), indoors = gain(0, master);
  // Cliffs answer back
  const echo = ctx.createDelay(1), back = gain(0.32, echo), far = gain(0.3, outdoors);
  echo.delayTime.value = 0.31; echo.connect(back); echo.connect(far);

  const night = gain(0, outdoors);
  let songs: AudioBuffer[] = [], owl: AudioBuffer | null = null;

  const worker = new Worker(new URL("./sounds.worker.ts", import.meta.url), { type: "module" });
  worker.onmessage = ({ data }: MessageEvent<Sounds>) => {
    worker.terminate();
    if (ctx.state === "closed") return;
    repeat(buffer(...data.waterfall), gain(0.27, outdoors));
    const brook = buffer(...data.stream);
    repeat(brook, gain(0.08, outdoors));
    repeat(brook, gain(0.22, indoors));
    repeat(buffer(...data.fire), gain(0.4, indoors));
    repeat(buffer(...data.crickets), night);
    songs = data.songs.map((c) => buffer(c));
    owl = buffer(data.owl[0]);
  };
  worker.postMessage(rate);

  const call = (b: AudioBuffer, at: number, volume: number, pan: number, pitch = 1) => {
    const s = ctx.createBufferSource(), p = ctx.createStereoPanner(), g = gain(volume, p);
    s.buffer = b; s.playbackRate.value = pitch; p.pan.value = Math.max(-1, Math.min(1, pan));
    p.connect(outdoors); p.connect(echo);
    s.connect(g); s.start(at);
    s.onended = () => { p.disconnect(); };
  };
  const pick = <T,>(list: T[]) => list[Math.floor(Math.random() * list.length)];

  let nextSong = 3, nextOwl = 9;
  const ease = (p: AudioParam, to: number, seconds: number) => p.setTargetAtTime(to, ctx.currentTime, seconds);
  const tick = () => {
    if (ctx.state !== "running" || !owl) return;
    const { sky, inside } = now(), t = ctx.currentTime, day = ((sky % 4) + 4) % 4; // 0 dawn, 1 day, 2 dusk, 3 night
    const dark = Math.max(0, 1 - Math.abs(day - 3) * 1.4);
    ease(night.gain, 0.2 * dark, 1.5);
    ease(walls.frequency, inside ? 620 : 16000, 0.35);
    ease(outdoors.gain, inside ? 0.5 : 1, 0.4);
    ease(indoors.gain, inside ? 1 : 0, 0.5);
    if (dark < 0.5 && t > nextSong) { call(pick(songs), t, 0.05 + Math.random() * 0.05, Math.random() * 1.6 - 0.8, 0.9 + Math.random() * 0.25); nextSong = t + 3 + Math.random() * 7; }
    if (dark > 0.7 && t > nextOwl) { call(owl, t, 0.18, Math.random() * 1.2 - 0.6); nextOwl = t + 14 + Math.random() * 16; }
  };
  const timer = setInterval(tick, 200);

  return {
    async on() { await ctx.resume(); ease(master.gain, VOLUME, 1.6); tick(); },
    off() { ease(master.gain, 0, 0.15); },
    /** Stops all work while the tab is hidden. */
    rest(resting: boolean) { if (resting) void ctx.suspend(); else void ctx.resume(); },
    destroy() { clearInterval(timer); worker.terminate(); void ctx.close(); },
  };
}
export type Ambience = ReturnType<typeof createAmbience>;
