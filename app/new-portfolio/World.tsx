"use client";

import { flushSync } from "react-dom";
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from "react";
import { createAmbience, type Ambience, type Said } from "./ambience";
import { now, skyAt } from "./clock";
import { Beside, Surface } from "./CloseUp";
import { createEngine, loadCached, loadReel, type Air, type Eat, type Engine, type Lift, type Panes, type Pour, type Rect, type Region, type Scene, type Show, type Sip } from "./engine";
import { ART, FAR, NEAR, fit, zoom } from "./fit";
import { Icon } from "./Icon";
import { Loader } from "./Loader";
import { PROJECTS } from "./projects";
import { onto } from "./quad";
import { Speaker } from "./Speaker";
import { hint, ICON, HINTS, ITEMS, type Item, type Place } from "./places";
import { viewInAddress, VIEWS, type Spot, type View } from "./views";
import { isRaining } from "./weather";
import styles from "./world.module.css";

type Slot = { place: Place; scene: Scene } | null;

const NONE: Air = { rain: 0, petals: 0, floor: 0 };
const base = (p: Place): Spot => (p === "valley" ? "valley" : "table");
/** Where each hint sits, in picture pixels: just above its object. */
const above = (place: Place, regions: Record<string, Region>): [string, number, number][] => (place === "valley" ? [["table", 1172, 588], ...(regions.rocket ? [["rocket", 1420, 312] as [string, number, number]] : [])] : place === "table" ? Object.entries(regions).map(([name, r]) => [name, name === "coffee" ? r.x + r.w * 0.44 : r.x + r.w / 2, r.y - 10]) : []);
const TAKES = (name: string) => ["table", "rocket", "coffee", "kettle", "croissant", ...ITEMS].includes(name);
/** Each page's own size and place once it is right in front of you. */
const FACE: Record<string, Rect> = { work: { x: 212.4, y: 143.22, w: 695.2, h: 445.56 }, about: { x: 336.36, y: 148.6, w: 863.28, h: 566.8 }, play: { x: 318.32, y: 120.4, w: 495.36, h: 403.2 }, hello: { x: 348.8, y: 143.8, w: 838.4, h: 576.4 } };
const SUMMIT = 640, TABLE = 1172;
// For looking over the four hours of the world; goes away before launch.
const HOURS = ["Dawn", "Day", "Dusk", "Night"] as const;

const placeInAddress = (): Place => { const h = location.hash.slice(1); return h === "table" || (ITEMS as string[]).includes(h) ? (h as Place) : "valley"; };
/** A scenery and every other version of it, the first one first. */
const versions = (view: View) => { const first = VIEWS[view].of ?? view; return (Object.keys(VIEWS) as View[]).filter((v) => v === first || VIEWS[v].of === first); };
const isItem = (p: Place): p is Item => p !== "valley" && p !== "table";
const settled = () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));

function Reach({ name, label, area, disabled, onLight, onTake }: { name: string; label: string; area: Region; disabled: boolean; onLight: (name: string | null) => void; onTake: (name: string) => void }) {
  const style = { left: `${(area.x / ART.w) * 100}%`, top: `${(area.y / ART.h) * 100}%`, width: `${(area.w / ART.w) * 100}%`, height: `${(area.h / ART.h) * 100}%` };
  return <button type="button" className={styles.reach} disabled={disabled} style={style} onFocus={(e) => { if (e.currentTarget.matches(":focus-visible")) onLight(name); }} onBlur={() => onLight(null)} onClick={() => onTake(name)}>{label}</button>;
}

export default function World() {
  const stage = useRef<HTMLElement>(null), layers = useRef<(HTMLDivElement | null)[]>([null, null]), pictures = useRef<(HTMLDivElement | null)[]>([null, null]), panes = useRef<Partial<Panes>[]>([{}, {}, {}]), between = useRef<HTMLDivElement>(null);
  const engine = useRef<Engine | null>(null), ambience = useRef<Ambience | null>(null);

  const [slots, setSlots] = useState<[Slot, Slot]>([null, null]);
  const [front, setFront] = useState(0);
  const [status, setStatus] = useState<"loading" | "ready" | "failed">("loading");
  const [moving, setMoving] = useState(false), [sipping, setSipping] = useState(false), [sips, setSips] = useState(3), [bites, setBites] = useState(0);
  const [content, setContent] = useState<Record<string, Rect> | null>(null); // where words and keys go on the thing you are holding
  const [inHand, setInHand] = useState<Item | null>(null);
  const away = useRef(false);
  const surfaces = useRef<Partial<Record<string, HTMLDivElement | null>>>({}), lifts = useRef<Partial<Record<string, Lift>>>({}), rests = useRef<{ seat: number; scale: number; quads: Record<string, number[]> }>({ seat: 0, scale: 1, quads: {} });
  const [hover, setHover] = useState<string | null>(null);
  const [laid, setLaid] = useState(0); // how many things on the table have been pointed out
  const [look, setLook] = useState(SUMMIT), [gliding, setGliding] = useState(false);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [hour, setHour] = useState<number | null>(null);
  const [view, setView] = useState<View | null>(null); // which scenery, once the address has been read
  const [showing, setShowing] = useState<"no" | "soon" | "on">("no"), [playable, setPlayable] = useState(true), show = useRef<Promise<Show | null> | null>(null);
  const [flying, setFlying] = useState(false); // the rocket is out
  const [sound, setSound] = useState(true), [heard, setHeard] = useState(false);

  const slot = slots[front], place = slot?.place ?? "valley", scene = slot?.scene ?? null, ready = status === "ready";
  const boxes = slots.map((s) => fit(s?.place ?? "valley", size.w || 1, size.h || 1, look)), box = boxes[front];
  const live = useRef({ place, scene, front, hover, sound, size, look, hour, busy: false, rain: false, still: false, sips, bites, showing, view: "valley" as View });
  useEffect(() => { Object.assign(live.current, { place, scene, front, hover, sound, size, look, hour, sips, bites, showing }); });

  /** Sets the light: the hour that was picked, the real one, or the one light a timeless place has. */
  const setLight = useCallback((instant = false) => { const { view: v, hour: picked, rain } = live.current, fixed = VIEWS[v].timeless; engine.current?.setTime(fixed ? 1 : (picked ?? skyAt(now())), instant); engine.current?.setRain(!fixed && !VIEWS[v].dry && rain, instant); }, []);
  /** What the music needs to know: where you are, and how late it is. */
  const listen = useCallback(() => ({ sky: live.current.hour ?? skyAt(now()), tune: VIEWS[live.current.view].tune ?? null }), []);
  /** Lays a thing's page exactly on it: on the table (-1), or at any frame of its way up. */
  const lay = useCallback((name: string, frame: number) => {
    const page = surfaces.current[`${rests.current.seat} ${name}`], face = FACE[name], quad = frame < 0 ? rests.current.quads[name] : lifts.current[name]?.quads[frame];
    if (page && quad) page.style.transform = onto(quad, face, rests.current.scale);
  }, []);
  // while one scenery fades into another there are two tables; the newer one leads
  const seated = [0, 1].filter((i) => slots[i] && slots[i]!.place !== "valley"), seat = seated.length > 1 ? 1 - front : (seated[0] ?? -1), seatScale = seat < 0 ? 0 : boxes[seat].scale, seatScene = seat < 0 ? null : slots[seat]!.scene;
  useLayoutEffect(() => {
    if (!seatScene) return;
    rests.current = { seat, scale: seatScale, quads: seatScene.quads };
    for (const name of ITEMS) lay(name, name === inHand && lifts.current[name] ? lifts.current[name]!.quads.length - 1 : -1);
  }, [seat, seatScene, seatScale, inHand, lay]);

  /* only paint what is on screen */
  useEffect(() => {
    const e = engine.current;
    if (!scene || !size.w || !e) return;
    const all = gliding || (moving && box.tall), from = all ? 0 : -box.left / box.scale, to = all ? ART.w : from + size.w / box.scale;
    e.layers[front].frame(box.scale, from, to);
    e.refresh();
  }, [scene, front, size, box.scale, box.left, box.tall, gliding, moving]);

  const light = useCallback((name: string | null, tap = 0) => {
    const { hover: before, scene: s, front: f } = live.current, layer = engine.current?.layers[f];
    if (!layer || (name === before && !tap)) return;
    if (before && s?.regions[before]) { layer.warm(s.regions[before].id, 0); layer.stir(s.regions[before].id, false, performance.now()); }
    if (name && s?.regions[name]) { layer.warm(s.regions[name].id, tap ? 0 : 1); layer.stir(s.regions[name].id, !tap, performance.now(), tap); }
    live.current.hover = tap ? null : name;
    setHover(tap ? null : name);
  }, []);

  /** Walking up to the table, or away: one picture at two distances, laid exactly over each other. */
  const walk = useCallback(async (to: Spot) => {
    const e = engine.current!, { place: from, front: f, size: view, look: at, still } = live.current, o = 1 - f;
    try {
      setMoving(true);
      light(null);
      const scenery = VIEWS[live.current.view];
      if (to === "valley") e.serve();
      const next = await e.prepare(o, scenery.scenes[to], scenery.air[to]), farBox = fit(from, view.w, view.h, at), nextBox = fit(to, view.w, view.h, at);
      setSlots((s) => { const all = [...s] as [Slot, Slot]; all[o] = { place: to, scene: next }; return all; });
      const closer = to === "table", nearBox = closer ? nextBox : farBox, mid = between.current!, picture = mid.firstElementChild as HTMLElement;
      e.layers[o].frame(nextBox.scale, 0, ART.w, closer);
      if (!closer) e.layers[f].frame(farBox.scale, 0, ART.w, true);
      e.use(o);
      if (!still) {
        await e.prepare(2, scenery.scenes.middle, NONE);
        picture.style.width = `${ART.w * nearBox.scale}px`; picture.style.height = `${ART.h * nearBox.scale}px`;
      }
      await settled();
      const old = layers.current[f]!, fresh = layers.current[o]!;
      if (!still) {
        const { farFrames, middleFrames, nearFrames } = zoom({ ...FAR, box: closer ? farBox : nextBox }, { ...NEAR, box: closer ? nextBox : farBox }, closer), top = closer ? fresh : old, under = closer ? old : fresh;
        top.style.zIndex = "3"; mid.style.zIndex = "2"; under.style.zIndex = "1"; top.classList.add(styles.opening); mid.classList.add(styles.opening); mid.style.visibility = "visible";
        const timing: KeyframeAnimationOptions = { duration: 1700, easing: "linear", fill: "both" };
        const runs = [top.animate(nearFrames, timing), mid.animate(middleFrames, timing), under.animate(farFrames, timing)];
        fresh.style.visibility = "visible";
        await Promise.all(runs.map((r) => r.finished));
        // the picture left behind goes out of sight first, so letting go of the move can never show it again
        old.style.visibility = "hidden"; mid.style.visibility = "hidden";
        setFront(o);
        await settled();
        runs.forEach((r) => r.cancel());
        top.style.zIndex = ""; mid.style.zIndex = ""; under.style.zIndex = ""; top.classList.remove(styles.opening); mid.classList.remove(styles.opening);
      } else setFront(o);
      fresh.style.visibility = "";
      Object.assign(live.current, { place: to, scene: next, front: o });
      setLaid(0);
      if (to === "valley") { setSips(3); setBites(0); }
      setSlots((s) => { const all = [...s] as [Slot, Slot]; all[f] = null; return all; });
      return true;
    } catch {
      setStatus("failed");
      return false;
    } finally {
      setMoving(false);
    }
  }, [light]);
  /** Changes the world around the table, slowly, wherever you are. The cup stays as full as it was. */
  const change = useCallback(async (to: View) => {
    const e = engine.current, { place: at, front: f, busy, still, view: from } = live.current, o = 1 - f;
    if (!e || busy || from === to || isItem(at)) return;
    live.current.busy = true;
    try {
      setMoving(true); setView(to);
      live.current.view = to;
      setLight(true); // the old picture is no longer drawn, so only the new one sees this
      light(null);
      e.use(o);
      const next = await e.prepare(o, VIEWS[to].scenes[at as Spot], VIEWS[to].air[at as Spot]), { size: room, look: column } = live.current;
      setSlots((s) => { const all = [...s] as [Slot, Slot]; all[o] = { place: at, scene: next }; return all; });
      e.layers[o].frame(fit(at, room.w, room.h, column).scale, 0, ART.w);
      e.refresh();
      await settled();
      const fresh = layers.current[o]!, old = layers.current[f]!;
      if (!still) {
        fresh.style.zIndex = "2"; fresh.style.visibility = "visible";
        const run = fresh.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 1400, easing: "ease-in-out", fill: "both" });
        await run.finished;
        old.style.visibility = "hidden";
        setFront(o);
        await settled();
        run.cancel();
        fresh.style.zIndex = "";
      } else setFront(o);
      fresh.style.visibility = "";
      Object.assign(live.current, { scene: next, front: o });
      setSlots((s) => { const all = [...s] as [Slot, Slot]; all[f] = null; return all; });
      const address = new URL(location.href);
      if (to === "valley") address.searchParams.delete("view"); else address.searchParams.set("view", to);
      history.replaceState(null, "", address);
      for (const name of Object.values(VIEWS[to].scenes)) void loadCached(name).catch(() => {});
    } catch {
      setStatus("failed");
    } finally {
      setMoving(false);
      live.current.busy = false;
    }
  }, [light, setLight]);
  /** Picks a thing up, or puts it back. The table never leaves the screen. */
  const hold = useCallback(async (to: Item | "table") => {
    const e = engine.current!, { place: from, front: f, size: view, look: at, still, scene: s } = live.current, layer = e.layers[f];
    try {
      const reel = isItem(to) ? await loadReel<Lift>(to) : null;
      if (reel) lifts.current[to] = reel;
      setMoving(true);
      light(null);
      if (!reel && !still) await new Promise((r) => setTimeout(r, 150)); // the words go first
      const a = fit(from, view.w, view.h, at), b = fit(to, view.w, view.h, at);
      flushSync(() => { setSlots((all) => { const next = [...all] as [Slot, Slot]; next[f] = { place: to, scene: s! }; return next; }); setContent(null); if (reel) setInHand(to as Item); });
      if (reel) lay(to, 0);
      const runs: Animation[] = [], picture = pictures.current[f]!, timing: KeyframeAnimationOptions = { duration: 800, easing: "cubic-bezier(0.6, 0, 0.3, 1)" };
      if (!still && (a.scale !== b.scale || a.top !== b.top || a.left !== b.left)) runs.push(
        picture.animate([{ transform: `translate(${a.left}px, ${a.top}px) scale(${a.scale / b.scale})` }, { transform: `translate(${b.left}px, ${b.top}px) scale(1)` }], timing),
        picture.parentElement!.animate([{ height: `${a.height}px` }, { height: `${b.height}px` }], timing),
      );
      e.refresh();
      await Promise.all([reel ? layer.pickUp(to, reel, performance.now()) : layer.putDown(performance.now()), ...runs.map((r) => r.finished)]);
      Object.assign(live.current, { place: to });
      if (reel) { setContent(reel.frames); await settled(); } else { setLaid(ITEMS.length); setInHand(null); } // the words arrive once it is in your hands
      return true;
    } catch {
      setStatus("failed");
      return false;
    } finally {
      setMoving(false);
    }
  }, [light, lay]);
  /** Goes where the address says, one step at a time, and on again if it changed on the way. */
  const travel = useCallback(async () => {
    if (live.current.busy) return;
    live.current.busy = true;
    for (let to = placeInAddress(); engine.current && to !== live.current.place; to = placeInAddress()) {
      const from = live.current.place;
      const done = isItem(from) ? await hold("table") : from === "table" && isItem(to) ? await hold(to) : await walk(base(to));
      if (!done) break;
    }
    live.current.busy = false;
  }, [hold, walk]);
  const go = useCallback((to: Place) => {
    if (live.current.busy || live.current.place === to) return;
    history.pushState(null, "", to === "valley" ? location.pathname + location.search : `#${to}`);
    void travel();
  }, [travel]);

  /** A sip lifts the cup and tips it, with your head going back a little too. The third one finishes it. */
  const serve = useCallback(async (what: "coffee" | "kettle" | "croissant") => {
    const e = engine.current, { front: f, still, sips: left, bites: eaten } = live.current;
    if (!e || live.current.busy || (what === "coffee" ? left === 0 : what === "kettle" ? left === 3 : eaten === 4)) return;
    live.current.busy = true;
    try {
      const layer = e.layers[f];
      light(null);
      if (what === "coffee") {
        const reel = await loadReel<Sip>("sip");
        setSipping(true);
        if (!still) layers.current[f]?.animate([{ scale: 1, translate: "0 0" }, { scale: 1.05, translate: "-2.5% -1.6%", offset: 0.27 }, { scale: 1.16, translate: "-8% -1%", offset: 0.55 }, { scale: 1.16, translate: "-8% -1%", offset: 0.72 }, { scale: 1, translate: "0 0" }], { duration: 3000, easing: "ease-in-out" });
        e.refresh();
        await layer.drink(reel, performance.now() - (still ? 60_000 : 0));
        setSips(left - 1);
      } else if (what === "croissant") {
        const reel = await loadReel<Eat>("eat");
        setSipping(true);
        e.refresh();
        await layer.eat(reel, performance.now() - (still ? 60_000 : 0));
        setBites(eaten + 1);
      } else {
        const reel = await loadReel<Pour>("pour");
        setSipping(true);
        e.refresh();
        await layer.refill(reel, performance.now() - (still ? 60_000 : 0));
        setSips(3);
      }
    } catch { /* no coffee this time */ } finally {
      setSipping(false);
      live.current.busy = false;
    }
  }, [light]);
  /** Gets the moving sky ready behind the scenes; it takes a few seconds the first time. */
  const rehearse = useCallback((s: Scene) => (show.current ??= import("./collision").then(async (story) => { const sky = s.stage && (await story.createCollision(s.stage)); return sky ? { sky, story } : null; }).catch(() => null)), []);
  /** Lets the two worlds fall into each other, and new ones take their place, over and over until it is stopped. */
  const animate = useCallback(async () => {
    const e = engine.current, { scene: s, front: f, look: at } = live.current;
    if (!e || !s?.stage || live.current.busy) return;
    live.current.busy = true;
    const timers: ReturnType<typeof setTimeout>[] = [], later = (ms: number, act: () => void) => timers.push(setTimeout(act, ms));
    try {
      light(null);
      setShowing("soon");
      const ready = await rehearse(s);
      if (!ready || ready.sky.lost() || engine.current !== e) { show.current = null; setPlayable(!!ready); return; }
      setShowing("on");
      const layer = e.layers[f], all = Object.values(s.regions).map((r) => r.id), stir = (ids: number[], ms: number) => { for (const id of ids) layer.stir(id, false, performance.now(), ms); }, rover = s.regions.rover?.id, bang = ready.story.BANG * 1000;
      const phone = window.innerWidth / window.innerHeight < 1.1;
      if (phone) { setGliding(true); setLook(ready.story.MIDDLE_OF_IT); later(4200, () => setGliding(false)); }
      // nothing out here makes a sound, but the rover cannot keep quiet about it
      const watch = () => {
        if (rover) { stir([rover], bang); ambience.current?.rover(true, "ask"); later(bang - 3200, () => ambience.current?.rover(true, "think")); later(bang + 3600, () => ambience.current?.rover(false, "sigh")); }
        later(bang - 1600, () => stir(all, 6500));
        later(ready.story.EVERY * 1000, watch);
      };
      watch();
      const over = layer.perform(ready, performance.now());
      e.refresh();
      await over;
      if (rover) ambience.current?.rover(true, "glad");
      if (phone) { setGliding(true); setLook(at); setTimeout(() => setGliding(false), 4200); }
    } finally {
      timers.forEach(clearTimeout);
      setShowing("no");
      live.current.busy = false;
    }
  }, [light, rehearse]);
  const stopShow = useCallback(() => { const { front: f } = live.current; engine.current?.layers[f].halt(performance.now()); engine.current?.refresh(); }, []);
  /** Sends the rocket round the Earths and back to where it stood. */
  const launch = useCallback(async () => {
    const e = engine.current, { scene: s, front: f, look: at } = live.current, layer = e?.layers[f];
    if (!e || !layer || !s?.regions.rocket || away.current) return;
    away.current = true;
    const timers: ReturnType<typeof setTimeout>[] = [], later = (ms: number, act: () => void) => timers.push(setTimeout(act, ms)), here = () => live.current.scene === s && live.current.place === "valley", phone = window.innerWidth / window.innerHeight < 1.1;
    const stir = (names: string[], ms: number) => { for (const n of names) if (s.regions[n]) layer.stir(s.regions[n].id, false, performance.now(), ms); };
    light(null);
    setFlying(true);
    if (phone) { setGliding(true); setLook(ART.w); later(4200, () => setGliding(false)); }
    // everyone looks up, and the rover has an opinion
    stir(["rover", "dog", "cat"], 4200); ambience.current?.rover(true, "ask");
    later(1700, () => { if (here()) ambience.current?.rover(true, "hello"); });
    later(10_600, () => { if (here()) { stir(["rover", "dog", "cat"], 3600); ambience.current?.rover(true, "think"); } });
    const back = layer.launch(performance.now());
    e.refresh();
    await back;
    timers.forEach(clearTimeout);
    away.current = false;
    setFlying(false);
    if (here()) { ambience.current?.rover(true, "glad"); if (phone) { setGliding(true); setLook(at); setTimeout(() => setGliding(false), 4200); } } else setGliding(false);
  }, [light]);
  const take = useCallback((name: string) => { if (name === "rocket") void launch(); else if (name === "coffee" || name === "kettle" || name === "croissant") void serve(name); else if (TAKES(name)) go(name as Place); }, [go, serve, launch]);

  /* start: picture, clock, weather, address, sound */
  useEffect(() => {
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches, e = createEngine(panes.current as [Panes, Panes, Panes], still, lay);
    engine.current = e; live.current.still = still;
    let gone = false;
    const setWeather = async (instant = false) => {
      const rain = await isRaining();
      if (gone) return;
      live.current.rain = rain;
      setLight(instant);
    };
    const observer = new ResizeObserver(([entry]) => setSize({ w: entry.contentRect.width, h: entry.contentRect.height }));
    observer.observe(stage.current!);
    const start = async () => {
      try {
        const first = base(placeInAddress()), here = viewInAddress(), scenery = VIEWS[here];
        live.current.view = here; setView(here);
        await setWeather(true);
        const s = await e.prepare(0, scenery.scenes[first], scenery.air[first]);
        if (gone) return;
        setSlots([{ place: first, scene: s }, null]); setFront(0);
        e.use(0);
        await settled();
        setStatus("ready");
        void travel(); // the address may name something on the table
        void import("../components/DisplayComponents/TextRevealImage").catch(() => {}); // what the handheld shows first
        { const face = new Image(); face.src = "/work/varad.webp"; void face.decode().catch(() => {}); }
        for (const next of Object.values(scenery.scenes)) if (!gone) await loadCached(next).catch(() => {}); // so every move starts at once
        for (const next of [...ITEMS, "sip", "eat", "pour"]) if (!gone) await loadReel(next).catch(() => {});
        for (const p of PROJECTS) if (!gone) { const picture = new Image(); picture.src = `/work/${p.slug}.webp`; void picture.decode().catch(() => {}); }
      } catch {
        if (!gone) setStatus("failed");
      }
    };
    void start();
    const clock = setInterval(() => setLight(), 20_000), forecast = setInterval(() => void setWeather(), 900_000);

    const events = new AbortController(), { signal } = events;
    addEventListener("popstate", () => { stopShow(); void travel(); }, { signal });
    document.addEventListener("visibilitychange", () => {
      e.setAwake(!document.hidden);
      ambience.current?.rest(document.hidden || !live.current.sound);
      if (!document.hidden) setLight();
    }, { signal });
    // Browsers only allow sound after a click or key press, so it starts with the first one.
    const wake = (event: Event) => {
      if (ambience.current || !live.current.sound || (event.target as Element).closest?.("[data-sound]")) return;
      ambience.current = createAmbience(listen);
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
      void show.current?.then((s) => s?.sky.destroy());
      show.current = null;
    };
  }, [travel, lay, setLight, listen, stopShow]);

  /* Back or Forward pressed in the middle of a move is followed once the move is over */
  useEffect(() => { if (ready && !moving && !sipping && showing === "no") void travel(); }, [ready, moving, sipping, showing, travel]);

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
      stopShow();
      if (p !== "valley") go(p === "table" ? "valley" : "table");
    }, { signal: events.signal });
    return () => events.abort();
  }, [go, stopShow]);

  /* a sky that can move is made ready as soon as it is on screen */
  const staged = ready && place === "valley" && !moving && scene?.stage ? scene : null;
  useEffect(() => { if (!staged) return; const t = setTimeout(() => void rehearse(staged).then((s) => { if (!s) setPlayable(false); }), 700); return () => clearTimeout(t); }, [staged, rehearse]);

  /* the rover talks when it moves: when you point at it, and now and then by itself */
  const roving = ready && place === "valley" && !moving && !flying && showing === "no" && !!scene?.regions.rover, met = hover === "rover";
  useEffect(() => {
    if (!roving) return;
    const say = (list: Said[]) => list[Math.floor(Math.random() * list.length)];
    if (met) {
      ambience.current?.rover(true, say(["hello", "glad"]));
      const more = setInterval(() => ambience.current?.rover(Math.random() > 0.5, say(["ask", "glad", "think", "hello"])), 3400);
      return () => { clearInterval(more); ambience.current?.rover(false, "sigh"); };
    }
    if (live.current.still) return;
    let timer: ReturnType<typeof setTimeout>;
    const wait = (ms: number) => { timer = setTimeout(() => {
      const id = live.current.scene?.regions.rover?.id;
      if (id && !document.hidden) { engine.current?.layers[live.current.front].stir(id, false, performance.now(), 2300); ambience.current?.rover(true, say(["think", "ask", "hello"])); }
      wait(13_000 + Math.random() * 12_000);
    }, ms); };
    wait(5000);
    return () => clearTimeout(timer);
  }, [roving, met]);

  /* pointing at things */
  const drag = useRef<{ x: number; look: number; moved: boolean } | null>(null);
  const nameAt = (e: ReactPointerEvent) => {
    const r = pictures.current[front]!.getBoundingClientRect(), id = engine.current?.layers[front].touch(((e.clientX - r.left) / r.width) * ART.w, ((e.clientY - r.top) / r.height) * ART.h) ?? 0;
    return id ? Object.entries(live.current.scene?.regions ?? {}).find(([, v]) => v.id === id)?.[0] ?? null : null;
  };
  const held = (e: ReactPointerEvent) => { const r = pictures.current[front]!.getBoundingClientRect(); return !!engine.current?.layers[front].holding(((e.clientX - r.left) / r.width) * ART.w, ((e.clientY - r.top) / r.height) * ART.h); };
  const onMove = (e: ReactPointerEvent) => {
    if (drag.current && box.tall && place === "valley") {
      const by = drag.current.x - e.clientX;
      if (Math.abs(by) > 6) { drag.current.moved = true; setGliding(false); }
      if (drag.current.moved) { const half = size.w / box.scale / 2; setLook(Math.min(ART.w - half, Math.max(half, drag.current.look + by / box.scale))); }
      return;
    }
    if (e.pointerType === "mouse" && (!live.current.busy || live.current.showing === "on")) { const name = nameAt(e); light(live.current.showing === "on" && name !== "rocket" ? null : name); }
  };
  const onDown = (e: ReactPointerEvent) => { if (e.pointerType !== "mouse") { drag.current = { x: e.clientX, look: -box.left / box.scale + size.w / box.scale / 2, moved: false }; e.currentTarget.setPointerCapture(e.pointerId); } };
  const onUp = (e: ReactPointerEvent) => {
    const wasDrag = drag.current?.moved;
    drag.current = null;
    // while the sky puts on its show only the rocket still answers
    if (!wasDrag && live.current.showing === "on" && nameAt(e) === "rocket") { void launch(); return; }
    if (wasDrag || live.current.busy) return;
    if (isItem(place)) { if (!held(e)) go("table"); return; } // a press beside it puts it back
    const name = nameAt(e);
    if (name && TAKES(name)) take(name); else if (name) light(name, e.pointerType === "mouse" ? 0 : 3200);
  };

  const toggleSound = () => {
    const on = !(sound && heard);
    setSound(on); setHeard(true);
    live.current.sound = on;
    if (on && !ambience.current) ambience.current = createAmbience(listen);
    if (on) void ambience.current?.on(); else ambience.current?.off();
  };
  const pickHour = (i: number) => {
    const next = hour === i ? null : i; // a second press goes back to the real time
    setHour(next);
    live.current.hour = next;
    setLight();
  };

  const shown = (name: string) => name === hover || (place === "valley" && name === "table") || (place === "table" && ITEMS.indexOf(name as Item) >= 0 && ITEMS.indexOf(name as Item) < laid);
  const on = sound && heard;
  return (
    <main ref={stage} className={styles.stage} data-place={place} data-tall={box.tall} data-ready={ready} data-moving={moving} data-showing={showing === "on"}>
      <h1 className={styles.hidden}>Varad Puranik, designer and developer</h1>
      {[0, 1].map((i) => {
        const s = slots[i], b = boxes[i], used = i === front;
        return (
          <div key={i} ref={(d) => { layers.current[i] = d; }} className={styles.layer} style={{ visibility: s && used ? "visible" : "hidden" }} inert={!used || moving}>
            <div className={styles.window} style={{ height: b.height }}>
              <div
                ref={(d) => { pictures.current[i] = d; }} className={styles.picture} data-gliding={gliding && used} data-point={!!hover && TAKES(hover)}
                style={{ width: ART.w * b.scale, height: ART.h * b.scale, transform: `translate(${b.left}px, ${b.top}px)`, "--s": `${b.scale}px` } as CSSProperties}
                onPointerMove={onMove} onPointerDown={onDown} onPointerUp={onUp} onPointerLeave={() => light(null)} onPointerCancel={() => { drag.current = null; }}
              >
                <canvas ref={(c) => { if (c) panes.current[i].picture = c; }} aria-hidden />
                <div ref={(d) => { if (d) panes.current[i].veil = d; }} className={styles.veil} />
                <canvas ref={(c) => { if (c) panes.current[i].hands = c; }} className={styles.hands} aria-hidden />
                {s && used && ready && !moving && !sipping && above(s.place, s.scene.regions).filter(([name]) => (name === "rocket" ? !flying : showing === "no")).map(([name, x, y]) => (
                  <span key={name} className={styles.hint} data-shown={shown(name)} data-lit={name === hover} style={{ left: `${(x / ART.w) * 100}%`, top: `${(y / ART.h) * 100}%` }} aria-hidden><Icon name={ICON[name]} size={place === "valley" ? 3 : 2} />{hint(name, sips, bites)}</span>
                ))}
                {/* the same objects for keyboards and screen readers */}
                {s && used && !isItem(s.place) && Object.entries(s.scene.regions).filter(([name]) => TAKES(name)).map(([name, r]) => <Reach key={name} name={name} label={hint(name, sips, bites)} area={r} disabled={moving || sipping || (name === "rocket" ? flying : showing !== "no")} onLight={light} onTake={take} />)}
                {/* the real pages, screens and cards, lying on their things from the start */}
                {seated.includes(i) && ITEMS.map((name) => {
                  const f = FACE[name], held = inHand === name, live = held && s?.place === name && !moving;
                  return <div key={name} ref={(d) => { surfaces.current[`${i} ${name}`] = d; }} className={styles.surface} data-held={held} data-live={live} inert={!live} style={{ left: `${(f.x / ART.w) * 100}%`, top: `${(f.y / ART.h) * 100}%`, width: `${(f.w / ART.w) * 100}%`, height: `${(f.h / ART.h) * 100}%` }} onPointerDown={(e) => e.stopPropagation()} onPointerUp={(e) => e.stopPropagation()}><Surface item={name} /></div>;
                })}
                {s && used && isItem(s.place) && content && <Beside item={s.place} frames={content} tall={b.tall} part={b.tall ? "picture" : undefined} />}
              </div>
            </div>
          </div>
        );
      })}

      {/* the view from halfway, only there during the walk */}
      <div ref={between} className={styles.layer} style={{ visibility: "hidden" }} aria-hidden>
        <div className={styles.picture}><canvas ref={(c) => { if (c) panes.current[2].picture = c; }} /><div ref={(d) => { if (d) panes.current[2].veil = d; }} hidden /><canvas ref={(c) => { if (c) panes.current[2].hands = c; }} hidden /></div>
      </div>

      {place === "table" && box.tall && !moving && (
        <nav className={styles.menu} style={{ top: `calc(56px + ${box.height}px)` }} aria-label="On the table">
          {ITEMS.map((name) => <button key={name} type="button" onClick={() => go(name)}><Icon name={ICON[name]} />{HINTS[name]}</button>)}
        </nav>
      )}
      {isItem(place) && content && box.tall && !moving && <div className={styles.words} style={{ top: `calc(56px + ${box.height}px)` }}><Beside item={place} frames={content} tall part="words" /></div>}

      {place !== "valley" && !moving && !sipping && <button type="button" className={`${styles.plain} ${styles.leave}`} onClick={() => go(place === "table" ? "valley" : "table")}><Icon name={place === "table" ? "chair" : "back"} />{place === "table" ? "Stand up" : "Back to the table"}</button>}
      <button type="button" data-sound className={styles.sound} aria-pressed={on} aria-label="Sound" title={on ? "Turn sound off" : "Turn sound on"} onClick={toggleSound}><Speaker on={on} /></button>
      {!(view && VIEWS[view].timeless) && <div className={styles.hours} role="group" aria-label="Time of day">
        {HOURS.map((name, i) => <button key={name} type="button" aria-pressed={hour === i} onClick={() => pickHour(i)}><Icon name={name.toLowerCase() as "dawn" | "day" | "dusk" | "night"} />{name}</button>)}
      </div>}
      {!isItem(place) && !(box.tall && place === "table") && (
        <div className={`${styles.hours} ${styles.views}`} role="group" aria-label="Scenery">
          {(Object.keys(VIEWS) as View[]).filter((v) => !VIEWS[v].of).map((v) => <button key={v} type="button" disabled={moving} aria-pressed={!!view && (VIEWS[view].of ?? view) === v} aria-label={VIEWS[v].name} title={VIEWS[v].name} onPointerEnter={() => void loadCached(VIEWS[v].scenes[base(place)]).catch(() => {})} onClick={() => { if (!view || VIEWS[view].of !== v) void change(v); }}><Icon name={VIEWS[v].icon} /><span>{VIEWS[v].name}</span></button>)}
        </div>
      )}
      {/* a scenery that comes in more than one version */}
      {view && !isItem(place) && !(box.tall && place === "table") && versions(view).length > 1 && (
        <div className={`${styles.hours} ${styles.versions}`} role="group" aria-label={`Versions of ${VIEWS[VIEWS[view].of ?? view].name}`}>
          {versions(view).map((v, i) => <button key={v} type="button" disabled={moving} aria-pressed={view === v} onPointerEnter={() => void loadCached(VIEWS[v].scenes[base(place)]).catch(() => {})} onClick={() => void change(v)}><Icon name={VIEWS[v].icon} />Version {i + 1}</button>)}
          {scene?.stage && playable && place === "valley" && <button type="button" className={styles.animate} disabled={moving || showing === "soon"} aria-busy={showing === "soon"} onClick={() => { if (showing === "on") stopShow(); else void animate(); }}>{showing === "soon" ? <Loader /> : <Icon name={showing === "on" ? "stop" : "play"} />}{showing === "on" ? "Stop" : showing === "soon" ? "Getting ready" : "Animate"}</button>}
        </div>
      )}
      {status === "failed" && <p className={styles.notice} role="alert">This view couldn’t be loaded. Check your connection, then reload the page.</p>}
    </main>
  );
}
