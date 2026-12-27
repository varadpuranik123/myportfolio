"use client";

import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from "react";
import type { Project } from "./projects";
import styles from "./world.module.css";

/** An opened window: the piece itself, big and working, with a few plain facts beside it. */
export function Piece({ project, from, onClose, onStep }: { project: Project; from: () => HTMLElement | null; onClose: () => void; onStep: (by: number) => void }) {
  const dialog = useRef<HTMLDivElement>(null), view = useRef<HTMLDivElement>(null), close = useRef<HTMLButtonElement>(null);

  // The window leaves the wall and grows into place.
  useLayoutEffect(() => {
    const el = view.current!, a = from()?.getBoundingClientRect(), b = el.getBoundingClientRect();
    if (!a || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const move = el.animate([{ transform: `translate(${a.left - b.left}px, ${a.top - b.top}px) scale(${a.width / b.width}, ${a.height / b.height})` }, { transform: "none" }], { duration: 640, easing: "cubic-bezier(.65,0,.15,1)" });
    return () => move.cancel();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only the first opening flies; later pieces swap in place
  }, []);

  useEffect(() => {
    close.current?.focus({ preventScroll: true });
    const keys = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key !== "Tab") return;
      const all = [...dialog.current!.querySelectorAll<HTMLElement>("button, a[href], iframe")], first = all[0], last = all[all.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    };
    addEventListener("keydown", keys);
    return () => removeEventListener("keydown", keys);
  }, [onClose]);

  return (
    <div ref={dialog} className={styles.piece} role="dialog" aria-modal="true" aria-label={project.name}>
      <Screens key={project.slug} project={project} view={view} />
      <div className={styles.story} key={`${project.slug}-story`}>
        <h2>{project.name}</h2>
        <p>{project.line}</p>
        <dl>{project.facts.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
        <div className={styles.actions}>
          {project.link && <a className={styles.button} href={project.link} target="_blank" rel="noopener noreferrer">See it live</a>}
          <button type="button" className={styles.button} onClick={() => onStep(1)}>Next piece</button>
          <button ref={close} type="button" className={styles.button} onClick={onClose}>Back to the hall</button>
        </div>
      </div>
    </div>
  );
}

type View = RefObject<HTMLDivElement | null>;

function Screens({ project, view }: { project: Project; view: View }) {
  const list = project.screens, [n, setN] = useState(-1);
  useEffect(() => {
    const keys = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") setN((v) => Math.min(list.length - 1, v + 1));
      if (e.key === "ArrowLeft") setN((v) => Math.max(-1, v - 1));
    };
    addEventListener("keydown", keys);
    return () => removeEventListener("keydown", keys);
  }, [list]);
  const shown = n < 0 ? { src: `/work/${project.slug}.webp`, name: "Overview" } : list[n];
  return (
    <div className={styles.set}>
      <div ref={view} className={`${styles.view} ${styles.screens}`} data-overview={n < 0}>
        {/* eslint-disable-next-line @next/next/no-img-element -- already sized and compressed */}
        <img src={shown.src} alt={`${project.name}: ${shown.name}`} />
      </div>
      <div className={styles.flip}>
        <button type="button" className={styles.button} disabled={n < 0} onClick={() => setN(n - 1)}>Previous</button>
        <span aria-live="polite">{shown.name}</span>
        <button type="button" className={styles.button} disabled={n === list.length - 1} onClick={() => setN(n + 1)}>Next</button>
      </div>
    </div>
  );
}
