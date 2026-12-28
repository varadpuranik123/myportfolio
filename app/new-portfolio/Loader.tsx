import styles from "./world.module.css";

/** Eight dots in a square, lit one after another. As big as the icon it stands in for. */
const RING = [[0, 0], [3, 0], [6, 0], [6, 3], [6, 6], [3, 6], [0, 6], [0, 3]];

export function Loader() {
  return (
    <svg className={styles.loader} width="16" height="16" viewBox="0 0 8 8" shapeRendering="crispEdges" fill="currentColor" aria-hidden focusable="false">
      {RING.map(([x, y], i) => <rect key={i} x={x} y={y} width="2" height="2" style={{ animationDelay: `${i * 100 - 800}ms` }} />)}
    </svg>
  );
}
