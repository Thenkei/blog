// Generates the static geometry of the Space home scene: a celestial chart
// in three planes (chart, planet, course) with a plotted fly-by past a
// ringed planet.
//
// The output is committed, so the app never runs this code: re-run it only to
// change the art.
//
//   node scripts/generate-space-scene.mjs
//
// It writes two modules:
//
// - spaceSceneGeometry.ts: the path data of the three planes. Only the scene
//   (a chunk of its own, loaded for Space visitors) imports it.
// - spaceCourse.ts: what the camera needs to frame the scene and fly the
//   ship (the course measured along its length, the waypoints, the outline of
//   the planet, the projection of the chart). It is small, and the camera is
//   part of the hero, which every theme loads.
//
// It is a port of the design comp's generator: the elements of the comp are
// drawn from the comp's own random stream, in the comp's order, so the plate
// is the one that was approved. What the site needs beyond the comp is drawn
// from a stream of its own, so it never disturbs the comp's elements:
//
// - the sky goes on past every edge of the comp's frame (to EXTENT): the
//   camera frames the scene for each window, and no window may show an edge;
// - the graticule and its graduations go on with it;
// - the flown leg of the course is cut into short segments the camera lights
//   one after the other (opacity only), instead of a dash it would have to
//   lengthen on every frame;
// - the chart's labels (right ascension, declination) and its legend are set
//   by the camera along the edges of the frame it chooses.
//
// Coordinate system: a 1920 x 1080 scene. The planet stands right of centre;
// the course comes in from the left, passes under the planet and leaves by
// the top right corner.

import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
const GEOMETRY_OUTPUT = join(
  HERE,
  "../src/shared/components/parallax/spaceSceneGeometry.ts",
);
const COURSE_OUTPUT = join(
  HERE,
  "../src/shared/components/parallax/spaceCourse.ts",
);

/** The comp's frames: the whole scene, and the compact (phone) frame. */
const WIDE = "0 0 1920 1080";
const COMPACT = "1130 -629 790 1709";
/** How far the sky is drawn past the comp's frame on every side. */
const EXTENT = { left: -1100, top: -2000, right: 2120, bottom: 1800 };
/** The comp's star field covered this rectangle; the rest is new sky. */
const COMP_STARS = { left: -100, top: -820, right: 2020, bottom: 1160 };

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

const r1 = (n) => {
  const v = Math.round(n * 10) / 10;
  return Object.is(v, -0) ? 0 : v;
};
const r3 = (n) => Math.round(n * 1000) / 1000;
const r4 = (n) => Math.round(n * 10000) / 10000;
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const rad = (d) => (d * Math.PI) / 180;

function poly(points) {
  return points
    .map((p, i) => `${i ? "L" : "M"}${r1(p[0])} ${r1(p[1])}`)
    .join("");
}

/** Cubic Bezier chain "M p0 C c1 c2 p1 C ..." given as a flat number list. */
function sampleCubicChain(nums, perSeg) {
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

/** Arc-length table over a polyline; at(f) returns {x, y, dx, dy}. */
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
    return {
      x: lerp(a[0], b[0], t),
      y: lerp(a[1], b[1], t),
      dx: (b[0] - a[0]) / len,
      dy: (b[1] - a[1]) / len,
    };
  };
  return { total, at };
}

const comp = rng(77420);
const extra = rng(77421);
const STAR = "#eeece4";
const P = [1400, 520];
const R = 236;
const TILT = -16;
const LIGHT = 38;

/* ---------------------------------------------------------------- chart */

// Graticule: a conic projection. Parallels are arcs of circles about a far
// pole, meridians straight lines to it. Every other line is an index line.
const POLE = [760, -2900];
const parallels = [];
for (let i = -8; i <= 16; i++) {
  parallels.push({ index: i, r: 2330 + i * 150, major: i % 2 === 0 });
}
const meridians = [];
for (let k = -10; k <= 10; k++) {
  meridians.push({ angle: k * 3, major: k % 2 === 0 });
}

function parallelPath(r) {
  const s = Math.sin(rad(34));
  const c = Math.cos(rad(34));
  return `M${r1(POLE[0] - r * s)} ${r1(POLE[1] + r * c)}A${r} ${r} 0 0 0 ${r1(POLE[0] + r * s)} ${r1(POLE[1] + r * c)}`;
}

function meridianPath(angle) {
  const s = Math.sin(rad(angle));
  const c = Math.cos(rad(angle));
  return `M${r1(POLE[0] + 1000 * s)} ${r1(POLE[1] + 1000 * c)}L${r1(POLE[0] + 4900 * s)} ${r1(POLE[1] + 4900 * c)}`;
}

const graticule = { minor: "", index: "" };
for (const p of parallels) graticule[p.major ? "index" : "minor"] += parallelPath(p.r);
for (const m of meridians) graticule[m.major ? "index" : "minor"] += meridianPath(m.angle);

// Graduations: a small cross where two index lines meet, inside the sky.
let ticks = "";
for (const p of parallels) {
  if (!p.major) continue;
  for (const m of meridians) {
    if (!m.major) continue;
    const x = POLE[0] + p.r * Math.sin(rad(m.angle));
    const y = POLE[1] + p.r * Math.cos(rad(m.angle));
    if (x < EXTENT.left || x > EXTENT.right || y < EXTENT.top || y > EXTENT.bottom) continue;
    ticks += `M${r1(x - 5)} ${r1(y)}h10M${r1(x)} ${r1(y - 5)}v10`;
  }
}

// Declination for each index parallel, right ascension for each index
// meridian: the camera sets them along the edges of its frame.
const MINUS = "\u2212";
const declination = (i) => {
  const deg = 50 - 5 * i;
  return deg > 0 ? `+${deg}°` : deg < 0 ? `${MINUS}${-deg}°` : "0°";
};
const rightAscension = (angle) => {
  const minutes = 360 - 4 * angle;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return `${h}h ${String(m).padStart(2, "0")}m`;
};

// Stars in five magnitudes. First the comp's stream over the comp's field,
// exactly as approved (it keeps the bright ones out of the copy at 1440 and
// 390 wide and off the planet), then new sky around it at the same density.
const SIZES = [2.5, 1.9, 1.4, 1.0, 0.72];
const STAR_OPACITY = [1, 0.92, 0.78, 0.58, 0.4];
const quiet = [
  [150, 30, 1090, 480],
  [1090, -380, 1930, -10],
];
const inQuiet = (x, y) => quiet.some(([x0, y0, x1, y1]) => x > x0 && x < x1 && y > y0 && y < y1);
const mags = [[], [], [], [], []];
const placed = [];
// A star is a dot: a subpath of no length, which a round cap draws as a disc
// as wide as the stroke (each magnitude is one path, stroked at its size).
const starPath = (x, y) => `M${r1(x)} ${r1(y)}h0`;
const magnitude = (m) => (m < 0.012 ? 0 : m < 0.05 ? 1 : m < 0.17 ? 2 : m < 0.5 ? 3 : 4);
let compStars = 0;
for (let i = 0; i < 520; i++) {
  const x = -100 + comp() * 2120;
  const y = -820 + comp() * 1980;
  if (Math.hypot(x - P[0], y - P[1]) < R + 26) continue;
  const mag = magnitude(comp());
  if (mag < 3 && inQuiet(x, y)) continue;
  if (mag < 2 && placed.some((p) => Math.hypot(p[0] - x, p[1] - y) < 120)) continue;
  if (mag < 2) placed.push([x, y]);
  mags[mag].push(starPath(x, y));
  compStars++;
}
const area = (r) => (r.right - r.left) * (r.bottom - r.top);
const extraAttempts = Math.round((520 * area(EXTENT)) / area(COMP_STARS));
let newStars = 0;
for (let i = 0; i < extraAttempts; i++) {
  const x = EXTENT.left + extra() * (EXTENT.right - EXTENT.left);
  const y = EXTENT.top + extra() * (EXTENT.bottom - EXTENT.top);
  const mag = magnitude(extra());
  if (x >= COMP_STARS.left && x <= COMP_STARS.right && y >= COMP_STARS.top && y <= COMP_STARS.bottom) continue;
  if (mag < 2 && placed.some((p) => Math.hypot(p[0] - x, p[1] - y) < 120)) continue;
  if (mag < 2) placed.push([x, y]);
  mags[mag].push(starPath(x, y));
  newStars++;
}

// Three small asterisms joined by hairlines; three doubles marked with a
// ring, the same ringed point that marks a checkpoint on the trail. Each
// asterism is a group the camera can leave out when the copy covers it.
const FIGURES = [
  [[236, 640], [318, 598], [402, 618], [468, 566], [556, 590]],
  [[1010, 176], [1076, 124], [1158, 146], [1206, 86]],
  [[820, 960], [902, 934], [948, 984], [1040, 962]],
];
const DOUBLES = [[318, 598], [1158, 146], [948, 984]];
let flatIndex = 0;
const asterisms = FIGURES.map((figure) => {
  const stars = figure.map(([x, y]) => [x, y, flatIndex++ % 3 === 0 ? 2.3 : 1.7]);
  const doubles = DOUBLES.filter(([dx, dy]) => figure.some(([x, y]) => x === dx && y === dy));
  const xs = figure.map((p) => p[0]);
  const ys = figure.map((p) => p[1]);
  return {
    lines: poly(figure),
    stars,
    doubles,
    box: [Math.min(...xs) - 8, Math.min(...ys) - 8, Math.max(...xs) + 8, Math.max(...ys) + 8],
  };
});

/* --------------------------------------------------------------- planet */

const ORBITS = [[566, 128], [748, 170]];
const RINGS = [[432, 97, 1.3, 0.95], [408, 91.5, 0.8, 0.6], [372, 83.5, 1.0, 0.8], [344, 77, 0.7, 0.45]];
const ellipse = (rx, ry) => `M${-rx} 0A${rx} ${ry} 0 1 0 ${rx} 0A${rx} ${ry} 0 1 0 ${-rx} 0`;
const front = (rx, ry) => `M${-rx} 0A${rx} ${ry} 0 0 0 ${rx} 0`;
const INCL = 0.2;
const lat = (v) => {
  const rx = Math.sqrt(Math.max(0, 1 - v * v)) * R;
  return { rx, ry: rx * INCL, y: v * R * 0.98 };
};
const band = (v0, v1) => {
  const a = lat(v0);
  const b = lat(v1);
  return `M${r1(-a.rx - 4)} ${r1(a.y)}A${r1(a.rx + 4)} ${r1(a.ry)} 0 0 0 ${r1(a.rx + 4)} ${r1(a.y)}L${r1(b.rx + 4)} ${r1(b.y)}A${r1(b.rx + 4)} ${r1(b.ry)} 0 0 1 ${r1(-b.rx - 4)} ${r1(b.y)}Z`;
};
const TONES = [
  [-1.2, -0.74, "#4d5c78"],
  [-0.74, -0.56, "#70809c"],
  [-0.56, -0.4, "#5a6a86"],
  [-0.4, -0.12, "#96a3ba"],
  [-0.12, 0.02, "#64748f"],
  [0.02, 0.26, "#7e8da7"],
  [0.26, 0.44, "#566681"],
  [0.44, 0.66, "#6b7b96"],
  [0.66, 1.2, "#475671"],
];
let edges = "";
for (const v of [-0.74, -0.56, -0.4, -0.3, -0.21, -0.12, 0.02, 0.14, 0.26, 0.44, 0.55, 0.66, 0.82]) {
  const a = lat(v);
  edges += `M${r1(-a.rx)} ${r1(a.y)}A${r1(a.rx)} ${r1(a.ry)} 0 0 0 ${r1(a.rx)} ${r1(a.y)}`;
}
// Night side: a flat crescent, then the engraver's shading over it. Light
// comes from the upper left. The comp's stream goes on here, after the stars.
const K = 0.36;
const crescent = `M0 ${-R}A${R} ${R} 0 0 1 0 ${R}A${r1(R * K)} ${R} 0 0 0 0 ${-R}Z`;
let hatch = "";
for (let y = -R + 5; y < R; y += 5.2) {
  const outer = Math.sqrt(R * R - y * y);
  const inner = K * outer;
  const x0 = inner + 3 + comp() * 3;
  const x1 = outer - 1.5;
  if (x1 - x0 > 5) hatch += `M${r1(x0)} ${r1(y)}H${r1(x1)}`;
}
let penumbra = "";
for (let y = -R + 8; y < R; y += 10.4) {
  const outer = Math.sqrt(R * R - y * y);
  const inner = K * outer;
  penumbra += `M${r1(inner - 16 - comp() * 12)} ${r1(y)}H${r1(inner + 3)}`;
}
const moon = (rx, ry, deg, r, tone) => {
  const x = rx * Math.cos(rad(deg));
  const y = ry * Math.sin(rad(deg));
  return {
    x: r1(x),
    y: r1(y),
    r,
    tone,
    shade: `M0 ${-r}A${r} ${r} 0 0 1 0 ${r}A${r1(r * 0.3)} ${r} 0 0 0 0 ${-r}Z`,
  };
};
const moons = [moon(566, 128, 148, 8, "#b4bdcc"), moon(748, 170, 64, 11, "#94a0b6")];
// Where the moons stand in the scene, for the camera's clearances.
const toScene = (x, y) => {
  const c = Math.cos(rad(TILT));
  const s = Math.sin(rad(TILT));
  return { x: r1(P[0] + x * c - y * s), y: r1(P[1] + x * s + y * c) };
};

const planet = {
  center: { x: P[0], y: P[1] },
  radius: R,
  tilt: TILT,
  light: LIGHT,
  orbitsBack: ORBITS.map(([rx, ry]) => ellipse(rx, ry)).join(""),
  ringBand: `${ellipse(432, 97)}${ellipse(372, 83.5)}`,
  ringBack: RINGS.map(([rx, ry, width, opacity]) => ({ d: ellipse(rx, ry), width, opacity: r3(opacity * 0.6) })),
  bands: TONES.map(([a, b, fill]) => ({ d: band(a, b), fill })),
  edges,
  crescent,
  hatch,
  penumbra,
  ringFrontBand: "M-432 0A432 97 0 0 0 432 0L372 0A372 83.5 0 0 1 -372 0Z",
  ringFront: RINGS.map(([rx, ry, width, opacity]) => ({ d: front(rx, ry), width, opacity })),
  orbitsFront: ORBITS.map(([rx, ry]) => front(rx, ry)).join(""),
  moons,
};

/* --------------------------------------------------------------- course */

// The comp's course, before it a straight lead-in along its first tangent
// and after it a lead-out along its last, so no frame shows where the line
// begins or ends and the ship always leaves the frame. Fractions of the
// course below are fractions of the whole line, lead-in and lead-out
// included; the comp's (0.22, 0.46 and 0.84 for the waypoints) are of its
// own course.
const COMP_COURSE =
  "M-80 902C300 876 760 846 1100 826C1290 815 1450 812 1552 776C1637 746 1664 657 1716 560C1787 428 1840 238 1900 90C1930 16 1960 -60 1990 -140";
const compNums = COMP_COURSE.match(/-?\d+(\.\d+)?/g).map(Number);
const compTable = arcTable(sampleCubicChain(compNums, 90));
const LEAD_IN = 3;
const LEAD_START = [
  compNums[0] - (compNums[2] - compNums[0]) * LEAD_IN,
  compNums[1] - (compNums[3] - compNums[1]) * LEAD_IN,
];
const LEAD_OUT = 7;
const last = compNums.length - 2;
const LEAD_END = [
  compNums[last] + (compNums[last] - compNums[last - 2]) * LEAD_OUT,
  compNums[last + 1] + (compNums[last + 1] - compNums[last - 1]) * LEAD_OUT,
];
const COURSE = `M${r1(LEAD_START[0])} ${r1(LEAD_START[1])}L${COMP_COURSE.slice(1)}L${r1(LEAD_END[0])} ${r1(LEAD_END[1])}`;
const leadPoints = [];
const outPoints = [];
for (let s = 0; s < 40; s++) {
  const t = s / 40;
  leadPoints.push([lerp(LEAD_START[0], compNums[0], t), lerp(LEAD_START[1], compNums[1], t)]);
  outPoints.push([
    lerp(compNums[last], LEAD_END[0], (s + 1) / 40),
    lerp(compNums[last + 1], LEAD_END[1], (s + 1) / 40),
  ]);
}
const table = arcTable([...leadPoints, ...sampleCubicChain(compNums, 90), ...outPoints]);
const leadLength = Math.hypot(compNums[0] - LEAD_START[0], compNums[1] - LEAD_START[1]);
/** A fraction of the comp's course, as a fraction of the whole line. */
const fromComp = (f) => (leadLength + f * compTable.total) / table.total;

// Time ticks along the course: the comp's twentieths of its course, carried
// on back along the lead-in.
let courseTicks = "";
for (let k = -8; k < 20; k++) {
  if (k === 0) continue;
  const p = table.at(fromComp(k / 20));
  const len = k % 2 ? 3.5 : 6;
  courseTicks += `M${r1(p.x + p.dy * len)} ${r1(p.y - p.dx * len)}L${r1(p.x - p.dy * len)} ${r1(p.y + p.dx * len)}`;
}

// The course measured along its length, for the camera.
const SAMPLE_STEPS = 320;
const samples = [];
for (let i = 0; i <= SAMPLE_STEPS; i++) {
  const p = table.at(i / SAMPLE_STEPS);
  samples.push(r1(p.x), r1(p.y));
}

// The flown leg, cut into short segments of equal length. Each is drawn as
// a polyline through points about 6 units apart.
const SEGMENTS = 80;
const segments = [];
for (let i = 0; i < SEGMENTS; i++) {
  const points = [];
  const steps = 7;
  for (let s = 0; s <= steps; s++) {
    const p = table.at((i + s / steps) / SEGMENTS);
    points.push([p.x, p.y]);
  }
  segments.push(poly(points));
}

// Three waypoints: the three transmissions of the Logbook.
const waypoints = [0.22, 0.46, 0.84].map((compAt, i) => {
  const at = r4(fromComp(compAt));
  const p = table.at(at);
  return { at, x: r1(p.x), y: r1(p.y), label: String(i + 1).padStart(3, "0") };
});

// Closest approach: the point of the course nearest the planet's limb, where
// the comp set its annotation.
const PERI = { x: 1552, y: 776 };
let periAt = 0;
let periBest = Infinity;
for (let i = 0; i <= 4000; i++) {
  const p = table.at(i / 4000);
  const d = Math.hypot(p.x - PERI.x, p.y - PERI.y);
  if (d < periBest) {
    periBest = d;
    periAt = i / 4000;
  }
}
const periapsis = {
  at: r4(periAt),
  x: PERI.x,
  y: PERI.y,
  line: `M${PERI.x} ${PERI.y}L${r1(lerp(PERI.x, P[0], 0.2))} ${r1(lerp(PERI.y, P[1], 0.2))}`,
};

/* --------------------------------------------------------------- output */

const geometry = {
  sky: {
    rect: {
      x: EXTENT.left,
      y: EXTENT.top,
      width: EXTENT.right - EXTENT.left,
      height: EXTENT.bottom - EXTENT.top,
    },
    gradient: {
      x1: 0,
      y1: -800,
      x2: 1700,
      y2: 1100,
      stops: [
        { offset: 0, color: "#05070d" },
        { offset: 0.55, color: "#080c16" },
        { offset: 1, color: "#0c1322" },
      ],
    },
  },
  graticule,
  ticks,
  stars: mags.map((m, i) => ({ d: m.join(""), width: SIZES[i] * 2, opacity: STAR_OPACITY[i] })),
  asterisms: asterisms.map(({ lines, stars, doubles }) => ({ lines, stars, doubles })),
  legend: SIZES.map((r, i) => ({ r, label: String(i + 1) })),
  planet,
  course: {
    d: COURSE,
    ticks: courseTicks,
    segments,
    periapsis: periapsis.line,
  },
};

const course = {
  viewBox: { wide: WIDE, compact: COMPACT },
  scene: { width: 1920, height: 1080 },
  extent: EXTENT,
  planet: {
    x: P[0],
    y: P[1],
    r: R,
    tilt: TILT,
    ring: { rx: 432, ry: 97 },
    orbit: { rx: 748, ry: 170 },
    moons: moons.map((m) => ({ ...toScene(m.x, m.y), r: m.r + 6 })),
  },
  chart: {
    pole: { x: POLE[0], y: POLE[1] },
    // Labels from +70° down: no frame shows the parallels above them in a margin.
    declinations: parallels.filter((p) => p.major && p.index >= -4).map((p) => ({ r: p.r, label: declination(p.index) })),
    rightAscensions: meridians.filter((m) => m.major).map((m) => ({ angle: m.angle, label: rightAscension(m.angle) })),
    asterisms: asterisms.map(({ box }) => box),
  },
  course: {
    length: r1(table.total),
    segments: SEGMENTS,
    samples,
    waypoints,
    periapsis: { at: periapsis.at, x: periapsis.x, y: periapsis.y },
  },
};

function serialize(value, indent = "") {
  const inner = `${indent}  `;
  if (Array.isArray(value)) {
    if (value.every((v) => typeof v === "number")) {
      // Long number lists on a few lines, not one number per line.
      const chunks = [];
      for (let i = 0; i < value.length; i += 16) chunks.push(value.slice(i, i + 16).join(", "));
      return chunks.length <= 1 ? `[${chunks[0] ?? ""}]` : `[\n${chunks.map((c) => `${inner}${c}`).join(",\n")}\n${indent}]`;
    }
    return `[\n${value.map((v) => `${inner}${serialize(v, inner)}`).join(",\n")}\n${indent}]`;
  }
  if (value && typeof value === "object") {
    const entries = Object.entries(value).map(
      ([k, v]) => `${inner}${/^[A-Za-z_]\w*$/.test(k) ? k : JSON.stringify(k)}: ${serialize(v, inner)}`,
    );
    return `{\n${entries.join(",\n")}\n${indent}}`;
  }
  return JSON.stringify(value);
}

const header = (what) =>
  `// Generated by scripts/generate-space-scene.mjs. Do not edit by hand:\n// change the script and re-run it.\n//\n// ${what}\n\n`;

writeFileSync(
  GEOMETRY_OUTPUT,
  `${header("The path data of the three planes of the Space scene (chart, planet,\n// course). Only the scene's own chunk imports it.")}export const SPACE_SCENE_GEOMETRY = ${serialize(geometry)} as const;\n`,
);
writeFileSync(
  COURSE_OUTPUT,
  `${header("What the camera of the Space scene needs to frame it and fly the ship:\n// the course measured along its length (x, y pairs at equal steps), the\n// waypoints, the outline of the planet and the projection of the chart.")}export const SPACE_COURSE = ${serialize(course)} as const;\n`,
);

const kb = (v) => `${(JSON.stringify(v).length / 1024).toFixed(1)} KB`;
console.log(
  `space scene: stars ${compStars} from the comp + ${newStars} new, ` +
    `chart ${kb({ s: geometry.sky, g: geometry.graticule, t: geometry.ticks, st: geometry.stars, a: geometry.asterisms })}, ` +
    `planet ${kb(geometry.planet)}, course ${kb(geometry.course)}; camera data ${kb(course)}`,
);
console.log(
  `course ${course.course.length} units, periapsis at ${periapsis.at}, waypoints ${JSON.stringify(waypoints.map((w) => [w.at, w.x, w.y]))}`,
);
