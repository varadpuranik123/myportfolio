"use client";

import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import { createAmbience, type Ambience } from "./ambience";
import { skyAt } from "./clock";
import { createScenery, type Scenery, type Target } from "./engine";
import { Piece } from "./Piece";
import { PROJECTS } from "./projects";
import styles from "./world.module.css";

type Place = "world" | "hall";

const CLOCK_MS = 20_000;
/** The two pictures, in their own pixels. */
const LAND = { w: 768, h: 432, focus: 0.6 };
const BAY = { w: 420, h: 860, window: { x: 40, y: 330, w: 340, h: 212 } };
/** Empty windows either side, so the hall carries on past the first and last piece. */
const SPARE = 2;
const BAYS = PROJECTS.length + SPARE * 2;
const GREETING = ["You’re up early.", "Good light for work.", "The castle lights are coming on.", "Still up? So is the castle."];

const wait = (ms: number) => new Promise<void>((done) => setTimeout(done, ms));
const pathOf = (place: Place, slug?: string) => (place === "world" ? location.pathname : slug ? `#work-${slug}` : "#work");
function readPath(): { place: Place; slug: string | null } {
  const [, slug] = /^#work(?:-(\w+))?$/.exec(location.hash) ?? [];
  return { place: location.hash.startsWith("#work") ? "hall" : "world", slug: PROJECTS.some((p) => p.slug === slug) ? slug : null };
}

export default function World() {
  const stage = useRef<HTMLElement>(null);
  const land = useRef<HTMLCanvasElement>(null);
  const bays = useRef<(HTMLCanvasElement | null)[]>([]);
  const windows = useRef<(HTMLButtonElement | null)[]>([]);
  const door = useRef<HTMLButtonElement>(null);
  const scenery = useRef<Scenery | null>(null);
  const ambience = useRef<Ambience | null>(null);

  const [place, setPlace] = useState<Place>("world");
  const [moving, setMoving] = useState<"in" | "out" | "arrive" | null>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "failed">("loading");
  const [at, setAt] = useState(0);
  const [open, setOpen] = useState<string | null>(null);
  const [sound, setSound] = useState(true);
  const [heard, setHeard] = useState(false);
  const [moment, setMoment] = useState<{ time: string; line: string } | null>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });

  // What the listeners and long journeys need to read without being rebuilt
  const live = useRef({ place, at, open, sound, size, busy: false });
  useEffect(() => { Object.assign(live.current, { place, at, open, sound, size }); });

  const landScale = Math.max(size.w / LAND.w, size.h / LAND.h);
  const hallScale = Math.max(Math.min(size.h / 400, size.w / (BAY.window.w + 32)), size.h / BAY.h);
  const rows = hallScale ? size.h / hallScale : 0;
  const top = Math.min(BAY.h - rows, Math.max(0, 436 - rows * 0.435));

  const targets = useCallback((where: Place, index: number): Target[] => {
    const { w, h } = live.current.size, ratio = Math.min(devicePixelRatio || 1, 2);
    if (!w || !h) return [];
    if (where === "world") {
      const s = Math.max(w / LAND.w, h / LAND.h);
      return land.current ? [{ canvas: land.current, top: 0, rows: LAND.h, enlarge: Math.min(3, Math.ceil(s * ratio)) }] : [];
    }
    const s = Math.max(Math.min(h / 400, w / (BAY.window.w + 32)), h / BAY.h), r = h / s;
    const from = Math.floor(Math.min(BAY.h - r, Math.max(0, 436 - r * 0.435))), until = Math.min(BAY.h, Math.ceil(from + r + 1));
    return bays.current.flatMap((canvas, i) => (canvas && Math.abs(i - SPARE - index) <= 2 ? [{ canvas, top: from, rows: until - from, enlarge: Math.min(2, Math.ceil(s * ratio)) }] : []));
  }, []);

  /** Walks between the world and the hall. */
  const travel = useCallback(async (to: Place, instant = false) => {
    const s = scenery.current, now = live.current;
    if (!s || now.place === to || now.busy) return;
    now.busy = true;
    try {
      const picture = to === "hall" ? "hall" : "falls";
      if (instant) await s.veil(1, 1);
      else if (to === "hall") {
        setMoving("in"); // the camera flies at the castle; the dither closes in on the way
        await Promise.all([s.load("hall"), wait(680)]);
        await s.veil(1, 480);
      } else {
        setMoving("out");
        await wait(180);
        await s.veil(1, 340);
      }
      await s.load(picture);
      now.place = to;
      setPlace(to);
      setMoving(to === "world" ? "arrive" : null);
      await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
      await s.show(picture, targets(to, now.at));
      if (to === "world") setMoving(null);
      await s.veil(0, instant ? 1 : 620);
      (to === "hall" ? windows.current[now.at] : door.current)?.focus({ preventScroll: true });
    } catch {
      setMoving(null);
      setStatus("failed");
      void s.veil(0, 1);
    } finally {
      now.busy = false;
    }
  }, [targets]);

  const visit = useCallback((to: Place, slug?: string) => {
    if (live.current.busy) return;
    history.pushState(null, "", pathOf(to, slug));
    setOpen(slug ?? null);
    void travel(to);
  }, [travel]);

  const step = useCallback((index: number) => {
    const next = Math.max(0, Math.min(PROJECTS.length - 1, index));
    if (next === live.current.at) return;
    live.current.at = next;
    setAt(next);
    scenery.current?.setTargets(targets("hall", next));
  }, [targets]);

  const openPiece = useCallback((index: number) => { step(index); visit("hall", PROJECTS[index].slug); }, [step, visit]);
  const closePiece = useCallback(() => {
    history.pushState(null, "", pathOf("hall"));
    setOpen(null);
    windows.current[live.current.at]?.focus({ preventScroll: true });
  }, []);

  /* the picture, the clock and the address bar */
  useEffect(() => {
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const s = createScenery({ still });
    scenery.current = s;
    let gone = false;
    const lookAtClock = (instant = false) => {
      const date = new Date(), sky = skyAt(date);
      s.setTime(sky, instant);
      setMoment({ time: date.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }), line: GREETING[Math.round(sky) % 4] });
    };
    const measure = () => {
      const { clientWidth: w, clientHeight: h } = stage.current!;
      live.current.size = { w, h };
      setSize({ w, h });
      s.setTargets(targets(live.current.place, live.current.at));
    };
    const observer = new ResizeObserver(measure);
    observer.observe(stage.current!);
    lookAtClock(true);
    const timer = setInterval(lookAtClock, CLOCK_MS);

    const follow = () => {
      const { place: to, slug } = readPath();
      if (slug) step(PROJECTS.findIndex((p) => p.slug === slug));
      setOpen(slug);
      void travel(to);
    };
    void (async () => {
      try {
        measure();
        await s.show("falls", targets("world", 0));
        if (gone) return;
        const first = readPath();
        if (first.slug) step(PROJECTS.findIndex((p) => p.slug === first.slug));
        if (first.place === "hall") { await travel("hall", true); setOpen(first.slug); }
        setStatus("ready");
        void s.load("hall").catch(() => {}); // so the castle opens without a wait
      } catch {
        if (!gone) setStatus("failed");
      }
    })();

    const events = new AbortController(), { signal } = events;
    addEventListener("popstate", follow, { signal });
    document.addEventListener("visibilitychange", () => {
      s.setAwake(!document.hidden);
      ambience.current?.rest(document.hidden || !live.current.sound);
      if (!document.hidden) lookAtClock(); // background tabs run slow clocks
    }, { signal });

    // Browsers only allow sound after a click or key press, so it starts with the first one.
    const wake = (e: Event) => {
      if (ambience.current || !live.current.sound || (e.target as Element).closest?.("[data-sound]")) return;
      ambience.current = createAmbience(() => ({ sky: skyAt(new Date()), inside: live.current.place === "hall" }));
      void ambience.current.on();
      setHeard(true);
    };
    addEventListener("pointerup", wake, { signal });
    addEventListener("keydown", wake, { signal });

    return () => {
      gone = true;
      events.abort();
      clearInterval(timer);
      observer.disconnect();
      s.destroy();
      ambience.current?.destroy();
      ambience.current = null;
      scenery.current = null;
    };
  }, [step, targets, travel]);

  /* moving along the hall */
  useEffect(() => {
    if (place !== "hall" || open) return;
    const events = new AbortController(), { signal } = events, el = stage.current!;
    let quiet = 0, start: { x: number; id: number } | null = null;
    addEventListener("keydown", (e) => {
      if (e.key === "ArrowRight") step(live.current.at + 1);
      else if (e.key === "ArrowLeft") step(live.current.at - 1);
      else if (e.key === "Escape") visit("world");
    }, { signal });
    el.addEventListener("wheel", (e) => {
      e.preventDefault();
      const push = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY, now = performance.now();
      // one window per push, however long the trackpad keeps coasting
      if (now > quiet && Math.abs(push) > 6) { step(live.current.at + Math.sign(push)); quiet = now + 620; }
      else if (now > quiet - 420) quiet = Math.max(quiet, now + 90);
    }, { signal, passive: false });
    el.addEventListener("pointerdown", (e) => { if (e.pointerType !== "mouse") start = { x: e.clientX, id: e.pointerId }; }, { signal });
    el.addEventListener("pointerup", (e) => {
      if (start?.id !== e.pointerId) return;
      const moved = e.clientX - start.x;
      start = null;
      if (Math.abs(moved) > 40) step(live.current.at - Math.sign(moved));
    }, { signal });
    el.addEventListener("pointercancel", () => { start = null; }, { signal });
    return () => events.abort();
  }, [place, open, step, visit]);

  const toggleSound = () => {
    const on = !(sound && heard);
    setSound(on);
    setHeard(true);
    live.current.sound = on;
    if (on && !ambience.current) ambience.current = createAmbience(() => ({ sky: skyAt(new Date()), inside: live.current.place === "hall" }));
    if (on) void ambience.current?.on(); else ambience.current?.off();
  };

  const piece = PROJECTS.find((p) => p.slug === open);
  const inHall = place === "hall";
  const landX = Math.min(LAND.w * landScale - size.w, Math.max(0, LAND.focus * LAND.w * landScale - size.w / 2));

  return (
    <main ref={stage} className={styles.stage} data-place={place} data-moving={moving ?? undefined} data-ready={status === "ready"} data-open={!!piece}>
      <div className={styles.scene} inert={inHall || !!moving} hidden={inHall}>
        <div className={styles.land} style={{ width: LAND.w * landScale, height: LAND.h * landScale, left: -landX, top: (size.h - LAND.h * landScale) / 2 }}>
          <canvas ref={land} aria-hidden />
          <button ref={door} type="button" className={styles.castle} onClick={() => visit("hall")}>
            <span className={styles.sign}>Work</span>
          </button>
        </div>
        <div className={styles.title}>
          <h1>I design websites, then I build them</h1>
          <p>Varad Puranik, designer and developer</p>
        </div>
      </div>

      <div className={styles.scene} inert={!inHall || !!moving || !!piece} hidden={!inHall}>
        <h2 className={styles.hidden}>What I’ve made</h2>
        <div className={styles.hall} style={{ "--s": `${hallScale}px`, transform: `translate(${size.w / 2 - (at + SPARE + 0.5) * BAY.w * hallScale}px, ${-top * hallScale}px)` } as CSSProperties}>
          {Array.from({ length: BAYS }, (_, i) => {
            const p = PROJECTS[i - SPARE], current = i - SPARE === at;
            return (
              <div key={i} className={styles.bay} style={{ left: `calc(var(--s) * ${i * BAY.w})` }}>
                <canvas ref={(c) => { bays.current[i] = c; }} aria-hidden style={{ top: Math.floor(top) * hallScale, height: (Math.min(BAY.h, Math.ceil(Math.floor(top) + rows + 1)) - Math.floor(top)) * hallScale }} />
                {p && (
                  <>
                    <button ref={(b) => { windows.current[i - SPARE] = b; }} type="button" className={styles.window} data-current={current} aria-label={current ? `Open ${p.name}` : `Go to ${p.name}`} onClick={() => (current ? openPiece(at) : step(i - SPARE))}>
                      {/* eslint-disable-next-line @next/next/no-img-element -- already sized and compressed */}
                      <img src={`/work/${p.slug}.webp`} alt="" draggable={false} />
                      <i style={{ backgroundImage: `url(/work/${p.slug}-tiny.webp)` }} />
                    </button>
                    <div className={styles.slate} aria-hidden><span>{p.name}</span><span>{p.kind}</span></div>
                    <div className={styles.mirror} data-current={current} style={{ backgroundImage: `url(/work/${p.slug}-tiny.webp)` }} />
                  </>
                )}
              </div>
            );
          })}
        </div>
        <button type="button" className={`${styles.button} ${styles.leave}`} onClick={() => visit("world")}>Back outside</button>
        <div className={styles.pager} role="group" aria-label="Pieces">
          {PROJECTS.map((p, i) => <button key={p.slug} type="button" aria-label={p.name} aria-current={i === at} onClick={() => step(i)}><i /></button>)}
        </div>
      </div>

      {piece && inHall && <Piece key="piece" project={piece} from={() => windows.current[at]} onClose={closePiece} onStep={(by) => openPiece((at + by + PROJECTS.length) % PROJECTS.length)} />}

      <div className={styles.corner} inert={!!piece}>
        <button type="button" data-sound className={styles.button} aria-pressed={sound && heard} onClick={toggleSound}>{sound && heard ? "Sound on" : "Sound off"}</button>
        {moment && !inHall && <p>{moment.time}. {moment.line}</p>}
      </div>
      {status === "failed" && <p className={styles.notice} role="alert">The world couldn’t be loaded. Check your connection, then reload the page.</p>}
    </main>
  );
}
