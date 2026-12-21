// Generates the contour map of the Light and Dark masthead.
//
// The map shows, in plan view, the course the Trail scene shows in elevation:
// a start in the valley, two checkpoints, and a pass between two summits. The
// relief is synthetic: a few ridges authored as control points, a little
// seeded noise, and contour lines traced through the result by marching
// squares. The output is committed, so the app never runs this code: re-run
// it only to change the art.
//
//   node scripts/generate-masthead-map.mjs
//
// Coordinate system: the drawing is framed by VIEW (800 by 380 units, one
// unit per CSS pixel on a wide screen). Phones show the part of it named
// COMPACT. Nothing is kept outside VIEW plus a small margin.

import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const OUTPUT = join(
  dirname(fileURLToPath(import.meta.url)),
  "../src/features/posts/masthead/mastheadMapGeometry.ts",
);

const SEED = 190426;
const VIEW = { x: 40, y: 0, width: 800, height: 380 };
const COMPACT = { x: 96, y: 92, width: 600, height: 266 };
// The relief is computed on a larger domain, so the contour lines leave the
// frame instead of closing just outside it.
const DOMAIN = { x0: -160, y0: -260, x1: 1240, y1: 640 };
const STEP = 4;
// Lines are cut this far outside the frame.
const MARGIN = 6;

function mulberry32(seed) {
  let state = seed >>> 0;
  return () => {
    state |= 0;
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const random = mulberry32(SEED);
const round1 = (value) => Math.round(value * 10) / 10;
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (value, low, high) => Math.min(high, Math.max(low, value));

/* ------------------------------------------------------------------ relief */

// Ridges: polylines of [x, y, height], with a half-width.
const RIDGES = [
  // The main crest: from the west spur up to summit A, down to the pass, up
  // to summit B and off to the east.
  { points: [[250, 262, 0.2], [340, 232, 0.36], [430, 196, 0.56], [500, 150, 0.82], [548, 112, 1.0], [600, 150, 0.78], [640, 196, 0.6], [690, 236, 0.8], [730, 268, 0.9], [830, 300, 0.66], [960, 330, 0.4], [1080, 380, 0.16]], width: 78 },
  // North spur of summit A.
  { points: [[548, 112, 0.85], [590, 40, 0.62], [640, -40, 0.42], [700, -130, 0.2]], width: 66 },
  // South-west spur of summit B.
  { points: [[730, 268, 0.8], [660, 330, 0.52], [590, 380, 0.34], [520, 440, 0.16]], width: 62 },
  // North-east shoulder.
  { points: [[640, 196, 0.42], [740, 150, 0.5], [840, 110, 0.44], [960, 60, 0.26], [1080, 20, 0.1]], width: 74 },
  // A low foothill in the west, so the valley is not empty.
  { points: [[150, 150, 0.1], [230, 120, 0.2], [320, 96, 0.22], [400, 60, 0.16]], width: 58 },
];

function distanceToSegment(px, py, ax, ay, bx, by) {
  const vx = bx - ax;
  const vy = by - ay;
  const t = clamp(((px - ax) * vx + (py - ay) * vy) / (vx * vx + vy * vy), 0, 1);
  return [Math.hypot(px - (ax + vx * t), py - (ay + vy * t)), t];
}

// Value noise on a small repeating lattice.
const LATTICE = 64;
const lattice = Array.from({ length: LATTICE * LATTICE }, () => random());
const latticeAt = (i, j) =>
  lattice[(((i % LATTICE) + LATTICE) % LATTICE) + (((j % LATTICE) + LATTICE) % LATTICE) * LATTICE];
const ease = (t) => t * t * (3 - 2 * t);

function noise(x, y) {
  const i = Math.floor(x);
  const j = Math.floor(y);
  const fx = ease(x - i);
  const fy = ease(y - j);
  return (
    lerp(
      lerp(latticeAt(i, j), latticeAt(i + 1, j), fx),
      lerp(latticeAt(i, j + 1), latticeAt(i + 1, j + 1), fx),
      fy,
    ) - 0.5
  );
}

function height(x, y) {
  let total = 0;
  for (const ridge of RIDGES) {
    let best = 0;
    for (let i = 0; i < ridge.points.length - 1; i++) {
      const [ax, ay, ah] = ridge.points[i];
      const [bx, by, bh] = ridge.points[i + 1];
      const [distance, t] = distanceToSegment(x, y, ax, ay, bx, by);
      const value =
        lerp(ah, bh, t) * Math.exp(-(distance * distance) / (2 * ridge.width * ridge.width));
      if (value > best) {
        best = value;
      }
    }
    // Smooth union of the ridges.
    total = total + best - total * best * 0.9;
  }
  const n =
    noise(x / 150, y / 150) * 0.5 +
    noise(x / 72 + 9.1, y / 72 + 3.7) * 0.3 +
    noise(x / 36 + 2.2, y / 36 + 7.9) * 0.15 +
    noise(x / 18 + 5.3, y / 18 + 1.4) * 0.05;
  return total * (1 + n * 0.7) + n * 0.03;
}

const columns = Math.round((DOMAIN.x1 - DOMAIN.x0) / STEP);
const rows = Math.round((DOMAIN.y1 - DOMAIN.y0) / STEP);
const field = new Float32Array((columns + 1) * (rows + 1));
for (let j = 0; j <= rows; j++) {
  for (let i = 0; i <= columns; i++) {
    // The relief falls to zero at the edge of the domain.
    const edge = Math.min(i, j, columns - i, rows - j) / 10;
    field[i + j * (columns + 1)] =
      height(DOMAIN.x0 + i * STEP, DOMAIN.y0 + j * STEP) * clamp(edge, 0, 1);
  }
}
const fieldAt = (i, j) => field[i + j * (columns + 1)];

/* --------------------------------------------------------- marching squares */

const CASES = {
  1: [[3, 0]], 2: [[0, 1]], 3: [[3, 1]], 4: [[1, 2]], 5: [[3, 0], [1, 2]],
  6: [[0, 2]], 7: [[3, 2]], 8: [[2, 3]], 9: [[0, 2]], 10: [[0, 1], [2, 3]],
  11: [[1, 2]], 12: [[1, 3]], 13: [[0, 1]], 14: [[3, 0]],
};

/** Closed loops of the contour line at `level`. */
function traceContour(level) {
  // Edges of a cell: 0 top, 1 right, 2 bottom, 3 left.
  const edgeKey = (i, j, edge) =>
    edge === 0 ? `h${i},${j}` : edge === 1 ? `v${i + 1},${j}` : edge === 2 ? `h${i},${j + 1}` : `v${i},${j}`;
  const edgePoint = (i, j, edge) => {
    const [ai, aj, bi, bj] =
      edge === 0 ? [i, j, i + 1, j] : edge === 1 ? [i + 1, j, i + 1, j + 1] : edge === 2 ? [i, j + 1, i + 1, j + 1] : [i, j, i, j + 1];
    const va = fieldAt(ai, aj);
    const vb = fieldAt(bi, bj);
    const t = (level - va) / (vb - va || 1e-9);
    return [DOMAIN.x0 + lerp(ai, bi, t) * STEP, DOMAIN.y0 + lerp(aj, bj, t) * STEP];
  };

  const segments = [];
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < columns; i++) {
      const index =
        (fieldAt(i, j) > level ? 1 : 0) |
        (fieldAt(i + 1, j) > level ? 2 : 0) |
        (fieldAt(i + 1, j + 1) > level ? 4 : 0) |
        (fieldAt(i, j + 1) > level ? 8 : 0);
      for (const [a, b] of CASES[index] ?? []) {
        segments.push([edgeKey(i, j, a), edgePoint(i, j, a), edgeKey(i, j, b), edgePoint(i, j, b)]);
      }
    }
  }

  const byEnd = new Map();
  segments.forEach((segment, n) => {
    for (const key of [segment[0], segment[2]]) {
      if (!byEnd.has(key)) {
        byEnd.set(key, []);
      }
      byEnd.get(key).push(n);
    }
  });

  const used = new Uint8Array(segments.length);
  const loops = [];
  for (let n = 0; n < segments.length; n++) {
    if (used[n]) {
      continue;
    }
    used[n] = 1;
    const line = [segments[n][1], segments[n][3]];
    let tail = segments[n][2];
    for (let guard = 0; guard < 1e5; guard++) {
      const next = (byEnd.get(tail) ?? []).find((m) => !used[m]);
      if (next === undefined) {
        break;
      }
      used[next] = 1;
      const segment = segments[next];
      if (segment[0] === tail) {
        line.push(segment[3]);
        tail = segment[2];
      } else {
        line.push(segment[1]);
        tail = segment[0];
      }
    }
    loops.push(line);
  }
  return loops;
}

/** Chaikin corner cutting on a closed loop. */
function smoothLoop(points, passes) {
  let current = points;
  for (let pass = 0; pass < passes; pass++) {
    const next = [];
    for (let i = 0; i < current.length; i++) {
      const a = current[i];
      const b = current[(i + 1) % current.length];
      next.push(
        [lerp(a[0], b[0], 0.25), lerp(a[1], b[1], 0.25)],
        [lerp(a[0], b[0], 0.75), lerp(a[1], b[1], 0.75)],
      );
    }
    current = next;
  }
  return current;
}

/** Drops the points that leave the line where it is, within `tolerance`. */
function simplify(points, tolerance) {
  const kept = [points[0]];
  for (let i = 1; i < points.length - 1; i++) {
    const a = kept[kept.length - 1];
    const b = points[i];
    const c = points[i + 1];
    const area = Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1]));
    const base = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1;
    if (area / base > tolerance) {
      kept.push(b);
    }
  }
  kept.push(points[points.length - 1]);
  return kept;
}

/* ------------------------------------------------------------ frame and ink */

const FRAME = {
  x0: VIEW.x - MARGIN,
  y0: VIEW.y - MARGIN,
  x1: VIEW.x + VIEW.width + MARGIN,
  y1: VIEW.y + VIEW.height + MARGIN,
};
const inFrame = ([x, y]) => x >= FRAME.x0 && x <= FRAME.x1 && y >= FRAME.y0 && y <= FRAME.y1;

/**
 * The parts of a closed loop that cross the frame, as open lines that each
 * start and end one point outside it. A loop wholly inside comes back closed.
 */
function cutLoopToFrame(loop) {
  const inside = loop.map(inFrame);
  if (inside.every(Boolean)) {
    return [{ points: loop, closed: true }];
  }
  if (!inside.some(Boolean)) {
    return [];
  }

  const count = loop.length;
  // Start the walk on a point outside, so no run is split in two.
  const start = inside.findIndex((value) => !value);
  const runs = [];
  let run = null;
  for (let step = 1; step <= count; step++) {
    const index = (start + step) % count;
    const previous = (index - 1 + count) % count;
    if (inside[index]) {
      run ??= [loop[previous]];
      run.push(loop[index]);
    } else if (run) {
      run.push(loop[index]);
      runs.push({ points: run, closed: false });
      run = null;
    }
  }
  return runs;
}

/** A closed loop clipped to the frame (Sutherland-Hodgman), for a fill. */
function clipLoopToFrame(loop) {
  const edges = [
    [(p) => p[0] >= FRAME.x0, (a, b) => [FRAME.x0, lerp(a[1], b[1], (FRAME.x0 - a[0]) / (b[0] - a[0]))]],
    [(p) => p[0] <= FRAME.x1, (a, b) => [FRAME.x1, lerp(a[1], b[1], (FRAME.x1 - a[0]) / (b[0] - a[0]))]],
    [(p) => p[1] >= FRAME.y0, (a, b) => [lerp(a[0], b[0], (FRAME.y0 - a[1]) / (b[1] - a[1])), FRAME.y0]],
    [(p) => p[1] <= FRAME.y1, (a, b) => [lerp(a[0], b[0], (FRAME.y1 - a[1]) / (b[1] - a[1])), FRAME.y1]],
  ];

  let output = loop;
  for (const [keeps, cross] of edges) {
    const input = output;
    output = [];
    for (let i = 0; i < input.length; i++) {
      const current = input[i];
      const previous = input[(i - 1 + input.length) % input.length];
      if (keeps(current)) {
        if (!keeps(previous)) {
          output.push(cross(previous, current));
        }
        output.push(current);
      } else if (keeps(previous)) {
        output.push(cross(previous, current));
      }
    }
    if (output.length === 0) {
      return [];
    }
  }
  return output;
}

// Relative coordinates, one decimal: about half the bytes of absolute ones.
const number = (value) => {
  const text = String(round1(value));
  return text.startsWith("0.") ? text.slice(1) : text.startsWith("-0.") ? `-${text.slice(2)}` : text;
};

function toPath(points, closed) {
  const rounded = points.map(([x, y]) => [round1(x), round1(y)]);
  let path = "";
  let previous = null;
  for (const point of rounded) {
    if (previous === null) {
      path = `M${number(point[0])} ${number(point[1])}l`;
    } else {
      const dx = number(point[0] - previous[0]);
      const dy = number(point[1] - previous[1]);
      if (dx === "0" && dy === "0") {
        continue;
      }
      const head = path.endsWith("l") || dx.startsWith("-") ? "" : " ";
      path += `${head}${dx}${dy.startsWith("-") ? "" : " "}${dy}`;
    }
    previous = point;
  }
  return path + (closed ? "z" : "");
}

const LEVELS = 19;
const LOWEST = 0.085;
const HIGHEST = 1.2;
// Loops shorter than this are specks of noise.
const SMALLEST_LOOP = 22;

let contours = "";
let indexContours = "";
let tint = "";
for (let k = 0; k < LEVELS; k++) {
  const level = lerp(LOWEST, HIGHEST, k / (LEVELS - 1));
  for (const raw of traceContour(level)) {
    if (raw.length < SMALLEST_LOOP) {
      continue;
    }
    const loop = simplify(smoothLoop(raw.slice(0, -1), 3), 0.05);

    for (const part of cutLoopToFrame(loop)) {
      const path = toPath(part.points, part.closed);
      // Every fourth line is an index contour, drawn heavier.
      if (k % 4 === 0) {
        indexContours += path;
      } else {
        contours += path;
      }
    }

    // Hypsometric tint: every other level lays one more faint wash.
    if (k % 2 === 0 && k >= 2) {
      const clipped = clipLoopToFrame(loop);
      if (clipped.length > 2) {
        tint += toPath(simplify(clipped, 0.05), true);
      }
    }
  }
}

/* -------------------------------------------------------------------- course */

// One path from the valley floor to the pass between the two summits, with
// switchbacks on the last climb.
const TRAIL =
  "M118 322C150 318 168 304 198 306C240 308 250 286 288 288C328 290 346 310 392 300C430 292 436 262 468 252C500 242 528 262 552 250C576 238 562 214 588 206C608 200 622 214 640 198";

function sampleCubics(numbers, perSegment) {
  const points = [];
  let p0 = [numbers[0], numbers[1]];
  for (let i = 2; i < numbers.length; i += 6) {
    const c1 = [numbers[i], numbers[i + 1]];
    const c2 = [numbers[i + 2], numbers[i + 3]];
    const p1 = [numbers[i + 4], numbers[i + 5]];
    for (let s = i === 2 ? 0 : 1; s <= perSegment; s++) {
      const t = s / perSegment;
      const u = 1 - t;
      points.push([
        u * u * u * p0[0] + 3 * u * u * t * c1[0] + 3 * u * t * t * c2[0] + t * t * t * p1[0],
        u * u * u * p0[1] + 3 * u * u * t * c1[1] + 3 * u * t * t * c2[1] + t * t * t * p1[1],
      ]);
    }
    p0 = p1;
  }
  return points;
}

/** Position and direction at a fraction of the length of a polyline. */
function measure(points) {
  const lengths = [0];
  for (let i = 1; i < points.length; i++) {
    lengths.push(
      lengths[i - 1] + Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]),
    );
  }
  const total = lengths[lengths.length - 1];
  const at = (fraction) => {
    const target = clamp(fraction, 0, 1) * total;
    let i = 1;
    while (i < lengths.length - 1 && lengths[i] < target) {
      i++;
    }
    const t = (target - lengths[i - 1]) / (lengths[i] - lengths[i - 1] || 1);
    const a = points[i - 1];
    const b = points[i];
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    return {
      x: lerp(a[0], b[0], t),
      y: lerp(a[1], b[1], t),
      dx: (b[0] - a[0]) / length,
      dy: (b[1] - a[1]) / length,
    };
  };
  return { total, at };
}

const course = measure(sampleCubics(TRAIL.match(/-?\d+(\.\d+)?/g).map(Number), 80));
// The course is 100 km long: the checkpoints of the Trail scene (0.30 and
// 0.62 of the way) are at km 30 and km 62, the pass at km 100.
const COURSE_KM = 100;
const CHECKPOINT_FRACTIONS = [0.3, 0.62];

const start = course.at(0);
const pass = course.at(1);
const checkpoints = CHECKPOINT_FRACTIONS.map((fraction) => {
  const point = course.at(fraction);
  return { x: round1(point.x), y: round1(point.y), km: Math.round(fraction * COURSE_KM) };
});

// A tick across the trail every 5 km, longer every 10.
let ticks = "";
for (let k = 1; k < 20; k++) {
  const point = course.at(k / 20);
  const half = k % 2 ? 2.6 : 4.4;
  ticks += `M${round1(point.x + point.dy * half)} ${round1(point.y - point.dx * half)}L${round1(point.x - point.dy * half)} ${round1(point.y + point.dx * half)}`;
}

// Summit marks: a small triangle on each of the two tops.
function localMaximum(cx, cy, radius) {
  let best = [cx, cy, -1];
  for (let y = cy - radius; y <= cy + radius; y += 2) {
    for (let x = cx - radius; x <= cx + radius; x += 2) {
      const value = height(x, y);
      if (value > best[2]) {
        best = [x, y, value];
      }
    }
  }
  return best;
}
const triangle = (x, y, size) =>
  `M${x} ${round1(y - size)}L${round1(x + size * 0.9)} ${round1(y + size * 0.6)}L${round1(x - size * 0.9)} ${round1(y + size * 0.6)}Z`;
const summitA = localMaximum(548, 112, 50);
const summitB = localMaximum(730, 268, 50);

const geometry = {
  viewBox: `${VIEW.x} ${VIEW.y} ${VIEW.width} ${VIEW.height}`,
  view: VIEW,
  compact: COMPACT,
  tint,
  contours,
  indexContours,
  summits: triangle(round1(summitA[0]), round1(summitA[1]), 5) + triangle(round1(summitB[0]), round1(summitB[1]), 4.4),
  trail: TRAIL,
  ticks,
  start: { x: round1(start.x), y: round1(start.y) },
  checkpoints,
  pass: { x: round1(pass.x), y: round1(pass.y), km: COURSE_KM },
  // The bar of the scale: 10 km of trail, with a tick at 5.
  scale: {
    x: VIEW.x + VIEW.width - 190,
    y: VIEW.y + VIEW.height - 30,
    length: round1(course.total / 10),
    km: COURSE_KM / 10,
  },
};

writeFileSync(
  OUTPUT,
  `// Generated by scripts/generate-masthead-map.mjs. Do not edit by hand:
// change the control points in the script and re-run it.

export const MASTHEAD_MAP_GEOMETRY = ${JSON.stringify(geometry, null, 2)} as const;
`,
);

console.log(
  `masthead map: tint ${tint.length} B, contours ${contours.length} B, index ${indexContours.length} B`,
  "summits", [summitA, summitB].map((summit) => [round1(summit[0]), round1(summit[1])]),
  "checkpoints", checkpoints,
  "pass", geometry.pass,
);
