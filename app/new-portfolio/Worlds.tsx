"use client";

import { useEffect, useRef, useState } from "react";
import { skyAt } from "./clock";
import { createScenery, type Scenery } from "./engine";
import styles from "./worlds.module.css";

const WORLDS = [
  { id: "falls", name: "Skyfall" },
  { id: "ring", name: "Tide Ring" },
  { id: "crystal", name: "Crystal Lake" },
];
const CLOCK_MS = 20_000;

export default function Worlds() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const sceneryRef = useRef<Scenery | null>(null);
  const [world, setWorld] = useState(WORLDS[0].id);
  const [status, setStatus] = useState<"loading" | "ready" | "failed">("loading");

  useEffect(() => {
    const canvas = canvasRef.current!, stage = canvas.parentElement!;
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let cancelled = false, dragX: number | null = null;
    const scenery = createScenery(canvas, { still });
    sceneryRef.current = scenery;
    scenery.setTime(skyAt(new Date()), true);
    const clock = setInterval(() => scenery.setTime(skyAt(new Date())), CLOCK_MS);

    const observer = new ResizeObserver(() => scenery.resize(stage.clientWidth, stage.clientHeight));
    observer.observe(stage);

    scenery.show(WORLDS[0].id).then(
      () => {
        if (cancelled) return;
        setStatus("ready");
        WORLDS.forEach((w) => scenery.preload(w.id));
      },
      () => { if (!cancelled) setStatus("failed"); },
    );

    const events = new AbortController(), { signal } = events;
    document.addEventListener("visibilitychange", () => {
      scenery.setAwake(!document.hidden);
      // Background tabs run slow clocks, so catch up on return.
      if (!document.hidden) scenery.setTime(skyAt(new Date()));
    }, { signal });
    canvas.addEventListener("pointerdown", (e) => {
      if (e.pointerType === "mouse") return;
      dragX = e.clientX;
      canvas.setPointerCapture(e.pointerId);
    }, { signal });
    for (const end of ["pointerup", "pointercancel"] as const) canvas.addEventListener(end, () => { dragX = null; }, { signal });
    window.addEventListener("pointermove", (e) => {
      if (e.pointerType === "mouse") scenery.lookAt((e.clientX / innerWidth) * 2 - 1);
      else if (dragX !== null) { scenery.lookBy(dragX - e.clientX); dragX = e.clientX; }
    }, { signal });

    return () => {
      cancelled = true;
      clearInterval(clock);
      events.abort();
      observer.disconnect();
      scenery.destroy();
      sceneryRef.current = null;
    };
  }, []);

  const go = (id: string) => {
    setWorld(id);
    sceneryRef.current?.show(id).then(() => setStatus("ready"), () => setStatus("failed"));
  };

  return (
    <main className={styles.stage}>
      <h1 className={styles.hidden}>Varad Puranik, new portfolio sceneries</h1>
      <canvas ref={canvasRef} className={styles.canvas} data-ready={status === "ready"} role="img" aria-label={`${WORLDS.find((w) => w.id === world)?.name}, an animated pixel-art landscape`} />
      {status === "failed" && <p className={styles.notice} role="alert">This scenery couldn&apos;t be loaded. Check your connection, then pick a world again.</p>}

      <div className={styles.controls}>
        <div className={styles.group} role="group" aria-label="World">
          {WORLDS.map((w) => (
            <button key={w.id} type="button" aria-pressed={w.id === world} onClick={() => go(w.id)}>{w.name}</button>
          ))}
        </div>
      </div>
    </main>
  );
}
