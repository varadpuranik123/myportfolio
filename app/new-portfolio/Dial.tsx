import { useCallback, useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { Glass, arcPath, type Arc } from "./Glass";
import { Icon, type IconName } from "./Icon";
import styles from "./world.module.css";

export type Stop = { id: string; name: string; icon: IconName };
const TURN = Math.PI * 2;

/** The piece of a ring that hugs the top right quarter of a round dial, and how its stops are spread over it. */
const ARC: Arc = { inner: 85, outer: 131, gap: 3, corner: 12 }, WIDE = 2 * ARC.outer, FROM = -75.5 * (Math.PI / 180), TO = -14.5 * (Math.PI / 180);

type Props = { label: string; stops: Stop[]; value: string; /** Under the name. */ note?: string; /** Only a quarter of a ring, that goes around another dial. */ quarter?: boolean; /** Nothing to pick here now; it stays where it is, but goes quiet. */ off?: boolean; /** Slid past, or pointed at: it may be picked soon. */ onNear?: (id: string) => void; onPick: (id: string) => void };
/** A few things around a ring, the name of the one that is picked in the middle, and a bead of glass that slides from one to the next. */
export function Dial({ label, stops, value, note, quarter = false, off = false, onNear, onPick }: Props) {
  const N = stops.length, at = Math.max(0, stops.findIndex((s) => s.id === value)), [here, setHere] = useState(at), [held, setHeld] = useState(false);
  const ring = useRef<HTMLDivElement>(null), bead = useRef<HTMLDivElement>(null), raf = useRef(0), place = useRef({ now: at, speed: 0, goal: at }), grip = useRef<{ from: number; at: number; far: number } | null>(null);
  /** From one stop to the next, and where each one sits; a full ring starts at the top. */
  const gap = quarter ? (TO - FROM) / (N - 1) : TURN / N, first = quarter ? FROM : -TURN / 4;
  const spot = useCallback((i: number) => first + i * gap, [first, gap]);
  /** A full ring goes round and round, a quarter has two ends. */
  const wrap = useCallback((i: number) => (quarter ? Math.min(N - 1, Math.max(0, Math.round(i))) : ((Math.round(i) % N) + N) % N), [N, quarter]);
  /** Slides like a drop: it stretches along the way when it is quick, and settles softly. */
  const run = useCallback(() => {
    cancelAnimationFrame(raf.current);
    let last = 0;
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const step = (t: number) => {
      const p = place.current, dt = Math.min(0.032, last ? (t - last) / 1000 : 0.016), b = bead.current;
      last = t;
      if (calm) { p.now = p.goal; p.speed = 0; } else for (let i = 0; i < 2; i++) { p.speed += ((p.goal - p.now) * 260 - p.speed * 25) * (dt / 2); p.now += p.speed * (dt / 2); }
      const done = Math.abs(p.goal - p.now) < 0.001 && Math.abs(p.speed) < 0.01, a = spot(done ? p.goal : p.now), quick = Math.min(0.24, Math.abs(p.speed) * 0.03);
      if (done) { p.now = p.goal; p.speed = 0; }
      if (b) { b.style.translate = `calc(var(--reach) * ${Math.cos(a)}) calc(var(--reach) * ${Math.sin(a)})`; b.style.transform = quick > 0.004 ? `rotate(${a + Math.PI / 2}rad) scale(${1 + quick}, ${1 - quick * 0.6}) rotate(${-a - Math.PI / 2}rad)` : ""; }
      if (!done) raf.current = requestAnimationFrame(step);
    };
    raf.current = requestAnimationFrame(step);
  }, [spot]);
  useEffect(() => { run(); return () => cancelAnimationFrame(raf.current); }, [run]);
  const slide = useCallback((goal: number) => { place.current.goal = goal; setHere(wrap(goal)); run(); }, [run, wrap]);
  /** The short way round. */
  const reach = useCallback((i: number) => { const g = place.current.goal; if (quarter) return i; return Math.round(g + (((i - g + N * 1.5) % N) + N) % N - N / 2); }, [N, quarter]);
  // something else may have changed it
  useEffect(() => { if (!grip.current && wrap(place.current.goal) !== at) slide(reach(at)); }, [at, slide, reach, wrap]);
  const ends = (goal: number) => (quarter ? Math.min(N - 1, Math.max(0, goal)) : goal);
  const pick = (goal: number) => { goal = ends(goal); slide(goal); onPick(stops[wrap(goal)].id); };

  const angle = (e: PointerEvent) => { const r = ring.current!.getBoundingClientRect(); return Math.atan2(e.clientY - r.top - r.height / 2, e.clientX - r.left - r.width / 2); };
  const down = (e: PointerEvent) => { e.stopPropagation(); if (e.button === 0 && !off) grip.current = { from: place.current.goal, at: angle(e), far: 0 }; };
  const move = (e: PointerEvent) => {
    const g = grip.current;
    if (!g || !(e.buttons & 1)) return;
    const a = angle(e), by = ((((a - g.at + TURN * 1.5) % TURN) + TURN) % TURN - TURN / 2) / gap;
    g.at = a; g.far += by;
    if (!held) { if (Math.abs(g.far) < 0.1) return; e.currentTarget.setPointerCapture(e.pointerId); setHeld(true); }
    const goal = ends(g.from + g.far);
    if (wrap(goal) !== here) onNear?.(stops[wrap(goal)].id);
    slide(goal);
  };
  const up = () => { const moved = held; grip.current = null; if (!moved) return; setHeld(false); pick(Math.round(place.current.goal)); };
  const keys = (e: KeyboardEvent) => {
    const by = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (!by || off) return;
    e.preventDefault(); e.stopPropagation(); pick(Math.round(place.current.goal) + by);
    ring.current!.querySelectorAll<HTMLElement>(":scope > [role=radio]")[wrap(place.current.goal)]?.focus();
  };
  return (
    <div ref={ring} className={`${styles.ring} ${quarter ? styles.quarter : ""}`} data-held={held} data-off={off} role="radiogroup" aria-label={label} aria-disabled={off} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onKeyDown={keys}>
      {quarter ? (
        <>
          <Glass arc={ARC} bezel={16} power={28} blur={1.6} />
          <svg className={styles.rim} viewBox={`0 0 ${WIDE} ${WIDE}`} aria-hidden>
            <defs><linearGradient id="rim" x1="0.45" y1="0" x2="1" y2="0.6"><stop offset="0" stopColor="#fff" stopOpacity="0.9" /><stop offset="0.35" stopColor="#fff" stopOpacity="0.22" /><stop offset="0.7" stopColor="#fff" stopOpacity="0.2" /><stop offset="1" stopColor="#fff" stopOpacity="0.7" /></linearGradient></defs>
            <path d={arcPath({ inner: ARC.inner + 0.5, outer: ARC.outer - 0.5, gap: ARC.gap + 0.5, corner: ARC.corner - 0.5 }, WIDE / 2)} fill="transparent" stroke="url(#rim)" />
          </svg>
        </>
      ) : <Glass bezel={26} power={44} blur={1.6} />}
      <div ref={bead} className={styles.bead} aria-hidden />
      {stops.map((s, i) => (
        <button key={s.id} type="button" role="radio" disabled={off} aria-checked={i === here} tabIndex={i === here ? 0 : -1} aria-label={s.name} title={off ? undefined : s.name} className={styles.stop} style={{ translate: `calc(var(--reach) * ${Math.cos(spot(i)).toFixed(4)}) calc(var(--reach) * ${Math.sin(spot(i)).toFixed(4)})` }} onPointerEnter={() => onNear?.(s.id)} onClick={() => pick(reach(i))}>
          <Icon name={s.icon} size={2} />
        </button>
      ))}
      {!quarter && <p><strong key={here}>{stops[here].name}</strong>{note && <span key={note}>{note}</span>}</p>}
    </div>
  );
}
