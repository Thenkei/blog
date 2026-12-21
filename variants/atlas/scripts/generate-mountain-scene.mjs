// Generates the static geometry of the Trail home scene: a lithograph in
// three planes (sky, far, near) of one 100 km course climbing to a pass at
// first light.
//
// The scene is authored as control points; this script adds seeded
// roughness, hangs contour and hatch lines under the ridges, plants the firs
// and measures the course, then writes everything as path data. The output
// is committed, so the app never runs this code: re-run it only to change the
// art.
//
//   node scripts/generate-mountain-scene.mjs
//
// It is a port of the design comp's generator: the elements of the comp are
// drawn from the comp's own random stream, in the comp's order, so the plate
// is the one that was approved. What the site needs beyond the comp is drawn
// from streams of its own, so it never disturbs the comp's elements:
//
// - the land and the sky go on to the left of the comp's frame (to LEFT), so
//   a wide or short window never shows an edge;
// - the stars fill the whole sky: the copy of the page stands over a
//   different part of the scene at every window size, so the camera hides
//   the stars behind it when it frames the scene, not this script;
// - first light is printed as flattened bands rather than rings;
// - the contours calm down towards the viewer instead of repeating the notch
//   of the pass;
// - the course is measured for the reading device (profile, checkpoints).
//
// Coordinate system: a 1920 x 1080 scene, drawn bottom-right anchored. Phones
// look at its right-hand part under a taller sky (the compact frame).

import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const OUTPUT = join(
  dirname(fileURLToPath(import.meta.url)),
  "../src/shared/components/parallax/mountainSceneGeometry.ts",
);
const COURSE_OUTPUT = join(
  dirname(fileURLToPath(import.meta.url)),
  "../src/shared/components/parallax/mountainCourse.ts",
);

const WIDE = "0 0 1920 1080";
const COMPACT = "1040 -440 880 1520";
/** How far the land and the sky go on to the left of the frame. */
const LEFT = -2240;
const RIGHT = 2140;
/** The ground goes on below the frame, and the sky far above it. */
const FLOOR = 1320;
const TOP = -1400;
/** Where the sun stands behind the pass at first light. */
const SUN = [1806, 480];

/* -------------------------------------------------------------- helpers */

function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const r1 = (n) => Math.round(n * 10) / 10;

/** A number for path data: at most `digits` decimals, no "-0", no leading zero. */
function num(n, digits = 1) {
  const f = 10 ** digits;
  const v = Math.round(n * f) / f;
  if (v === 0) return "0";
  return String(v).replace(/^(-?)0\./, "$1.");
}

/** Joins two path numbers, leaving out the space before a minus sign. */
const join2 = (a, b) => `${a}${b.startsWith("-") ? "" : " "}${b}`;

/**
 * Polyline as compact path data: an absolute start, then relative steps.
 * The steps are taken between rounded points, so the line never drifts.
 * `digits` 0 puts the whole line on whole units.
 */
function poly(points, close = false, digits = 1) {
  const f = 10 ** digits;
  const q = points.map(([x, y]) => [Math.round(x * f), Math.round(y * f)]);
  let d = `M${join2(num(q[0][0] / f, digits), num(q[0][1] / f, digits))}`;
  if (q.length > 1) {
    let out = "";
    for (let i = 1; i < q.length; i++) {
      const dx = num((q[i][0] - q[i - 1][0]) / f, digits);
      const dy = num((q[i][1] - q[i - 1][1]) / f, digits);
      out = i === 1 ? join2(dx, dy) : join2(join2(out, dx), dy);
    }
    d += `l${out}`;
  }
  return d + (close ? "Z" : "");
}

/** Closes a skyline down to the floor, so it can be filled. */
const closed = (pts, floor = FLOOR) =>
  poly([...pts, [pts[pts.length - 1][0], floor], [pts[0][0], floor]], true);

/** Midpoint displacement between hand-placed control points. */
function ridge(control, { depth = 3, rough = 0.5, amp = 18, rand }) {
  let pts = control.map((p) => [...p]);
  let a = amp;
  for (let k = 0; k < depth; k++) {
    const next = [];
    for (let i = 0; i < pts.length - 1; i++) {
      const [x0, y0] = pts[i];
      const [x1, y1] = pts[i + 1];
      const span = Math.min(1, Math.abs(x1 - x0) / 160);
      next.push(pts[i], [
        lerp(x0, x1, 0.5) + (rand() - 0.5) * a * 0.3 * span,
        lerp(y0, y1, 0.5) + (rand() - 0.5) * a * span,
      ]);
    }
    next.push(pts[pts.length - 1]);
    pts = next;
    a *= rough;
  }
  return pts;
}

/** The comp's line, with a stretch of land added on its left. */
function extendLeft(extension, comp) {
  const [last] = extension.slice(-1);
  if (last[0] !== comp[0][0] || last[1] !== comp[0][1]) {
    throw new Error("An extension must end on the first point of the comp's line.");
  }
  return [...extension.slice(0, -1), ...comp];
}

/** y of a polyline (monotonic in x) at x. */
function yAt(pts, x) {
  if (x <= pts[0][0]) return pts[0][1];
  for (let i = 0; i < pts.length - 1; i++) {
    const [x0, y0] = pts[i];
    const [x1, y1] = pts[i + 1];
    if (x >= x0 && x <= x1) return x1 === x0 ? y0 : lerp(y0, y1, (x - x0) / (x1 - x0));
  }
  return pts[pts.length - 1][1];
}

/** The same line, averaged over +/- w: a calmer copy of it. */
function yAtCalm(pts, x, w) {
  if (w <= 0) return yAt(pts, x);
  const n = 16;
  let sum = 0;
  for (let i = 0; i <= n; i++) sum += yAt(pts, x - w + (2 * w * i) / n);
  return sum / (n + 1);
}

function inside(pt, polygon) {
  let c = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const [xi, yi] = polygon[i];
    const [xj, yj] = polygon[j];
    if (yi > pt[1] !== yj > pt[1] && pt[0] < ((xj - xi) * (pt[1] - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
}

/** Point on a polyline (given top to bottom) at a given y. */
function atY(line, y) {
  for (let i = 0; i < line.length - 1; i++) {
    const [x0, y0] = line[i];
    const [x1, y1] = line[i + 1];
    if (y >= y0 && y <= y1) return [lerp(x0, x1, (y - y0) / (y1 - y0 || 1)), y];
  }
  return line[line.length - 1];
}

/**
 * Lines hung under a ridge: each a little lower and calmer than the last.
 * `mean` is the comp's (taken over the comp's stretch of the ridge), so the
 * lines match the comp where it drew them; they start at `from`, on the
 * comp's grid of x.
 */
function hung(ridgePts, { mean, count, gap, grow = 1.12, relax = 0.9, from, to = 2120, step = 26, wobble = 0, rand }) {
  const lines = [];
  let off = 0;
  let g = gap;
  let k = 1;
  for (let i = 0; i < count; i++) {
    off += g;
    g *= grow;
    k *= relax;
    const ph = rand() * 6.28;
    const pts = [];
    for (let x = from; x <= to; x += step) {
      pts.push([x, mean + (yAt(ridgePts, x) - mean) * k + off + Math.sin(x / 130 + ph) * wobble * (1 - k)]);
    }
    lines.push(pts);
  }
  return lines;
}

const meanY = (pts) => pts.reduce((a, p) => a + p[1], 0) / pts.length;
/** The first x at or left of LEFT on a grid of `step` through `origin`. */
const gridFrom = (origin, step) => origin - Math.ceil((origin - LEFT) / step) * step;

/** Straight hatching kept where test(x, y) holds (no clip path at run time). */
function hatch({ angle, gap, bounds, test, jitter = 0, minLen = 10, rand }) {
  const [x0, y0, x1, y1] = bounds;
  const a = (angle * Math.PI) / 180;
  const dx = Math.cos(a);
  const dy = Math.sin(a);
  const nx = -dy;
  const ny = dx;
  const cx = (x0 + x1) / 2;
  const cy = (y0 + y1) / 2;
  const R = Math.hypot(x1 - x0, y1 - y0) / 2;
  let d = "";
  for (let o = -R; o <= R; o += gap) {
    const oo = o + (rand() - 0.5) * jitter;
    let run = null;
    for (let t = -R; t <= R; t += 2.5) {
      const x = cx + nx * oo + dx * t;
      const y = cy + ny * oo + dy * t;
      const ok = x >= x0 && x <= x1 && y >= y0 && y <= y1 && test(x, y);
      if (ok && !run) run = [x, y, x, y];
      else if (ok) {
        run[2] = x;
        run[3] = y;
      }
      if ((!ok || t + 2.5 > R) && run) {
        if (Math.hypot(run[2] - run[0], run[3] - run[1]) >= minLen) {
          d += poly([[run[0], run[1]], [run[2], run[3]]], false, 0);
        }
        run = null;
      }
    }
  }
  return d;
}

/* Cubic Bezier chain "M p0 C c1 c2 p1 C ..." given as a flat number list. */
function sampleCubicChain(nums, perSeg = 80) {
  const pts = [];
  let p0 = [nums[0], nums[1]];
  for (let i = 2; i < nums.length; i += 6) {
    const c1 = [nums[i], nums[i + 1]];
    const c2 = [nums[i + 2], nums[i + 3]];
    const p1 = [nums[i + 4], nums[i + 5]];
    for (let s = i === 2 ? 0 : 1; s <= perSeg; s++) {
      const t = s / perSeg;
      const u = 1 - t;
      pts.push([
        u * u * u * p0[0] + 3 * u * u * t * c1[0] + 3 * u * t * t * c2[0] + t * t * t * p1[0],
        u * u * u * p0[1] + 3 * u * u * t * c1[1] + 3 * u * t * t * c2[1] + t * t * t * p1[1],
      ]);
    }
    p0 = p1;
  }
  return pts;
}

/** Arc-length table over a polyline; at(f) is the point at fraction f. */
function arcTable(pts) {
  const acc = [0];
  for (let i = 1; i < pts.length; i++) {
    acc.push(acc[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  }
  const total = acc[acc.length - 1];
  const at = (f) => {
    const target = clamp(f, 0, 1) * total;
    let i = 1;
    while (i < acc.length - 1 && acc[i] < target) i++;
    const t = (target - acc[i - 1]) / (acc[i] - acc[i - 1] || 1);
    const a = pts[i - 1];
    const b = pts[i];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    return { x: lerp(a[0], b[0], t), y: lerp(a[1], b[1], t), dx: (b[0] - a[0]) / len, dy: (b[1] - a[1]) / len };
  };
  return { total, at };
}

/* Firs: slender and finely tiered, with a hairline of light on the side
   turned to the dawn. */
function fir(x, base, h, rand) {
  const n = Math.max(4, Math.round(h / 24));
  const w = h * (0.17 + rand() * 0.03);
  const step = h / n;
  const R = [];
  const L = [];
  for (let i = 1; i <= n; i++) {
    const t = i / n;
    const y = base - h + h * t;
    const half = w * Math.pow(t, 0.9);
    R.push([x + half * (0.9 + rand() * 0.2), y], [x + half * 0.52, y - step * 0.22]);
    L.push([x - half * (0.9 + rand() * 0.2), y], [x - half * 0.52, y - step * 0.22]);
  }
  R.pop();
  L.pop();
  const right = [[x, base - h], ...R];
  return { body: poly([...right, ...L.reverse()], true), edge: poly(right) };
}

function stand(list, rand) {
  let body = "";
  let edge = "";
  for (const [x, base, h] of list) {
    const f = fir(x, base, h, rand);
    body += f.body;
    edge += f.edge;
  }
  return { body, edge };
}

/* The comp's stream, consumed in the comp's order (sky, far, near). */
const rand = rng(20261219);

/* ------------------------------------------------------------------ sky */

const quietAt = (zones, x, y, margin = 0) =>
  zones.some(([x0, y0, x1, y1]) => x > x0 - margin && x < x1 + margin && y > y0 - margin && y < y1 + margin);

/** A star: a dot drawn as a hair-short round-capped stroke. */
const dot = (x, y) => `M${join2(num(x), num(y))}h.1`;

const sky = (() => {
  // The comp's field: three magnitudes, thinning out towards the dawn.
  const field = [];
  const compQuiet = [[150, 30, 1090, 480], [1090, -380, 1930, -10]];
  for (let i = 0; i < 460; i++) {
    const x = -120 + rand() * 2080;
    const y = -820 + rand() * 1420;
    const d = Math.hypot(x - SUN[0], y - SUN[1]);
    if (d < 560) continue;
    if (rand() > clamp((d - 560) / 700, 0.08, 1)) continue;
    if (y > 420 && rand() > 0.35) continue;
    const m = rand();
    const tier = m < 0.62 ? 2 : m < 0.92 ? 1 : 0;
    // The comp left out the stars of its own copy's place, before drawing
    // their size. The site keeps them (the camera hides what the copy
    // covers) at a middling size, and skips the same draw so as to stay on
    // the comp's stream.
    let r = [0.85, 1.25, 1.8][tier];
    if (!quietAt(compQuiet, x, y)) {
      r = tier === 2 ? 0.75 + rand() * 0.25 : tier === 1 ? 1.1 + rand() * 0.35 : 1.6 + rand() * 0.4;
    }
    field.push({ x, y, tier, r });
  }
  // The same field, carried on, a little thinner, over the land the site
  // adds on the left and over the sky it adds above: only short, very wide
  // or small framings show them, where the scene is drawn small.
  const more = rng(301);
  const carryOn = (attempts, x0, x1, y0, y1) => {
    for (let i = 0; i < attempts; i++) {
      const x = x0 + more() * (x1 - x0);
      const y = y0 + more() * (y1 - y0);
      if (y > 420 && more() > 0.35) continue;
      const m = more();
      const tier = m < 0.62 ? 2 : m < 0.92 ? 1 : 0;
      const r = tier === 2 ? 0.75 + more() * 0.25 : tier === 1 ? 1.1 + more() * 0.35 : 1.6 + more() * 0.4;
      field.push({ x, y, tier, r });
    }
  };
  carryOn(300, LEFT, -120, -820, 600);
  carryOn(120, LEFT, 1960, TOP, -820);

  // Each magnitude in two sizes: one path per size, drawn with a stroke as
  // wide as the dot.
  const SIZES = [
    [1.7, 1.95],
    [1.15, 1.35],
    [0.8, 0.95],
  ];
  const paths = SIZES.map((sizes) => sizes.map(() => []));
  for (const s of field) {
    const [small, large] = SIZES[s.tier];
    const k = Math.abs(s.r - small) <= Math.abs(s.r - large) ? 0 : 1;
    paths[s.tier][k].push(dot(s.x, s.y));
  }
  const stars = paths
    .flatMap((sizes, tier) => sizes.map((list, k) => ({ tier, r: SIZES[tier][k], d: list.join("") })))
    .filter((p) => p.d);

  // First-magnitude stars, drawn the engraver's way: a dot and a fine
  // cross. The comp's eight, and a few more for the sky the site adds.
  const CROSSES = [
    [1196, 62], [640, -210], [1560, -418], [1032, 566], [1668, -560], [96, 70], [1500, -720], [1894, -150],
    [1352, 20], [1310, 330], [1680, -420], [1236, -425], [1880, 250], [-760, -560], [-1520, -300],
  ];

  return {
    stars,
    crosses: CROSSES.map(([x, y]) => `M${x - 7} ${y}h14M${x} ${y - 7}v14`).join(""),
    crossDots: CROSSES.map(([x, y]) => dot(x, y)).join(""),
  };
})();

/* First light, printed the lithographer's way: flat bands, each a shade
   warmer, their edges drawn as faint isolines. The comp drew twelve rings,
   which can read as a retro sunburst; here the bands are flattened along
   the horizon and stepped more finely, so they read as layers of lit air
   behind the pass. The outer ones are almost clear. No blur, no glow. */
const DAWN_CENTER = [SUN[0], SUN[1] + 40];
const DAWN_BANDS = [
  // [horizontal radius, flattening, fill, fill opacity]
  [1180, 0.5, "#7d9a90", 0.035],
  [1020, 0.52, "#86a094", 0.04],
  [880, 0.54, "#8fa497", 0.045],
  [756, 0.56, "#9aa798", 0.055],
  [646, 0.58, "#a7aa98", 0.065],
  [548, 0.6, "#3f5752", 1],
  [470, 0.61, "#4b605a", 1],
  [404, 0.62, "#596a61", 1],
  [346, 0.63, "#6b766a", 1],
  [294, 0.64, "#818374", 1],
  [248, 0.65, "#99917e", 1],
  [206, 0.66, "#b09f86", 1],
  [168, 0.67, "#c6ae8f", 1],
  [134, 0.68, "#d9bf99", 1],
  [102, 0.69, "#e8cea6", 1],
  [72, 0.7, "#f3dcb5", 1],
];
const dawn = DAWN_BANDS.map(([rx, flat, fill, opacity], i) => ({
  rx,
  ry: Math.round(rx * flat),
  fill,
  opacity,
  edge: Math.round((0.03 + i * 0.012) * 1000) / 1000,
}));

/* ------------------------------------------------------------ far plane */

const far = (() => {
  const more = rng(302);
  const compA = ridge(
    [[-220, 612], [10, 566], [180, 598], [330, 548], [470, 512], [640, 574], [800, 548], [930, 522], [1100, 588], [1280, 566], [1420, 544], [1600, 612], [1800, 596], [1960, 640], [2140, 650]],
    { depth: 3, rough: 0.55, amp: 26, rand },
  );
  const A = extendLeft(
    ridge(
      [[LEFT, 652], [-2060, 620], [-1880, 642], [-1700, 606], [-1520, 634], [-1340, 612], [-1160, 640], [-980, 606], [-800, 628], [-640, 598], [-480, 622], [-340, 602], [-220, 612]],
      { depth: 3, rough: 0.55, amp: 26, rand: more },
    ),
    compA,
  );
  const hungA = hung(A, { mean: meanY(compA), count: 7, gap: 9, grow: 1.16, relax: 0.86, wobble: 3, from: gridFrom(-200, 26), rand });

  const compB = ridge(
    [[-220, 692], [-20, 646], [150, 604], [300, 632], [420, 652], [556, 584], [700, 628], [840, 650], [980, 606], [1120, 648], [1280, 672], [1440, 650], [1640, 706], [1840, 716], [2140, 730]],
    { depth: 3, rough: 0.55, amp: 30, rand },
  );
  const B = extendLeft(
    ridge(
      [[LEFT, 718], [-2040, 690], [-1840, 710], [-1640, 678], [-1440, 702], [-1240, 684], [-1040, 706], [-860, 672], [-680, 696], [-500, 666], [-340, 690], [-220, 692]],
      { depth: 3, rough: 0.55, amp: 30, rand: more },
    ),
    compB,
  );
  const hungB = hung(B, { mean: meanY(compB), count: 8, gap: 9, grow: 1.15, relax: 0.87, wobble: 3, from: gridFrom(-200, 26), rand });

  // The massif: crisp and faceted. Summits are placed by hand.
  const summits = [[620, 772], [700, 728], [770, 690], [856, 648], [900, 600], [934, 566], [968, 590], [1010, 616], [1050, 548], [1090, 486], [1128, 520], [1172, 558], [1212, 534], [1250, 520], [1290, 478], [1330, 436], [1366, 456], [1402, 474], [1436, 400], [1470, 330], [1516, 296], [1560, 244], [1592, 300], [1640, 338], [1686, 388], [1716, 366], [1744, 350], [1790, 424], [1836, 472], [1890, 498], [1960, 512], [2140, 560]];
  const M = ridge(summits, { depth: 2, rough: 0.5, amp: 12, rand });
  const massif = poly([...M, [2140, FLOOR], [620, FLOOR]], true);

  // Faces turned to the dawn: a lighter tone right of each summit's arete,
  // dying away towards the valley.
  const peaks = [[934, 566, 0.42], [1090, 486, 0.55], [1330, 436, 0.7], [1560, 244, 1], [1744, 350, 0.9]];
  const lit = [];
  for (const [px, py, strength] of peaks) {
    const i0 = M.findIndex((p) => p[0] === px && p[1] === py);
    let i1 = i0 + 1;
    while (i1 < M.length - 1 && M[i1 + 1][1] >= M[i1][1] - 2) i1++;
    const skylinePart = M.slice(i0, i1 + 1);
    const end = skylinePart[skylinePart.length - 1];
    const base = 790;
    const arete = [[px, py]];
    const steps = 6;
    const lean = lerp(56, 116, strength);
    for (let k = 1; k <= steps; k++) {
      const t = k / steps;
      arete.push([px + lean * t + (k % 2 ? 1 : -1) * lerp(3, 12, t) + (rand() - 0.5) * 5, lerp(py, base, t)]);
    }
    lit.push({ face: [...skylinePart, [end[0] + 30, base], ...arete.slice(1).reverse()], skyline: skylinePart, arete, strength, px, py });
  }

  // The faces turned away are shaded with fine parallel hatching, the way an
  // engraver would; the lit faces get a much sparser stroke.
  const depthLimit = (x) => 64 + 150 * (0.5 + 0.5 * Math.sin(x / 37)) * (0.55 + 0.45 * Math.sin(x / 113 + 1.3));
  const shade = hatch({
    angle: 118,
    gap: 7.6,
    bounds: [600, 230, 1960, 800],
    jitter: 1.1,
    minLen: 14,
    rand,
    test: (x, y) => {
      const top = yAt(M, x);
      return y > top + 3 && y - top < depthLimit(x) && !lit.some((f) => inside([x, y], f.face));
    },
  });
  const shadeLit = hatch({
    angle: 62,
    gap: 17,
    bounds: [900, 230, 1960, 700],
    jitter: 2,
    minLen: 18,
    rand,
    test: (x, y) => {
      const top = yAt(M, x);
      return y > top + 6 && y - top < depthLimit(x + 40) * 0.7 && lit.some((f) => inside([x, y], f.face));
    },
  });

  // The one alpenglow accent: the cap of the highest summit, and a breath of
  // it on its neighbour.
  const cap = (f, run, drop) => {
    const a = atY(f.arete, f.py + drop);
    return poly([[f.px, f.py], ...f.skyline.filter((p) => p[0] > f.px && p[0] < f.px + run), [f.px + run, yAt(M, f.px + run)], a], true);
  };

  return {
    geometry: {
      rangeA: closed(A),
      // Seven lines hung under the first range and eight under the second,
      // each a little fainter than the last: merged three by strength.
      hungA: [hungA.slice(0, 2), hungA.slice(2, 4), hungA.slice(4)].map((g) => g.map((l) => poly(l)).join("")),
      rangeB: closed(B),
      hungB: [hungB.slice(0, 2), hungB.slice(2, 5), hungB.slice(5)].map((g) => g.map((l) => poly(l)).join("")),
      massif,
      lit: lit.map((f) => ({ d: poly(f.face, true), strength: f.strength })),
      shade,
      shadeLit,
      aretes: lit.map((f) => poly(f.arete.slice(0, 4))).join(""),
      alpenglow: [
        { d: cap(lit[3], 30, 74), opacity: 0.94 },
        { d: cap(lit[4], 22, 46), opacity: 0.5 },
      ],
    },
    skylines: [A, B, M],
  };
})();

/* ----------------------------------------------------------- near plane */

const near = (() => {
  const more = rng(303);
  // Wooded hill, middle distance.
  const compHill = ridge(
    [[-220, 800], [-60, 772], [110, 742], [290, 706], [420, 692], [600, 714], [780, 742], [960, 772], [1150, 792], [1340, 818]],
    { depth: 2, rough: 0.5, amp: 10, rand },
  );
  const hill = extendLeft(
    ridge(
      [[LEFT, 828], [-2000, 808], [-1760, 824], [-1520, 800], [-1280, 818], [-1060, 794], [-840, 810], [-620, 788], [-420, 806], [-220, 800]],
      { depth: 2, rough: 0.5, amp: 10, rand: more },
    ),
    compHill,
  );
  const fringeOf = (from, to, r) => {
    let d = "";
    for (let x = from; x < to; x += 6 + r() * 7) {
      const y = yAt(hill, x) + 3;
      const h = 8 + r() * 13;
      const w = 2 + h * 0.11;
      d += `M${join2(num(x - w), num(y))}l${join2(join2(join2(num(w), num(-h)), num(w)), num(h))}Z`;
    }
    return d;
  };
  const fringeLeft = fringeOf(LEFT + 20, -120, more);
  const fringe = fringeLeft + fringeOf(-120, 1300, rand);
  const hillHung = hung(hill, { mean: meanY(compHill), count: 6, gap: 13, grow: 1.12, relax: 0.9, from: gridFrom(-220, 26), to: 1340, wobble: 3, rand });

  // The slope that carries the course. Its rim dips at the pass, then climbs
  // to a rock shoulder.
  const rim = [[LEFT, 900], [-1800, 892], [-1400, 884], [-1000, 876], [-600, 866], [-220, 852], [0, 832], [300, 802], [600, 768], [900, 716], [1052, 672], [1201, 624], [1400, 560], [1520, 520], [1600, 492], [1662, 470], [1704, 462], [1740, 464], [1770, 472], [1796, 466], [1820, 446], [1846, 410], [1868, 394], [1886, 360], [1912, 336], [1950, 306], [2140, 236]];

  // Contour lines on the slope: close together far away, opening out towards
  // the viewer. Each follows a calmer copy of the rim than the line above
  // it, so the notch of the pass fades out downhill instead of running down
  // the slope as a column of kinks.
  const fine = [];
  const index = [];
  let off = 0;
  let gap = 15;
  for (let i = 0; i < 17; i++) {
    off += gap;
    gap *= 1.115;
    const ph = rand() * 6.28;
    const calm = 4 + i * 15;
    const pts = [];
    for (let x = gridFrom(-220, 28); x <= 2140; x += 28) {
      const nearness = clamp(1 - (x - 100) / 1760, 0, 1);
      pts.push([x, yAtCalm(rim, x, calm) + off * (0.16 + 0.84 * Math.pow(nearness, 0.82)) + Math.sin(x / 150 + ph) * 5 * nearness]);
    }
    (i % 4 === 3 ? index : fine).push(poly(pts));
  }

  const back = [];
  for (const [cx, n, y0] of [[306, 5, 842], [486, 4, 834], [70, 3, 868], [-70, 3, 886]]) {
    for (let i = 0; i < n; i++) back.push([cx + (i - n / 2) * (26 + rand() * 14) + rand() * 8, y0 + rand() * 16, 50 + rand() * 30]);
  }
  const firsBack = stand(back.sort((a, b) => a[1] - b[1]), rand);
  const firsRight = stand([[1596, 884, 92], [1636, 886, 104], [1688, 860, 84], [1722, 868, 86], [1762, 806, 96], [1816, 800, 78], [1870, 848, 80], [1904, 814, 78]], rand);
  // More of the scattered stands, over the land added on the left.
  const backLeft = [];
  for (const [cx, n, y0] of [[-330, 4, 892], [-640, 3, 898], [-940, 4, 902], [-1280, 3, 906], [-1600, 5, 904], [-1940, 3, 910]]) {
    for (let i = 0; i < n; i++) backLeft.push([cx + (i - n / 2) * (26 + more() * 14) + more() * 8, y0 + more() * 16, 50 + more() * 30]);
  }
  const firsLeft = stand(backLeft.sort((a, b) => a[1] - b[1]), more);

  // Foreground, the darkest plane, with a stand of firs framing the right.
  const fore = extendLeft(
    [[LEFT, 1062], [-2000, 1070], [-1760, 1058], [-1520, 1068], [-1280, 1060], [-1040, 1072], [-800, 1062], [-560, 1070], [-380, 1064], [-220, 1066]],
    [[-220, 1066], [-60, 1076], [75, 1060], [200, 1058], [450, 1060], [578, 1071], [700, 1070], [800, 1054], [905, 1045], [1001, 1054], [1100, 1052], [1174, 1044], [1242, 1030], [1313, 1019], [1380, 1016], [1439, 1004], [1494, 988], [1548, 981], [1600, 968], [1642, 954], [1687, 946], [1732, 938], [1780, 930], [1816, 919], [1852, 906], [1887, 899], [1960, 892], [2140, 880]],
  );
  const firsFore = stand([[1556, 1104, 268], [1622, 1104, 214], [1694, 1104, 276], [1786, 1104, 222], [1872, 1104, 186], [1930, 1104, 220]], rand);

  return {
    geometry: {
      hill: closed(hill),
      fringe,
      hillHung: [hillHung.slice(0, 2), hillHung.slice(2, 4), hillHung.slice(4)].map((g) => g.map((l) => poly(l)).join("")),
      slope: closed(rim),
      contours: fine.join(""),
      indexContours: index.join(""),
      rim: poly(rim.filter((p) => p[0] >= 980 && p[0] <= 1960)),
      firsBack: firsBack.body + firsLeft.body,
      firsRight,
      fore: closed(fore),
      foreRim: poly(fore.filter((p) => p[0] > 1100 && p[0] < 1960)),
      firsFore,
    },
    skylines: [hill, rim],
    rim,
  };
})();

/* --------------------------------------------------------------- course */

// The course: the trail the site has always drawn, from the trailhead in the
// meadow, up two switchbacks to the pass. 100 km by convention: the
// checkpoints stand at 30 and 62 km of it, the pass at 100.
const TRAIL =
  "M60 1014C92 1007 183 983 250 972C317 961 390 961 460 950C530 939 600 919 670 908C740 897 812 893 880 882C948 871 1013 855 1080 842C1147 829 1218 817 1280 806C1342 795 1408 784 1450 776C1492 768 1516 763 1532 756C1548 749 1552 742 1548 736C1544 730 1527 727 1506 722C1485 717 1447 713 1420 708C1393 703 1365 697 1346 692C1327 687 1312 682 1304 676C1296 670 1292 663 1298 658C1304 653 1317 651 1338 646C1359 641 1390 638 1424 630C1458 622 1502 610 1540 598C1578 586 1622 572 1652 558C1682 544 1702 530 1722 516C1742 502 1762 479 1770 472";
const KM = 100;
const course = arcTable(sampleCubicChain(TRAIL.match(/-?\d+(\.\d+)?/g).map(Number), 80));

// A tick every 10 km, square to the trail (none under the first checkpoint).
let ticks = "";
for (let k = 1; k < 10; k++) {
  if (k === 3) continue;
  const p = course.at(k / 10);
  const len = 5;
  ticks += poly([[p.x + p.dy * len, p.y - p.dx * len], [p.x - p.dy * len, p.y + p.dx * len]]);
}

const checkpoints = [0.3, 0.62].map((at) => {
  const p = course.at(at);
  return { at, km: Math.round(at * KM), x: Math.round(p.x), y: Math.round(p.y) };
});
const pass = { at: 1, km: KM, x: 1770, y: 472 };
const start = { x: 60, y: 1014 };

// The course at every half kilometre, as the runner follows it: the camera
// places him from this table instead of measuring the path in the browser.
const SAMPLES = 200;
const samples = [];
for (let k = 0; k <= SAMPLES; k++) {
  const p = course.at(k / SAMPLES);
  samples.push(r1(p.x), r1(p.y));
}

// The course as run, cut into legs of a kilometre: the camera lights each
// by its opacity as the runner covers it (scroll-driven motion is transform
// and opacity only), and the checkpoints fall on the ends of legs. Each is
// a polyline through points about 4 units apart, on the same arc table as
// the samples. A hundred is enough for a front that follows the runner, and
// few enough that a frame's opacity changes stay cheap to composite.
const LEGS = 100;
const LEG_STEPS = 6;
const legs = [];
for (let i = 0; i < LEGS; i++) {
  const points = [];
  for (let s = 0; s <= LEG_STEPS; s++) {
    const p = course.at((i + s / LEG_STEPS) / LEGS);
    points.push([p.x, p.y]);
  }
  legs.push(poly(points));
}

// The profile of the course, for the reading device: the height gained over
// the trailhead, from 0 to 1, every 2.5 km. The plate is a view, not a
// survey: the height is read from the climb the drawing shows (the trail
// only ever climbs), which is what the reader sees the runner do.
const climb = start.y - pass.y;
const profile = [];
for (let k = 0; k <= 40; k++) {
  const f = k / 40;
  profile.push([r1(f * KM), Math.round(((start.y - course.at(f).y) / climb) * 1000) / 1000]);
}

/* The highest land at each x, every 40 units: the camera keeps the copy of
   the page above it on short windows. */
const SKYLINE_STEP = 40;
const skyline = [];
for (let x = LEFT; x <= RIGHT; x += SKYLINE_STEP) {
  const lines = [...far.skylines, ...near.skylines].filter((l) => x >= l[0][0] && x <= l[l.length - 1][0]);
  skyline.push(Math.floor(Math.min(...lines.map((l) => yAt(l, x)))));
}

/* --------------------------------------------------------------- output */

// Two modules. The drawing (sky, far, near) is only downloaded by readers of
// the Trail theme, with the scene's own chunk. What the camera needs to frame
// it and run the course is a few kilobytes, kept apart so that the hero,
// which loads the camera in every theme, and the reading device do not carry
// the drawing.
const geometry = {
  viewBox: { wide: WIDE, compact: COMPACT },
  sky: {
    sun: { x: SUN[0], y: SUN[1] },
    dawnCenter: { x: DAWN_CENTER[0], y: DAWN_CENTER[1] },
    dawn,
    stars: sky.stars,
    crosses: sky.crosses,
    crossDots: sky.crossDots,
  },
  far: far.geometry,
  near: near.geometry,
  // Only the home plate lights the run: its legs stay out of the course
  // module, which the reading device loads too.
  run: { legs },
};

const courseModule = {
  // The sky goes on far above the frame: a phone's tall stage may draw the
  // scene small, under a lot of it.
  extent: { left: LEFT, right: RIGHT, top: TOP, floor: FLOOR },
  course: {
    d: TRAIL,
    km: KM,
    length: r1(course.total),
    ticks,
    start,
    checkpoints,
    pass,
    profile,
    samples,
    // The skyline of the slope around the pass, under which the legend
    // stands: x, y pairs.
    rim: near.rim.filter(([x]) => x >= 900 && x <= 1960).flat(),
  },
  skyline: { from: LEFT, step: SKYLINE_STEP, y: skyline },
};

const banner = `// Generated by scripts/generate-mountain-scene.mjs. Do not edit by hand:
// change the script and re-run it.
`;

/** JSON with one entry per line, but lists of numbers kept on one line. */
function serialize(value, indent = "") {
  const inner = `${indent}  `;
  if (Array.isArray(value)) {
    if (value.every((v) => typeof v === "number" || (Array.isArray(v) && v.every((w) => typeof w === "number")))) {
      return JSON.stringify(value).replace(/,/g, ", ");
    }
    return `[\n${value.map((v) => inner + serialize(v, inner)).join(",\n")}\n${indent}]`;
  }
  if (value && typeof value === "object") {
    const entries = Object.entries(value).map(([k, v]) => `${inner}${/^[A-Za-z_]\w*$/.test(k) ? k : JSON.stringify(k)}: ${serialize(v, inner)}`);
    return `{\n${entries.join(",\n")}\n${indent}}`;
  }
  return JSON.stringify(value);
}

writeFileSync(
  OUTPUT,
  `${banner}//
// The drawing of the Trail scene, in three planes. Only MountainScene, a
// chunk of its own, imports it; the course is in mountainCourse.ts.

export const MOUNTAIN_SCENE_GEOMETRY = ${serialize(geometry)} as const;
`,
);

writeFileSync(
  COURSE_OUTPUT,
  `${banner}//
// What the camera of the Trail scene needs to frame it and run the course,
// and what the reading device draws: how far the drawing goes on each side,
// the course (its path, measured along its length at equal steps, its
// checkpoints, its pass and its profile) and the highest land at each x.

export const MOUNTAIN_COURSE = ${serialize(courseModule)} as const;
`,
);

const kb = (v) => `${(JSON.stringify(v).length / 1024).toFixed(1)} KB`;
console.log(`Wrote ${OUTPUT} and ${COURSE_OUTPUT}`);
console.log(
  `sky ${kb(geometry.sky)}, far ${kb(geometry.far)}, near ${kb(geometry.near)}, course ${kb(courseModule.course)}, skyline ${kb(courseModule.skyline)}`,
);
console.log(
  `stars ${sky.stars.map((p) => p.d.split("M").length - 1).join("/")} (+${sky.crossDots.split("M").length - 1} crosses);`,
  `course ${courseModule.course.length} units, checkpoints ${JSON.stringify(checkpoints)}`,
);
