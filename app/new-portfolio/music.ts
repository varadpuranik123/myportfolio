import { hertz, type Voice } from "./sounds";

/**
 * One small piece for each world. A bar is one chord: a low note, a soft bed of tones under
 * it, a slow pattern, and now and then a short phrase on top. The phrases are written out;
 * which one comes next, and when nothing comes at all, is left to chance, so it never loops.
 */
type Beat = [beat: number, tone: number, loud?: number];
type Chord = { low: number; bed: number[]; /** What the phrases may sing over this chord, lowest first. */ sing: number[] };
export type Piece = {
  /** Seconds in a beat, and beats in a bar. */
  beat: number; beats: number; chords: Chord[];
  under: Voice; pattern: Beat[][]; lead: Voice; phrases: Beat[][];
  /** How loud each part is, how often a phrase comes, and how much of the hall you hear. */
  bed: number; low: number; soft: number; top: number; often: number; hall: number;
};
const chord = (low: number, bed: number[], sing: number[]): Chord => ({ low, bed, sing });

export const PIECES = {
  /** Countryside: a felt piano, and a plucked string answering it. */
  valley: {
    beat: 1.04, beats: 4, under: "piano", lead: "harp", bed: 0.5, low: 0.5, soft: 0.42, top: 0.34, often: 0.6, hall: 0.34,
    chords: [
      chord(38, [57, 62, 66, 76], [69, 71, 74, 76, 78, 81]), chord(47, [54, 62, 66, 69], [66, 69, 71, 74, 78, 81]),
      chord(43, [59, 62, 66, 69], [69, 71, 74, 76, 78, 83]), chord(45, [57, 62, 64, 71], [69, 71, 74, 76, 81, 83]),
    ],
    pattern: [[[0, 0], [1, 1, 0.7], [2, 3, 0.8], [3, 2, 0.6]], [[0, 0], [1.5, 2, 0.7], [2.5, 1, 0.6]], [[0, 0], [1, 2, 0.6], [2, 3, 0.75]]],
    phrases: [[[0.5, 4], [1, 3, 0.8], [2, 2]], [[1, 2], [1.5, 3, 0.8], [2, 5, 0.9], [3, 4, 0.7]], [[0.5, 1], [1.5, 2]], [[2, 4], [2.5, 3, 0.8], [3, 1, 0.7]]],
  },
  /** Deep water: long glassy notes that ring into each other. */
  ocean: {
    beat: 1.3, beats: 4, under: "vibes", lead: "vibes", bed: 0.95, low: 0.55, soft: 0.3, top: 0.24, often: 0.45, hall: 0.55,
    chords: [
      chord(41, [57, 60, 64, 67], [67, 69, 71, 72, 76, 79]), chord(40, [55, 59, 62, 67], [67, 71, 74, 76, 79, 83]),
      chord(38, [57, 60, 64, 65], [65, 69, 72, 76, 77, 81]), chord(36, [55, 59, 62, 64], [67, 71, 74, 76, 79, 83]),
    ],
    pattern: [[[0, 1], [2, 3, 0.7]], [[0, 0], [1.5, 2, 0.8], [3, 1, 0.5]], [[0.5, 2, 0.8], [2.5, 1, 0.6]]],
    phrases: [[[1, 4], [2.5, 3, 0.7]], [[0.5, 2], [1.5, 4, 0.8], [3, 5, 0.6]], [[2, 1]]],
  },
  /** Above the clouds: a harp going up and coming down again. */
  sky: {
    beat: 0.92, beats: 4, under: "harp", lead: "bells", bed: 0.7, low: 0.36, soft: 0.34, top: 0.13, often: 0.4, hall: 0.46,
    chords: [
      chord(43, [55, 62, 66, 69, 71, 74], [71, 74, 78, 79, 81, 83]), chord(48, [55, 60, 64, 67, 71, 74], [71, 74, 76, 79, 83, 86]),
      chord(40, [55, 59, 62, 67, 71, 74], [71, 74, 76, 79, 83, 86]), chord(50, [57, 62, 64, 69, 74, 76], [69, 74, 76, 78, 81, 86]),
    ],
    pattern: [[[0, 0], [0.5, 1, 0.7], [1, 2, 0.75], [1.5, 3, 0.8], [2, 5, 0.9], [3, 4, 0.6]], [[0, 0], [1, 2, 0.7], [1.5, 3, 0.7], [2, 4, 0.8], [3, 1, 0.5]], [[0, 1], [0.5, 2, 0.7], [1, 4, 0.8], [2.5, 3, 0.6]]],
    phrases: [[[1, 3], [2, 4, 0.8]], [[0.5, 5, 0.8], [1.5, 4, 0.7], [2.5, 2, 0.7]], [[2, 1], [3, 2, 0.7]]],
  },
  /** Under the trees: thumbs on small metal keys, going nowhere in a hurry. */
  forest: {
    beat: 0.86, beats: 4, under: "kalimba", lead: "piano", bed: 0.42, low: 0.38, soft: 0.29, top: 0.36, often: 0.4, hall: 0.34,
    chords: [
      chord(36, [60, 64, 67, 74], [67, 69, 72, 74, 76, 79]), chord(45, [60, 64, 67, 69], [64, 67, 69, 72, 76, 79]),
      chord(41, [60, 64, 67, 69], [67, 69, 72, 74, 76, 79]), chord(43, [59, 62, 67, 69], [67, 69, 71, 74, 76, 79]),
    ],
    pattern: [[[0, 0], [0.5, 2, 0.6], [1.5, 3, 0.8], [2, 1, 0.7], [3, 2, 0.6]], [[0, 0], [1, 2, 0.7], [1.5, 1, 0.6], [2.5, 3, 0.8]], [[0, 1, 0.8], [1.5, 2, 0.7], [2, 3, 0.8], [3.5, 1, 0.5]]],
    phrases: [[[1, 2], [2, 3, 0.8]], [[0.5, 4], [1.5, 3, 0.8], [2.5, 1, 0.8]], [[2, 0], [3, 2, 0.7]]],
  },
  /** Snow: a few bells, a long way apart. */
  north: {
    beat: 1.2, beats: 4, under: "piano", lead: "bells", bed: 0.95, low: 0.54, soft: 0.46, top: 0.2, often: 0.62, hall: 0.55,
    chords: [
      chord(45, [57, 60, 64, 71], [69, 71, 72, 76, 79, 83]), chord(41, [57, 60, 64, 67], [69, 72, 76, 79, 81, 84]),
      chord(36, [55, 59, 62, 64], [71, 74, 76, 79, 83, 86]), chord(40, [55, 59, 62, 66], [71, 74, 76, 78, 79, 83]),
    ],
    pattern: [[[0, 0], [2, 3, 0.6]], [[0, 1, 0.8], [1.5, 2, 0.6]], [[0, 0], [1, 2, 0.6], [2.5, 1, 0.5]]],
    phrases: [[[1, 3], [1.5, 4, 0.7], [3, 1, 0.7]], [[0.5, 5, 0.7], [2, 3, 0.8]], [[1, 2], [2, 1, 0.8]], [[2, 4, 0.8]]],
  },
} satisfies Record<string, Piece>;
export type Tune = keyof typeof PIECES;

/** An instrument: the same note recorded at a few heights. */
export type Kit = Partial<Record<Voice, { height: number; buffer: AudioBuffer }[]>>;
/** A soft hall, made from noise that dies away and loses its top as it goes. */
export function hall(ctx: BaseAudioContext) {
  const long = 3.6, n = Math.round(ctx.sampleRate * long), b = ctx.createBuffer(2, n, ctx.sampleRate);
  for (let c = 0; c < 2; c++) {
    const x = b.getChannelData(c);
    let a = 0, z = 0;
    for (let i = 0; i < n; i++) { const t = i / n, dull = 0.34 * (1 - t) ** 2 + 0.02; a += (Math.random() * 2 - 1 - a) * dull; z += (a - z) * dull; x[i] = z * Math.min(1, t * 60) * Math.exp(-5.4 * t); }
  }
  return b;
}
/** Plays one piece into its own channel. bar() lays down one bar and says when the next begins. */
export function player(ctx: BaseAudioContext, out: AudioNode, room: AudioNode, kit: Kit, piece: Piece, chance = Math.random) {
  const all = ctx.createGain(), wet = ctx.createGain(), dry = ctx.createGain();
  wet.gain.value = piece.hall; dry.gain.value = 1 - piece.hall * 0.5;
  all.connect(dry).connect(out); all.connect(wet).connect(room);
  let n = 0, before = -1, rested = 0;
  const strike = (voice: Voice, height: number, at: number, loud: number, side: number, until = 0) => {
    const near = kit[voice]?.reduce((a, b) => (Math.abs(b.height - height) < Math.abs(a.height - height) ? b : a));
    if (!near) return;
    const s = ctx.createBufferSource(), g = ctx.createGain(), p = ctx.createStereoPanner();
    s.buffer = near.buffer; s.playbackRate.value = hertz(height) / hertz(near.height);
    g.gain.value = loud * (0.88 + 0.24 * chance()); p.pan.value = side;
    s.connect(g).connect(p).connect(all);
    s.start(Math.max(ctx.currentTime, at + (chance() - 0.5) * 0.03)); // no hand is that exact
    if (until) g.gain.setTargetAtTime(0, until, 0.22); // low notes make room for the next one
    s.onended = () => p.disconnect();
  };
  /** Warm air under everything: two slightly different tones for each note, rising and falling with the bar. */
  const bed = (notes: number[], at: number, long: number) => {
    const g = ctx.createGain(), soft = ctx.createBiquadFilter(), loud = (piece.bed * 0.05) / Math.sqrt(notes.length);
    soft.type = "lowpass"; soft.frequency.setValueAtTime(420, at); soft.frequency.linearRampToValueAtTime(760, at + long * 0.5); soft.frequency.linearRampToValueAtTime(420, at + long * 1.3); soft.Q.value = 0.2;
    g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(loud, at + long * 0.42); g.gain.setValueAtTime(loud, at + long * 0.85); g.gain.linearRampToValueAtTime(0, at + long * 1.38);
    soft.connect(g).connect(all);
    notes.forEach((height, i) => [-1, 1].forEach((k) => {
      const o = ctx.createOscillator(), p = ctx.createStereoPanner();
      o.type = "triangle"; o.frequency.value = hertz(height); o.detune.value = k * (3 + i); p.pan.value = k * (0.2 + 0.14 * i);
      o.connect(p).connect(soft); o.start(at); o.stop(at + long * 1.4);
      o.onended = () => { p.disconnect(); if (i === 0 && k === 1) g.disconnect(); };
    }));
  };
  return {
    /** calm 0..1 leaves more out, for the night. */
    bar(at: number, calm = 0) {
      const c = piece.chords[n % piece.chords.length], long = piece.beat * piece.beats, on = (beat: number) => at + beat * piece.beat, quiet = 1 - 0.25 * calm;
      bed(c.bed.slice(0, 4), at, long);
      strike("piano", c.low, at, piece.low * quiet, 0, at + long * 0.94);
      const pattern = piece.pattern[Math.floor(chance() * piece.pattern.length)];
      pattern.forEach(([beat, tone, loud = 1], i) => { if (i === 0 || chance() > 0.12 + 0.34 * calm) strike(piece.under, c.bed[tone % c.bed.length], on(beat), piece.soft * loud * quiet, -0.24 + 0.1 * tone); });
      // never two silences too many, never the same phrase twice running
      if (n > 0 && (rested > 2 || chance() < piece.often * (1 - 0.4 * calm))) {
        let k = Math.floor(chance() * piece.phrases.length);
        if (k === before) k = (k + 1) % piece.phrases.length;
        for (const [beat, tone, loud = 1] of piece.phrases[k]) strike(piece.lead, c.sing[tone], on(beat), piece.top * loud * quiet, 0.26 - 0.06 * tone);
        before = k; rested = 0;
      } else rested++;
      n++;
      return at + long;
    },
    /** Fades out and lets go of everything once it has rung out. */
    leave(seconds: number) { all.gain.setTargetAtTime(0, ctx.currentTime, seconds / 3); setTimeout(() => { all.disconnect(); wet.disconnect(); dry.disconnect(); }, (seconds + 5) * 1000); },
    enter(seconds: number) { all.gain.setValueAtTime(0, ctx.currentTime); all.gain.setTargetAtTime(1, ctx.currentTime, seconds / 3); },
  };
}
