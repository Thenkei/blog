// Writes the Trail plate (the Mountain home hero) as two committed modules:
//
//   src/shared/components/parallax/mountainRoute.ts          route, checkpoints,
//     profile: small, also read by the article's reading device
//   src/shared/components/parallax/mountainSceneGeometry.ts  the drawing: the
//     paths of the three planes, the frame scale and the profile strip
//
// Input: scripts/mountain-plate/plate.json, written by the Python authoring
// tool next to it (export_plate.py: height field, contours, hidden lines,
// perspective). Neither script runs in the build or in the browser; re-run
// them only to change the drawing:
//
//   node scripts/generate-mountain-scene.mjs
//
// Coordinates: the plate is 1440 x 726 scene px (the comp's hero at 1440 x 900
// under a 64px header and over the 110px strip), anchored bottom-right; the
// drawing runs from x = -950 to 1700 so wide windows never show its edge.

import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const INPUT = join(ROOT, "scripts/mountain-plate/plate.json");
const OUT_DIR = join(ROOT, "src/shared/components/parallax");

const plate = JSON.parse(readFileSync(INPUT, "utf8"));

// ---------------------------------------------------------------- helpers

function round(value, digits = 1) {
  const factor = 10 ** digits;
  const rounded = Math.round(value * factor) / factor;
  return Object.is(rounded, -0) ? 0 : rounded;
}

function fmt(value, digits = 1) {
  return String(round(value, digits));
}

/** Ramer-Douglas-Peucker on [x, y, ...rest] points; keeps the extra fields. */
function simplify(points, tolerance) {
  if (points.length < 3) {
    return points.slice();
  }

  const keep = new Array(points.length).fill(false);
  keep[0] = true;
  keep[points.length - 1] = true;
  const stack = [[0, points.length - 1]];

  while (stack.length > 0) {
    const [a, b] = stack.pop();
    if (b <= a + 1) {
      continue;
    }

    const [ax, ay] = points[a];
    const [bx, by] = points[b];
    const dx = bx - ax;
    const dy = by - ay;
    const length = Math.hypot(dx, dy);
    let worst = -1;
    let worstIndex = -1;

    for (let index = a + 1; index < b; index += 1) {
      const [px, py] = points[index];
      const distance =
        length < 1e-9
          ? Math.hypot(px - ax, py - ay)
          : Math.abs(dx * (py - ay) - dy * (px - ax)) / length;
      if (distance > worst) {
        worst = distance;
        worstIndex = index;
      }
    }

    if (worst > tolerance) {
      keep[worstIndex] = true;
      stack.push([a, worstIndex], [worstIndex, b]);
    }
  }

  return points.filter((_, index) => keep[index]);
}

function pathOf(points, close = false) {
  return (
    points
      .map(([x, y], index) => `${index === 0 ? "M" : "L"}${fmt(x)} ${fmt(y)}`)
      .join("") + (close ? "Z" : "")
  );
}

/** Parses the "M x yL x y..." strings of plate.json back into points. */
function pointsOf(d) {
  return [...d.matchAll(/[ML](-?[\d.]+) (-?[\d.]+)/g)].map((match) => [
    Number(match[1]),
    Number(match[2]),
  ]);
}

function literal(value) {
  return JSON.stringify(value);
}

// ---------------------------------------------------------------- route

const totalKm = plate.total_km;
const route = plate.route.map(([x, y, km, alt]) => [x, y, km, alt]);
// Within 0.3 px of the dense route: the runner, the lit segments and the
// dotted plan line all follow this one polyline, so they never part.
const routeVertices = simplify(route, 0.3).map(([x, y, km]) => [
  round(x),
  round(y),
  round(km, 3),
]);

const checkpoints = plate.cps.map((cp, index) => ({
  id: `cp${index + 1}`,
  km: round(cp.km, 2),
  altitude: cp.alt,
  dplus: cp.dplus,
  x: cp.x,
  y: cp.y,
}));

const profile = plate.profile.map(([km, alt]) => [round(km, 3), round(alt, 1)]);

// ---------------------------------------------------------------- strip

const altMin = plate.alt_min;
const altMax = plate.alt_max;

/**
 * The profile in a box `width` units wide and `height` px high, drawn with
 * preserveAspectRatio="none": x stretches with the chart, y stays in px.
 */
function stripGeometry({ width, height, base, top, tickMajor, tickMinor, majorEvery }) {
  const toX = (km) => (width * km) / totalKm;
  const toY = (alt) => base - ((alt - altMin) / (altMax - altMin)) * (base - top);
  const trace = profile.map(([km, alt]) => [toX(km), toY(alt), km]);
  const lit = simplify(trace, 0.2).map(([x, y, km]) => [
    round(x, 1),
    round(y, 2),
    round(km, 3),
  ]);
  const ticks = [];
  for (let km = 0; km <= Math.floor(totalKm); km += 1) {
    const major = km % majorEvery === 0;
    ticks.push(`M${fmt(toX(km))} ${base}v${major ? tickMajor : tickMinor}`);
  }

  return {
    viewBox: `0 0 ${width} ${height}`,
    height,
    base,
    top,
    area: pathOf([
      ...trace.map(([x, y]) => [x, y]),
      [toX(totalKm), base],
      [0, base],
    ], true),
    trace: pathOf(simplify(trace, 0.05)),
    axis: `M0 ${base}H${width}`,
    ticks: ticks.join(""),
    lit,
  };
}

const stripWide = stripGeometry({
  width: 1000,
  height: 110,
  base: 80,
  top: 26,
  tickMajor: 6,
  tickMinor: 3,
  majorEvery: 2,
});
const stripCompact = stripGeometry({
  width: 1000,
  height: 66,
  base: 45,
  top: 13,
  tickMajor: 6,
  tickMinor: 3,
  majorEvery: 4,
});

// ---------------------------------------------------------------- frame scale

// The camera of the plate looks along azimuth 064.07 with a 2100px focal
// length centred on x = 960: an azimuth sits at x = 960 + 2100 tan(az - 64.07).
const HEADING = 64.07;
const bearingTicks = [];
for (let az = 20; az <= 88; az += 1) {
  const x = 960 + 2100 * Math.tan(((az - HEADING) * Math.PI) / 180);
  if (x >= plate.x_left && x <= plate.x_right) {
    bearingTicks.push([round(x), az]);
  }
}
const eneX = round(960 + 2100 * Math.tan(((67.5 - HEADING) * Math.PI) / 180));

// ---------------------------------------------------------------- obstacles

// Coarse polylines of the topmost lines, for keeping them off the hero copy.
const flat = (points) => points.flatMap(([x, y]) => [round(x), round(y)]);

// ---------------------------------------------------------------- write

const header =
  "// Generated by scripts/generate-mountain-scene.mjs from\n" +
  "// scripts/mountain-plate/plate.json. Do not edit by hand.\n";

const routeModule = `${header}
/**
 * The Trail route: the climb drawn on the home plate, and the data the
 * article's reading device draws again in miniature. Distances in km,
 * altitudes in m, plate coordinates in scene px of the 1440 x 726 plate.
 */

/** [x, y, km]: a vertex of the route on the plate. */
export type TrailRouteVertex = readonly [x: number, y: number, km: number];

/** [km, altitude]: a sample of the elevation profile. */
export type TrailProfileSample = readonly [km: number, altitude: number];

export type TrailWaypoint = {
  readonly id: string;
  readonly km: number;
  readonly altitude: number;
  /** Metres climbed from the start. */
  readonly dplus: number;
  readonly x: number;
  readonly y: number;
};

export const TRAIL_PLATE_SIZE = { width: ${plate.W}, height: ${plate.H} } as const;

export const TRAIL_ROUTE = {
  totalKm: ${round(totalKm, 2)},
  dplus: ${plate.dplus},
  dminus: ${plate.dminus},
  altitudeMin: ${altMin},
  altitudeMax: ${altMax},
  contourInterval: ${plate.interval_m},
  indexInterval: ${plate.index_m},
  start: ${literal({ id: "start", km: 0, altitude: plate.start.alt, dplus: 0, x: plate.start.x, y: plate.start.y })},
  checkpoints: ${literal(checkpoints)},
  pass: ${literal({ id: "pass", km: round(totalKm, 2), altitude: plate.end.alt, dplus: plate.end.dplus, x: plate.end.x, y: plate.end.y })},
} as const satisfies {
  start: TrailWaypoint;
  checkpoints: readonly TrailWaypoint[];
  pass: TrailWaypoint;
  [key: string]: unknown;
};

/** ${profile.length} samples at equal distances along the route. */
export const TRAIL_PROFILE: readonly TrailProfileSample[] = ${literal(profile)};

/**
 * The route on the plate, within 0.3px of the generated line: ${routeVertices.length}
 * vertices from the trailhead (km 0) to the pass.
 */
export const TRAIL_ROUTE_VERTICES: readonly TrailRouteVertex[] = ${literal(routeVertices)};
`;

const geometryModule = `${header}
/** Horizontal extent of the drawing, in scene px (the plate is 0 to 1440). */
export const PLATE_EXTENT = { left: ${plate.x_left}, right: ${plate.x_right} } as const;

/** The near plane: ground, contours (${plate.interval_m} m) and index contours (${plate.index_m} m), skyline. */
export const NEAR_PLANE = {
  ground: ${literal(plate.fill)},
  contours: ${literal(plate.contours)},
  index: ${literal(plate.index)},
  skyline: ${literal(plate.skyline)},
} as const;

/** The far plane: two ranges, each a ground and a ridge line. */
export const FAR_PLANE = {
  backGround: ${literal(plate.far2_fill)},
  backRidge: ${literal(plate.far2)},
  frontGround: ${literal(plate.far1_fill)},
  frontRidge: ${literal(plate.far1)},
} as const;

/** The dotted plan of the whole route (same polyline as TRAIL_ROUTE_VERTICES). */
export const ROUTE_PLAN_PATH = ${literal(pathOf(routeVertices))};

/** Spot heights: summit triangles, and a dot for the shoulder (wide only). */
export const SPOT_HEIGHTS = ${literal([
  { x: plate.spots[0].x, y: plate.spots[0].y, altitude: plate.spots[0].alt, mark: "summit", side: "start" },
  { x: plate.spots[1].x, y: plate.spots[1].y, altitude: plate.spots[1].alt, mark: "summit", side: "end" },
  { x: plate.spots[3].x, y: plate.spots[3].y, altitude: plate.spots[3].alt, mark: "dot", side: "end" },
])} as const;

/** The camera's bearing scale: [x, azimuth in degrees]; ENE sits at x = ${eneX}. */
export const BEARING_TICKS: readonly (readonly [number, number])[] = ${literal(bearingTicks)};
export const BEARING_ENE_X = ${eneX};

/**
 * Coarse polylines [x0, y0, x1, y1, ...] of the topmost lines (skyline and the
 * two far ridges): the framing keeps them off the hero copy.
 */
export const TOPLINES: readonly (readonly number[])[] = [
  ${literal(flat(plate.skyline_points))},
  ${literal(flat(plate.far1_points))},
  ${literal(flat(plate.far2_points))},
];

/** The profile strip: x in 1000 units across the chart, y in px. */
export const STRIP_WIDE = ${literal(stripWide)} as const;
export const STRIP_COMPACT = ${literal(stripCompact)} as const;
`;

writeFileSync(join(OUT_DIR, "mountainRoute.ts"), routeModule);
writeFileSync(join(OUT_DIR, "mountainSceneGeometry.ts"), geometryModule);

console.log(
  `route: ${routeVertices.length} vertices, profile ${profile.length}; ` +
    `strip lit: ${stripWide.lit.length} / ${stripCompact.lit.length}; ` +
    `ticks ${bearingTicks.length}; parsed skyline ${pointsOf(plate.skyline).length} points`,
);
