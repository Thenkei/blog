// The trail map's height field and everything derived from it: a port of the
// comp's `terrain.py` (numpy) to plain Node, with the same random streams.
//
// The terrain is not random scenery: ridge and valley lines are drawn by hand
// (the skeleton), a membrane is stretched between them, and everything printed
// on the plate (contours, rock hachures, sunrise shadow isochrones, streams,
// forest edge, route profile, spot heights) is derived from that one field,
// so the route can never come off the slope.

import { radians } from "./format.mjs";
import * as geo from "./geo.mjs";
import { Field } from "./geo.mjs";
import { defaultRng } from "./random.mjs";

export const W = 1360; // plate viewBox
export const H = 780;
export const PAD = 80; // bleed computed around the plate
const CELL = 4; // grid step
export const M_PER_PX = 5; // map scale: 1 unit = 5 m (1 km = 200 units)
export const INTERVAL = 20; // contour interval (m)

const arange = (start, stop, step) => {
  const out = [];
  for (let v = start; v < stop; v += step) out.push(v);
  return out;
};

export const xs = arange(-PAD, W + PAD + 1, CELL);
export const ys = arange(-PAD, H + PAD + 1, CELL);
const ROWS = ys.length;
const COLS = xs.length;

/** A field of the grid's shape filled by `fn(x, y)`. */
function gridField(fn) {
  const f = new Field(ROWS, COLS);
  for (let j = 0; j < ROWS; j += 1) {
    for (let i = 0; i < COLS; i += 1) {
      f.data[j * COLS + i] = fn(xs[i], ys[j], j, i);
    }
  }
  return f;
}

// ------------------------------------------------------------------ skeleton
export const PASS = [1120, 250];
const PEAK_A = [990, 120]; // Monolith
const PEAK_B = [1265, 380]; // The Bastion
export const LAKE = [902, 424];
export const LAKE_LEVEL = 2190;

const RIDGES = [
  // the Backbone: north-west shoulder, Monolith, the pass, the Bastion, south-east shoulder
  [
    [600, -80, 2560], [720, -20, 2700], [860, 50, 2830], [990, 120, 2931], [1055, 185, 2740],
    [1120, 250, 2560], [1190, 312, 2700], [1265, 380, 2874], [1335, 455, 2760], [1420, 545, 2640],
    [1500, 650, 2500],
  ],
  // spur closing the trail valley to the north
  [
    [990, 120, 2931], [905, 185, 2710], [805, 245, 2530], [690, 295, 2380], [570, 325, 2240],
    [450, 345, 2120], [330, 355, 2010], [200, 348, 1920], [60, 330, 1840], [-80, 318, 1780],
  ],
  // spur closing the cirque to the south
  [
    [1265, 380, 2874], [1185, 468, 2650], [1095, 555, 2450], [995, 635, 2270], [885, 705, 2110],
    [765, 785, 1970], [680, 850, 1900],
  ],
  [[-80, 905, 1640], [140, 900, 1720], [360, 885, 1800], [560, 865, 1860], [680, 850, 1900]],
  [[1265, 380, 2874], [1345, 305, 2700], [1425, 240, 2560], [1500, 190, 2470]],
  [[600, -80, 2560], [420, -60, 2380], [240, -40, 2220], [60, -20, 2100], [-80, 0, 2040]],
];
const MAIN_VALLEY = [
  [-80, 790, 1318], [60, 762, 1332], [150, 738, 1350], [300, 692, 1425], [430, 642, 1535],
  [540, 592, 1650], [600, 563, 1715], [665, 532, 1900], [740, 492, 2095], [800, 460, 2165],
  [835, 442, 2186], [900, 422, 2190], [950, 398, 2200], [1010, 350, 2320], [1065, 298, 2450],
  [1120, 250, 2560],
];
const VALLEYS = [
  MAIN_VALLEY,
  [[1120, 250, 2560], [1175, 195, 2440], [1245, 125, 2300], [1330, 50, 2170], [1420, -30, 2070], [1480, -80, 2010]],
  [
    [848, 132, 2660], [770, 142, 2490], [650, 165, 2280], [500, 192, 2090], [360, 205, 1960],
    [220, 208, 1870], [80, 200, 1790], [-80, 190, 1730],
  ],
  [[1215, 545, 2520], [1160, 640, 2260], [1095, 740, 2090], [1040, 830, 1960]],
];
// local scarps (cliff bands): polyline, uphill side = left of its direction
const SCARPS = [
  [[[676, 560], [700, 598], [742, 640], [800, 676]], 95, 7.5], // the falls step, south of the stream
  [[[790, 318], [862, 300], [930, 300], [985, 284]], 80, 8.0], // north wall of the cirque
  [[[1128, 392], [1086, 432], [1030, 462], [972, 486]], 85, 8.0], // south wall of the cirque
];

/** Smooth a skeleton line and give it a little lateral life. */
function wobble(line, amp, seed) {
  const r = defaultRng(seed);
  const pts = geo.catmull(line.map(([x, y]) => [x, y]), 10);
  const ctrl = line.map(([x, y]) => [x, y]);
  const hs = line.map(([, , h]) => h);
  const cum = [0];
  for (let k = 0; k < ctrl.length - 1; k += 1) cum.push(cum[k] + geo.dist(ctrl[k], ctrl[k + 1]));
  const lAll = geo.length(pts);
  const ph = r.uniform(0, 6.28, 3);
  const out = [];
  let total = 0;
  pts.forEach((p0, i) => {
    let p = p0;
    if (i) total += geo.dist(pts[i - 1], p);
    const s = Math.min((total / lAll) * cum[cum.length - 1], cum[cum.length - 1]);
    let k = 0;
    for (let j = 0; j < cum.length; j += 1) if (cum[j] <= s + 1e-9) k = j;
    k = Math.min(k, cum.length - 2);
    const tt = (s - cum[k]) / (cum[k + 1] - cum[k] || 1);
    const h = hs[k] + (hs[k + 1] - hs[k]) * tt;
    if (i > 0 && i < pts.length - 1 && amp) {
      const tx = pts[i + 1][0] - pts[i - 1][0];
      const ty = pts[i + 1][1] - pts[i - 1][1];
      const L = Math.hypot(tx, ty) || 1;
      const off =
        (amp *
          (Math.sin(total / 53 + ph[0]) +
            0.6 * Math.sin(total / 29 + ph[1]) +
            0.4 * Math.sin(total / 17 + ph[2]))) /
        2;
      p = [p[0] - (ty / L) * off, p[1] + (tx / L) * off];
    }
    out.push([p[0], p[1], h]);
  });
  return out;
}

/** numpy's pairwise summation (np.sum of a 1-D float64 array). */
function pairwiseSum(a, start = 0, n = a.length) {
  if (n < 8) {
    let res = 0;
    for (let i = start; i < start + n; i += 1) res += a[i];
    return res;
  }
  if (n <= 128) {
    const r = [];
    for (let k = 0; k < 8; k += 1) r.push(a[start + k]);
    let i = 8;
    for (; i < n - (n % 8); i += 8) {
      for (let k = 0; k < 8; k += 1) r[k] += a[start + i + k];
    }
    let res = r[0] + r[1] + (r[2] + r[3]) + (r[4] + r[5] + (r[6] + r[7]));
    for (; i < n; i += 1) res += a[start + i];
    return res;
  }
  let n2 = Math.floor(n / 2);
  n2 -= n2 % 8;
  return pairwiseSum(a, start, n2) + pairwiseSum(a, start + n2, n - n2);
}

function gaussianKernel(sigma) {
  const r = Math.floor(sigma * 3) + 1;
  const k = [];
  for (let i = -r; i <= r; i += 1) k.push(Math.exp(-0.5 * (i / sigma) ** 2));
  const sum = pairwiseSum(k);
  return { r, k: k.map((v) => v / sum) };
}

/** Separable Gaussian blur with edge padding (the comp's `blur`). */
export function blur(F, sigma) {
  const { r, k } = gaussianKernel(sigma);
  const { rows, cols } = F;
  const clampRow = (j) => Math.min(Math.max(j, 0), rows - 1);
  const clampCol = (i) => Math.min(Math.max(i, 0), cols - 1);
  // Along the rows (axis 0) first, over the padded columns, then along the columns.
  const tmp = new Float64Array(rows * (cols + 2 * r));
  const pc = cols + 2 * r;
  for (let j = 0; j < rows; j += 1) {
    for (let ip = 0; ip < pc; ip += 1) {
      const i = clampCol(ip - r);
      let acc = 0;
      for (let t = 0; t < k.length; t += 1) acc += F.data[clampRow(j + t - r) * cols + i] * k[t];
      tmp[j * pc + ip] = acc;
    }
  }
  const out = new Field(rows, cols);
  for (let j = 0; j < rows; j += 1) {
    for (let i = 0; i < cols; i += 1) {
      let acc = 0;
      for (let t = 0; t < k.length; t += 1) acc += tmp[j * pc + i + t] * k[t];
      out.data[j * cols + i] = acc;
    }
  }
  return out;
}

function valueNoise(wavelength, seed) {
  const r = defaultRng(seed);
  const gw = Math.floor((xs[xs.length - 1] - xs[0]) / wavelength) + 3;
  const gh = Math.floor((ys[ys.length - 1] - ys[0]) / wavelength) + 3;
  const G = r.uniform(-1, 1, gh * gw);
  return gridField((x, y) => {
    const u = (x - xs[0]) / wavelength;
    const v = (y - ys[0]) / wavelength;
    const i0 = Math.floor(u);
    const j0 = Math.floor(v);
    let fu = u - i0;
    let fv = v - j0;
    fu = fu * fu * (3 - 2 * fu);
    fv = fv * fv * (3 - 2 * fv);
    const a = G[j0 * gw + i0];
    const b = G[j0 * gw + i0 + 1];
    const c = G[(j0 + 1) * gw + i0];
    const d = G[(j0 + 1) * gw + i0 + 1];
    return (a * (1 - fu) + b * fu) * (1 - fv) + (c * (1 - fu) + d * fu) * fv;
  });
}

/** Bilinear sampling of a grid field at plate coordinates. */
export function bilinear(F, px, py) {
  const u = Math.min(Math.max((px - xs[0]) / CELL, 0), COLS - 1.001);
  const v = Math.min(Math.max((py - ys[0]) / CELL, 0), ROWS - 1.001);
  const i = Math.floor(u);
  const j = Math.floor(v);
  const fu = u - i;
  const fv = v - j;
  const d = F.data;
  const row = j * COLS;
  return (
    (d[row + i] * (1 - fu) + d[row + i + 1] * fu) * (1 - fv) +
    (d[row + COLS + i] * (1 - fu) + d[row + COLS + i + 1] * fu) * fv
  );
}

/** Jacobi relaxation of Laplace's equation with fixed (Dirichlet) cells. */
function relax(rows, cols, fixed, vals, init, iters) {
  let Z = new Float64Array(rows * cols);
  for (let k = 0; k < Z.length; k += 1) Z[k] = fixed[k] ? vals[k] : init[k];
  let next = new Float64Array(rows * cols);
  for (let it = 0; it < iters; it += 1) {
    for (let j = 0; j < rows; j += 1) {
      const up = Math.max(j - 1, 0) * cols;
      const down = Math.min(j + 1, rows - 1) * cols;
      const row = j * cols;
      for (let i = 0; i < cols; i += 1) {
        const k = row + i;
        if (fixed[k]) {
          next[k] = vals[k];
          continue;
        }
        const left = row + Math.max(i - 1, 0);
        const right = row + Math.min(i + 1, cols - 1);
        next[k] = (Z[up + i] + Z[down + i] + Z[left] + Z[right]) * 0.25;
      }
    }
    [Z, next] = [next, Z];
  }
  return Z;
}

function lakeFieldAt(x, y) {
  const [lx, ly] = LAKE;
  const ang = Math.atan2(y - ly, x - lx);
  const rad = Math.hypot((x - lx) / 1.55, (y - ly) / 0.95);
  const blob = 26 * (1 + 0.16 * Math.sin(3 * ang + 0.6) + 0.09 * Math.sin(5 * ang + 2.0));
  return blob - rad;
}

/** Distance, signed side and position along segment a-b. */
function segDist(px, py, a, b) {
  const [ax, ay] = a;
  const [bx, by] = b;
  const dx = bx - ax;
  const dy = by - ay;
  const L2 = dx * dx + dy * dy;
  const u = Math.min(Math.max(((px - ax) * dx + (py - ay) * dy) / L2, 0), 1);
  const qx = ax + u * dx;
  const qy = ay + u * dy;
  const d = Math.hypot(px - qx, py - qy);
  const side = Math.sign((px - ax) * dy - (py - ay) * dx);
  return [d, side, u];
}

/** Round half to even, as np.rint does. */
function rint(v) {
  const f = Math.floor(v);
  const diff = v - f;
  if (diff > 0.5) return f + 1;
  if (diff < 0.5) return f;
  return f % 2 === 0 ? f : f + 1;
}

/** Membrane interpolation: the surface passes exactly through the skeleton. */
function buildHeight() {
  const ridgeLines = RIDGES.map((line, k) => wobble(line, 9, 100 + k));
  const valleyLines = VALLEYS.map((line, k) => wobble(line, k === 0 ? 0 : 7, 200 + k));
  const samples = [];
  for (const ln of [...ridgeLines, ...valleyLines]) {
    for (let s = 0; s < ln.length - 1; s += 1) {
      const [x0, y0, h0] = ln[s];
      const [x1, y1, h1] = ln[s + 1];
      const n = Math.max(1, Math.floor(Math.hypot(x1 - x0, y1 - y0) / 1.5));
      for (let k = 0; k <= n; k += 1) {
        const tt = k / n;
        samples.push([x0 + (x1 - x0) * tt, y0 + (y1 - y0) * tt, h0 + (h1 - h0) * tt]);
      }
    }
  }

  const x0 = xs[0];
  const x1 = xs[xs.length - 1];
  const y0 = ys[0];
  const y1 = ys[ys.length - 1];
  let Zc = null;
  let prev = null;
  for (const cell of [32, 16, 8, CELL]) {
    const gx = arange(x0, x1 + 1, cell);
    const gy = arange(y0, y1 + 1, cell);
    const rows = gy.length;
    const cols = gx.length;
    const acc = new Float64Array(rows * cols);
    const cnt = new Float64Array(rows * cols);
    for (const [sx, sy, sh] of samples) {
      const ci = Math.min(Math.max(rint((sx - x0) / cell), 0), cols - 1);
      const cj = Math.min(Math.max(rint((sy - y0) / cell), 0), rows - 1);
      acc[cj * cols + ci] += sh;
      cnt[cj * cols + ci] += 1;
    }
    const fixed = new Uint8Array(rows * cols);
    const vals = new Float64Array(rows * cols);
    for (let j = 0; j < rows; j += 1) {
      for (let i = 0; i < cols; i += 1) {
        const k = j * cols + i;
        const isFixed = cnt[k] > 0;
        vals[k] = isFixed ? acc[k] / Math.max(cnt[k], 1) : 0;
        const lake = lakeFieldAt(gx[i], gy[j]) > 0;
        fixed[k] = isFixed || lake ? 1 : 0;
        if (lake) vals[k] = LAKE_LEVEL;
      }
    }
    const init = new Float64Array(rows * cols);
    let iters;
    if (Zc === null) {
      init.fill(2100);
      iters = 3000;
    } else {
      for (let j = 0; j < rows; j += 1) {
        for (let i = 0; i < cols; i += 1) {
          const pj = (gy[j] - y0) / prev.cell;
          const pi = (gx[i] - x0) / prev.cell;
          const j0 = Math.min(Math.max(Math.floor(pj), 0), prev.rows - 2);
          const i0 = Math.min(Math.max(Math.floor(pi), 0), prev.cols - 2);
          const fj = Math.min(Math.max(pj - j0, 0), 1);
          const fi = Math.min(Math.max(pi - i0, 0), 1);
          const at = (jj, ii) => Zc[jj * prev.cols + ii];
          init[j * cols + i] =
            (at(j0, i0) * (1 - fi) + at(j0, i0 + 1) * fi) * (1 - fj) +
            (at(j0 + 1, i0) * (1 - fi) + at(j0 + 1, i0 + 1) * fi) * fj;
        }
      }
      iters = { 16: 1200, 8: 900, [CELL]: 700 }[cell];
    }
    Zc = relax(rows, cols, fixed, vals, init, iters);
    prev = { cell, rows, cols };
  }
  let Z = new Field(ROWS, COLS, Zc);

  // rock crests: the high ridges stand up as aretes
  const crest = new Float64Array(ROWS * COLS);
  for (const ln of [...ridgeLines.slice(0, 3), ridgeLines[4]]) {
    const firsts = ln.filter((_, k) => k % 2 === 0 && k < ln.length - 1);
    const seconds = ln.filter((_, k) => k >= 2 && k % 2 === 0);
    const pairs = Math.min(firsts.length, seconds.length);
    for (let s = 0; s < pairs; s += 1) {
      const [ax, ay, ah] = firsts[s];
      const [bx, by, bh] = seconds[s];
      for (let j = 0; j < ROWS; j += 1) {
        for (let i = 0; i < COLS; i += 1) {
          const [d, , u] = segDist(xs[i], ys[j], [ax, ay], [bx, by]);
          const hh = ah + (bh - ah) * u;
          const c = 190 * Math.min(Math.max((hh - 2380) / 420, 0), 1) * Math.exp(-d / 21.0);
          const k = j * COLS + i;
          if (c > crest[k]) crest[k] = c;
        }
      }
    }
  }
  Z = Z.map((v, k) => v + crest[k]);

  // cliff bands: a local steepening that leaves the ground level far from the line
  for (const [line, height, width] of SCARPS) {
    const pts = geo.catmull(line, 8);
    const n = pts.length - 1;
    Z = gridField((x, y, j, i) => {
      let dmin = 1e9;
      let sgn = 0;
      let along = 0;
      for (let k = 0; k < n; k += 1) {
        const [d, side, u] = segDist(x, y, pts[k], pts[k + 1]);
        if (d < dmin) {
          dmin = d;
          sgn = side;
          along = (k + u) / n;
        }
      }
      const sd = dmin * sgn;
      let taper = Math.min(Math.max(Math.min(along, 1 - along) / 0.18, 0), 1);
      taper = taper * taper * (3 - 2 * taper);
      return (
        Z.data[j * COLS + i] +
        height * (1 / (1 + Math.exp(-sd / width)) - 0.5) * Math.exp(-((dmin / 46.0) ** 2)) * taper
      );
    });
  }

  const sparse = samples.filter((_, k) => k % 6 === 0);
  const env = gridField((x, y) => {
    let d2 = Infinity;
    for (const [sx, sy] of sparse) {
      const dx = x - sx;
      const dy = y - sy;
      const q = dx * dx + dy * dy;
      if (q < d2) d2 = q;
    }
    return Math.min(Math.max(Math.sqrt(d2) / 46.0, 0.22), 1.0);
  });
  const n1 = valueNoise(250, 11);
  const n2 = valueNoise(124, 12);
  const n3 = valueNoise(60, 13);
  const n4 = valueNoise(29, 14);
  const lakeF = gridField((x, y) => lakeFieldAt(x, y));
  const noisy = Z.map((v, k) => {
    const noise = 46 * n1.data[k] + 34 * n2.data[k] + 17 * n3.data[k] + 7 * n4.data[k];
    const nearLake = Math.min(Math.max((lakeF.data[k] + 30) / 30, 0), 1);
    return v + noise * env.data[k] * (1 - nearLake);
  });
  Z = blur(noisy, 1.25).map((v, k) => (lakeF.data[k] > 0 ? LAKE_LEVEL : v));
  return { Z, lakeF };
}

// ------------------------------------------------------------------ route
function denseValley() {
  return geo.resample(geo.catmull(MAIN_VALLEY.map(([x, y]) => [x, y]), 24), 2.0);
}

/** Point on the valley axis at arc length s and its left normal (smoothed). */
function frameAt(vpts, cum, s0) {
  const s = Math.min(Math.max(s0, 0), cum[cum.length - 1]);
  let i = cum.findIndex((c) => c >= s);
  if (i === -1) i = cum.length;
  i = Math.min(Math.max(i, 1), vpts.length - 1);
  const a = vpts[i - 1];
  const b = vpts[i];
  const seg = cum[i] - cum[i - 1] || 1;
  const tt = (s - cum[i - 1]) / seg;
  const p = [a[0] + (b[0] - a[0]) * tt, a[1] + (b[1] - a[1]) * tt];
  const i0 = Math.max(i - 9, 0);
  const i1 = Math.min(i + 9, vpts.length - 1);
  const tx = vpts[i1][0] - vpts[i0][0];
  const ty = vpts[i1][1] - vpts[i0][1];
  const L = Math.hypot(tx, ty) || 1;
  return [p, [ty / L, -tx / L]]; // left normal = the north-west bank
}

function sAtX(vpts, cum, x) {
  for (let i = 0; i < vpts.length; i += 1) if (vpts[i][0] >= x) return cum[i];
  return cum[cum.length - 1];
}

/** Route as (s, offset, fillet radius) vertices along the valley axis. */
function buildRoute(vpts, cum) {
  const sx = (x) => sAtX(vpts, cum, x);
  const r = defaultRng(21);
  const verts = [];
  // lower valley: hamlet on the north bank, a footbridge to the south bank and back at the hut
  verts.push(
    [sx(96), 30, 0], [sx(200), 22, 40], [sx(300), 17, 40], [sx(352), 0, 30], [sx(400), -15, 30],
    [sx(500), -16, 40], [sx(545), 0, 26], [sx(585), 26, 22],
  );
  // headwall: tight switchbacks on the north bank, clear of the falls
  {
    const a = sx(606);
    const b = sx(752);
    const n = 17;
    const centre = 44;
    verts.push([a - 6, centre - 10, 8]);
    for (let k = 0; k < n; k += 1) {
      const u = (k + 0.5) / n + r.uniform(-0.012, 0.012);
      const am = 14.5 * r.uniform(0.82, 1.12) * (k === 0 || k === n - 1 ? 0.8 : 1);
      verts.push([a + (b - a) * u, centre + (k % 2 === 0 ? am : -am), 4.4]);
    }
    verts.push([b + 8, centre - 12, 12]);
  }
  // cirque floor and the north shore of the tarn
  verts.push([sx(800), 30, 30], [sx(860), 40, 40], [sx(905), 43, 40], [sx(950), 34, 30]);
  // final couloir to the pass
  {
    const a = sx(972);
    const b = sx(1102);
    const n = 13;
    verts.push([a - 6, 20, 10]);
    for (let k = 0; k < n; k += 1) {
      const u = (k + 0.5) / n + r.uniform(-0.012, 0.012);
      const am = (13.5 - (5.5 * k) / n) * r.uniform(0.85, 1.1);
      verts.push([a + (b - a) * u, 4 + (k % 2 === 0 ? am : -am), 3.9]);
    }
    verts.push([b + 5, 2, 6]);
  }
  verts.push([cum[cum.length - 1], 0, 0]);

  const ctrl = verts.map(([s, off, rad]) => {
    const [p, nrm] = frameAt(vpts, cum, s);
    const wig = rad < 12 ? 0 : 2.4 * Math.sin(s / 31.0) + 1.6 * Math.sin(s / 19.0 + 1.3);
    return [[p[0] + nrm[0] * (off + wig), p[1] + nrm[1] * (off + wig)], rad];
  });
  ctrl[0] = [[96.0, 722.0], 0];
  ctrl[ctrl.length - 1] = [[PASS[0], PASS[1]], 0];
  const dense = [ctrl[0][0]];
  for (let i = 1; i < ctrl.length - 1; i += 1) {
    const [p1, rad] = ctrl[i];
    const p2 = ctrl[i + 1][0];
    const prev = ctrl[i - 1][0];
    const d0 = geo.dist(prev, p1);
    const d1 = geo.dist(p1, p2);
    const rr = Math.min(rad, d0 * 0.45, d1 * 0.45);
    if (rr < 0.5) {
      dense.push(p1);
      continue;
    }
    const a = [p1[0] + ((prev[0] - p1[0]) / d0) * rr, p1[1] + ((prev[1] - p1[1]) / d0) * rr];
    const b = [p1[0] + ((p2[0] - p1[0]) / d1) * rr, p1[1] + ((p2[1] - p1[1]) / d1) * rr];
    dense.push(a);
    for (let k = 1; k < 8; k += 1) {
      const tt = k / 8;
      dense.push([
        (1 - tt) ** 2 * a[0] + 2 * tt * (1 - tt) * p1[0] + tt * tt * b[0],
        (1 - tt) ** 2 * a[1] + 2 * tt * (1 - tt) * p1[1] + tt * tt * b[1],
      ]);
    }
    dense.push(b);
  }
  dense.push(ctrl[ctrl.length - 1][0]);
  return geo.resample(dense, 1.5);
}

// ------------------------------------------------------------------ shadows
/** True where the ground is still in the shadow cast by the relief. */
function castShadow(Z, azDeg, altDeg, steps = 260) {
  const az = radians(azDeg);
  const dx = Math.sin(az) * CELL;
  const dy = -Math.cos(az) * CELL;
  const rise = Math.tan(radians(altDeg)) * CELL * M_PER_PX;
  const shadow = new Field(ROWS, COLS);
  const xMin = xs[0];
  const xMax = xs[xs.length - 1];
  const yMin = ys[0];
  const yMax = ys[ys.length - 1];
  for (let j = 0; j < ROWS; j += 1) {
    for (let i = 0; i < COLS; i += 1) {
      const k0 = j * COLS + i;
      const z = Z.data[k0];
      for (let k = 1; k < steps; k += 1) {
        const px = xs[i] + dx * k;
        const py = ys[j] + dy * k;
        if (!(px >= xMin && px <= xMax && py >= yMin && py <= yMax)) continue;
        if (bilinear(Z, px, py) > z + rise * k + 2.0) {
          shadow.data[k0] = 1;
          break;
        }
      }
    }
  }
  return shadow;
}

/** Steepest-descent line from `start` until it meets the main stream. */
function descend(gx, gy, start, main, maxSteps = 900) {
  let p = [...start];
  const out = [[...p]];
  for (let s = 0; s < maxSteps; s += 1) {
    const g = [bilinear(gx, p[0], p[1]), bilinear(gy, p[0], p[1])];
    const n = Math.hypot(g[0], g[1]);
    if (n < 1e-4) break;
    p = [p[0] - (g[0] / n) * 2.5, p[1] - (g[1] / n) * 2.5];
    out.push([...p]);
    if (!(p[0] > -20 && p[0] < W + 20 && p[1] > -20 && p[1] < H + 20)) break;
    let best = Infinity;
    let at = 0;
    main.forEach((m, k) => {
      const d = Math.hypot(m[0] - p[0], m[1] - p[1]);
      if (d < best) {
        best = d;
        at = k;
      }
    });
    if (best < 3.5) {
      out.push([...main[at]]);
      break;
    }
  }
  return out;
}

/** numpy's np.gradient for a uniform spacing (first order at the edges). */
function gradient(Z, spacing) {
  const gy = new Field(ROWS, COLS);
  const gx = new Field(ROWS, COLS);
  for (let j = 0; j < ROWS; j += 1) {
    for (let i = 0; i < COLS; i += 1) {
      const k = j * COLS + i;
      gy.data[k] =
        j === 0
          ? (Z.get(1, i) - Z.get(0, i)) / spacing
          : j === ROWS - 1
            ? (Z.get(j, i) - Z.get(j - 1, i)) / spacing
            : (Z.get(j + 1, i) - Z.get(j - 1, i)) / (2 * spacing);
      gx.data[k] =
        i === 0
          ? (Z.get(j, 1) - Z.get(j, 0)) / spacing
          : i === COLS - 1
            ? (Z.get(j, i) - Z.get(j, i - 1)) / spacing
            : (Z.get(j, i + 1) - Z.get(j, i - 1)) / (2 * spacing);
    }
  }
  return { gx, gy };
}

/** Everything the plate is drawn from, in plate units (1 unit = 5 m). */
export function buildTerrain() {
  const { Z, lakeF } = buildHeight();
  const { gx, gy } = gradient(Z, CELL);
  const slope = new Field(ROWS, COLS);
  for (let k = 0; k < slope.data.length; k += 1) {
    slope.data[k] = Math.hypot(gx.data[k], gy.data[k]) / M_PER_PX;
  }
  const hz = (p) => bilinear(Z, p[0], p[1]);

  const vpts = denseValley();
  const cum = [0];
  for (let i = 0; i < vpts.length - 1; i += 1) cum.push(cum[i] + geo.dist(vpts[i], vpts[i + 1]));
  const route = buildRoute(vpts, cum);
  const rl = [0];
  for (let i = 0; i < route.length - 1; i += 1) rl.push(rl[i] + geo.dist(route[i], route[i + 1]));
  const elev = route.map(hz);
  const k = 9;
  const padded = [...Array(k).fill(elev[0]), ...elev, ...Array(k).fill(elev[elev.length - 1])];
  const es = elev.map((_, i) => {
    let acc = 0;
    for (let t = 0; t < 2 * k + 1; t += 1) acc += padded[i + t] * (1 / (2 * k + 1));
    return acc;
  });
  const diffs = es.slice(1).map((v, i) => v - es[i]);
  const dplus = pairwiseSum(diffs.map((d) => Math.max(d, 0)));
  const dminus = pairwiseSum(diffs.map((d) => Math.max(-d, 0)));
  const totalKm = (rl[rl.length - 1] * M_PER_PX) / 1000;

  return { Z, lakeF, gx, gy, slope, hz, vpts, cum, route, rl, es, dplus, dminus, totalKm };
}

export const internals = {
  valueNoise,
  castShadow,
  descend,
  frameAt,
  sAtX,
  gridField,
  pairwiseSum,
  PEAK_A,
  PEAK_B,
  ROWS,
  COLS,
};
