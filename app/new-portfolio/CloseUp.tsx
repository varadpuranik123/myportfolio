"use client";

import dynamic from "next/dynamic";
import { memo, useCallback, useEffect, useSyncExternalStore, type CSSProperties, type ReactNode } from "react";
import type { Rect } from "./engine";
import { ART } from "./fit";
import { Icon, type IconName } from "./Icon";
import { LINKS, TITLES, type Item } from "./places";
import { PROJECTS, type Project } from "./projects";
import styles from "./world.module.css";

type Props = { frames: Record<string, Rect>; tall: boolean; part?: "picture" | "words" };

/** Puts real content exactly onto a painted page, card or screen. */
function At({ frame, className = "", hug = false, children }: { frame: Rect; className?: string; /** Only as tall as what it holds. */ hug?: boolean; children: ReactNode }) {
  const style = { left: `${(frame.x / ART.w) * 100}%`, top: `${(frame.y / ART.h) * 100}%`, width: `${(frame.w / ART.w) * 100}%`, [hug ? "maxHeight" : "height"]: `${(frame.h / ART.h) * 100}%` } as CSSProperties;
  return <div className={`${styles.at} ${className}`} style={style} onPointerDown={(e) => e.stopPropagation()} onPointerUp={(e) => e.stopPropagation()}>{children}</div>;
}
/** On narrow screens the words leave the picture and sit below it on the same paper. */
const Sheet = ({ children }: { children: ReactNode }) => <div className={styles.sheet}>{children}</div>;

/* which project or toy is showing, shared by the picture and the words */
function counter(start = 0) {
  let n = start;
  const heard = new Set<() => void>();
  return { get: () => n, set: (v: number) => { n = v; heard.forEach((f) => f()); }, on: (f: () => void) => { heard.add(f); return () => { heard.delete(f); }; } };
}
const LIST = -1; // no project open yet: the laptop shows them all
const project = counter(LIST), board = counter(), toy = counter(), pointed = counter();
const useCount = (c: ReturnType<typeof counter>) => useSyncExternalStore(c.on, c.get, c.get);
/** Real keys, while something is in your hands. A key that is dealt with goes no further. */
function useKeys(on: boolean, keys: (key: string) => boolean) {
  useEffect(() => {
    if (!on) return;
    const press = (e: KeyboardEvent) => { if (!e.metaKey && !e.ctrlKey && !e.altKey && keys(e.key)) { e.preventDefault(); e.stopImmediatePropagation(); } };
    addEventListener("keydown", press, { capture: true });
    return () => removeEventListener("keydown", press, { capture: true });
  }, [on, keys]);
}
/** Back and forward through a few things, with where you are in between. */
function Stepper({ label, name, at, of, onBack, onNext, what }: { label: string; name: string; at: number; of: number; onBack: () => void; onNext: () => void; what: string }) {
  return (
    <div className={styles.stepper} role="group" aria-label={label}>
      <button type="button" disabled={at === 0} onClick={onBack} aria-label={`Previous ${what}`}><Icon name="left" /></button>
      <p aria-live="polite"><strong>{name}</strong><span>{at + 1} of {of}</span></p>
      <button type="button" disabled={at === of - 1} onClick={onNext} aria-label={`Next ${what}`}><Icon name="right" /></button>
    </div>
  );
}
const Key = ({ frame, label, onPress, round }: { frame: Rect; label: string; onPress: () => void; round?: boolean }) => <At frame={frame}><button type="button" className={styles.key} data-round={round} aria-label={label} title={label} onClick={onPress} /></At>;

/** What is really on each thing. It is there from the start, lying on the table, and comes up with it. */
export const Surface = memo(function Surface({ item }: { item: Item }) {
  switch (item) {
    case "work": return <Desk />;
    case "about": return <Pages />;
    case "play": return <Lcd />;
    case "hello": return <Card />;
  }
});
/** What joins it once it is in your hands. */
export function Beside({ item, ...props }: Props & { item: Item }) {
  switch (item) {
    case "work": return <Work {...props} />;
    case "play": return <Play {...props} />;
    case "about": return props.part === "words" ? <Sheet><AboutWords /></Sheet> : null;
    case "hello": return props.part === "words" ? <Sheet><Message /><Address /></Sheet> : null;
  }
}

/* ---------- the laptop ---------- */
const KIND: Record<string, IconName> = { App: "app", Website: "site" };
const FACT: Record<string, IconName> = { "My part": "pen", "Made with": "tool", Where: "pin", For: "person" };
const open = (i: number) => { board.set(0); pointed.set(i); project.set(i); };
const closeProject = () => { board.set(0); project.set(LIST); };

const point = (by: number) => pointed.set((pointed.get() + by + PROJECTS.length) % PROJECTS.length);

/** The laptop's screen: every project at a glance, or one of them. */
function Desk() {
  const at = useCount(project), here = useCount(pointed), n = useCount(board);
  if (at !== LIST) {
    const p = PROJECTS[at], shown = n > 0 ? p.screens[n - 1] : null;
    return (
      <div className={styles.screen}>
        {/* eslint-disable-next-line @next/next/no-img-element -- already sized and compressed */}
        <img key={shown?.src ?? p.slug} src={shown?.src ?? `/work/${p.slug}.webp`} alt={`${p.name}: ${shown?.name ?? "overview"}`} data-board={!!shown && p.kind === "App"} />
      </div>
    );
  }
  return (
    <div className={styles.desk}>
      <p><Icon name="laptop" /> {TITLES.work}</p>
      <ul>
        {PROJECTS.map((p, i) => (
          <li key={p.slug}>
            <button type="button" tabIndex={-1} aria-hidden data-here={i === here} onPointerEnter={() => pointed.set(i)} onClick={() => open(i)}>
              {/* eslint-disable-next-line @next/next/no-img-element -- already sized and compressed */}
              <img src={`/work/${p.slug}.webp`} alt="" />
              <span><Icon name={KIND[p.kind]} />{p.name}</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
function Work(props: Props) {
  const at = useCount(project);
  return at === LIST ? <AllWork {...props} /> : <OneWork p={PROJECTS[at]} at={at} {...props} />;
}
/** First, the list. */
function AllWork({ frames, tall, part }: Props) {
  const here = useCount(pointed);
  const keys = useCallback((key: string) => {
    if (key === "ArrowRight" || key === "ArrowDown") point(1); else if (key === "ArrowLeft" || key === "ArrowUp") point(-1); else return false;
    return true;
  }, []);
  useKeys(part !== "words", keys);
  const board = (
    <>
      <Key frame={frames.left} label="Previous project" onPress={() => point(-1)} />
      <Key frame={frames.right} label="Next project" onPress={() => point(1)} />
      <Key frame={frames.enter} label="Open this project" onPress={() => open(here)} />
    </>
  );
  const words = (
    <>
      <h2>{TITLES.work}</h2>
      <p>Pick a project to see its screens.</p>
      <ul className={styles.list}>
        {PROJECTS.map((p, i) => <li key={p.slug}><button type="button" data-here={i === here} onPointerEnter={() => pointed.set(i)} onFocus={() => pointed.set(i)} onClick={() => open(i)}><Icon name={KIND[p.kind]} /><span><strong>{p.name}</strong>{p.kind}, {p.screens.length} screens</span><Icon name="right" /></button></li>)}
      </ul>
    </>
  );
  if (tall) return part === "picture" ? board : <Sheet>{words}</Sheet>;
  return <>{board}<At frame={frames.card} className={styles.card} hug>{words}</At></>;
}
/** Then one of them, screen by screen. */
function OneWork({ p, at, frames, tall, part }: Props & { p: Project; at: number }) {
  const n = useCount(board), boards = p.screens, shown = n > 0 ? boards[n - 1] : null, next = (at + 1) % PROJECTS.length;
  const step = useCallback((by: number) => board.set(Math.min(boards.length, Math.max(0, board.get() + by))), [boards.length]);
  const keys = useCallback((key: string) => {
    if (key === "ArrowRight") step(1); else if (key === "ArrowLeft") step(-1); else if (key === "Escape") closeProject(); else return false;
    return true;
  }, [step]);
  useKeys(part !== "words", keys);
  useEffect(() => { for (const b of [boards[n], boards[n + 1]]) if (b) new Image().src = b.src; }, [boards, n]); // the next ones, ready in time
  const press = (
    <>
      <Key frame={frames.left} label="Previous screen" onPress={() => step(-1)} />
      <Key frame={frames.right} label="Next screen" onPress={() => step(1)} />
      <Key frame={frames.esc} label="Back to all projects" onPress={closeProject} />
    </>
  );
  const words = (
    <>
      <button type="button" className={styles.up} onClick={closeProject}><Icon name="back" />All projects</button>
      <h2>{p.name}</h2>
      <p>{p.line}</p>
      <dl>{p.facts.map(([k, v]) => <div key={k}><dt><Icon name={FACT[k]} />{k}</dt><dd>{v}</dd></div>)}</dl>
      <Stepper label="Screens" what="screen" name={shown?.name ?? "Overview"} at={n} of={boards.length + 1} onBack={() => step(-1)} onNext={() => step(1)} />
      {p.link && <a className={styles.main} href={p.link} target="_blank" rel="noopener noreferrer">See it live<Icon name="out" /></a>}
      <button type="button" className={styles.after} onClick={() => open(next)}><span>Next project<strong>{PROJECTS[next].name}</strong></span><Icon name="right" /></button>
    </>
  );
  if (tall) return part === "picture" ? press : <Sheet>{words}</Sheet>;
  return <>{press}<At frame={frames.card} className={styles.card} hug>{words}</At></>;
}
/* ---------- the notebook ---------- */
const AboutWords = () => (
  <>
    <h2>I like to finish what I design</h2>
    <p>I work in Figma and in code, so what gets approved is what goes live.</p>
    <h3><Icon name="pin" />Where I’ve worked</h3>
    <p>Inddev, UI/UX design intern, November 2024 to September 2025. I designed their app for astrologers and looked after its design system.</p>
    <a className={styles.main} href={LINKS.resume} target="_blank" rel="noopener noreferrer"><Icon name="file" />Read my resume<Icon name="out" /></a>
  </>
);
const Pages = () => (
  <div className={styles.pages}>
    <figure className={styles.photo}>
      {/* eslint-disable-next-line @next/next/no-img-element -- already sized and compressed */}
      <img src="/work/varad.webp" alt="A pixel portrait of Varad in a winter hat, with skis" />
      <figcaption>Varad Puranik</figcaption>
    </figure>
    <div><AboutWords /></div>
  </div>
);

/* ---------- the handheld ---------- */
const TOYS = [
  { name: "Cards that make room", line: "Touch the pile and the cards step aside.", Toy: dynamic(() => import("../components/DisplayComponents/TextRevealImage"), { ssr: false }), zoom: 1.02 },
  { name: "Posters", line: "Touch a poster to pull it out.", Toy: dynamic(() => import("../components/DisplayComponents/InteractiveCard"), { ssr: false }), zoom: 1.4 },
  { name: "A button with weight", line: "Touch it, then press it down.", Toy: dynamic(() => import("../components/DisplayComponents/InteractiveButton"), { ssr: false }), zoom: 1.4 },
  { name: "Status line", line: "Two lines sharing one small space.", Toy: dynamic(() => import("../components/DisplayComponents/TextAnimation"), { ssr: false }), zoom: 2.2 },
];
const turn = (by: number) => toy.set((toy.get() + by + TOYS.length) % TOYS.length);
function Lcd() {
  const at = useCount(toy), { Toy, zoom } = TOYS[at];
  return <div className={styles.lcd}><div key={at} style={{ zoom: `calc(var(--s) / 1px * ${zoom * 0.8})` }}><Toy /></div></div>;
}
function Play({ frames, tall, part }: Props) {
  const at = useCount(toy);
  const keys = useCallback((key: string) => { if (key === "ArrowRight" || key === "ArrowDown") turn(1); else if (key === "ArrowLeft" || key === "ArrowUp") turn(-1); else return false; return true; }, []);
  useKeys(part !== "words", keys);
  const console = (
    <>
      <Key frame={frames.back} label="Previous experiment" onPress={() => turn(-1)} />
      <Key frame={frames.next} label="Next experiment" onPress={() => turn(1)} />
      {!tall && <><Key round frame={frames.a} label="Next experiment" onPress={() => turn(1)} /><Key round frame={frames.b} label="Previous experiment" onPress={() => turn(-1)} /></>}
    </>
  );
  const words = (
    <>
      <h2>{TITLES.play}</h2>
      <p>Small things I made to see how they feel. Try them on the screen.</p>
      <ul className={styles.list}>
        {TOYS.map((t, i) => <li key={t.name}><button type="button" aria-pressed={i === at} data-here={i === at} onClick={() => toy.set(i)}><Icon name={i === at ? "game" : "spark"} /><span><strong>{t.name}</strong>{t.line}</span></button></li>)}
      </ul>
    </>
  );
  if (tall) return part === "picture" ? console : <Sheet>{words}</Sheet>;
  return <>{console}<At frame={frames.card} className={styles.card} hug>{words}</At></>;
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
