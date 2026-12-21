import { MOUNTAIN_COURSE } from "../../shared/components/parallax/mountainCourse";
import { computeRunnerPlacement } from "../../shared/components/parallax/runnerPlacement";

/**
 * The geometry of the reading course: one course per drawing, as a polyline
 * fine enough to look smooth at one unit per pixel, with its length, a
 * sampler and the lit course cut into equal lengths (lit by opacity, so the
 * scroll path changes transforms and opacities only).
 *
 *   line   the ruled line of Light and Dark, 220 by 24
 *   trail  the elevation profile of the home scene's 100 km course, 220 by 116
 *   space  the launch arc from a pad to a moon, 220 by 116 (variant sheet,
 *          decision 7, after the comp)
 *
 * The drawings are 220 units wide, the width of the rail at 1440px: one unit
 * is one pixel there.
 */

export type CourseKind = "line" | "trail" | "space";

export type CourseGeometry = {
  kind: CourseKind;
  width: number;
  height: number;
  /** The whole course, from its start to its destination. */
  d: string;
  /** Points of the course and the length run at each, in drawing units. */
  points: ReadonlyArray<readonly [number, number]>;
  cumulative: readonly number[];
  length: number;
  /** The lit course in equal lengths, first to last; empty for the line. */
  litSegments: readonly string[];
  /** Radius of a section mark. */
  markRadius: number;
  /** Least distance between two section marks along the course. */
  markGap: number;
  /** Where the first and the last mark may stand (fractions of the course). */
  firstMark: number;
  lastMark: number;
};

export type CourseSample = {
  x: number;
  y: number;
  /** Direction of the course there (not normalised). */
  dx: number;
  dy: number;
};

/** About how long one lit piece of a curved course is, in drawing units. */
const LIT_SEGMENT_LENGTH = 4.5;

function round(value: number): string {
  return String(Math.round(value * 100) / 100);
}

function pathOf(points: ReadonlyArray<readonly [number, number]>): string {
  return points
    .map(([x, y], index) => `${index === 0 ? "M" : "L"}${round(x)} ${round(y)}`)
    .join("");
}

function measure(points: ReadonlyArray<readonly [number, number]>): number[] {
  const cumulative = [0];
  for (let index = 1; index < points.length; index += 1) {
    const [x0, y0] = points[index - 1] ?? [0, 0];
    const [x1, y1] = points[index] ?? [0, 0];
    cumulative.push((cumulative[index - 1] ?? 0) + Math.hypot(x1 - x0, y1 - y0));
  }
  return cumulative;
}

/** The index of the piece of the polyline that holds a length. */
function pieceAt(cumulative: readonly number[], distance: number): number {
  let low = 0;
  let high = cumulative.length - 1;
  while (high - low > 1) {
    const middle = (low + high) >> 1;
    if ((cumulative[middle] ?? 0) <= distance) {
      low = middle;
    } else {
      high = middle;
    }
  }
  return low;
}

function pointAtLength(
  points: ReadonlyArray<readonly [number, number]>,
  cumulative: readonly number[],
  distance: number,
): CourseSample {
  const piece = pieceAt(cumulative, distance);
  const [x0, y0] = points[piece] ?? [0, 0];
  const [x1, y1] = points[piece + 1] ?? points[piece] ?? [0, 0];
  const start = cumulative[piece] ?? 0;
  const span = (cumulative[piece + 1] ?? start) - start;
  const t = span > 0 ? Math.min(1, Math.max(0, (distance - start) / span)) : 0;
  return {
    x: x0 + (x1 - x0) * t,
    y: y0 + (y1 - y0) * t,
    dx: x1 - x0,
    dy: y1 - y0,
  };
}

/** The point of the course at a fraction (0 to 1) of its length. */
export function sampleReadingCourse(
  geometry: CourseGeometry,
  fraction: number,
): CourseSample {
  const clamped = Math.min(1, Math.max(0, fraction));
  return pointAtLength(geometry.points, geometry.cumulative, clamped * geometry.length);
}

/** The course cut into pieces of about equal length, each its own path. */
function cutIntoPieces(
  points: ReadonlyArray<readonly [number, number]>,
  cumulative: readonly number[],
  length: number,
): string[] {
  const count = Math.max(1, Math.round(length / LIT_SEGMENT_LENGTH));
  const pieces: string[] = [];
  for (let index = 0; index < count; index += 1) {
    const from = (index / count) * length;
    const to = ((index + 1) / count) * length;
    const start = pointAtLength(points, cumulative, from);
    const run: Array<readonly [number, number]> = [[start.x, start.y]];
    for (let point = 0; point < points.length; point += 1) {
      const along = cumulative[point] ?? 0;
      if (along > from && along < to) {
        run.push(points[point] ?? [0, 0]);
      }
    }
    const end = pointAtLength(points, cumulative, to);
    run.push([end.x, end.y]);
    pieces.push(pathOf(run));
  }
  return pieces;
}

function build(
  kind: CourseKind,
  width: number,
  height: number,
  points: ReadonlyArray<readonly [number, number]>,
  markRadius: number,
  lit: boolean,
): CourseGeometry {
  const cumulative = measure(points);
  const length = cumulative.at(-1) ?? 0;
  // Two marks keep 2.7 units of paper between their rings (strokes included).
  const markGap = 2 * markRadius + 1.1 + 2.7;
  return {
    kind,
    width,
    height,
    d: pathOf(points),
    points,
    cumulative,
    length,
    litSegments: lit ? cutIntoPieces(points, cumulative, length) : [],
    markRadius,
    markGap,
    firstMark: 0.02,
    lastMark: 1 - markGap / length,
  };
}

/* ------------------------------------------------------------------ Line */

export const LINE_START = 2;
export const LINE_END = 218;
export const LINE_Y = 12;

function buildLine(): CourseGeometry {
  return build(
    "line",
    220,
    24,
    [
      [LINE_START, LINE_Y],
      [LINE_END, LINE_Y],
    ],
    2.6,
    false,
  );
}

/* ----------------------------------------------------------------- Trail */

/** The profile's frame: km 0 to 100 from x 6 to 206, height 0 to 1 from y 102 to 30. */
export const TRAIL_FRAME = {
  left: 6,
  right: 206,
  base: 108,
  low: 102,
  high: 30,
} as const;

export function trailX(km: number): number {
  return (
    TRAIL_FRAME.left +
    (km / MOUNTAIN_COURSE.course.km) * (TRAIL_FRAME.right - TRAIL_FRAME.left)
  );
}

export function trailY(height: number): number {
  return TRAIL_FRAME.low - height * (TRAIL_FRAME.low - TRAIL_FRAME.high);
}

/**
 * The elevation of the course at a km, through the 41 points of its
 * profile: a monotone cubic (Fritsch and Carlson), so the line runs smooth
 * and never rises or dips where the profile does not.
 */
function createProfile(): (km: number) => number {
  const profile = MOUNTAIN_COURSE.course.profile;
  const xs = profile.map(([km]) => km);
  const ys = profile.map(([, height]) => height);
  const count = xs.length;
  const slopes: number[] = [];
  for (let index = 0; index < count - 1; index += 1) {
    const dx = (xs[index + 1] ?? 0) - (xs[index] ?? 0);
    slopes.push(dx > 0 ? ((ys[index + 1] ?? 0) - (ys[index] ?? 0)) / dx : 0);
  }
  const tangents: number[] = [];
  for (let index = 0; index < count; index += 1) {
    if (index === 0) {
      tangents.push(slopes[0] ?? 0);
    } else if (index === count - 1) {
      tangents.push(slopes.at(-1) ?? 0);
    } else {
      const before = slopes[index - 1] ?? 0;
      const after = slopes[index] ?? 0;
      tangents.push(before * after <= 0 ? 0 : (before + after) / 2);
    }
  }
  for (let index = 0; index < count - 1; index += 1) {
    const slope = slopes[index] ?? 0;
    if (slope === 0) {
      tangents[index] = 0;
      tangents[index + 1] = 0;
      continue;
    }
    const a = (tangents[index] ?? 0) / slope;
    const b = (tangents[index + 1] ?? 0) / slope;
    const magnitude = a * a + b * b;
    if (magnitude > 9) {
      const scale = 3 / Math.sqrt(magnitude);
      tangents[index] = scale * a * slope;
      tangents[index + 1] = scale * b * slope;
    }
  }

  return (km: number) => {
    const clamped = Math.min(xs[count - 1] ?? 0, Math.max(xs[0] ?? 0, km));
    let index = 0;
    while (index < count - 2 && (xs[index + 1] ?? 0) < clamped) {
      index += 1;
    }
    const x0 = xs[index] ?? 0;
    const x1 = xs[index + 1] ?? x0;
    const h = x1 - x0;
    if (h <= 0) {
      return ys[index] ?? 0;
    }
    const t = (clamped - x0) / h;
    const t2 = t * t;
    const t3 = t2 * t;
    return (
      (2 * t3 - 3 * t2 + 1) * (ys[index] ?? 0) +
      (t3 - 2 * t2 + t) * h * (tangents[index] ?? 0) +
      (-2 * t3 + 3 * t2) * (ys[index + 1] ?? 0) +
      (t3 - t2) * h * (tangents[index + 1] ?? 0)
    );
  };
}

let trailProfile: ((km: number) => number) | null = null;

/** The height (0 to 1) of the course at a km. */
export function trailHeightAt(km: number): number {
  trailProfile ??= createProfile();
  return trailProfile(km);
}

function buildTrail(): CourseGeometry {
  const points: Array<readonly [number, number]> = [];
  const km = MOUNTAIN_COURSE.course.km;
  // One point per unit across.
  const steps = TRAIL_FRAME.right - TRAIL_FRAME.left;
  for (let step = 0; step <= steps; step += 1) {
    const at = (step / steps) * km;
    points.push([trailX(at), trailY(trailHeightAt(at))]);
  }
  return build("trail", 220, 116, points, 3.1, true);
}

/* ----------------------------------------------------------------- Space */

/** The launch arc of the comp: from the pad up and over to the moon. */
export const SPACE_ARC = [
  [
    [22, 105],
    [24, 63],
    [66, 32],
    [122, 27],
  ],
  [
    [122, 27],
    [150, 24.5],
    [171, 27],
    [189, 34],
  ],
] as const;

function bezier(
  [p0, p1, p2, p3]: (typeof SPACE_ARC)[number],
  t: number,
): readonly [number, number] {
  const u = 1 - t;
  const a = u * u * u;
  const b = 3 * u * u * t;
  const c = 3 * u * t * t;
  const d = t * t * t;
  return [
    a * p0[0] + b * p1[0] + c * p2[0] + d * p3[0],
    a * p0[1] + b * p1[1] + c * p2[1] + d * p3[1],
  ];
}

/**
 * The course stops a little short of the comp's end of the arc, so that a
 * mark standing at the destination keeps clear of the moon.
 */
const SPACE_ARC_END = 0.92;

function buildSpace(): CourseGeometry {
  const points: Array<readonly [number, number]> = [];
  const steps = 72;
  SPACE_ARC.forEach((curve, index) => {
    const last = index === SPACE_ARC.length - 1 ? SPACE_ARC_END : 1;
    for (let step = index === 0 ? 0 : 1; step <= steps; step += 1) {
      points.push(bezier(curve, (step / steps) * last));
    }
  });
  return build("space", 220, 116, points, 3.1, true);
}

/* ---------------------------------------------------------------- Marker */

export type MarkerPlacement = {
  x: number;
  y: number;
  /** Degrees, clockwise. */
  rotate: number;
};

/**
 * Where the marker stands at a fraction of the course, and how it turns:
 * the dot of the line does not; the runner leans with the slope as on the
 * home scene (`computeRunnerPlacement`); the ship points along the arc.
 */
export function placeCourseMarker(
  geometry: CourseGeometry,
  fraction: number,
): MarkerPlacement {
  const sample = sampleReadingCourse(geometry, fraction);
  if (geometry.kind === "trail") {
    const runner = computeRunnerPlacement(sample);
    return { x: runner.x, y: runner.y, rotate: runner.rotate };
  }
  if (geometry.kind === "space") {
    return {
      x: sample.x,
      y: sample.y,
      rotate: (Math.atan2(sample.dy, sample.dx) * 180) / Math.PI,
    };
  }
  return { x: sample.x, y: sample.y, rotate: 0 };
}

export function formatMarkerTransform({ x, y, rotate }: MarkerPlacement): string {
  return `translate(${x.toFixed(2)} ${y.toFixed(2)}) rotate(${rotate.toFixed(1)})`;
}

/** Drawing units the runner covers in one stride. */
const STRIDE_UNITS = 2.6;

/** Which of the runner's two strides shows at a fraction of the course. */
export function computeCourseStride(
  geometry: CourseGeometry,
  fraction: number,
): "a" | "b" {
  const distance = Math.min(1, Math.max(0, fraction)) * geometry.length;
  return Math.floor(distance / STRIDE_UNITS) % 2 === 0 ? "a" : "b";
}

/* -------------------------------------------------------------------------- */

const built = new Map<CourseKind, CourseGeometry>();

export function getCourseGeometry(kind: CourseKind): CourseGeometry {
  const existing = built.get(kind);
  if (existing) {
    return existing;
  }
  const geometry =
    kind === "line" ? buildLine() : kind === "trail" ? buildTrail() : buildSpace();
  built.set(kind, geometry);
  return geometry;
}
