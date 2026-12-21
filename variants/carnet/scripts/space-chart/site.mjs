// The site's Chart II: the comp's drawing (sky.mjs) cut for the scroll camera.
//
// - The sky is drawn past the sheet, over a bleed, so that the camera can
//   frame any window without an empty edge; everything is clipped to the
//   bleed (the Milky Way's inverted outline included), not to 20 000 units.
// - Path data is compact (encode.mjs); stars are dots drawn by round caps,
//   grouped by magnitude class and radius; the planet's near rings are
//   written once and drawn twice (their paper halo, then the ink).
// - The lettering is data, so that the page can translate it.
// - The course is cut for the flight: a table of the ship's positions and
//   times along the hyperbola, the flown line in short pieces that light up
//   one after the other, and the three fixes.

import { decimal, encodeDots, encodeRuns } from "./encode.mjs";
import { dist, searchsorted } from "./numeric.mjs";
import { H, W, simplify } from "./sky.mjs";

export const BLEED = 80;
const EXTENT = { x0: -BLEED, y0: -BLEED, x1: W + BLEED, y1: H + BLEED };
/** The margins drawChart draws to for the site: just past the bleed. */
export const SITE_MARGINS = { stars: BLEED + 6, grid: BLEED + 12, lines: BLEED + 60, milkyWay: BLEED + 60, course: BLEED + 12 };

const grow = (rect, by) => ({ x0: rect.x0 - by, y0: rect.y0 - by, x1: rect.x1 + by, y1: rect.y1 + by });
const within = (p, rect) => p[0] >= rect.x0 && p[0] <= rect.x1 && p[1] >= rect.y0 && p[1] <= rect.y1;

/** Sutherland-Hodgman: a ring clipped to a rectangle (even-odd fill inside it is kept). */
function clipRing(ring, rect) {
  let out = ring;
  const edges = [
    [(p) => p[0] >= rect.x0, (a, b) => [rect.x0, a[1] + ((b[1] - a[1]) * (rect.x0 - a[0])) / (b[0] - a[0])]],
    [(p) => p[0] <= rect.x1, (a, b) => [rect.x1, a[1] + ((b[1] - a[1]) * (rect.x1 - a[0])) / (b[0] - a[0])]],
    [(p) => p[1] >= rect.y0, (a, b) => [a[0] + ((b[0] - a[0]) * (rect.y0 - a[1])) / (b[1] - a[1]), rect.y0]],
    [(p) => p[1] <= rect.y1, (a, b) => [a[0] + ((b[0] - a[0]) * (rect.y1 - a[1])) / (b[1] - a[1]), rect.y1]],
  ];
  for (const [isIn, cut] of edges) {
    const input = out;
    out = [];
    for (let i = 0; i < input.length; i += 1) {
      const current = input[i];
      const previous = input[(i + input.length - 1) % input.length];
      if (isIn(current)) {
        if (!isIn(previous)) out.push(cut(previous, current));
        out.push(current);
      } else if (isIn(previous)) {
        out.push(cut(previous, current));
      }
    }
    if (out.length === 0) break;
  }
  return out;
}

/** A polyline cut to the parts inside a rectangle (Liang-Barsky on each segment). */
function clipRun(run, rect) {
  const pieces = [];
  let current = null;
  for (let i = 0; i < run.length - 1; i += 1) {
    const [x0, y0] = run[i];
    const [x1, y1] = run[i + 1];
    let t0 = 0;
    let t1 = 1;
    const dx = x1 - x0;
    const dy = y1 - y0;
    let visible = true;
    for (const [p, q] of [
      [-dx, x0 - rect.x0],
      [dx, rect.x1 - x0],
      [-dy, y0 - rect.y0],
      [dy, rect.y1 - y0],
    ]) {
      if (p === 0) {
        if (q < 0) visible = false;
      } else {
        const r = q / p;
        if (p < 0) t0 = Math.max(t0, r);
        else t1 = Math.min(t1, r);
      }
    }
    if (!visible || t0 > t1) {
      current = null;
      continue;
    }
    const a = [x0 + t0 * dx, y0 + t0 * dy];
    const b = [x0 + t1 * dx, y0 + t1 * dy];
    if (current && t0 === 0) {
      current.push(b);
    } else {
      current = [a, b];
      pieces.push(current);
    }
    if (t1 < 1) current = null;
  }
  return pieces;
}

const clipRuns = (runs, rect) => runs.flatMap((run) => clipRun(run, rect));

/** Indices of the vertices Douglas-Peucker keeps (the same choices as simplify). */
function simplifyIndices(points, tol) {
  const tagged = points.map((p, i) => Object.assign([p[0], p[1]], { i }));
  return simplify(tagged, tol).map((p) => p.i);
}

const round = (v, digits) => Number(v.toFixed(digits));

// ---------------------------------------------------------------- the chart (lazy chunk)
function siteFar(chart) {
  const rect = grow(EXTENT, 4);
  const lineRect = grow(EXTENT, 8);
  const far = [];
  for (const layer of chart.layers.filter((l) => l.group === "far")) {
    if (layer.rings) {
      const rings = layer.rings.map((ring) => clipRing(ring, rect)).filter((ring) => ring.length >= 3);
      if (layer.flip) {
        rings.push([
          [rect.x0, rect.y0],
          [rect.x1, rect.y0],
          [rect.x1, rect.y1],
          [rect.x0, rect.y1],
        ]);
      }
      far.push({ cls: layer.cls, d: encodeRuns(rings, { close: true }), evenOdd: true });
    } else if (layer.dots) {
      // Grouped by radius (to 0.1 unit), each group drawn with its stroke width.
      const groups = new Map();
      for (const dot of layer.dots) {
        if (!within([dot.x, dot.y], grow(EXTENT, 6))) continue;
        const r = round(dot.r, 1);
        if (!groups.has(r)) groups.set(r, []);
        groups.get(r).push([dot.x, dot.y]);
      }
      for (const r of [...groups.keys()].sort((a, b) => a - b)) {
        far.push({ cls: layer.cls, d: encodeDots(groups.get(r)), width: round(2 * r, 1) });
      }
    } else if (layer.runs) {
      const runs = layer.id ? layer.runs : clipRuns(layer.runs, lineRect);
      far.push({ cls: layer.cls, d: encodeRuns(runs), ...(layer.id ? { id: "ecliptic" } : {}) });
    }
  }
  return far;
}

function sitePlanet(chart) {
  const planet = chart.layers.filter((l) => l.group === "planet");
  const paths = (filter) =>
    planet.filter(filter).map((layer) => ({ cls: layer.cls, d: encodeRuns(layer.runs) }));
  const globe = planet.find((l) => l.cls === "s-globe").circle;
  return {
    globe: { cx: round(globe.cx, 2), cy: round(globe.cy, 2), r: globe.r },
    back: paths((l) => l.cls.endsWith(" back")),
    bands: paths((l) => l.cls.startsWith("s-band")),
    hatch: paths((l) => l.cls.startsWith("s-hatch")),
    // The near rings: drawn once as a paper halo over the globe, then in ink.
    front: paths((l) => l.cls.startsWith("s-ring") && !l.cls.endsWith(" back") && !l.halo),
  };
}

/** Where along the ecliptic (as encoded, left to right) the label starts: at x = 752, as in the comp. */
function eclipticOffset(chart) {
  const layer = chart.layers.find((l) => l.id === "tp-ecliptic");
  const run = layer.runs[0].map(([x, y]) => [Math.round(x * 10) / 10, Math.round(y * 10) / 10]);
  let length = 0;
  for (let i = 0; i < run.length - 1; i += 1) {
    if (run[i][0] >= 752) return Math.round(length);
    length += dist(run[i], run[i + 1]);
  }
  return Math.round(length * 0.55);
}

function siteLettering(chart) {
  const text = (label) => ({
    x: round(label.x, 1),
    y: round(label.y, 1),
    text: label.text,
    ...(label.anchor && label.anchor !== "start" ? { anchor: label.anchor } : {}),
  });
  return {
    coords: chart.labels.filter((l) => l.cls === "s-coord").map(text),
    eclipticDegrees: chart.labels.filter((l) => l.cls === "s-coord ecl").map(text),
    eclipticOffset: eclipticOffset(chart),
    constellations: chart.constellations.map(text),
    stars: chart.starLabels.filter((l) => l.cls === "s-star-name").map(text),
    bayer: chart.starLabels.filter((l) => l.cls === "s-bayer").map(text),
    deepSky: chart.dsoLabels.map(text),
  };
}

export function siteChart(chart) {
  const { m42, m1, m35 } = chart.dso;
  return {
    far: siteFar(chart),
    deepSky: {
      circles: [
        { cx: round(m42[0], 1), cy: round(m42[1], 1), r: 6.5 },
        { cx: round(m35[0], 1), cy: round(m35[1], 1), r: 5 },
      ],
      squares: [{ x: round(m1[0] - 3, 1), y: round(m1[1] - 3, 1), size: 6 }],
    },
    lettering: siteLettering(chart),
    planet: sitePlanet(chart),
  };
}

// ---------------------------------------------------------------- the course (eager, shared)
/** Length of a flown piece (chart units): shorter than the ship drawn over its end. */
export const FLOWN_PIECE = 12;

export function siteCourse(chart) {
  const course = chart.course;
  const points = course.points;
  const M = course.meanAnomaly;
  const start = course.shipIndex;
  const peri = course.periapsisIndex;
  const hours = M.map((m) => (m - M[start]) / course.dM);
  const lengths = course.lengths;

  // The motion table: positions and times, close enough to the hyperbola
  // that a straight line between two rows is within 0.05 unit of it.
  const keep = simplifyIndices(points, 0.05);
  for (const index of [start, peri, ...course.fixes.map((fix) => fix.i), course.compactIndex]) {
    if (!keep.includes(index)) keep.push(index);
  }
  keep.sort((a, b) => a - b);
  const heading = (i) => {
    const a = points[Math.max(i - 3, 0)];
    const b = points[Math.min(i + 3, points.length - 1)];
    return (Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI;
  };
  const table = keep.flatMap((i) => [round(points[i][0], 2), round(points[i][1], 2), round(hours[i], 4), round(heading(i), 2)]);

  // Arc length to time, for the flown pieces.
  const hoursAtLength = (s) => {
    const j = Math.min(Math.max(searchsorted(lengths, s), 1), lengths.length - 1);
    const t = (s - lengths[j - 1]) / (lengths[j] - lengths[j - 1] || 1);
    return hours[j - 1] + (hours[j] - hours[j - 1]) * t;
  };
  const pointAtLength = (s) => {
    const j = Math.min(Math.max(searchsorted(lengths, s), 1), lengths.length - 1);
    const t = (s - lengths[j - 1]) / (lengths[j] - lengths[j - 1] || 1);
    return [points[j - 1][0] + (points[j][0] - points[j - 1][0]) * t, points[j - 1][1] + (points[j][1] - points[j - 1][1]) * t];
  };
  const s0 = lengths[start];
  const s1 = lengths[peri];
  const count = Math.ceil((s1 - s0) / FLOWN_PIECE);
  const pieces = [];
  for (let k = 0; k < count; k += 1) {
    const a = s0 + ((s1 - s0) * k) / count;
    const b = s0 + ((s1 - s0) * (k + 1)) / count;
    const run = [pointAtLength(a)];
    for (let i = 0; i < points.length; i += 1) {
      if (lengths[i] > a && lengths[i] < b) run.push(points[i]);
    }
    run.push(pointAtLength(b));
    pieces.push({ from: round(hoursAtLength(a), 4), to: round(hoursAtLength(b), 4), d: encodeRuns([simplify(run, 0.05)]) });
  }

  const ticks = course.tickMarks
    .filter(([n, p]) => n > 0 && !course.fixes.some((fix) => dist(p, [fix.x, fix.y]) < 16))
    .map(([, p, tg]) => [
      [p[0] - tg[1] * 3.6, p[1] + tg[0] * 3.6],
      [p[0] + tg[1] * 3.6, p[1] - tg[0] * 3.6],
    ]);
  const pp = course.periapsis;
  const planet = chart.planet;
  const rp = course.periapsisRadius * planet.r;
  const periStart = [planet.x + ((pp.x - planet.x) * (planet.r + 7)) / rp, planet.y + ((pp.y - planet.y) * (planet.r + 7)) / rp];

  // The planet's extent, outer ring included (for the camera's framing).
  const planetPoints = chart.layers
    .filter((l) => l.group === "planet" && l.runs)
    .flatMap((l) => l.runs.flat());
  const box = [
    Math.floor(Math.min(planet.x - planet.r, ...planetPoints.map((p) => p[0]))),
    Math.floor(Math.min(planet.y - planet.r, ...planetPoints.map((p) => p[1]))),
    Math.ceil(Math.max(planet.x + planet.r, ...planetPoints.map((p) => p[0]))),
    Math.ceil(Math.max(planet.y + planet.r, ...planetPoints.map((p) => p[1]))),
  ];

  return {
    sheet: { width: W, height: H, bleed: BLEED },
    planet: { x: round(planet.x, 2), y: round(planet.y, 2), r: planet.r, box },
    path: encodeRuns([simplify(points, 0.15)]),
    ticks: encodeRuns(ticks),
    flownBefore: encodeRuns([simplify(points.slice(0, start + 1), 0.15)]),
    pieces,
    table,
    fixes: course.fixes.map((fix) => ({ n: fix.n, x: round(fix.x, 2), y: round(fix.y, 2), hours: round(hours[fix.i], 4) })),
    periapsis: {
      x: round(pp.x, 2),
      y: round(pp.y, 2),
      hours: round(hours[peri], 4),
      radius: course.periapsisRadius,
      line: encodeRuns([[periStart, [pp.x, pp.y]]]),
    },
    end: round(hours[hours.length - 1], 4),
    first: round(hours[0], 4),
    tickHours: 1,
    shipRadius: decimal(course.shipRadius, 2),
  };
}
