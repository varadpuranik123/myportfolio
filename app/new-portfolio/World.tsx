"use client";

import { useCallback, useEffect, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from "react";
import { createAmbience, type Ambience } from "./ambience";
import { now, skyAt } from "./clock";
import { CloseUp } from "./CloseUp";
import { createEngine, loadCached, loadSip, type Air, type Engine, type Region, type Scene } from "./engine";
import { ART, fit, twins, zoom } from "./fit";
import { Speaker } from "./Speaker";
import { HINTS, ITEMS, type Item, type Place } from "./places";
import { isRaining } from "./weather";
import styles from "./world.module.css";

type Slot = { place: Place; scene: Scene } | null;

const NONE: Air = { rain: 0, petals: 0, floor: 0 };
const AIR: Record<Place, Air> = { valley: { rain: 1, petals: 1, floor: 864 }, table: { rain: 0.6, petals: 0.7, floor: 400 }, work: NONE, about: NONE, play: NONE, hello: NONE };
/** Where each hint sits, in picture pixels: just above its object. */
const SPOTS: Partial<Record<Place, Record<string, [number, number]>>> = {
  valley: { table: [1172, 596] },
  table: { work: [430, 372], about: [806, 648], play: [1166, 634], hello: [962, 446], coffee: [452, 632] },
};
/** What a click leads to. */
const LEADS: Record<string, Place> = { table: "table", work: "work", about: "about", play: "play", hello: "hello" };
const TAKES = (name: string) => !!LEADS[name] || name === "coffee";
const SUMMIT = 640, TABLE = 1172;
// For looking over the four hours of the world; goes away before launch.
const HOURS = ["Dawn", "Day", "Dusk", "Night"];

const placeInAddress = (): Place => { const h = location.hash.slice(1); return h === "table" || (ITEMS as string[]).includes(h) ? (h as Place) : "valley"; };
const isItem = (p: Place): p is Item => p !== "valley" && p !== "table";
const settled = () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));

function Reach({ name, area, disabled, onLight, onTake }: { name: string; area: Region; disabled: boolean; onLight: (name: string | null) => void; onTake: (name: string) => void }) {
  const style = { left: `${(area.x / ART.w) * 100}%`, top: `${(area.y / ART.h) * 100}%`, width: `${(area.w / ART.w) * 100}%`, height: `${(area.h / ART.h) * 100}%` };
  return <button type="button" className={styles.reach} disabled={disabled} style={style} onFocus={(e) => { if (e.currentTarget.matches(":focus-visible")) onLight(name); }} onBlur={() => onLight(null)} onClick={() => onTake(name)}>{HINTS[name]}</button>;
}

export default function World() {
  const stage = useRef<HTMLElement>(null), layers = useRef<(HTMLDivElement | null)[]>([null, null]), pictures = useRef<(HTMLDivElement | null)[]>([null, null]), canvases = useRef<(HTMLCanvasElement | null)[]>([null, null]);
  const engine = useRef<Engine | null>(null), ambience = useRef<Ambience | null>(null);

  const [slots, setSlots] = useState<[Slot, Slot]>([null, null]);
  const [front, setFront] = useState(0);
  const [status, setStatus] = useState<"loading" | "ready" | "failed">("loading");
  const [moving, setMoving] = useState(false), [sipping, setSipping] = useState(false);
  const [hover, setHover] = useState<string | null>(null);
  const [laid, setLaid] = useState(0); // how many things on the table have been pointed out
  const [look, setLook] = useState(SUMMIT), [gliding, setGliding] = useState(false);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [hour, setHour] = useState<number | null>(null);
  const [sound, setSound] = useState(true), [heard, setHeard] = useState(false);

  const slot = slots[front], place = slot?.place ?? "valley", scene = slot?.scene ?? null, ready = status === "ready";
  const boxes = slots.map((s) => fit(s?.place ?? "valley", size.w || 1, size.h || 1, look)), box = boxes[front];
  const live = useRef({ place, scene, front, hover, sound, size, look, hour, busy: false, rain: false, still: false });
  useEffect(() => { Object.assign(live.current, { place, scene, front, hover, sound, size, look, hour }); });

  /* only paint what is on screen */
  useEffect(() => {
    const e = engine.current;
    if (!scene || !size.w || !e) return;
    const from = gliding ? 0 : -box.left / box.scale, to = gliding ? ART.w : from + size.w / box.scale;
    e.layers[front].frame(box.scale, from, to);
    e.refresh();
  }, [scene, front, size, box.scale, box.left, gliding]);

  const light = useCallback((name: string | null, tap = 0) => {
    const { hover: before, scene: s, front: f } = live.current, layer = engine.current?.layers[f];
    if (!layer || (name === before && !tap)) return;
    if (before && s?.regions[before]) { layer.warm(s.regions[before].id, 0); layer.stir(s.regions[before].id, false, performance.now()); }
    if (name && s?.regions[name]) { layer.warm(s.regions[name].id, tap ? 0 : 1); layer.stir(s.regions[name].id, !tap, performance.now(), tap); }
    live.current.hover = tap ? null : name;
    setHover(tap ? null : name);
  }, []);

  /** One camera move: both pictures grow about the same object while the near one appears. */
  const move = useCallback(async (to: Place) => {
    const e = engine.current!, { place: from, front: f, size: view, look: at, still } = live.current, o = 1 - f;
    try {
      setMoving(true);
      light(null);
      const next = await e.prepare(o, to, AIR[to]), farBox = fit(from, view.w, view.h, at), nextBox = fit(to, view.w, view.h, at);
      setSlots((s) => { const all = [...s] as [Slot, Slot]; all[o] = { place: to, scene: next }; return all; });
      e.layers[o].frame(nextBox.scale, 0, ART.w);
      e.use(o);
      await settled();
      const { near, far, closer } = twins(from, to), old = layers.current[f]!, fresh = layers.current[o]!;
      if (!still) {
        const { farFrames, nearFrames } = zoom({ ...far, box: closer ? farBox : nextBox }, { ...near, box: closer ? nextBox : farBox }, closer), top = closer ? fresh : old, under = closer ? old : fresh;
        top.style.zIndex = "2"; under.style.zIndex = "1"; top.classList.add(styles.opening);
        const timing: KeyframeAnimationOptions = { duration: from === "valley" || to === "valley" ? 1500 : 1150, easing: "linear", fill: "both" };
        const runs = [top.animate(nearFrames, timing), under.animate(farFrames, timing)];
        fresh.style.visibility = "visible";
        await Promise.all(runs.map((r) => r.finished));
        setFront(o);
        await settled();
        runs.forEach((r) => r.cancel());
        top.style.zIndex = ""; under.style.zIndex = ""; top.classList.remove(styles.opening);
      } else setFront(o);
      fresh.style.visibility = "";
      Object.assign(live.current, { place: to, scene: next, front: o });
      setLaid(0);
      setSlots((s) => { const all = [...s] as [Slot, Slot]; all[f] = null; return all; });
      return true;
    } catch {
      setStatus("failed");
      return false;
    } finally {
      setMoving(false);
    }
  }, [light]);
  /** Goes to a place, and on again if the address changed on the way. */
  const travel = useCallback(async (to: Place) => {
    if (live.current.busy) return;
    live.current.busy = true;
    let next = to;
    while (engine.current && next !== live.current.place && (await move(next))) next = placeInAddress();
    live.current.busy = false;
  }, [move]);
  const go = useCallback((to: Place) => {
    if (live.current.busy || live.current.place === to) return;
    history.pushState(null, "", to === "valley" ? location.pathname + location.search : `#${to}`);
    void travel(to);
  }, [travel]);

  /** Lifts the cup, tips it, and puts it back, with your head going back a little too. */
  const sip = useCallback(async () => {
    const e = engine.current, { front: f, still } = live.current;
    if (!e || live.current.busy) return;
    live.current.busy = true;
    try {
      const reel = await loadSip();
      light(null);
      setSipping(true);
      if (still) return;
      layers.current[f]?.animate([{ scale: 1, translate: "0 0" }, { scale: 1.05, translate: "-2.5% -1.6%", offset: 0.27 }, { scale: 1.16, translate: "-8% -1%", offset: 0.55 }, { scale: 1.16, translate: "-8% -1%", offset: 0.72 }, { scale: 1, translate: "0 0" }], { duration: 3000, easing: "ease-in-out" });
      await e.layers[f].drink(reel, performance.now());
    } catch { /* no cup this time */ } finally {
      setSipping(false);
      live.current.busy = false;
    }
  }, [light]);
  const take = useCallback((name: string) => { if (name === "coffee") void sip(); else if (LEADS[name]) go(LEADS[name]); }, [go, sip]);

  /* start: picture, clock, weather, address, sound */
  useEffect(() => {
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches, e = createEngine([canvases.current[0]!, canvases.current[1]!], still);
    engine.current = e; live.current.still = still;
    let gone = false;
    const setClock = (instant = false) => e.setTime(live.current.hour ?? skyAt(now()), instant);
    const setWeather = async (instant = false) => {
      const rain = await isRaining();
      if (gone) return;
      live.current.rain = rain;
      e.setRain(rain, instant);
      setClock(instant);
    };
    const observer = new ResizeObserver(([entry]) => setSize({ w: entry.contentRect.width, h: entry.contentRect.height }));
    observer.observe(stage.current!);
    const start = async () => {
      try {
        const first = placeInAddress();
        await setWeather(true);
        const s = await e.prepare(0, first, AIR[first]);
        if (gone) return;
        setSlots([{ place: first, scene: s }, null]); setFront(0);
        e.use(0);
        await settled();
        setStatus("ready");
        for (const next of ["valley", "table", ...ITEMS]) if (!gone) await loadCached(next).catch(() => {}); // so every zoom starts at once
        if (!gone) void loadSip().catch(() => {});
      } catch {
        if (!gone) setStatus("failed");
      }
    };
    void start();
    const clock = setInterval(() => setClock(), 20_000), forecast = setInterval(() => void setWeather(), 900_000);

    const events = new AbortController(), { signal } = events;
    addEventListener("popstate", () => void travel(placeInAddress()), { signal });
    document.addEventListener("visibilitychange", () => {
      e.setAwake(!document.hidden);
      ambience.current?.rest(document.hidden || !live.current.sound);
      if (!document.hidden) setClock();
    }, { signal });
    // Browsers only allow sound after a click or key press, so it starts with the first one.
    const wake = (event: Event) => {
      if (ambience.current || !live.current.sound || (event.target as Element).closest?.("[data-sound]")) return;
      ambience.current = createAmbience(() => ({ sky: live.current.hour ?? skyAt(now()), rain: live.current.rain }));
      void ambience.current.on();
      setHeard(true);
    };
    addEventListener("pointerup", wake, { signal });
    addEventListener("keydown", wake, { signal });
    return () => {
      gone = true;
      events.abort(); observer.disconnect();
      clearInterval(clock); clearInterval(forecast);
      e.destroy();
      ambience.current?.destroy();
      ambience.current = null; engine.current = null;
    };
  }, [travel]);

  /* on a phone, look at the two summits first, then over to the table */
  useEffect(() => {
    if (!ready || place !== "valley" || !box.tall) return;
    const a = setTimeout(() => { setGliding(true); setLook(TABLE); }, live.current.still ? 0 : 1900), b = setTimeout(() => setGliding(false), live.current.still ? 50 : 6100);
    return () => { clearTimeout(a); clearTimeout(b); };
  }, [ready, place, box.tall]);

  /* once seated, each thing on the table lights up in turn */
  useEffect(() => {
    if (place !== "table" || moving || !scene) return;
    const layer = engine.current!.layers[front], timers = ITEMS.flatMap((name, i) => {
      const id = scene.regions[name].id, at = live.current.still ? 0 : 150 + i * 340;
      return [setTimeout(() => { setLaid((n) => Math.max(n, i + 1)); if (live.current.hover !== name) layer.warm(id, 1); }, at), setTimeout(() => { if (live.current.hover !== name) layer.warm(id, 0); }, at + 480)];
    });
    return () => timers.forEach(clearTimeout);
  }, [place, moving, scene, front]);

  useEffect(() => {
    const events = new AbortController();
    addEventListener("keydown", (e) => {
      if (e.key !== "Escape") return;
      const p = live.current.place;
      if (p !== "valley") go(p === "table" ? "valley" : "table");
    }, { signal: events.signal });
    return () => events.abort();
  }, [go]);

  /* pointing at things */
  const drag = useRef<{ x: number; look: number; moved: boolean } | null>(null);
  const nameAt = (e: ReactPointerEvent) => {
    const r = pictures.current[front]!.getBoundingClientRect(), id = engine.current?.layers[front].touch(((e.clientX - r.left) / r.width) * ART.w, ((e.clientY - r.top) / r.height) * ART.h) ?? 0;
    return id ? Object.entries(live.current.scene?.regions ?? {}).find(([, v]) => v.id === id)?.[0] ?? null : null;
  };
  const onMove = (e: ReactPointerEvent) => {
    if (drag.current && box.tall && place === "valley") {
      const by = drag.current.x - e.clientX;
      if (Math.abs(by) > 6) { drag.current.moved = true; setGliding(false); }
      if (drag.current.moved) { const half = size.w / box.scale / 2; setLook(Math.min(ART.w - half, Math.max(half, drag.current.look + by / box.scale))); }
      return;
    }
    if (e.pointerType === "mouse" && !live.current.busy) light(nameAt(e));
  };
  const onDown = (e: ReactPointerEvent) => { if (e.pointerType !== "mouse") { drag.current = { x: e.clientX, look: -box.left / box.scale + size.w / box.scale / 2, moved: false }; e.currentTarget.setPointerCapture(e.pointerId); } };
  const onUp = (e: ReactPointerEvent) => {
    const wasDrag = drag.current?.moved;
    drag.current = null;
    if (wasDrag || live.current.busy) return;
    const name = nameAt(e);
    if (name && TAKES(name)) take(name); else if (name) light(name, e.pointerType === "mouse" ? 0 : 3200);
  };

  const toggleSound = () => {
    const on = !(sound && heard);
    setSound(on); setHeard(true);
    live.current.sound = on;
    if (on && !ambience.current) ambience.current = createAmbience(() => ({ sky: live.current.hour ?? skyAt(now()), rain: live.current.rain }));
    if (on) void ambience.current?.on(); else ambience.current?.off();
  };
  const pickHour = (i: number) => {
    const next = hour === i ? null : i; // a second press goes back to the real time
    setHour(next);
    live.current.hour = next;
    engine.current?.setTime(next ?? skyAt(now()));
  };

  const shown = (name: string) => name === hover || (place === "valley" && name === "table") || (place === "table" && ITEMS.indexOf(name as Item) >= 0 && ITEMS.indexOf(name as Item) < laid);
  const on = sound && heard;
  return (
    <main ref={stage} className={styles.stage} data-place={place} data-tall={box.tall} data-ready={ready} data-moving={moving}>
      <h1 className={styles.hidden}>Varad Puranik, designer and developer</h1>
      {[0, 1].map((i) => {
        const s = slots[i], b = boxes[i], used = i === front;
        return (
          <div key={i} ref={(d) => { layers.current[i] = d; }} className={styles.layer} style={{ visibility: s && (used || moving) ? "visible" : "hidden" }} inert={!used || moving}>
            <div className={styles.window} style={{ height: b.height }}>
              <div
                ref={(d) => { pictures.current[i] = d; }} className={styles.picture} data-gliding={gliding && used} data-point={!!hover && TAKES(hover)}
                style={{ width: ART.w * b.scale, height: ART.h * b.scale, transform: `translate(${b.left}px, ${b.top}px)`, "--s": `${b.scale}px` } as CSSProperties}
                onPointerMove={onMove} onPointerDown={onDown} onPointerUp={onUp} onPointerLeave={() => light(null)} onPointerCancel={() => { drag.current = null; }}
              >
                <canvas ref={(c) => { canvases.current[i] = c; }} aria-hidden />
                {s && used && ready && !moving && !sipping && Object.entries(SPOTS[s.place] ?? {}).map(([name, [x, y]]) => (
                  <span key={name} className={styles.hint} data-shown={shown(name)} data-lit={name === hover} style={{ left: `${(x / ART.w) * 100}%`, top: `${(y / ART.h) * 100}%` }} aria-hidden>{HINTS[name]}</span>
                ))}
                {/* the same objects for keyboards and screen readers */}
                {s && used && Object.entries(s.scene.regions).filter(([name]) => TAKES(name)).map(([name, r]) => <Reach key={name} name={name} area={r} disabled={moving || sipping} onLight={light} onTake={take} />)}
                {s && isItem(s.place) && <CloseUp item={s.place} frames={s.scene.frames} tall={b.tall} part={b.tall ? "picture" : undefined} />}
              </div>
            </div>
          </div>
        );
      })}

      {place === "table" && box.tall && !moving && (
        <nav className={styles.menu} style={{ top: `calc(56px + ${box.height}px)` }} aria-label="On the table">
          {ITEMS.map((name) => <button key={name} type="button" onClick={() => go(name)}>{HINTS[name]}</button>)}
        </nav>
      )}
      {isItem(place) && scene && box.tall && !moving && <div className={styles.words} style={{ top: `calc(56px + ${box.height}px)` }}><CloseUp item={place} frames={scene.frames} tall part="words" /></div>}

      {place !== "valley" && !moving && !sipping && <button type="button" className={`${styles.plain} ${styles.leave}`} onClick={() => go(place === "table" ? "valley" : "table")}>{place === "table" ? "Stand up" : "Back to the table"}</button>}
      <button type="button" data-sound className={styles.sound} aria-pressed={on} aria-label="Sound" title={on ? "Turn sound off" : "Turn sound on"} onClick={toggleSound}><Speaker on={on} /></button>
      <div className={styles.hours} role="group" aria-label="Time of day">
        {HOURS.map((name, i) => <button key={name} type="button" aria-pressed={hour === i} onClick={() => pickHour(i)}>{name}</button>)}
      </div>
      {status === "failed" && <p className={styles.notice} role="alert">This view couldn’t be loaded. Check your connection, then reload the page.</p>}
    </main>
  );
}
