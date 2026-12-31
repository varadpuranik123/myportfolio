// Great distances. A world gives the height of its land in metres; this finds what the eye meets,
// from the water at its feet to ranges thirty kilometres away, and where to put things on it.
import { clamp, hash3, norm, dot } from "./lib.mjs";

/** eye = how high up we are, hz = the row of the horizon, F = how long the lens is. */
export function vista({ eye, hz, F = 900, cx = 768, z0 = 200, z1 = 40000, top = 5000, height, sun = [-0.62, 0.52, -0.42] }) {
  const S = norm(sun);
  /** How far away the land is behind a dot of the picture; -1 for open sky. */
  const cast = (x, y) => {
    const sx = (x - cx) / F, sy = (hz - y) / F;
    let pz = z0;
    for (let z = z0; z < z1;) {
      const up = eye + sy * z;
      if (up > top) return -1;
      const gap = up - height(sx * z, z);
      if (gap < 0) {
        let lo = pz, hi = z;
        for (let i = 0; i < 9; i++) { const m = (lo + hi) / 2; if (eye + sy * m < height(sx * m, m)) hi = m; else lo = m; }
        return hi;
      }
      pz = z;
      z += Math.max(z * 0.0045, gap * 0.38);
    }
    return -1;
  };
  /** The way the ground faces, how much light it gets, and whether a mountain stands in the light. */
  const light = (X, z, far = z) => {
    const e = 1 + far * 0.0013, h = height(X, z), n = norm([height(X - e, z) - height(X + e, z), 2 * e, height(X, z - e) - height(X, z + e)]);
    let dim = 0;
    for (let i = 1, s = 30 + far * 0.012; i < 12; i++, s *= 1.42) { const over = height(X + S[0] * s, z + S[2] * s) - h - S[1] * s; if (over > 0) { dim = Math.max(dim, clamp(over / (s * 0.12))); if (dim >= 1) break; } }
    return { h, n, steep: 1 - n[1], sun: clamp(dot(n, S)) * (1 - dim), dim };
  };
  /** A place in the world as a place in the picture, and how many dots a metre is there. */
  const project = (X, h, z) => [cx + (X * F) / z, hz + ((eye - h) * F) / z, F / z];
  const seen = (X, h, z) => { for (let k = 0.1; k < 0.985; k += Math.max(0.004, 0.012 * (1 - k))) if (z * k > z0 && eye + (h - eye) * k < height(X * k, z * k) - 1.5) return false; return true; };
  /** Treetops over a hillside: how tall the wood is lit at this spot, and a number for the tree. */
  const wood = (X, z, g) => {
    const a = Math.floor(X / g), c = Math.floor(z / g);
    let best = 0, id = 0, side = 0;
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const k = hash3(a + i, c + j, 3), dx = X - (a + i + 0.5 + (k - 0.5) * 0.7) * g, dz = z - (c + j + 0.5 + (hash3(a + i, c + j, 4) - 0.5) * 0.7) * g, r = 0.24 + 0.5 * hash3(a + i, c + j, 6), q = 1 - (dx * dx + dz * dz) / (g * g * r); if (q > best) { best = q; id = k; side = dx / g; } }
    return [best, id, side];
  };
  return { cast, light, project, seen, wood, eye, hz, F, cx };
}
