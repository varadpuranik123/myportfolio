import type { Sounds } from "./sounds.worker";

/** Quiet enough to forget about. */
const VOLUME = 0.18;

type Now = { sky: number; rain: boolean; /** Out in space there is only a low hush. */ silent?: boolean };

/** Breeze, a stream, birds by day, crickets by night, and rain when it rains. */
export function createAmbience(now: () => Now) {
  const ctx = new AudioContext(), rate = ctx.sampleRate;
  const buffer = (...channels: Float32Array<ArrayBuffer>[]) => {
    const b = ctx.createBuffer(channels.length, channels[0].length, rate);
    channels.forEach((c, i) => b.copyToChannel(c, i));
    return b;
  };
  const gain = (value: number, to: AudioNode) => { const g = ctx.createGain(); g.gain.value = value; g.connect(to); return g; };
  const repeat = (b: AudioBuffer, to: AudioNode) => { const s = ctx.createBufferSource(); s.buffer = b; s.loop = true; s.connect(to); s.start(); };

  // Nothing sharp gets out: the top end is rolled off before it reaches the ears.
  const soft = ctx.createBiquadFilter();
  soft.type = "lowpass"; soft.frequency.value = 2600; soft.Q.value = 0.4; soft.connect(ctx.destination);
  const master = gain(0, soft), night = gain(0, master), shower = gain(0, master), birds = gain(1, master), water = gain(0.16, master);
  let songs: AudioBuffer[] = [], owl: AudioBuffer | null = null;

  const worker = new Worker(new URL("./sounds.worker.ts", import.meta.url), { type: "module" });
  worker.onmessage = ({ data }: MessageEvent<Sounds>) => {
    worker.terminate();
    if (ctx.state === "closed") return;
    repeat(buffer(...data.breeze), gain(0.42, master));
    repeat(buffer(...data.stream), water);
    repeat(buffer(...data.rain), shower);
    repeat(buffer(...data.crickets), night);
    songs = data.songs.map((c) => buffer(c));
    owl = buffer(data.owl[0]);
  };
  worker.postMessage(rate);

  const call = (b: AudioBuffer, volume: number, pan: number, pitch = 1) => {
    const s = ctx.createBufferSource(), p = ctx.createStereoPanner();
    s.buffer = b; s.playbackRate.value = pitch; p.pan.value = pan;
    p.connect(gain(volume, birds)); s.connect(p); s.start();
    s.onended = () => p.disconnect();
  };
  let nextSong = 3, nextOwl = 9;
  const ease = (p: AudioParam, to: number, seconds: number) => p.setTargetAtTime(to, ctx.currentTime, seconds);
  const timer = setInterval(() => {
    if (ctx.state !== "running" || !owl) return;
    const { sky, rain, silent } = now(), wet = rain || !!silent, t = ctx.currentTime, hour = ((sky % 4) + 4) % 4, dark = Math.max(0, 1 - Math.abs(hour - 3) * 1.4);
    ease(night.gain, silent ? 0 : wet ? 0.03 : 0.12 * dark, 1.5);
    ease(shower.gain, rain && !silent ? 0.5 : 0, 1.5);
    ease(water.gain, silent ? 0 : 0.16, 1.5);
    if (!wet && dark < 0.5 && t > nextSong) { call(songs[Math.floor(Math.random() * songs.length)], 0.07 + Math.random() * 0.05, Math.random() * 1.6 - 0.8, 0.78 + Math.random() * 0.2); nextSong = t + 4 + Math.random() * 8; }
    if (!wet && dark > 0.7 && t > nextOwl) { call(owl, 0.16, Math.random() * 1.2 - 0.6); nextOwl = t + 16 + Math.random() * 18; }
  }, 250);

  return {
    async on() { await ctx.resume(); ease(master.gain, VOLUME, 1.6); },
    off() { ease(master.gain, 0, 0.15); },
    /** Stops all work while the tab is hidden. */
    rest(resting: boolean) { if (resting) void ctx.suspend(); else void ctx.resume(); },
    destroy() { clearInterval(timer); worker.terminate(); void ctx.close(); },
  };
}
export type Ambience = ReturnType<typeof createAmbience>;
