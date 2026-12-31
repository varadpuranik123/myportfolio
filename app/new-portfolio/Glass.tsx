import { useEffect, useId, useRef, useState } from "react";
import styles from "./world.module.css";

/** Only Chromium can bend what lies behind an element; everywhere else the glass is frosted instead. */
const bends = () => /Chrom(e|ium)\//.test(navigator.userAgent);
/**
 * How far every dot behind the glass is moved, as a picture: red for sideways, green for up and down.
 * The middle is flat. Along the edge the glass is round, so the light comes from further in.
 */
function lens(w: number, h: number, radius: number, bezel: number, arc?: Arc) {
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  const g = c.getContext("2d")!, image = g.createImageData(w, h), r = Math.min(radius, w / 2, h / 2), rim = Math.min(bezel, arc ? (arc.outer - arc.inner) / 2 : w / 2, h / 2);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const px = x + 0.5 - w / 2, py = y + 0.5 - h / 2, qx = Math.abs(px) - (w / 2 - r), qy = Math.abs(py) - (h / 2 - r), round = qx > 0 && qy > 0, far = round ? Math.hypot(qx, qy) : Math.max(qx, qy);
    const nx = round ? (Math.sign(px) * qx) / (far || 1) : qx > qy ? Math.sign(px) : 0, ny = round ? (Math.sign(py) * qy) / (far || 1) : qx > qy ? 0 : Math.sign(py);
    let deep = r - far, ax = nx, ay = ny;
    if (arc) { const off = apart(arc, px, py), sx = apart(arc, px + 0.5, py) - apart(arc, px - 0.5, py), sy = apart(arc, px, py + 0.5) - apart(arc, px, py - 0.5), long = Math.hypot(sx, sy) || 1; deep = -off; ax = sx / long; ay = sy / long; }
    const t = Math.min(1, Math.max(0, 1 - deep / rim)), bend = 1 - Math.sqrt(1 - t * t), i = (y * w + x) * 4;
    image.data[i] = 128 - 127 * ax * bend; image.data[i + 1] = 128 - 127 * ay * bend; image.data[i + 2] = 128; image.data[i + 3] = 255;
  }
  g.putImageData(image, 0, 0);
  return c.toDataURL();
}

/** The top right quarter of a ring, like one arrow button on a remote: long outside, short inside, its corners rounded. gap: how far it stays from the two axes. */
export type Arc = { inner: number; outer: number; gap: number; corner: number };
/** How far a spot is outside of it; less than nothing is inside. The middle of the ring is 0, 0. */
function apart({ inner, outer, gap, corner }: Arc, x: number, y: number) {
  const a = Math.abs(Math.hypot(x, y) - (inner + outer) / 2) - (outer - inner) / 2 + corner, b = Math.max(gap - x, gap + y) + corner;
  return Math.min(Math.max(a, b), 0) + Math.hypot(Math.max(a, 0), Math.max(b, 0)) - corner;
}
export function arcPath({ inner, outer, gap, corner }: Arc, middle: number) {
  const x = gap + corner, high = Math.sqrt((outer - corner) ** 2 - x * x), low = Math.sqrt((inner + corner) ** 2 - x * x), k = outer / (outer - corner), q = inner / (inner + corner);
  const at = (a: number, b: number) => `${(middle + a).toFixed(2)} ${(middle - b).toFixed(2)}`, turn = (size: number, way: 0 | 1, a: number, b: number) => `A${size} ${size} 0 0 ${way} ${at(a, b)}`;
  return `M${at(gap, high)}${turn(corner, 1, x * k, high * k)}${turn(outer, 1, high * k, x * k)}${turn(corner, 1, high, gap)}L${at(low, gap)}${turn(corner, 1, low * q, x * q)}${turn(inner, 0, x * q, low * q)}${turn(corner, 1, gap, low)}Z`;
}

type Props = { /** Not a sheet but a piece of a ring. It has to be the same one every time. */ arc?: Arc;  /** Corner radius; round by default. */ radius?: number; /** How wide the rounded edge is, and how strongly it bends. */ bezel?: number; power?: number; blur?: number; /** 1 lets all the light through. */ clear?: number; className?: string };
/** A sheet of liquid glass that fills its parent. It has to come first in there, and the parent has to be positioned. */
export function Glass({ arc, radius = 999, bezel = 20, power = 34, blur = 0.9, clear = 0.62, className = "" }: Props) {
  const sheet = useRef<HTMLSpanElement>(null), id = `glass${useId().replace(/\W/g, "")}`, [made, setMade] = useState<{ w: number; h: number; map: string } | null>(null);
  useEffect(() => {
    if (!bends()) return;
    const watch = new ResizeObserver(() => {
      const w = Math.round(sheet.current?.offsetWidth ?? 0), h = Math.round(sheet.current?.offsetHeight ?? 0);
      if (w && h) setMade((old) => (old?.w === w && old.h === h ? old : { w, h, map: lens(w, h, radius, bezel, arc) }));
    });
    watch.observe(sheet.current!);
    return () => watch.disconnect();
  }, [radius, bezel, arc]);
  /** Red is bent the most and blue the least, which leaves the thin rainbow real glass has. */
  const ray = (k: number, keep: string, name: string) => <><feDisplacementMap in="soft" in2="map" scale={2 * power * k} xChannelSelector="R" yChannelSelector="G" /><feColorMatrix type="matrix" values={keep} result={name} /></>;
  return (
    <>
      {made && (
        <svg className={styles.optics} aria-hidden>
          <filter id={id} filterUnits="userSpaceOnUse" primitiveUnits="userSpaceOnUse" x="0" y="0" width={made.w} height={made.h} colorInterpolationFilters="sRGB">
            <feImage href={made.map} x="0" y="0" width={made.w} height={made.h} preserveAspectRatio="none" result="map" />
            <feGaussianBlur in="SourceGraphic" stdDeviation={blur} result="soft" />
            {ray(1.08, "1 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 1 0", "red")}
            {ray(1, "0 0 0 0 0 0 1 0 0 0 0 0 0 0 0 0 0 0 1 0", "green")}
            {ray(0.92, "0 0 0 0 0 0 0 0 0 0 0 0 1 0 0 0 0 0 1 0", "blue")}
            <feBlend in="red" in2="green" mode="screen" result="warm" /><feBlend in="warm" in2="blue" mode="screen" />
            <feColorMatrix type="saturate" values="1.35" />
            <feComponentTransfer><feFuncR type="linear" slope={clear * 0.84} /><feFuncG type="linear" slope={clear * 0.9} /><feFuncB type="linear" slope={clear * 1.04} /></feComponentTransfer>
          </filter>
        </svg>
      )}
      <span ref={sheet} className={`${arc ? styles.bent : styles.glass} ${className}`} style={{ ...(arc && { clipPath: `path("${arcPath(arc, arc.outer)}")` }), borderRadius: arc ? 0 : radius, backdropFilter: made ? `url(#${id})` : `blur(${8 + blur * 4}px) saturate(1.4) brightness(${clear})`, WebkitBackdropFilter: made ? undefined : `blur(${8 + blur * 4}px) saturate(1.4) brightness(${clear})` }} aria-hidden />
    </>
  );
}
