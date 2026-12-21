// Small geometry toolbox of the trail map generator: marching squares
// (iso-lines and closed iso-regions), Douglas-Peucker simplification, curve
// interpolation and compact SVG path data. Ported from the comp's `geo.py`;
// the order in which lines are traced is kept, so the output can be compared
// with the Python drawing point for point.

import { num } from "./format.mjs";

const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

// ---------------------------------------------------------------- fields
/** A scalar field sampled on a grid: rows along y, columns along x. */
export class Field {
  constructor(rows, cols, data = new Float64Array(rows * cols)) {
    this.rows = rows;
    this.cols = cols;
    this.data = data;
  }

  get(j, i) {
    return this.data[j * this.cols + i];
  }

  set(j, i, value) {
    this.data[j * this.cols + i] = value;
  }

  map(fn) {
    const out = new Field(this.rows, this.cols);
    for (let k = 0; k < this.data.length; k += 1) {
      out.data[k] = fn(this.data[k], k);
    }
    return out;
  }

  min() {
    let m = Infinity;
    for (const v of this.data) m = Math.min(m, v);
    return m;
  }

  max() {
    let m = -Infinity;
    for (const v of this.data) m = Math.max(m, v);
    return m;
  }
}

// ---------------------------------------------------------------- marching squares
// Edge keys: h,i,j is the horizontal edge between nodes (i, j) and (i, j+1);
//            v,i,j is the vertical edge between nodes (i, j) and (i+1, j).
const CASES = {
  1: [["L", "B"]],
  2: [["B", "R"]],
  3: [["L", "R"]],
  4: [["T", "R"]],
  5: [
    ["T", "L"],
    ["B", "R"],
  ],
  6: [["T", "B"]],
  7: [["T", "L"]],
  8: [["T", "L"]],
  9: [["T", "B"]],
  10: [
    ["T", "R"],
    ["L", "B"],
  ],
  11: [["T", "R"]],
  12: [["L", "R"]],
  13: [["B", "R"]],
  14: [["L", "B"]],
};

/**
 * Polylines where the field crosses `level`. With `closedRegions`, the field
 * is padded with a very low border so every line closes: the result outlines
 * the region above the level (fill it with the even-odd rule).
 */
export function isolines(field, level, xs, ys, closedRegions = false) {
  let Z = field;
  let X = xs;
  let Y = ys;
  if (closedRegions) {
    Z = new Field(field.rows + 2, field.cols + 2);
    Z.data.fill(-1e12);
    for (let j = 0; j < field.rows; j += 1) {
      for (let i = 0; i < field.cols; i += 1) {
        Z.set(j + 1, i + 1, field.get(j, i));
      }
    }
    const dx = xs[1] - xs[0];
    const dy = ys[1] - ys[0];
    X = [xs[0] - dx * 1e-3, ...xs, xs[xs.length - 1] + dx * 1e-3];
    Y = [ys[0] - dy * 1e-3, ...ys, ys[ys.length - 1] + dy * 1e-3];
  }

  const above = (j, i) => (Z.get(j, i) > level ? 1 : 0);
  const adjacency = new Map();
  const key = (side, i, j) => {
    if (side === "T") return `h,${i},${j}`;
    if (side === "B") return `h,${i + 1},${j}`;
    if (side === "L") return `v,${i},${j}`;
    return `v,${i},${j + 1}`;
  };
  const link = (a, b) => {
    if (!adjacency.has(a)) adjacency.set(a, []);
    adjacency.get(a).push(b);
  };

  for (let i = 0; i < Z.rows - 1; i += 1) {
    for (let j = 0; j < Z.cols - 1; j += 1) {
      const c =
        above(i, j) * 8 + above(i, j + 1) * 4 + above(i + 1, j + 1) * 2 + above(i + 1, j);
      if (c === 0 || c === 15) continue;
      for (const [a, b] of CASES[c]) {
        const ka = key(a, i, j);
        const kb = key(b, i, j);
        link(ka, kb);
        link(kb, ka);
      }
    }
  }

  const point = (k) => {
    const [kind, si, sj] = k.split(",");
    const i = Number(si);
    const j = Number(sj);
    if (kind === "h") {
      const z0 = Z.get(i, j);
      const z1 = Z.get(i, j + 1);
      let t = z1 !== z0 ? (level - z0) / (z1 - z0) : 0.5;
      t = Math.min(Math.max(t, 0), 1);
      return [X[j] + t * (X[j + 1] - X[j]), Y[i]];
    }
    const z0 = Z.get(i, j);
    const z1 = Z.get(i + 1, j);
    let t = z1 !== z0 ? (level - z0) / (z1 - z0) : 0.5;
    t = Math.min(Math.max(t, 0), 1);
    return [X[j], Y[i] + t * (Y[i + 1] - Y[i])];
  };

  const visited = new Set();
  const lines = [];
  const starts = [];
  for (const [k, v] of adjacency) {
    if (v.length === 1) starts.push(k);
  }
  for (const s of [...starts, ...adjacency.keys()]) {
    if (visited.has(s)) continue;
    const chain = [s];
    visited.add(s);
    let current = s;
    for (;;) {
      let next = null;
      for (const n of adjacency.get(current)) {
        if (!visited.has(n)) {
          next = n;
          break;
        }
      }
      if (next === null) break;
      chain.push(next);
      visited.add(next);
      current = next;
    }
    const closed =
      adjacency.get(chain[0]).length === 2 &&
      adjacency.get(chain[chain.length - 1]).includes(chain[0]) &&
      chain.length > 2;
    const pts = chain.map(point);
    if (closed) pts.push(pts[0]);
    if (pts.length >= 2) lines.push(pts);
  }
  return lines;
}

// ---------------------------------------------------------------- polylines
export function length(pts) {
  let total = 0;
  for (let i = 0; i < pts.length - 1; i += 1) total += dist(pts[i], pts[i + 1]);
  return total;
}

/** Douglas-Peucker; a closed ring is split at its farthest point first. */
export function simplify(pts, tol) {
  if (pts.length < 3) return pts;
  const first = pts[0];
  const last = pts[pts.length - 1];
  const closed = first[0] === last[0] && first[1] === last[1];
  const keep = new Uint8Array(pts.length);
  keep[0] = 1;
  keep[pts.length - 1] = 1;
  let stack = [[0, pts.length - 1]];
  if (closed) {
    let m = 0;
    let best = -1;
    for (let k = 0; k < pts.length; k += 1) {
      const d = Math.hypot(pts[k][0] - first[0], pts[k][1] - first[1]);
      if (d > best) {
        best = d;
        m = k;
      }
    }
    keep[m] = 1;
    stack = [
      [0, m],
      [m, pts.length - 1],
    ];
  }
  while (stack.length) {
    const [a, b] = stack.pop();
    if (b <= a + 1) continue;
    const sx = pts[b][0] - pts[a][0];
    const sy = pts[b][1] - pts[a][1];
    const L = Math.hypot(sx, sy);
    let m = -1;
    let best = -1;
    for (let k = a + 1; k < b; k += 1) {
      const rx = pts[k][0] - pts[a][0];
      const ry = pts[k][1] - pts[a][1];
      const d = L === 0 ? Math.hypot(rx, ry) : Math.abs(rx * sy - ry * sx) / L;
      if (d > best) {
        best = d;
        m = k;
      }
    }
    if (best > tol) {
      keep[m] = 1;
      stack.push([a, m]);
      stack.push([m, b]);
    }
  }
  return pts.filter((_, k) => keep[k]);
}

/** Points every `step` units of arc length (keeps both ends). */
export function resample(pts, step) {
  const out = [pts[0]];
  let acc = 0;
  for (let i = 0; i < pts.length - 1; i += 1) {
    let a = pts[i];
    const b = pts[i + 1];
    let seg = dist(a, b);
    if (seg === 0) continue;
    while (acc + seg >= step) {
      const t = (step - acc) / seg;
      a = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
      out.push(a);
      seg = dist(a, b);
      acc = 0;
    }
    acc += seg;
  }
  if (dist(out[out.length - 1], pts[pts.length - 1]) > 1e-6) out.push(pts[pts.length - 1]);
  return out;
}

/** Point and unit tangent at arc length `d` along a polyline. */
export function pointAt(pts, d) {
  let acc = 0;
  for (let i = 0; i < pts.length - 1; i += 1) {
    const a = pts[i];
    const b = pts[i + 1];
    const seg = dist(a, b);
    if (seg === 0) continue;
    if (acc + seg >= d) {
      const t = (d - acc) / seg;
      return [
        [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t],
        [(b[0] - a[0]) / seg, (b[1] - a[1]) / seg],
      ];
    }
    acc += seg;
  }
  const a = pts[pts.length - 2];
  const b = pts[pts.length - 1];
  const seg = dist(a, b) || 1;
  return [b, [(b[0] - a[0]) / seg, (b[1] - a[1]) / seg]];
}

/** Catmull-Rom interpolation through the control points. */
export function catmull(pts, per = 8) {
  const P = [pts[0], ...pts, pts[pts.length - 1]];
  const out = [];
  for (let i = 1; i < P.length - 2; i += 1) {
    const [p0, p1, p2, p3] = [P[i - 1], P[i], P[i + 1], P[i + 2]];
    for (let s = 0; s < per; s += 1) {
      const t = s / per;
      const t2 = t * t;
      const t3 = t * t * t;
      const axis = (k) =>
        0.5 *
        (2 * p1[k] +
          (-p0[k] + p2[k]) * t +
          (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t2 +
          (-p0[k] + 3 * p1[k] - 3 * p2[k] + p3[k]) * t3);
      out.push([axis(0), axis(1)]);
    }
  }
  out.push(pts[pts.length - 1]);
  return out;
}

export function clipRuns(pts, inside) {
  const runs = [];
  let current = [];
  for (const p of pts) {
    if (inside(p)) {
      current.push(p);
    } else {
      if (current.length >= 2) runs.push(current);
      current = [];
    }
  }
  if (current.length >= 2) runs.push(current);
  return runs;
}

// ---------------------------------------------------------------- SVG path data
const fmt = num;

export function pathPoly(pts, close = false) {
  let d = `M${fmt(pts[0][0])} ${fmt(pts[0][1])}`;
  for (const [x, y] of pts.slice(1)) d += `L${fmt(x)} ${fmt(y)}`;
  return d + (close ? "Z" : "");
}

/** Quadratic smoothing through segment midpoints (C1), absolute commands. */
export function pathSmooth(pts) {
  if (pts.length < 3) return pathPoly(pts);
  const closed = dist(pts[0], pts[pts.length - 1]) < 1e-6;
  if (closed) {
    const ring = pts.slice(0, -1);
    const n = ring.length;
    const mid = (i) => [
      (ring[i][0] + ring[(i + 1) % n][0]) / 2,
      (ring[i][1] + ring[(i + 1) % n][1]) / 2,
    ];
    const m0 = mid(0);
    let d = `M${fmt(m0[0])} ${fmt(m0[1])}`;
    for (let i = 1; i <= n; i += 1) {
      const c = ring[i % n];
      const m = mid(i % n);
      d += `Q${fmt(c[0])} ${fmt(c[1])} ${fmt(m[0])} ${fmt(m[1])}`;
    }
    return `${d}Z`;
  }
  let d = `M${fmt(pts[0][0])} ${fmt(pts[0][1])}`;
  for (let i = 1; i < pts.length - 1; i += 1) {
    const c = pts[i];
    const nx = pts[i + 1];
    const m = i < pts.length - 2 ? [(c[0] + nx[0]) / 2, (c[1] + nx[1]) / 2] : nx;
    d += `Q${fmt(c[0])} ${fmt(c[1])} ${fmt(m[0])} ${fmt(m[1])}`;
  }
  return d;
}

export { dist };
