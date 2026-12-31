/** What every game on the handheld is built from: its screen, its colours, its keys and its beeps. */
export const LCD = { w: 176, h: 144 };
/** Real dots behind every dot of the game, so they stay even at any size. */
const SHARP = 4;

export type Button = "left" | "right" | "up" | "down" | "a" | "b";
export type Pad = Record<Button, boolean>;
export type Round = { /** One sixtieth of a second. down: held; hit: pressed just now. */ step(down: Pad, hit: Pad): void; draw(g: Brush): void; score: number; lives?: number; over: boolean };
export type Game = {
  name: string; goal: string; keys: [Button[], string][];
  /** What the title stands on, and the picture above it. */
  back: (g: Brush, t: number) => void; hero: string; dark?: boolean;
  start: () => Round;
};

export const INK: Record<string, string> = {
  k: "#17244f", d: "#0a0f24", w: "#ffffff", s: "#a3b4cc", e: "#5b6c8c", r: "#e2402c", o: "#ff9a3c", y: "#ffd84c", g: "#2f8f46", l: "#8fd84c", m: "#1c5c38",
  b: "#2f74d0", c: "#86d2f6", p: "#f8a4c8", v: "#8a63d2", n: "#7a4a2a", t: "#dba868", f: "#ffe9c4",
};
const kept = new Map<string, HTMLCanvasElement>();
function picture(key: string, w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) {
  let c = kept.get(key);
  if (!c) { c = document.createElement("canvas"); c.width = w; c.height = h; draw(c.getContext("2d")!); kept.set(key, c); }
  return c;
}
/** A little picture written as rows of letters, one letter a colour. */
const sprite = (art: string) => { const rows = art.split("/"), w = Math.max(...rows.map((r) => r.length)); return picture(art, w, rows.length, (c) => rows.forEach((row, y) => [...row].forEach((k, x) => { if (INK[k]) { c.fillStyle = INK[k]; c.fillRect(x, y, 1, 1); } }))); };
export const sizeOf = (art: string) => { const rows = art.split("/"); return { w: Math.max(...rows.map((r) => r.length)), h: rows.length }; };

export class Brush {
  private c: CanvasRenderingContext2D;
  private font: string;
  constructor(c: CanvasRenderingContext2D, font: string) { this.c = c; this.font = font; c.setTransform(SHARP, 0, 0, SHARP, 0, 0); c.imageSmoothingEnabled = false; }
  box(x: number, y: number, w: number, h: number, colour: string) { this.c.fillStyle = INK[colour] ?? colour; this.c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); }
  put(art: string, x: number, y: number, { flip = false, big = 1 } = {}) {
    const s = sprite(art), w = s.width * big, h = s.height * big;
    if (!flip) { this.c.drawImage(s, Math.round(x), Math.round(y), w, h); return; }
    this.c.save(); this.c.translate(Math.round(x) + w, Math.round(y)); this.c.scale(-1, 1); this.c.drawImage(s, 0, 0, w, h); this.c.restore();
  }
  /** Something painted once with plain dots, and kept. */
  scene(key: string, draw: (dot: (x: number, y: number, w: number, h: number, colour: string) => void) => void, x = 0, y = 0, w = LCD.w, h = LCD.h) {
    this.c.drawImage(picture(key, w, h, (c) => draw((a, b, wide, high, colour) => { c.fillStyle = INK[colour] ?? colour; c.fillRect(Math.floor(a), Math.floor(b), wide, high); })), Math.round(x), Math.round(y));
  }
  text(say: string, x: number, y: number, colour = "k", { align = "left", big = 1, edge = "" }: { align?: CanvasTextAlign; big?: number; edge?: string } = {}) {
    const c = this.c; c.font = `${11 * big}px ${this.font}`; c.textAlign = align; c.textBaseline = "top";
    if (edge) { c.fillStyle = INK[edge]; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]]) c.fillText(say, x + dx * big, y + dy * big); }
    c.fillStyle = INK[colour]; c.fillText(say, x, y);
  }
}

/* ---------- beeps ---------- */
let speaker: { ctx: AudioContext; out: GainNode } | null = null, silent = false;
export const hush = (quiet: boolean) => { silent = quiet; };
/** One square little note, sliding from one height to another. */
export function beep(from: number, to = from, secs = 0.08, shape: OscillatorType = "square") {
  if (silent) return;
  try {
    if (!speaker) { const ctx = new AudioContext(), out = ctx.createGain(); out.gain.value = 0.028; out.connect(ctx.destination); speaker = { ctx, out }; }
    const { ctx, out } = speaker, o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime;
    if (ctx.state === "suspended") void ctx.resume();
    o.type = shape; o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(Math.max(30, to), t + secs);
    g.gain.setValueAtTime(1, t); g.gain.exponentialRampToValueAtTime(0.01, t + secs);
    o.connect(g).connect(out); o.start(t); o.stop(t + secs); o.onended = () => g.disconnect();
  } catch { /* played in silence */ }
}

/* ---------- the machine ---------- */
const none = (): Pad => ({ left: false, right: false, up: false, down: false, a: false, b: false });
const bestOf = (name: string) => { try { return Number(localStorage.getItem(`best ${name}`)) || 0; } catch { return 0; } };
const remember = (name: string, score: number) => { try { localStorage.setItem(`best ${name}`, String(score)); } catch { /* only for now, then */ } };
const FONT_READY = () => document.fonts?.ready ?? Promise.resolve();

/** Runs one game on one canvas. It shows its title until someone picks it up and presses a button. */
export function machine(canvas: HTMLCanvasElement, game: Game) {
  canvas.width = LCD.w * SHARP; canvas.height = LCD.h * SHARP;
  const g = new Brush(canvas.getContext("2d")!, getComputedStyle(canvas).fontFamily), down = none();
  let hit = none(), round: Round | null = null, ended = 0, best = bestOf(game.name), t = 0, raf = 0, last = 0, owed = 0, record = false;
  /** With a keyboard the A button is the space bar, and R starts over. */
  const typed = matchMedia("(hover: hover) and (pointer: fine)").matches;
  let again = false;
  const ink = game.dark ? "w" : "k", edge = game.dark ? "d" : "w";
  const draw = () => {
    if (!round) {
      const art = sizeOf(game.hero), big = 3;
      game.back(g, t);
      g.put(game.hero, LCD.w / 2 - (art.w * big) / 2, 40 - (art.h * big) / 2 + Math.round(2 * Math.sin(t / 22)), { big });
      g.text(game.name, LCD.w / 2, 70, ink, { align: "center", big: 2, edge });
      if (t % 70 < 46 || !raf) g.text(`Press ${typed ? "Space" : "A"} to start`, LCD.w / 2, 102, ink, { align: "center", edge });
      if (best) g.text(`Best ${best}`, LCD.w / 2, 120, ink, { align: "center", edge });
      return;
    }
    round.draw(g);
    g.text(String(round.score), 4, 2, ink, { edge });
    if (round.lives !== undefined) for (let i = 0; i < round.lives; i++) g.put("rr.rr/rrrrr/rrrrr/.rrr./..r..", LCD.w - 9 - i * 7, 5);
    if (ended) {
      g.box(28, 40, 120, 64, "k"); g.box(30, 42, 116, 60, "w");
      g.text(record ? "New best!" : "Game over", LCD.w / 2, 48, record ? "r" : "k", { align: "center" });
      g.text(`Score ${round.score}`, LCD.w / 2, 64, "k", { align: "center" });
      g.text(`${typed ? "R" : "A"} to play again`, LCD.w / 2, 82, "k", { align: "center" });
    }
  };
  const step = () => {
    t++;
    if (ended) ended++;
    if (!round || ended || again) {
      if (again || (!round && (hit.a || hit.b))) { round = game.start(); ended = 0; record = false; beep(440, 880, 0.12); }
    } else {
      round.step(down, hit);
      if (round.over) { ended = 1; record = round.score > best; if (record) { best = round.score; remember(game.name, best); } beep(record ? 520 : 300, record ? 1040 : 70, 0.5); }
    }
    hit = none(); again = false;
  };
  const loop = (now: number) => {
    raf = requestAnimationFrame(loop);
    owed = Math.min(5, owed + (last ? (now - last) * 0.06 : 1)); last = now;
    if (owed < 1) return;
    for (; owed >= 1; owed--) step();
    draw();
  };
  draw();
  let gone = false;
  void FONT_READY().then(() => { if (!gone && !raf) draw(); });
  return {
    /** finger: pressed on the thing itself, where there is no R; its round buttons start over instead. */
    press(b: Button, finger = false) { if (!down[b]) hit[b] = true; down[b] = true; if (finger && ended > 24 && (b === "a" || b === "b")) again = true; },
    restart() { if (round) again = true; },
    release(b: Button) { down[b] = false; },
    /** Only runs while it is in your hands. */
    play(on: boolean) {
      if (on === !!raf) return;
      if (on) { last = 0; raf = requestAnimationFrame(loop); return; }
      cancelAnimationFrame(raf); raf = 0; round = null; ended = 0; Object.assign(down, none()); hit = none(); draw();
    },
    destroy() { gone = true; cancelAnimationFrame(raf); raf = 0; },
  };
}
export type Machine = ReturnType<typeof machine>;
