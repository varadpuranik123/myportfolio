"use client";

import dynamic from "next/dynamic";
import { useEffect, useSyncExternalStore, type CSSProperties, type ReactNode } from "react";
import type { Rect } from "./engine";
import { ART } from "./fit";
import { LINKS, TITLES, type Item } from "./places";
import { PROJECTS } from "./projects";
import styles from "./world.module.css";

type Props = { item: Item; frames: Record<string, Rect>; tall: boolean; part?: "picture" | "words" };

/** Puts real content exactly onto a painted page, card or screen. */
function At({ frame, className = "", children }: { frame: Rect; className?: string; children: ReactNode }) {
  const style = { left: `${(frame.x / ART.w) * 100}%`, top: `${(frame.y / ART.h) * 100}%`, width: `${(frame.w / ART.w) * 100}%`, height: `${(frame.h / ART.h) * 100}%` } as CSSProperties;
  return <div className={`${styles.at} ${className}`} style={style} onPointerDown={(e) => e.stopPropagation()} onPointerUp={(e) => e.stopPropagation()}>{children}</div>;
}
/** On narrow screens the words leave the picture and sit below it on the same paper. */
const Sheet = ({ children }: { children: ReactNode }) => <div className={styles.sheet}>{children}</div>;

/* which project or toy is showing, shared by the picture and the words */
function counter() {
  let n = 0;
  const heard = new Set<() => void>();
  return { get: () => n, set: (v: number) => { n = v; heard.forEach((f) => f()); }, on: (f: () => void) => { heard.add(f); return () => { heard.delete(f); }; } };
}
const project = counter(), board = counter(), toy = counter();
const useCount = (c: ReturnType<typeof counter>) => useSyncExternalStore(c.on, c.get, () => 0);

export function CloseUp(props: Props) {
  switch (props.item) {
    case "work": return <Work {...props} />;
    case "about": return <About {...props} />;
    case "play": return <Play {...props} />;
    case "hello": return <Hello {...props} />;
  }
}

/* ---------- the laptop ---------- */
function Work({ frames, tall, part }: Props) {
  const at = useCount(project), n = useCount(board), p = PROJECTS[at], boards = p.screens, shown = n > 0 ? boards[n - 1] : null;
  const next = () => { board.set(0); project.set((at + 1) % PROJECTS.length); };
  const screen = (
    <At frame={frames.screen} className={styles.screen}>
      {/* eslint-disable-next-line @next/next/no-img-element -- already sized and compressed */}
      <img key={shown?.src ?? p.slug} src={shown?.src ?? `/work/${p.slug}.webp`} alt={`${p.name}: ${shown?.name ?? "overview"}`} data-board={!!shown && p.kind === "App"} />
    </At>
  );
  const words = (
    <>
      <h2 className={styles.quiet}>{TITLES.work}, {at + 1} of {PROJECTS.length}</h2>
      <h3>{p.name}</h3>
      <p>{p.line}</p>
      <dl>{p.facts.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
      <div className={styles.flip}>
        <button type="button" disabled={n === 0} onClick={() => board.set(n - 1)}>Previous screen</button>
        <button type="button" disabled={n === boards.length} onClick={() => board.set(n + 1)}>Next screen</button>
        <span aria-live="polite">{shown?.name ?? "Overview"}</span>
      </div>
      <div className={styles.links}>
        {p.link && <a href={p.link} target="_blank" rel="noopener noreferrer">See it live</a>}
        <button type="button" onClick={next}>Next piece</button>
      </div>
    </>
  );
  if (tall) return part === "picture" ? screen : <Sheet>{words}</Sheet>;
  return <>{screen}<At frame={frames.card} className={styles.card}>{words}</At></>;
}
/* ---------- the notebook ---------- */
function About({ frames, tall, part }: Props) {
  const photo = (
    <figure className={styles.photo}>
      {/* eslint-disable-next-line @next/next/no-img-element -- already sized and compressed */}
      <img src="/work/varad.webp" alt="A pixel portrait of Varad in a winter hat, with skis" />
      <figcaption>Varad Puranik</figcaption>
    </figure>
  );
  const words = (
    <>
      <h2>I like to finish what I design</h2>
      <p>I work in Figma and in code, so what gets approved is what goes live.</p>
      <h3>Where I’ve worked</h3>
      <p>Inddev, UI/UX design intern, November 2024 to September 2025. I designed their app for astrologers and looked after its design system.</p>
      <div className={styles.links}><a href={LINKS.resume} target="_blank" rel="noopener noreferrer">Read my resume</a></div>
    </>
  );
  if (tall) return part === "picture" ? <At frame={frames.left}>{photo}</At> : <Sheet>{words}</Sheet>;
  return <><At frame={frames.left} className={styles.page}>{photo}</At><At frame={frames.right} className={styles.page}>{words}</At></>;
}

/* ---------- the handheld ---------- */
const TOYS = [
  { name: "Cards that make room", line: "Touch the pile and the cards step aside.", Toy: dynamic(() => import("../components/DisplayComponents/TextRevealImage"), { ssr: false }), zoom: 0.92 },
  { name: "Posters", line: "Touch a poster to pull it out.", Toy: dynamic(() => import("../components/DisplayComponents/InteractiveCard"), { ssr: false }), zoom: 1.25 },
  { name: "A button with weight", line: "Touch it, then press it down.", Toy: dynamic(() => import("../components/DisplayComponents/InteractiveButton"), { ssr: false }), zoom: 1.2 },
  { name: "Status line", line: "Two lines sharing one small space.", Toy: dynamic(() => import("../components/DisplayComponents/TextAnimation"), { ssr: false }), zoom: 1.9 },
];
function Play({ frames, tall, part }: Props) {
  const at = useCount(toy), { name, line, Toy, zoom } = TOYS[at], turn = (by: number) => toy.set((at + by + TOYS.length) % TOYS.length);
  useEffect(() => {
    if (part === "words") return;
    const keys = (e: KeyboardEvent) => { if (e.key === "ArrowRight") toy.set((toy.get() + 1) % TOYS.length); if (e.key === "ArrowLeft") toy.set((toy.get() + TOYS.length - 1) % TOYS.length); };
    addEventListener("keydown", keys);
    return () => removeEventListener("keydown", keys);
  }, [part]);
  const console = (
    <>
      <At frame={frames.screen} className={styles.lcd}><div key={at} style={{ zoom: `calc(var(--s) / 1px * ${zoom * 0.8})` }}><Toy /></div></At>
      <At frame={frames.back}><button type="button" className={styles.key} aria-label="Previous experiment" onClick={() => turn(-1)} /></At>
      <At frame={frames.next}><button type="button" className={styles.key} aria-label="Next experiment" onClick={() => turn(1)} /></At>
      {!tall && <><At frame={frames.a}><button type="button" className={styles.key} data-round tabIndex={-1} aria-hidden onClick={() => turn(1)} /></At><At frame={frames.b}><button type="button" className={styles.key} data-round tabIndex={-1} aria-hidden onClick={() => turn(-1)} /></At></>}
    </>
  );
  const words = (
    <>
      <h2 className={styles.quiet}>{TITLES.play}, {at + 1} of {TOYS.length}</h2>
      <h3>{name}</h3>
      <p>{line}</p>
      <div className={styles.links}><button type="button" onClick={() => turn(1)}>Next one</button></div>
    </>
  );
  if (tall) return part === "picture" ? console : <Sheet>{words}</Sheet>;
  return <>{console}<At frame={frames.card} className={styles.card}>{words}</At></>;
}

/* ---------- the postcard ---------- */
function Hello({ frames, tall, part }: Props) {
  const message = (<><h2>Have something to build?</h2><p>Tell me what it is and when you need it. I’ll put the coffee on.</p><p>Varad</p></>);
  const address = (
    <ul className={styles.address}>
      <li><a href={LINKS.linkedin} target="_blank" rel="noopener noreferrer">LinkedIn</a></li>
      <li><a href={LINKS.x} target="_blank" rel="noopener noreferrer">X</a></li>
      <li><a href={LINKS.github} target="_blank" rel="noopener noreferrer">GitHub</a></li>
      <li><a href={LINKS.resume} target="_blank" rel="noopener noreferrer">Resume</a></li>
    </ul>
  );
  if (tall) return part === "picture" ? null : <Sheet>{message}{address}</Sheet>;
  return <><At frame={frames.card} className={styles.lying}>{null}</At><At frame={frames.message} className={styles.page}>{message}</At><At frame={frames.address}>{address}</At></>;
}
