// Generates the geometry of the Space home scene:
//   src/shared/components/parallax/spaceSceneGeometry.ts  (the drawing)
//   src/shared/components/parallax/spaceCourse.ts         (the camera's table)
//
//   node scripts/generate-space-scene.mjs
//
// The planet, its rings, the moon, the flight path and the stars reproduce the
// Alpenglow comp (directions/alpenglow/work/scene-space.mjs and gen-scene.mjs:
// the same seed, the same control points). One 1920 x 1080 scene, anchored
// bottom-right, three planes: stars, planet, flight. The ship and its course
// live in the planet's coordinate system.
//
// What the site adds to the comp, so that nothing is computed in the browser
// and nothing that moves needs a clip:
// - the planet's dark bands are cut to the disc here (closed paths of arcs)
//   instead of by a clipPath;
// - the rings' back halves, which no supported window ever shows, are left
//   out, and each front half fades out towards its own left end, so that a
//   very wide window never shows the ring close on itself;
// - the course is sampled into a table (spaceCourse.ts): the camera places the
//   ship by distance along it without reading any SVG geometry;
// - the ship's wake is cut into short pieces, each lit by its own opacity
//   (scene-space.css), instead of a dash pattern rewritten on every frame;
// - the checkpoints are placed here;
// - the stars are listed as plain coordinates, grouped by size, without the
//   ones no framing can show: the scene leaves out, at layout, those that
//   would fall under the hero copy of the window it is drawn in
//   (SpaceScene.tsx, useRocketCamera.ts).

import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
const SCENE_OUTPUT = join(
  HERE,
  "../src/shared/components/parallax/spaceSceneGeometry.ts",
);
const COURSE_OUTPUT = join(
  HERE,
  "../src/shared/components/parallax/spaceCourse.ts",
);

/** The comp's horizontal extent of the star field. */
const LEFT = -1500;
const RIGHT = 2040;

function mulberry32(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** One decimal for what is drawn small; whole units would be visible steps. */
const r1 = (value) => {
  const rounded = Math.round(value * 10) / 10;
  return String(Object.is(rounded, -0) ? 0 : rounded);
};
const pt = ([x, y]) => `${r1(x)} ${r1(y)}`;

// ---------------------------------------------------------------------------
// The planet, its rings and the moon (comp values).
// ---------------------------------------------------------------------------

const PLANET = { cx: 1620, cy: 1500, r: 1000 };
/** The rings and the bands are drawn in the planet's frame, tilted by 20°. */
const TILT = 20;
const RING_RATIO = 0.262;
/** [rx, opacity, width]: two close hairlines and, further out, a third. */
const RINGS = [
  [1846, 0.62, 1.3],
  [1866, 0.3, 1],
  [1990, 0.36, 1],
];
/** [y of the band's ends, width, opacity], in the planet's tilted frame. */
const BANDS = [
  [-640, 10, 0.1],
  [-520, 30, 0.13],
  [-396, 52, 0.08],
  [-250, 16, 0.12],
];
const BAND_RX = 1000;
const BAND_RY = 262;
const MOON = { x: 1760, y: 228, r: 23, orbit: 74 };

/** Light comes from the upper left: the planet's gradient centre sits opposite. */
const LIGHT = { x: -0.64, y: -0.77, k: 380 };
const planetGlow = {
  cx: PLANET.cx - LIGHT.x * LIGHT.k,
  cy: PLANET.cy - LIGHT.y * LIGHT.k,
  r: PLANET.r + LIGHT.k,
};

const COS = Math.cos((TILT * Math.PI) / 180);
const SIN = Math.sin((TILT * Math.PI) / 180);
/** From the planet's tilted frame to scene units. */
const toScene = ([x, y]) => [
  PLANET.cx + x * COS - y * SIN,
  PLANET.cy + x * SIN + y * COS,
];

/** The upper half of a ring, from its left end to its right end. */
function ringArc(rx) {
  const ry = Math.round(rx * RING_RATIO);
  return `M${-rx} 0A${rx} ${ry} 0 0 1 ${rx} 0`;
}

/**
 * A dark band: the comp strokes the upper half of an ellipse centred on
 * (0, y) and clips it to the disc. Here the stroke becomes the region between
 * two ellipses (the stroke's edges, to well under a unit) and that region is
 * cut to the disc, as one closed path of four arcs in scene units.
 */
function band([y, width]) {
  const half = width / 2;
  const outer = { a: BAND_RX + half, b: BAND_RY + half };
  const inner = { a: BAND_RX - half, b: BAND_RY - half };
  const R = PLANET.r;
  const at = ({ a, b }, t) => [a * Math.cos(t), y - b * Math.sin(t)];
  const outside = (ellipse, t) => {
    const [px, py] = at(ellipse, t);
    return px * px + py * py > R * R;
  };
  /** Where the ellipse crosses the disc's edge, between t0 (outside) and t1 (inside). */
  const crossing = (ellipse, t0, t1) => {
    let lo = t0;
    let hi = t1;
    for (let step = 0; step < 60; step += 1) {
      const mid = (lo + hi) / 2;
      if (outside(ellipse, mid)) {
        lo = mid;
      } else {
        hi = mid;
      }
    }
    return (lo + hi) / 2;
  };
  for (const ellipse of [outer, inner]) {
    if (outside(ellipse, Math.PI / 2) || !outside(ellipse, 0) || !outside(ellipse, Math.PI)) {
      throw new Error(`band ${y}: the ellipse does not cross the disc twice`);
    }
  }
  const outerRight = at(outer, crossing(outer, 0, Math.PI / 2));
  const outerLeft = at(outer, crossing(outer, Math.PI, Math.PI / 2));
  const innerRight = at(inner, crossing(inner, 0, Math.PI / 2));
  const innerLeft = at(inner, crossing(inner, Math.PI, Math.PI / 2));

  /** The short way round the disc's edge, from one point to the next. */
  const rim = (from, to) => {
    const turn = Math.atan2(to[1], to[0]) - Math.atan2(from[1], from[0]);
    const signed = Math.atan2(Math.sin(turn), Math.cos(turn));
    return `A${R} ${R} 0 0 ${signed > 0 ? 1 : 0} ${pt(toScene(to))}`;
  };
  const arc = ({ a, b }, sweep, to) =>
    `A${r1(a)} ${r1(b)} ${TILT} 0 ${sweep} ${pt(toScene(to))}`;

  return (
    `M${pt(toScene(outerLeft))}` +
    // Over the top, left to right, as the comp's stroke runs.
    arc(outer, 1, outerRight) +
    rim(outerRight, innerRight) +
    arc(inner, 0, innerLeft) +
    rim(innerLeft, outerLeft) +
    "Z"
  );
}

// ---------------------------------------------------------------------------
// The flight: the comp's path, measured.
// ---------------------------------------------------------------------------

const FLIGHT_CUBICS = [
  [[150, 1084], [380, 986], [610, 842], [840, 716]],
  [[840, 716], [1070, 590], [1290, 474], [1500, 430]],
  [[1500, 430], [1626, 404], [1700, 356], [1724, 296]],
];
const flight = `M${pt(FLIGHT_CUBICS[0][0])}${FLIGHT_CUBICS.map(
  ([, c1, c2, end]) => `C${pt(c1)} ${pt(c2)} ${pt(end)}`,
).join("")}`;

const lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
function cubicPoint([p0, p1, p2, p3], t) {
  const a = lerp(p0, p1, t);
  const b = lerp(p1, p2, t);
  const c = lerp(p2, p3, t);
  return lerp(lerp(a, b, t), lerp(b, c, t), t);
}

const SAMPLES_PER_CUBIC = 2000;
const arc = [];
let courseLength = 0;
FLIGHT_CUBICS.forEach((curve, index) => {
  let previous = cubicPoint(curve, 0);
  if (index === 0) {
    arc.push({ length: 0, point: previous });
  }
  for (let step = 1; step <= SAMPLES_PER_CUBIC; step += 1) {
    const point = cubicPoint(curve, step / SAMPLES_PER_CUBIC);
    courseLength += Math.hypot(point[0] - previous[0], point[1] - previous[1]);
    arc.push({ length: courseLength, point });
    previous = point;
  }
});

/** The point at a distance along the course. */
function pointAt(length) {
  const target = Math.min(Math.max(length, 0), courseLength);
  let lo = 0;
  let hi = arc.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (arc[mid].length < target) {
      lo = mid;
    } else {
      hi = mid;
    }
  }
  const a = arc[lo];
  const b = arc[hi];
  const t = b.length > a.length ? (target - a.length) / (b.length - a.length) : 0;
  return lerp(a.point, b.point, t);
}

/** The camera's table: a point every COURSE_STEP units, and the last one. */
const COURSE_STEP = 8;
const coursePoints = [];
for (let length = 0; length < courseLength; length += COURSE_STEP) {
  coursePoints.push(pointAt(length));
}
coursePoints.push(pointAt(courseLength));
const course = {
  length: Math.round(courseLength * 10) / 10,
  step: COURSE_STEP,
  // x0, y0, x1, y1, ... : the point at i * step is (points[2i], points[2i + 1]).
  points: coursePoints.flatMap(([x, y]) => [Number(r1(x)), Number(r1(y))]),
};

/**
 * The wake: the course cut into pieces of WAKE_STEP units, each with its
 * start as a share of the course. The first pieces are never lit (the ship
 * starts a fifth of the way along the visible course), so they are left out.
 */
const WAKE_STEP = 12;
const WAKE_FROM = 96;
const wake = [];
for (let start = WAKE_FROM; start < courseLength - 0.5; start += WAKE_STEP) {
  const end = Math.min(start + WAKE_STEP, courseLength);
  wake.push({
    at: Math.round((start / courseLength) * 1e5) / 1e5,
    d: `M${pt(pointAt(start))}L${pt(pointAt(end))}`,
  });
}

/** Rings on the course, at a share of its length (comp: 0.5 and 0.8). */
const checkpoints = [0.5, 0.8].map((at) => {
  const [x, y] = pointAt(courseLength * at);
  return { at, x: Number(r1(x)), y: Number(r1(y)) };
});

// ---------------------------------------------------------------------------
// Stars: the comp's field (seed 4242, three magnitudes), reproduced draw for
// draw. Nothing here keeps them clear of the hero copy: where the copy falls
// in the scene depends on the window, so the scene skips, at layout, the stars
// under it. The band under the header needs nothing either: the stars' layer
// starts under the header (scene-space.css).
// ---------------------------------------------------------------------------

/** The highest a crop reaches (the portrait one, spaceFraming.ts). */
const SKY_TOP = -470;

const rndSpace = mulberry32(4242);
const inPlanet = (x, y, pad = 14) =>
  Math.hypot(x - PLANET.cx, y - PLANET.cy) < PLANET.r + pad;
function spaceStars(count, rMin, rMax, y1 = 1080) {
  const out = [];
  let guard = 0;
  while (out.length < count && guard < count * 60) {
    guard += 1;
    const x = LEFT + rndSpace() * (RIGHT - LEFT);
    const y = -800 + rndSpace() * (y1 + 800);
    if (inPlanet(x, y)) {
      continue;
    }
    out.push({ x, y, r: rMin + rndSpace() * (rMax - rMin) });
  }
  return out;
}
const faintStars = spaceStars(210, 0.45, 0.85);
const midStars = spaceStars(64, 0.9, 1.35);
const brightStars = spaceStars(13, 1.6, 2.3).map((star, index) => ({
  ...star,
  // The comp crosses the first three with spikes and warms the fifth.
  kind: index < 3 ? "spiked" : index === 4 ? "warm" : "plain",
}));

/** Stars above every crop are never shown. */
const shown = ({ y }) => y >= SKY_TOP - 4;

/**
 * Faint and mid stars are dots: zero-length strokes with round caps, one
 * path per size, a few sizes per magnitude (the comp draws each as a circle).
 * Each size lists its dots as x, y, x, y...
 */
const DOT_SIZES = { faint: [0.5, 0.65, 0.8], mid: [0.95, 1.12, 1.3] };
function dotLists(list, sizes) {
  const groups = sizes.map(() => []);
  for (const { x, y, r } of list.filter(shown)) {
    let best = 0;
    sizes.forEach((size, index) => {
      if (Math.abs(size - r) < Math.abs(sizes[best] - r)) {
        best = index;
      }
    });
    groups[best].push(Number(r1(x)), Number(r1(y)));
  }
  return groups;
}

const stars = {
  faint: dotLists(faintStars, DOT_SIZES.faint),
  mid: dotLists(midStars, DOT_SIZES.mid),
  bright: brightStars.filter(shown).map(({ x, y, r, kind }) => ({
    x: Number(r1(x)),
    y: Number(r1(y)),
    r: Number(r1(r)),
    kind,
  })),
};

// ---------------------------------------------------------------------------

const geometry = {
  planet: PLANET,
  planetGlow: {
    cx: Number(r1(planetGlow.cx)),
    cy: Number(r1(planetGlow.cy)),
    r: planetGlow.r,
  },
  tilt: TILT,
  rings: RINGS.map(([rx, opacity, width]) => ({ d: ringArc(rx), opacity, width })),
  bands: BANDS.map((entry) => ({ d: band(entry), opacity: entry[2] })),
  moon: MOON,
  flight,
  /** Each piece's start, as a share of the course; `wakeShare` is one piece. */
  wake,
  wakeShare: Math.round((WAKE_STEP / courseLength) * 1e5) / 1e5,
  checkpoints,
  dotSizes: DOT_SIZES,
  stars,
};

const banner = (what) => `// Generated by scripts/generate-space-scene.mjs. Do not edit by hand:
// change the script and re-run it. ${what}
`;

/** JSON with one line per list item: objects open up, lists stay compact. */
function format(value, indent = "") {
  if (Array.isArray(value)) {
    if (value.every((item) => typeof item !== "object" || item === null)) {
      return JSON.stringify(value);
    }
    return `[\n${value
      .map((item) => `${indent}  ${JSON.stringify(item)}`)
      .join(",\n")}\n${indent}]`;
  }
  if (value && typeof value === "object") {
    return `{\n${Object.entries(value)
      .map(([key, item]) => `${indent}  ${JSON.stringify(key)}: ${format(item, `${indent}  `)}`)
      .join(",\n")}\n${indent}}`;
  }
  return JSON.stringify(value);
}

writeFileSync(
  SCENE_OUTPUT,
  `${banner("The drawing of the Space home scene.")}
export const SPACE_SCENE_GEOMETRY = ${format(geometry)} as const;
`,
);

writeFileSync(
  COURSE_OUTPUT,
  `${banner("The ship's course, for the camera (useRocketCamera.ts).")}
export const SPACE_COURSE = ${JSON.stringify(course)} as const;
`,
);

const dotCount = (groups) => groups.reduce((sum, group) => sum + group.length / 2, 0);
console.log(
  `Wrote ${SCENE_OUTPUT} and ${COURSE_OUTPUT}: course ${courseLength.toFixed(1)} units, ` +
    `${coursePoints.length} samples, ${wake.length} wake pieces, checkpoints ${checkpoints
      .map(({ x, y }) => `${x},${y}`)
      .join(" ")}; stars ${dotCount(stars.faint)} faint, ${dotCount(stars.mid)} mid, ` +
    `${stars.bright.length} bright`,
);
console.log(
  "bright stars:",
  brightStars.map(({ x, y, r, kind }) => `${r1(x)},${r1(y)} r${r1(r)} ${kind}`).join("; "),
);
