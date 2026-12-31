import { hall, PIECES, player, type Kit, type Tune } from "./music";
import type { SAID, Voice } from "./sounds";
import type { Sounds } from "./sounds.worker";

/** Quiet enough to forget about. */
const VOLUME = 0.05;
const VOICES: Voice[] = ["piano", "harp", "kalimba", "bells", "vibes"];
type Now = { sky: number; /** Nothing plays where there is no air to carry it. */ tune: Tune | null };
export type Said = (typeof SAID)[number];

/** Soft music that belongs to the world you are in, and a small robot's voice. */
export function createAmbience(now: () => Now) {
  const ctx = new AudioContext(), rate = ctx.sampleRate;
  const gain = (value: number, to: AudioNode) => { const g = ctx.createGain(); g.gain.value = value; g.connect(to); return g; };
  const buffer = (data: Float32Array<ArrayBuffer>) => { const b = ctx.createBuffer(1, data.length, rate); b.copyToChannel(data, 0); return b; };
  // nothing sharp gets out: the top end is rolled off before it reaches the ears
  const soft = ctx.createBiquadFilter(), master = gain(0, ctx.destination), room = ctx.createConvolver();
  soft.type = "lowpass"; soft.frequency.value = 4200; soft.Q.value = 0.3; soft.connect(master);
  room.buffer = hall(ctx); room.connect(soft);
  // the robot talks over a little radio of its own
  const radio = ctx.createBiquadFilter();
  radio.type = "bandpass"; radio.frequency.value = 1100; radio.Q.value = 0.35; radio.connect(gain(1.2, master)); // as loud as before, although the music is not

  const kit: Kit = {}, says = new Map<Said, AudioBuffer>(), motors: AudioBuffer[] = [];
  let made = false;
  const worker = new Worker(new URL("./sounds.worker.ts", import.meta.url), { type: "module" });
  worker.onmessage = ({ data }: MessageEvent<Sounds>) => {
    worker.terminate();
    if (ctx.state === "closed") return;
    for (const { voice, at } of data.notes) kit[voice] = at.map(({ height, data: d }) => ({ height, buffer: buffer(d) }));
    for (const { what, data: d } of data.says) says.set(what, buffer(d));
    motors.push(...data.motors.map(buffer));
    made = true;
  };
  worker.postMessage({ rate, voices: VOICES });

  let tune: Tune | null = null, playing: ReturnType<typeof player> | null = null, next = 0;
  const timer = setInterval(() => {
    if (!made || ctx.state !== "running") return;
    const { sky, tune: wanted } = now(), hour = ((sky % 4) + 4) % 4, t = ctx.currentTime;
    if (wanted !== tune) {
      playing?.leave(2.4);
      tune = wanted;
      playing = wanted ? player(ctx, soft, room, kit, PIECES[wanted]) : null;
      playing?.enter(3);
      next = t + 0.9;
    }
    if (playing && next < t) next = t + 0.1; // the tab was asleep
    if (playing && next < t + 1.2) next = playing.bar(next, Math.max(0, 1 - Math.abs(hour - 3)));
  }, 250);

  const play = (b: AudioBuffer | undefined, volume: number, wait = 0, pitch = 1) => { if (!b || ctx.state !== "running") return; const s = ctx.createBufferSource(), g = gain(volume, radio); s.buffer = b; s.playbackRate.value = pitch; s.connect(g); s.start(ctx.currentTime + wait); s.onended = () => g.disconnect(); };
  return {
    async on() { await ctx.resume(); master.gain.setTargetAtTime(VOLUME, ctx.currentTime, 0.8); },
    off() { master.gain.setTargetAtTime(0, ctx.currentTime, 0.15); },
    /** The rover moves its neck, and usually has something to say about it. */
    rover(up: boolean, what: Said | null) { play(motors[up ? 0 : 1], 0.3); if (what) play(says.get(what), 0.75, 0.34, 0.95 + Math.random() * 0.12); },
    /** Stops all work while the tab is hidden. */
    rest(resting: boolean) { if (resting) void ctx.suspend(); else void ctx.resume(); },
    destroy() { clearInterval(timer); worker.terminate(); void ctx.close(); },
  };
}
export type Ambience = ReturnType<typeof createAmbience>;
