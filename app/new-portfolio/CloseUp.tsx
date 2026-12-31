"use client";

import dynamic from "next/dynamic";
import { IconChevronLeft, IconChevronRight } from "@tabler/icons-react";
import { memo, useCallback, useEffect, useRef, useSyncExternalStore, type ComponentType, type CSSProperties, type PointerEvent, type ReactNode } from "react";
import { machine, type Button, type Machine } from "./arcade";
import { AboutWords, Book, Resume, Timeline, type Desk as Bench } from "./Book";
import type { Rect } from "./engine";
import { ART } from "./fit";
import { GAMES } from "./games";
import { Glass } from "./Glass";
import { Icon } from "./Icon";
import { LINKS, TITLES, type Item } from "./places";
import type { View } from "./views";
import styles from "./world.module.css";

type Props = { frames: Record<string, Rect>; tall: boolean; view: View; part?: "picture" | "words" };

/** Puts real content exactly onto a painted page, card or screen. */
function At({ frame, className = "", hug = false, children }: { frame: Rect; className?: string; /** Only as tall as what it holds. */ hug?: boolean; children: ReactNode }) {
  const style = { left: `${(frame.x / ART.w) * 100}%`, top: `${(frame.y / ART.h) * 100}%`, width: `${(frame.w / ART.w) * 100}%`, [hug ? "maxHeight" : "height"]: `${(frame.h / ART.h) * 100}%` } as CSSProperties;
  return <div className={`${styles.at} ${className}`} style={style} onPointerDown={(e) => e.stopPropagation()} onPointerUp={(e) => e.stopPropagation()}>{children}</div>;
}
/** On narrow screens the words leave the picture and sit below it on the same paper. */
const Sheet = ({ children }: { children: ReactNode }) => <div className={styles.sheet}>{children}</div>;

/* which toy is showing, shared by the picture and the words */
function counter(start = 0) {
  let n = start;
  const heard = new Set<() => void>();
  return { get: () => n, set: (v: number) => { n = v; heard.forEach((f) => f()); }, on: (f: () => void) => { heard.add(f); return () => { heard.delete(f); }; } };
}
const toy = counter();
const useCount = (c: ReturnType<typeof counter>) => useSyncExternalStore(c.on, c.get, c.get);

/** What is really on each thing. It is there from the start, lying on the table, and comes up with it. */
export const Surface = memo(function Surface({ item, view, live, bench }: { item: Item; view: View; /** In your hands, and still. */ live: boolean; bench: Bench }) {
  switch (item) {
    case "work": return <Desk />;
    case "about": return <Book live={live} bench={bench} />;
    case "play": return <Lcd key={view} view={view} live={live} />;
    case "hello": return <Card />;
  }
});
/** What joins it once it is in your hands. */
export function Beside({ item, ...props }: Props & { item: Item }) {
  switch (item) {
    case "work": return <Work {...props} />;
    case "play": return <Play {...props} />;
    case "about": return props.part === "words" ? <Sheet><AboutWords /><Resume /><h2>What I work on</h2><Timeline /></Sheet> : null;
    case "hello": return props.part === "words" ? <Sheet><Message /><Address /></Sheet> : null;
  }
}

/* ---------- the laptop: experiments ---------- */
/** off: built, but not shown for now. The arrows come by themselves once there are two or more to show. */
const TOYS: { name: string; Toy: ComponentType; zoom: number; off?: boolean }[] = [
  { name: "Cards that make room", Toy: dynamic(() => import("../components/DisplayComponents/TextRevealImage"), { ssr: false }), zoom: 1.02, off: true },
  { name: "Posters", Toy: dynamic(() => import("../components/DisplayComponents/InteractiveCard"), { ssr: false }), zoom: 1.4, off: true },
  { name: "A button with weight", Toy: dynamic(() => import("../components/DisplayComponents/InteractiveButton"), { ssr: false }), zoom: 1.4, off: true },
  { name: "Status line", Toy: dynamic(() => import("../components/DisplayComponents/TextAnimation"), { ssr: false }), zoom: 2.2, off: true },
];
const READY = TOYS.filter((t) => !t.off), SHOWN = READY.length + 1; // the last stop: what is not ready yet
const turn = (by: number) => toy.set((toy.get() + by + SHOWN) % SHOWN);
function Desk() {
  const at = useCount(toy), one = READY[at];
  return (
    <div className={styles.desk}>
      <p><Icon name="flask" />{one?.name ?? TITLES.work}{SHOWN > 1 && <span>{at + 1}/{SHOWN}</span>}</p>
      <div className={styles.bench}>
        {one ? <div key={at} style={{ zoom: `calc(var(--s) / 1px * ${one.zoom * 1.35})` }}><one.Toy /></div> : (
          <div className={styles.soon}><Icon name="flask" /><strong>More experiments are coming</strong><i aria-hidden /><span>They are getting ready</span></div>
        )}
      </div>
    </div>
  );
}
/** One on each side of the laptop, to go through the experiments. */
export function Arrows({ top, reach }: { /** The middle of the screen. */ top: number; /** Half as wide as it is. */ reach: number }) {
  useEffect(() => {
    const press = (e: KeyboardEvent) => { if (e.key === "ArrowRight") turn(1); else if (e.key === "ArrowLeft") turn(-1); else return; e.preventDefault(); };
    addEventListener("keydown", press);
    return () => removeEventListener("keydown", press);
  }, []);
  if (SHOWN < 2) return null;
  const side = (by: -1 | 1) => <button type="button" className={`${styles.pill} ${styles.arrow}`} style={{ top, [by < 0 ? "left" : "right"]: `max(14px, calc(50% - ${reach + 112}px))` }} aria-label={by < 0 ? "Previous experiment" : "Next experiment"} onClick={() => turn(by)}><Glass />{by < 0 ? <IconChevronLeft size={26} stroke={2} aria-hidden /> : <IconChevronRight size={26} stroke={2} aria-hidden />}</button>;
  return <>{side(-1)}{side(1)}</>;
}
/** On a phone the words and the arrows are under the picture. */
function Work({ part }: Props) {
  const at = useCount(toy);
  if (part !== "words") return null;
  return (
    <Sheet>
      <h2>{READY[at]?.name ?? "More experiments are coming"}</h2>
      <p>{READY[at] ? "Try it on the laptop." : "They are getting ready."}</p>
      {SHOWN > 1 && <div className={styles.step}><button type="button" aria-label="Previous experiment" onClick={() => turn(-1)}><IconChevronLeft size={24} aria-hidden /></button><span>{at + 1}/{SHOWN}</span><button type="button" aria-label="Next experiment" onClick={() => turn(1)}><IconChevronRight size={24} aria-hidden /></button></div>}
    </Sheet>
  );
}

/* ---------- the handheld: a game for every world ---------- */
/** The one in your hands, if any. */
const inHand: { machine: Machine | null } = { machine: null };
function Lcd({ view, live }: { view: View; live: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null), own = useRef<Machine | null>(null);
  useEffect(() => { const m = (own.current = machine(canvas.current!, GAMES[view])); return () => { m.destroy(); own.current = null; }; }, [view]);
  useEffect(() => {
    const m = own.current;
    if (!live || !m) return;
    inHand.machine = m; m.play(true);
    return () => { m.play(false); if (inHand.machine === m) inHand.machine = null; };
  }, [live, view]);
  return <div className={styles.lcd}><canvas ref={canvas} role="img" aria-label={`${GAMES[view].name}, a small game`} /></div>;
}
const KEYS: Record<string, Button> = { w: "up", arrowup: "up", a: "left", arrowleft: "left", s: "down", arrowdown: "down", d: "right", arrowright: "right", " ": "a", j: "b" };
const CAPS: Record<Button, string> = { up: "W", left: "A", down: "S", right: "D", a: "Space", b: "J" };
const PADS: Record<Button, string> = { up: "Up", left: "Left", down: "Down", right: "Right", a: "A", b: "B" };
/** A real button under the painted one: held for as long as a finger is on it. */
function Push({ frame, button, round }: { frame: Rect; button: Button; round?: boolean }) {
  const letGo = () => inHand.machine?.release(button);
  return <At frame={frame}><button type="button" tabIndex={-1} className={styles.key} data-round={round} aria-label={PADS[button]} onPointerDown={(e: PointerEvent<HTMLButtonElement>) => { e.preventDefault(); e.currentTarget.setPointerCapture(e.pointerId); inHand.machine?.press(button, true); }} onPointerUp={letGo} onPointerCancel={letGo} onContextMenu={(e) => e.preventDefault()} /></At>;
}
function Play({ frames, tall, view, part }: Props) {
  const game = GAMES[view], on = part !== "words";
  const press = useCallback((e: KeyboardEvent) => {
    const key = e.key.toLowerCase(), button = KEYS[key];
    if ((!button && key !== "r") || e.metaKey || e.ctrlKey || e.altKey) return;
    if (key === " " && (e.target as Element).matches?.("button:focus-visible, a:focus-visible")) return; // for whoever gets around with the Tab key
    e.preventDefault(); e.stopImmediatePropagation();
    if (!button) { if (e.type === "keydown" && !e.repeat) inHand.machine?.restart(); } else if (e.type === "keydown") inHand.machine?.press(button); else inHand.machine?.release(button);
  }, []);
  useEffect(() => {
    if (!on) return;
    const all = () => (Object.keys(CAPS) as Button[]).forEach((b) => inHand.machine?.release(b)), events = new AbortController(), o = { capture: true, signal: events.signal };
    addEventListener("keydown", press, o); addEventListener("keyup", press, o); addEventListener("blur", all, o);
    // what was clicked lets go, so the space bar belongs to the game
    const free = () => { const el = document.activeElement; if (el instanceof HTMLElement && el !== document.body) el.blur(); };
    free(); addEventListener("click", (e) => { if (e.detail) free(); }, { signal: events.signal });
    return () => events.abort();
  }, [on, press]);
  // the cross is one painted piece; each arm is a button
  const x = frames.next.x, y = frames.back.y + frames.back.h / 2, half = 36, arm = frames.back.w - half + 4;
  const pads = (
    <>
      <Push button="left" frame={{ x: x - half - arm, y: y - half, w: arm, h: 2 * half }} /><Push button="right" frame={{ x: x + half, y: y - half, w: arm, h: 2 * half }} />
      <Push button="up" frame={{ x: x - half, y: y - half - arm, w: 2 * half, h: arm }} /><Push button="down" frame={{ x: x - half, y: y + half, w: 2 * half, h: arm }} />
      <Push button="a" round frame={frames.a} /><Push button="b" round frame={frames.b} />
    </>
  );
  const words = (
    <>
      <h2>{game.name}</h2>
      <p>{game.goal}</p>
      <dl className={styles.controls}>
        {[...game.keys, ...(game.keys.some(([b]) => b.includes("a")) ? [] : [[["a"], "Start"] as [Button[], string]])].map(([buttons, does]) => <div key={does}><dt>{does}</dt><dd>{buttons.map((b) => <kbd key={b}>{tall ? PADS[b] : CAPS[b]}</kbd>)}</dd></div>)}
        {!tall && <div><dt>Restart</dt><dd><kbd>R</kbd></dd></div>}
      </dl>
      <p className={styles.small}>{tall ? "Use the buttons on the Game Boy." : "Or press the buttons on the Game Boy. The arrow keys work too."}</p>
      <p className={styles.small}>Change the wallpaper for another game.</p>
    </>
  );
  if (tall) return part === "picture" ? pads : <Sheet>{words}</Sheet>;
  return <>{pads}<At frame={frames.card} className={styles.panel} hug><Glass radius={28} bezel={34} power={60} blur={5} clear={0.52} /><div className={styles.card}>{words}</div></At></>;
}

/* ---------- the postcard ---------- */
const Message = () => (<><h2>Have something to build?</h2><p>Tell me what it is and when you need it. I’ll put the coffee on.</p><p>Varad</p></>);
const Address = () => (
  <ul className={styles.address}>
    <li><a href={LINKS.linkedin} target="_blank" rel="noopener noreferrer"><Icon name="linkedin" />LinkedIn<Icon name="out" /></a></li>
    <li><a href={LINKS.x} target="_blank" rel="noopener noreferrer"><Icon name="x" />X<Icon name="out" /></a></li>
    <li><a href={LINKS.github} target="_blank" rel="noopener noreferrer"><Icon name="github" />GitHub<Icon name="out" /></a></li>
    <li><a href={LINKS.resume} target="_blank" rel="noopener noreferrer"><Icon name="file" />Resume<Icon name="out" /></a></li>
  </ul>
);
const Card = () => <div className={styles.postcard}><div><Message /></div><Address /></div>;
