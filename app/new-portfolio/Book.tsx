import { useCallback, useEffect, useRef, useState, type PointerEvent, type WheelEvent } from "react";
import { flushSync } from "react-dom";
import { Icon } from "./Icon";
import { COMPANIES, LINKS, WORKED_ON } from "./places";
import styles from "./world.module.css";

/** The two of them share one mark: a stack of cards with a Y on the first. */
const Mark = () => (
  <svg viewBox="-1 -1 47 47" className={styles.mark} fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden>
    <path d="M5.4 35.6H2.7A2 2 0 0 1 .7 33.6V2.7a2 2 0 0 1 2-2h29.4a2 2 0 0 1 2 2v2.7M10.4 40.4H8.1a2 2 0 0 1-2-2V7.4a2 2 0 0 1 2-2h29.4a2 2 0 0 1 2 2v2.2" /><rect x="11" y="10" width="33.5" height="35" rx="2.1" />
    <path stroke="none" fill="currentColor" d="M26.456 36.186V30.438H25.706L21 21.608H22.895L27.331 30.105L31.642 21.608H33.621L28.893 30.438H28.164V36.186Z" />
  </svg>
);
export const Resume = () => <a className={styles.main} href={LINKS.resume} target="_blank" rel="noopener noreferrer"><Icon name="file" />Read my resume<Icon name="out" /></a>;
export const AboutWords = () => (
  <>
    <h2>I like to finish what I design</h2>
    <p>I work in Figma and in code, so what gets approved is what goes live.</p>
    <h3><Icon name="pin" />Where I work now</h3>
    <ul className={styles.companies}>{COMPANIES.map((c) => <li key={c.name}><a href={c.link} target="_blank" rel="noopener noreferrer"><Mark />{c.name}</a></li>)}</ul>
  </>
);
/** Everything he works on, along one line. No months: the order is how much of him it takes. */
export const Timeline = ({ from = 0, to = WORKED_ON.length }: { from?: number; to?: number }) => (
  <ol className={styles.timeline} start={from + 1}>
    {WORKED_ON.slice(from, to).map((w) => (
      <li key={w.name}>
        <i><Icon name={w.icon} /></i><h3>{w.name}</h3><p>{w.line}</p>
        <a href={w.link} target="_blank" rel="noopener noreferrer" aria-label={`Visit ${w.name}`} draggable={false}>
          {/* eslint-disable-next-line @next/next/no-img-element -- already sized and compressed */}
          <img src={w.shot} alt="" draggable={false} />
        </a>
      </li>
    ))}
  </ol>
);

/* ---------- what is on the pages ---------- */
type Go = (to: number) => void;
const Portrait = () => (
  <div className={styles.portrait}>
    <figure className={styles.photo}>
      {/* eslint-disable-next-line @next/next/no-img-element -- already sized and compressed */}
      <img src="/work/varad.webp" alt="A pixel portrait of Varad in a winter hat, with skis" draggable={false} />
      <figcaption>Varad Puranik</figcaption>
    </figure>
    <Resume />
  </div>
);
const Story = ({ go }: { go: Go }) => <><AboutWords /><button type="button" className={styles.main} onClick={() => go(WORKS)}><Icon name="laptop" />What I work on<Icon name="right" /></button></>;
const Works = ({ go }: { go: Go }) => <><button type="button" className={styles.turn} onClick={() => go(HOME)}><Icon name="left" />About me</button><h2>What I work on</h2><Timeline to={1} /></>;
/** They follow whoever is looking. */
function Eyes() {
  const eyes = useRef<SVGSVGElement>(null);
  useEffect(() => {
    const look = (e: globalThis.PointerEvent) => {
      const r = eyes.current?.getBoundingClientRect();
      if (!r?.width) return;
      const x = e.clientX - r.left - r.width / 2, y = e.clientY - r.top - r.height / 2, far = Math.max(1, Math.hypot(x, y)), pull = Math.min(1, far / (r.width * 0.7));
      eyes.current!.style.setProperty("--x", `${Math.round((x / far) * 2 * pull)}px`); eyes.current!.style.setProperty("--y", `${Math.round((y / far) * 3 * pull)}px`);
    };
    addEventListener("pointermove", look);
    return () => removeEventListener("pointermove", look);
  }, []);
  const eye = (x: number) => <g transform={`translate(${x} 0)`}><path fill="#17244f" d="M4 0h8v1h2v1h1v2h1v8h-1v2h-1v1h-2v1h-8v-1h-2v-1h-1v-2h-1v-8h1v-2h1v-1h2z" /><path fill="#fff" d="M4 1h8v1h2v2h1v8h-1v2h-2v1h-8v-1h-2v-2h-1v-8h1v-2h2z" /><g className={styles.pupil}><path fill="#17244f" d="M6 5h4v1h1v4h-1v1h-4v-1h-1v-4h1z" /><path fill="#fff" d="M6 6h2v2h-2z" /></g></g>;
  return <svg ref={eyes} className={styles.eyes} viewBox="0 -4 40 21" shapeRendering="crispEdges" aria-hidden><g className={styles.blink}>{eye(0)}{eye(24)}</g><path fill="#17244f" d="M2-3h11v2h-11zM27-4h11v2h-11z" /></svg>;
}
const Caught = () => <div className={styles.caught}><Eyes /><h2>Oh. Hello.</h2></div>;
const Awkward = ({ go }: { go: Go }) => (
  <>
    <h2>Well, this is awkward</h2>
    <p>This is the back of my photo. There is nothing here. There was never going to be anything here.</p>
    <p>But I knew you would check. Everybody turns the page forward. You looked behind me.</p>
    <p>I won’t tell anyone if you don’t.</p>
    <button type="button" className={styles.main} onClick={() => go(HOME)}>Act like nothing happened<Icon name="right" /></button>
  </>
);

/* ---------- the book ---------- */
/** Closed, the pages behind the photo, the photo, and the work. */
const CLOSED = 0, SECRET = 1, HOME = 2, WORKS = 3;
const Left = ({ at, go }: { at: number; go: Go }) => (at === SECRET ? <Caught /> : at === HOME ? <Portrait /> : at === WORKS ? <Works go={go} /> : null);
const Right = ({ at, go }: { at: number; go: Go }) => (at === SECRET ? <Awkward go={go} /> : at === HOME ? <Story go={go} /> : at === WORKS ? <Timeline from={1} /> : null);
// eslint-disable-next-line @next/next/no-img-element -- already sized and compressed
const Cover = () => <img src="/work/cover.webp" alt="" draggable={false} />;

/** What the book is painted on: it swaps the closed book for the open one, and lends its sheet. */
export type Desk = { /** Puts it back on the table. */ leave: () => void; open: () => Promise<void>; shut: () => void; sheet: () => HTMLCanvasElement | null };
let shut: (() => Promise<void>) | null = null;
/** Closes the book in your hands, if it is open, before it goes back to the table. */
export const shutBook = () => shut?.() ?? Promise.resolve();

/** It lies there closed. Open, any page can be turned with a press or a swipe, also the wrong way. */
export function Book({ live, bench }: { live: boolean; bench: Desk }) {
  const [at, setAt] = useState(CLOSED), [turn, setTurn] = useState<{ from: number; to: number } | null>(null);
  const leaving = useRef(false), leaf = useRef<HTMLDivElement>(null), book = useRef<HTMLDivElement>(null), spread = useRef<HTMLDivElement>(null);
  const now = useRef({ at: CLOSED, turn: null as { from: number; to: number } | null, p: 0, raf: 0 }), grip = useRef<{ x: number; far: number; quick: number; time: number; began: boolean } | null>(null);
  /** p: how far the turn has come. A page turned forwards goes from the right to the left. */
  const bend = useCallback((p: number) => {
    const n = now.current, t = n.turn;
    n.p = p;
    if (!t) return;
    const over = t.to > t.from ? p : 1 - p, l = leaf.current;
    if (l) { l.style.transform = `perspective(calc(var(--s) * 2600)) rotateY(${-180 * over}deg)`; l.style.setProperty("--shade", String(Math.sin(over * Math.PI))); }
    // closed, it is held in the middle; it moves over to make room for its left half
    if (t.from === CLOSED || t.to === CLOSED) { const sheet = bench.sheet(), shift = `calc(var(--s) * ${(-248.5 * (1 - over)).toFixed(2)})`; if (sheet) { sheet.style.translate = shift; sheet.style.clipPath = "inset(0 0 0 50%)"; } if (spread.current) spread.current.style.translate = shift; }
  }, [bench]);
  const land = useCallback((where: number) => {
    const n = now.current, sheet = bench.sheet();
    n.turn = null; n.at = where; n.p = 0;
    if (sheet) { sheet.style.translate = ""; sheet.style.clipPath = ""; }
    if (spread.current) spread.current.style.translate = "";
    if (where === CLOSED) bench.shut();
    flushSync(() => { setTurn(null); setAt(where); });
    // whoever closes it is done with it
    if (where === CLOSED && !leaving.current) bench.leave();
  }, [bench]);
  const begin = useCallback(async (to: number) => {
    const n = now.current;
    cancelAnimationFrame(n.raf);
    if (n.at === CLOSED) await bench.open();
    n.turn = { from: n.at, to };
    flushSync(() => setTurn(n.turn));
    bend(0);
    if (n.at !== CLOSED && to !== CLOSED) return;
    // the inside of the cover is the colour the light gives it now
    const sheet = bench.sheet(), c = sheet?.getContext("2d");
    if (sheet && c && n.at !== CLOSED) { const [r, g, b, a] = c.getImageData(sheet.width * 0.812, sheet.height * 0.2, 1, 1).data; if (a) book.current?.style.setProperty("--board", `rgb(${r} ${g} ${b})`); }
  }, [bench, bend]);
  const settle = useCallback((goal: 0 | 1, quick = false) => new Promise<void>((done) => {
    const n = now.current, from = n.p, t = n.turn;
    if (!t) { done(); return; }
    const big = t.from === CLOSED || t.to === CLOSED, long = matchMedia("(prefers-reduced-motion: reduce)").matches ? 1 : (quick ? 420 : big ? 1050 : 820) * (0.35 + 0.65 * Math.abs(goal - from)), t0 = performance.now(), whole = from === 0 || from === 1;
    const step = (time: number) => {
      const u = Math.min(1, Math.max(0, (time - t0) / long));
      bend(from + (goal - from) * (whole ? (big ? 0.5 - 0.5 * Math.cos(Math.PI * u ** 0.86) : u < 0.5 ? 4 * u ** 3 : 1 - (2 - 2 * u) ** 3 / 2) : 1 - (1 - u) ** 3));
      if (u < 1) n.raf = requestAnimationFrame(step); else { land(goal ? t.to : t.from); done(); }
    };
    n.raf = requestAnimationFrame(step);
  }), [bend, land]);
  const go = useCallback((to: number) => { const n = now.current; if (n.turn || n.at === to) return; void begin(to).then(() => settle(1)); }, [begin, settle]);
  useEffect(() => { const n = now.current; return () => cancelAnimationFrame(n.raf); }, []);
  useEffect(() => {
    if (!live) return;
    // it opens on its way up, nobody has to ask for it
    leaving.current = false;
    if (now.current.at === CLOSED) go(HOME);
    shut = async () => { leaving.current = true; const n = now.current; if (n.turn) { cancelAnimationFrame(n.raf); land(n.p > 0.5 ? n.turn.to : n.turn.from); } if (n.at !== CLOSED) { await begin(CLOSED); await settle(1, true); } };
    const key = (e: KeyboardEvent) => { const n = now.current; if (e.key === "ArrowRight") go(n.at === CLOSED ? HOME : Math.min(WORKS, n.at + 1)); else if (e.key === "ArrowLeft") go(Math.max(CLOSED, n.at - 1)); };
    addEventListener("keydown", key);
    return () => { removeEventListener("keydown", key); };
  }, [live, go, begin, settle, land]);

  const down = (e: PointerEvent) => { if (!now.current.turn) grip.current = { x: e.clientX, far: 0, quick: 0, time: e.timeStamp, began: false }; };
  const move = (e: PointerEvent) => {
    const g = grip.current, n = now.current;
    if (!g || !(e.buttons & 1)) return;
    const far = e.clientX - g.x;
    if (!g.began) {
      if (Math.abs(far) < 8) return;
      const to = n.at === CLOSED ? (far < 0 ? HOME : -1) : n.at + (far < 0 ? 1 : -1);
      if (to < CLOSED || to > WORKS) return;
      g.began = true;
      e.currentTarget.setPointerCapture(e.pointerId);
      getSelection()?.removeAllRanges();
      void begin(to).then(() => { if (!grip.current) void settle(1); });
      return;
    }
    if (!n.turn) return;
    g.quick = 0.6 * g.quick + (0.4 * (far - g.far)) / Math.max(1, e.timeStamp - g.time); g.time = e.timeStamp; g.far = far;
    const way = n.turn.to > n.turn.from ? -1 : 1;
    bend(Math.min(1, Math.max(0, (far * way) / (book.current!.getBoundingClientRect().width * 1.35))));
  };
  const up = () => { const g = grip.current, n = now.current; grip.current = null; if (!g?.began || !n.turn) return; const way = n.turn.to > n.turn.from ? -1 : 1; void settle(n.p + g.quick * way * 0.5 > 0.42 ? 1 : 0); };
  const wheel = (e: WheelEvent) => { const n = now.current; if (n.turn || Math.abs(e.deltaX) < 24 || Math.abs(e.deltaX) < Math.abs(e.deltaY)) return; go(e.deltaX > 0 ? (n.at === CLOSED ? HOME : Math.min(WORKS, n.at + 1)) : Math.max(CLOSED, n.at - 1)); };

  // the pages that lie still, and the two sides of the one that is turning
  const low = turn ? Math.min(turn.from, turn.to) : at, high = turn ? Math.max(turn.from, turn.to) : at, cover = low === CLOSED;
  return (
    <div ref={book} className={styles.book} data-closed={at === CLOSED && !turn} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onWheel={wheel}>
      {at === CLOSED && !turn && <button type="button" className={styles.cover} aria-label="Open the book" onClick={() => go(HOME)}><Cover /></button>}
      {(at !== CLOSED || turn) && (
        <div ref={spread} className={styles.spread}>
          <section className={styles.left} inert={!!turn}><Left at={low} go={go} /></section>
          <section className={styles.right} inert={!!turn}><Right at={high} go={go} /></section>
          {turn && (
            <div ref={leaf} className={`${styles.leaf} ${cover ? styles.board : ""}`} inert>
              <section>{cover ? <Cover /> : <div><Right at={low} go={go} /></div>}</section>
              <section><div><Left at={high} go={go} /></div></section>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
