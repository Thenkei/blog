import {
  TRAIL_CAMERA_TRACK,
  TRAIL_CAMERA_TRACK_STEP,
  TRAIL_CHECKPOINTS,
  TRAIL_CLOCK,
  TRAIL_KEEP_CLEAR,
  TRAIL_LENGTH,
  TRAIL_LETTERING,
  TRAIL_PROFILE,
  TRAIL_ROUTE_POINTS,
  TRAIL_SHEET,
  TRAIL_SUNRISE,
  type TrailLabel,
} from "./trailRoute";

/**
 * The walk across the Trail plate, as plain functions of the scroll: where
 * the runner is, what the camera frames, what time it is and what has lit up.
 * No DOM here; `useMultiplaneCamera` writes the result as transforms and
 * opacities, the legend and the reading device reuse the route helpers.
 *
 * Units: map units (1 unit = 5 m) for positions and distances, CSS pixels for
 * the plate window, minutes since midnight for the clock.
 */

/** The drawn map: the sheet and the bleed computed around it. */
export const MAP_EXTENT = {
  x: -TRAIL_SHEET.bleed,
  y: -TRAIL_SHEET.bleed,
  width: TRAIL_SHEET.width + 2 * TRAIL_SHEET.bleed,
  height: TRAIL_SHEET.height + 2 * TRAIL_SHEET.bleed,
} as const;

/**
 * What the overview must show: the sheet, with a few units of bleed at the
 * sides so names set against the edge (The Bastion) are never cut.
 */
const CORE = { x0: -6, x1: TRAIL_SHEET.width + 6, y0: 0, y1: TRAIL_SHEET.height };

/** The reduced-motion poster: the runner below Data Lake, km 5.5, 07:29. */
export const POSTER_FRACTION = 0.72;
/**
 * Where the runner stands at rest: the trailhead on a wide plate (05:45, km
 * 0.2); on a compact plate, which shows the right-hand part of the sheet, at
 * km 5.5 below the lake, as in the poster.
 */
export const RUNNER_START = { wide: 0.032, compact: POSTER_FRACTION } as const;

/** The camera follows this far ahead of the runner (map units). */
const LEAD = 36;
/**
 * Where a wide plate's camera holds the route ahead: a little above the
 * middle of the window (from its top, a fraction of its height), clear of
 * the legend set in its bottom right.
 */
const FOLLOW_ANCHOR = 0.4;
/** Closest view on a wide plate, relative to the overview. */
export const WIDE_ZOOM = 1.45;
/**
 * The closest view of a wide plate is at least this scale (CSS pixels per
 * map unit): a smaller plate zooms in further, so that the runner, low on
 * the sheet at the start of the climb, keeps above the legend (in a 1024 by
 * 768 window, the closest case measured, by about 10px at the closest
 * moment), and the lettering keeps its size beside the readout.
 */
export const WIDE_SCALE_MIN = 1.55;
/** Smallest scale of a compact plate (CSS pixels per map unit): the comp's phone plate. */
export const COMPACT_SCALE = 0.85;
/**
 * A larger compact plate is drawn larger, up to this scale, as long as its
 * width still shows the runner's start and the pass, and its height holds
 * about this much of the sheet: from the peaks above the pass down to the
 * lake (map units).
 */
export const COMPACT_SCALE_MAX = 1.4;
const COMPACT_DEPTH = 560;
/**
 * Room kept on a compact plate (CSS pixels) behind the runner, for its mark
 * and readout, and beyond the pass, for the flag. A plate too narrow for both
 * gives up room behind the runner, down to `mark`, to keep `flag` past the
 * tip of the pennant.
 */
const COMPACT_ROOM = { behind: 48, beyond: 72, flag: 6, mark: 16 } as const;
/** How far the pennant reaches past the pass (map units, as TrailPlate draws it). */
const PENNANT_REACH = 15;

/**
 * Scroll timeline of a wide plate (fractions of the shell's travel): the
 * camera pulls back until the stage lets go, so no scroll is dead.
 */
const WIDE = {
  zoomIn: [0.02, 0.2],
  run: [0.06, 0.88],
  zoomOut: [0.84, 1],
  cue: [0, 0.04],
} as const;
/** Scroll timeline of a compact plate: the runner reaches the pass just before the stage lets go. */
const COMPACT = { run: [0, 0.97] } as const;

export type PlateSize = { readonly width: number; readonly height: number };

/** Centre and visible width of the camera, in map units. */
export type CameraFrame = { readonly x: number; readonly y: number; readonly span: number };

export type RoutePoint = { readonly x: number; readonly y: number; readonly angle: number };

export type TrailJourneyState = {
  readonly progress: number;
  /** Distance walked, in map units. */
  readonly distance: number;
  /** Share of the route walked, 0 to 1. */
  readonly fraction: number;
  readonly frame: CameraFrame;
  /** The clock of the climb, minutes since midnight. */
  readonly minutes: number;
  /** Opacity of the scroll cue. */
  readonly cue: number;
  /** Opacity of each sunrise band that lifts (earliest first). */
  readonly shades: readonly number[];
  /** How lit each numbered checkpoint is (1, then 2). */
  readonly checkpoints: readonly number[];
  /** How far the runner has arrived at the pass, 0 to 1. */
  readonly arrival: number;
};

export function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

export function smoothstep(edge0: number, edge1: number, value: number): number {
  const t = clamp((value - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

function easeInOut(t: number): number {
  return 0.5 - Math.cos(Math.PI * clamp(t, 0, 1)) / 2;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function at(values: readonly number[], index: number): number {
  return values[index] ?? 0;
}

// ---------------------------------------------------------------- the route
const ROUTE_STRIDE = 3;
const ROUTE_COUNT = TRAIL_ROUTE_POINTS.length / ROUTE_STRIDE;

/** Index of the last vertex at or before `distance` in a flattened table. */
function lastAtOrBefore(
  table: readonly number[],
  stride: number,
  offset: number,
  distance: number,
): number {
  let lo = 0;
  let hi = table.length / stride - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (at(table, mid * stride + offset) <= distance) {
      lo = mid;
    } else {
      hi = mid;
    }
  }
  return lo;
}

/** The point of the route at `distance` (map units), and the heading there (degrees). */
export function routePointAt(distance: number): RoutePoint {
  const d = clamp(distance, 0, TRAIL_LENGTH);
  const i = Math.min(lastAtOrBefore(TRAIL_ROUTE_POINTS, ROUTE_STRIDE, 2, d), ROUTE_COUNT - 2);
  const x0 = at(TRAIL_ROUTE_POINTS, i * 3);
  const y0 = at(TRAIL_ROUTE_POINTS, i * 3 + 1);
  const d0 = at(TRAIL_ROUTE_POINTS, i * 3 + 2);
  const x1 = at(TRAIL_ROUTE_POINTS, i * 3 + 3);
  const y1 = at(TRAIL_ROUTE_POINTS, i * 3 + 4);
  const d1 = at(TRAIL_ROUTE_POINTS, i * 3 + 5);
  const t = d1 > d0 ? clamp((d - d0) / (d1 - d0), 0, 1) : 0;
  return {
    x: lerp(x0, x1, t),
    y: lerp(y0, y1, t),
    angle: (Math.atan2(y1 - y0, x1 - x0) * 180) / Math.PI,
  };
}

/** Altitude (m) of the smoothed profile at `distance`. */
export function altitudeAt(distance: number): number {
  const d = clamp(distance, 0, TRAIL_LENGTH);
  const i = Math.min(lastAtOrBefore(TRAIL_PROFILE, 2, 0, d), TRAIL_PROFILE.length / 2 - 2);
  const d0 = at(TRAIL_PROFILE, i * 2);
  const a0 = at(TRAIL_PROFILE, i * 2 + 1);
  const d1 = at(TRAIL_PROFILE, i * 2 + 2);
  const a1 = at(TRAIL_PROFILE, i * 2 + 3);
  return d1 > d0 ? lerp(a0, a1, clamp((d - d0) / (d1 - d0), 0, 1)) : a0;
}

/** Where the camera looks when the runner is at `distance`: the route smoothed. */
export function trackPointAt(distance: number): { x: number; y: number } {
  const count = TRAIL_CAMERA_TRACK.length / 2;
  const u = clamp(distance / TRAIL_CAMERA_TRACK_STEP, 0, count - 1);
  const i = Math.min(Math.floor(u), count - 2);
  const t = u - i;
  return {
    x: lerp(at(TRAIL_CAMERA_TRACK, i * 2), at(TRAIL_CAMERA_TRACK, i * 2 + 2), t),
    y: lerp(at(TRAIL_CAMERA_TRACK, i * 2 + 1), at(TRAIL_CAMERA_TRACK, i * 2 + 3), t),
  };
}

// ---------------------------------------------------------------- the clock
/** The comp's clock: 05:40 at the trailhead, 152 minutes to the pass. */
export function minutesAt(fraction: number): number {
  return TRAIL_CLOCK.startMinutes + clamp(fraction, 0, 1) * TRAIL_CLOCK.minutesPerRoute;
}

/** "05:45": the readout's clock, the same in both languages. */
export function formatClock(minutes: number): string {
  const whole = Math.round(minutes);
  const hours = Math.floor(whole / 60);
  return `${String(hours).padStart(2, "0")}:${String(whole % 60).padStart(2, "0")}`;
}

/** The runner's readout: time, distance and altitude ("05:45 · km 0.2 · 1403 m"). */
export function formatReadout(distance: number, locale: string): string {
  const fraction = distance / TRAIL_LENGTH;
  const km = new Intl.NumberFormat(locale, {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  }).format(distance / TRAIL_SHEET.unitsPerKm);
  const altitude = Math.round(altitudeAt(distance));
  return `${formatClock(minutesAt(fraction))} \u00b7 km\u00a0${km} \u00b7 ${altitude}\u00a0m`;
}

// ---------------------------------------------------------------- the camera
/**
 * The overview: the whole sheet, the plate's window filled. A window wider
 * than the sheet shows some of the bleed at the sides; a narrower one some
 * above and below; past the bleed the sheet is cropped (at the bottom on a
 * very wide window, so the grid references along the top stay).
 */
export function overviewFrame(size: PlateSize): CameraFrame {
  const aspect = size.width / Math.max(size.height, 1);
  const coreWidth = CORE.x1 - CORE.x0;
  const coreHeight = CORE.y1 - CORE.y0;
  const cx = (CORE.x0 + CORE.x1) / 2;
  if (aspect >= coreWidth / coreHeight) {
    const span = Math.min(coreHeight * aspect, MAP_EXTENT.width);
    const height = span / aspect;
    return { x: cx, y: CORE.y0 + height / 2, span };
  }
  const height = Math.min(coreWidth / aspect, MAP_EXTENT.height);
  return { x: cx, y: (CORE.y0 + CORE.y1) / 2, span: height * aspect };
}

/** Room the overview keeps between the runner and the window's edges (px). */
const OVERVIEW_ROOM = 30;

/**
 * The overview with the runner in it. A window too wide for the sheet's
 * height crops the bottom of the sheet; at the trailhead, low on the sheet,
 * it shows less of the top instead, and rises as the runner climbs.
 */
export function overviewAt(distance: number, size: PlateSize): CameraFrame {
  const frame = clampFrame(overviewFrame(size), size);
  const room = (OVERVIEW_ROOM * frame.span) / size.width;
  const halfW = frame.span / 2;
  const halfH = (frame.span * size.height) / size.width / 2;
  const runner = routePointAt(distance);
  return clampFrame(
    {
      x: clamp(frame.x, runner.x - halfW + room, runner.x + halfW - room),
      y: clamp(frame.y, runner.y - halfH + room, runner.y + halfH - room),
      span: frame.span,
    },
    size,
  );
}

/** The pass, where the route ends. */
const PASS_POINT = TRAIL_CHECKPOINTS[TRAIL_CHECKPOINTS.length - 1] ?? { x: 0, y: 0 };

/** Scale of a compact plate: larger on a larger plate (see COMPACT_SCALE_MAX). */
export function compactScale(size: PlateSize): number {
  const start = trackPointAt(RUNNER_START.compact * TRAIL_LENGTH);
  const room = COMPACT_ROOM.behind + COMPACT_ROOM.beyond;
  const byWidth = (size.width - room) / Math.max(PASS_POINT.x - start.x, 1);
  const byHeight = size.height / COMPACT_DEPTH;
  return clamp(Math.min(byWidth, byHeight), COMPACT_SCALE, COMPACT_SCALE_MAX);
}

/** The visible width while the camera follows the runner. */
export function followSpan(size: PlateSize, compact: boolean): number {
  const aspect = size.width / Math.max(size.height, 1);
  const widest = Math.min(MAP_EXTENT.width, MAP_EXTENT.height * aspect);
  if (compact) {
    return Math.min(size.width / compactScale(size), widest);
  }
  return Math.min(overviewFrame(size).span / WIDE_ZOOM, size.width / WIDE_SCALE_MIN, widest);
}

/** Keeps the frame on the drawn map. */
export function clampFrame(frame: CameraFrame, size: PlateSize): CameraFrame {
  const aspect = size.width / Math.max(size.height, 1);
  const span = Math.min(frame.span, MAP_EXTENT.width, MAP_EXTENT.height * aspect);
  const halfW = span / 2;
  const halfH = span / aspect / 2;
  return {
    x: clamp(frame.x, MAP_EXTENT.x + halfW, MAP_EXTENT.x + MAP_EXTENT.width - halfW),
    y: clamp(frame.y, MAP_EXTENT.y + halfH, MAP_EXTENT.y + MAP_EXTENT.height - halfH),
    span,
  };
}

/** A wide plate's close frame: a little ahead of the runner, on its smoothed track, held above the middle. */
function followFrame(distance: number, size: PlateSize): CameraFrame {
  const target = trackPointAt(distance + LEAD);
  const span = followSpan(size, false);
  // The frame's centre is set below the target, which stands higher.
  const below = ((0.5 - FOLLOW_ANCHOR) * span * size.height) / size.width;
  return clampFrame({ x: target.x, y: target.y + below, span }, size);
}

/**
 * A compact plate keeps in view what is left of the climb: from the runner
 * (its smoothed track, so the switchbacks do not shake the frame) to the flag
 * at the pass. The frame drifts towards the pass as the runner nears it.
 */
export function compactFrame(distance: number, size: PlateSize): CameraFrame {
  const span = followSpan(size, true);
  const pixelsPerUnit = size.width / span;
  const track = trackPointAt(distance);
  const left = Math.min(track.x, PASS_POINT.x) - COMPACT_ROOM.behind / pixelsPerUnit;
  const right = PASS_POINT.x + COMPACT_ROOM.beyond / pixelsPerUnit;
  const preferred = right - left <= span ? (left + right) / 2 : left + span / 2;
  // On the narrowest plates the runner gives up room until the whole flag
  // shows, but never the room of its mark.
  const flagEdge = PASS_POINT.x + PENNANT_REACH + COMPACT_ROOM.flag / pixelsPerUnit;
  const markEdge = Math.min(track.x, PASS_POINT.x) - COMPACT_ROOM.mark / pixelsPerUnit;
  const x = Math.min(Math.max(preferred, flagEdge - span / 2), markEdge + span / 2);
  const y = (track.y + PASS_POINT.y) / 2;
  return clampFrame({ x, y, span }, size);
}

function blendFrames(a: CameraFrame, b: CameraFrame, t: number, size: PlateSize): CameraFrame {
  return clampFrame(
    {
      x: lerp(a.x, b.x, t),
      y: lerp(a.y, b.y, t),
      span: Math.exp(lerp(Math.log(a.span), Math.log(b.span), t)),
    },
    size,
  );
}

/** CSS pixels per map unit at the closest frame: the scale the map layer is laid out at. */
export function layerScale(size: PlateSize, compact: boolean): number {
  return size.width / followSpan(size, compact);
}

export type CameraTransform = { readonly x: number; readonly y: number; readonly scale: number };

/**
 * The transform of the map layer (laid out at `layoutScale` pixels per unit,
 * its top-left corner on the extent's) that shows `frame` in the window.
 */
export function cameraTransform(
  frame: CameraFrame,
  size: PlateSize,
  layoutScale: number,
): CameraTransform {
  const pixelsPerUnit = size.width / frame.span;
  return {
    x: size.width / 2 - pixelsPerUnit * (frame.x - MAP_EXTENT.x),
    y: size.height / 2 - pixelsPerUnit * (frame.y - MAP_EXTENT.y),
    scale: pixelsPerUnit / layoutScale,
  };
}

/** Where a map point appears in the plate's window (CSS pixels). */
export function projectToWindow(
  point: { x: number; y: number },
  frame: CameraFrame,
  size: PlateSize,
): { x: number; y: number } {
  const pixelsPerUnit = size.width / frame.span;
  return {
    x: size.width / 2 + (point.x - frame.x) * pixelsPerUnit,
    y: size.height / 2 + (point.y - frame.y) * pixelsPerUnit,
  };
}

// ---------------------------------------------------------------- still frames
/**
 * A frame the reader stays on (the plate at rest, the poster, the end of the
 * climb) moves by up to this much (CSS pixels) so that the window's edges cut
 * through no name where that can be helped: each label is whole or out of
 * sight. The move eases out as the camera sets off, and back in as it stops.
 * At the pass, with the runner arrived, the frame may move further: between
 * Monolith and The Bastion a phone's window holds one of them whole, not both.
 */
export const SETTLE_REACH = { start: 40, end: 64 } as const;
/** The moves tried: a grid of this step (CSS pixels), then half a step around the best of them. */
const SETTLE_STEP = 4;
/** What moving a still frame by 40px costs, against the weight of a cut label (1 to 4). */
const SETTLE_MOVE = 0.5 / 40;
/**
 * Room a still frame keeps around the runner (CSS pixels), unless it had
 * less to begin with: a little less than the overview's own on a wide plate.
 */
export const SETTLE_RUNNER_ROOM = { compact: 20, wide: 24 } as const;
/** The flag at the pass, as TrailPlate draws it: the pole stands this high (map units). */
const POLE_HEIGHT = 27;
/**
 * A label is whole when it keeps this far inside the window's edges, and out
 * of sight when it lies this far beyond them (CSS pixels): no letter grazes
 * the frame. An edge that shows the sheet's own edge (CORE) cuts nothing.
 */
const SETTLE_CLEAR = { inside: 2, beyond: 1 } as const;
/** How near the sheet's edge (map units) an edge of the window counts as showing it. */
const SHEET_EDGE = 0.5;
/** Scroll progress over which a compact plate's still frames ease out, then back in. */
const COMPACT_SETTLE = { start: [0, 0.25], end: [0.75, COMPACT.run[1]] } as const;

export type FrameMove = { readonly x: number; readonly y: number };
type Hold = (frame: CameraFrame) => number;
const NO_MOVE: FrameMove = { x: 0, y: 0 };

function windowMargin(point: { x: number; y: number }, size: PlateSize): number {
  return Math.min(point.x, size.width - point.x, point.y, size.height - point.y);
}

/** Each label of TRAIL_LETTERING with the box around all of its boxes, [x0, y0, x1, y1]. */
const LETTERING_BOUNDS: readonly { readonly label: TrailLabel; readonly bounds: readonly number[] }[] =
  TRAIL_LETTERING.map((label) => {
    const bounds = [Infinity, Infinity, -Infinity, -Infinity];
    for (let i = 0; i + 3 < label.boxes.length; i += 4) {
      bounds[0] = Math.min(at(bounds, 0), at(label.boxes, i));
      bounds[1] = Math.min(at(bounds, 1), at(label.boxes, i + 1));
      bounds[2] = Math.max(at(bounds, 2), at(label.boxes, i + 2));
      bounds[3] = Math.max(at(bounds, 3), at(label.boxes, i + 3));
    }
    return { label, bounds };
  });

/**
 * The weight of the lettering that the window's edges cut through at
 * `minutes` on the clock: the labels partly in sight (TRAIL_LETTERING; a
 * sunrise time counts until its band lifts). The count stops once it reaches
 * `limit`.
 */
export function cutLettering(frame: CameraFrame, size: PlateSize, minutes: number, limit = Infinity): number {
  const unitsPerPixel = frame.span / size.width;
  const halfWidth = frame.span / 2;
  const halfHeight = (frame.span * size.height) / size.width / 2;
  const left = frame.x - halfWidth;
  const right = frame.x + halfWidth;
  const top = frame.y - halfHeight;
  const bottom = frame.y + halfHeight;
  const inside = SETTLE_CLEAR.inside * unitsPerPixel;
  const beyond = SETTLE_CLEAR.beyond * unitsPerPixel;
  // The lettering lies within the sheet (CORE): where the window shows the
  // sheet's edge, nothing is cut there.
  const wholeLeft = left <= CORE.x0 + SHEET_EDGE ? -Infinity : left + inside;
  const wholeRight = right >= CORE.x1 - SHEET_EDGE ? Infinity : right - inside;
  const wholeTop = top <= CORE.y0 + SHEET_EDGE ? -Infinity : top + inside;
  const wholeBottom = bottom >= CORE.y1 - SHEET_EDGE ? Infinity : bottom - inside;
  // In sight: a box that reaches over the window grown by `beyond`.
  const seenLeft = left - beyond;
  const seenRight = right + beyond;
  const seenTop = top - beyond;
  const seenBottom = bottom + beyond;
  const reaches = (boxes: readonly number[], i: number) =>
    at(boxes, i + 2) > seenLeft && at(boxes, i) < seenRight && at(boxes, i + 3) > seenTop && at(boxes, i + 1) < seenBottom;
  let cut = 0;
  for (const { label, bounds } of LETTERING_BOUNDS) {
    if (label.until >= 0 && minutes >= label.until) {
      continue;
    }
    // Whole when all of it keeps inside; out of sight when none of it reaches over.
    if (
      (at(bounds, 0) >= wholeLeft && at(bounds, 2) <= wholeRight && at(bounds, 1) >= wholeTop && at(bounds, 3) <= wholeBottom) ||
      !reaches(bounds, 0)
    ) {
      continue;
    }
    let seen = false;
    for (let i = 0; i + 3 < label.boxes.length && !seen; i += 4) {
      seen = reaches(label.boxes, i);
    }
    if (seen) {
      cut += label.weight;
      if (cut >= limit) {
        return cut;
      }
    }
  }
  return cut;
}

/** What a compact still frame must keep in sight (CSS pixels to spare): the runner, the pass and its whole flag. */
function compactHold(distance: number, size: PlateSize): Hold {
  const runner = routePointAt(distance);
  return (frame) => {
    const pixelsPerUnit = size.width / frame.span;
    const pass = projectToWindow(PASS_POINT, frame, size);
    return Math.min(
      windowMargin(projectToWindow(runner, frame, size), size) - SETTLE_RUNNER_ROOM.compact,
      size.width - COMPACT_ROOM.flag - (pass.x + PENNANT_REACH * pixelsPerUnit),
      pass.y - POLE_HEIGHT * pixelsPerUnit - COMPACT_ROOM.flag,
      windowMargin(pass, size) - COMPACT_ROOM.flag,
    );
  };
}

/** What a wide still frame must keep in sight: the runner. */
function wideHold(distance: number, size: PlateSize): Hold {
  const runner = routePointAt(distance);
  return (frame) => windowMargin(projectToWindow(runner, frame, size), size) - SETTLE_RUNNER_ROOM.wide;
}

const settleOffsetsByReach = new Map<number, readonly (readonly [number, number, number])[]>();

/** The moves tried within `reach` (CSS pixels, a grid of SETTLE_STEP): [dx, dy, length], nearest first. */
function settleOffsets(reach: number): readonly (readonly [number, number, number])[] {
  const kept = settleOffsetsByReach.get(reach);
  if (kept) {
    return kept;
  }
  const offsets: [number, number, number][] = [];
  const steps = Math.floor(reach / SETTLE_STEP);
  for (let i = -steps; i <= steps; i++) {
    for (let k = -steps; k <= steps; k++) {
      const length = Math.hypot(i, k) * SETTLE_STEP;
      if (length <= reach + 1e-9) {
        offsets.push([i * SETTLE_STEP, k * SETTLE_STEP, length]);
      }
    }
  }
  offsets.sort((a, b) => a[2] - b[2] || a[1] - b[1] || a[0] - b[0]);
  settleOffsetsByReach.set(reach, offsets);
  return offsets;
}

/** The eight moves around a point, by half a step. */
const SETTLE_REFINE: readonly (readonly [number, number])[] = [
  [-1, -1],
  [0, -1],
  [1, -1],
  [-1, 0],
  [1, 0],
  [-1, 1],
  [0, 1],
  [1, 1],
];

/**
 * The move (map units) that settles a still frame: the one within `reach`
 * (CSS pixels) that leaves the least lettering cut, for the least move,
 * without losing sight of what `hold` keeps (it may not leave less room than
 * the frame had). A move pushed back by the edge of the drawn map costs what
 * was asked.
 */
export function settleFrame(
  frame: CameraFrame,
  size: PlateSize,
  minutes: number,
  hold: Hold,
  reach: number,
): FrameMove {
  const before = cutLettering(frame, size, minutes);
  if (before === 0) {
    return NO_MOVE;
  }
  const pixelsPerUnit = size.width / frame.span;
  const floor = Math.min(hold(frame), 0);
  let best: FrameMove = NO_MOVE;
  let bestCost = before;
  let bestX = 0;
  let bestY = 0;
  const tryMove = (dx: number, dy: number, length: number) => {
    const moving = SETTLE_MOVE * length;
    const moved = clampFrame(
      { x: frame.x + dx / pixelsPerUnit, y: frame.y + dy / pixelsPerUnit, span: frame.span },
      size,
    );
    if (hold(moved) < floor) {
      return;
    }
    const cost = moving + cutLettering(moved, size, minutes, bestCost - moving);
    if (cost < bestCost - 1e-9) {
      bestCost = cost;
      best = { x: moved.x - frame.x, y: moved.y - frame.y };
      bestX = dx;
      bestY = dy;
    }
  };
  for (const [dx, dy, length] of settleOffsets(reach)) {
    // Nearest first: no move further away can do better.
    if (SETTLE_MOVE * length >= bestCost - 1e-9) {
      break;
    }
    tryMove(dx, dy, length);
  }
  // Half a step around the best move.
  const [centreX, centreY] = [bestX, bestY];
  for (const [ex, ey] of SETTLE_REFINE) {
    const dx = centreX + (ex * SETTLE_STEP) / 2;
    const dy = centreY + (ey * SETTLE_STEP) / 2;
    const length = Math.hypot(dx, dy);
    if (length <= reach + 1e-9 && SETTLE_MOVE * length < bestCost - 1e-9) {
      tryMove(dx, dy, length);
    }
  }
  return best;
}

export type StillFrameMoves = { readonly start: FrameMove; readonly end: FrameMove };

let movesFor = "";
let movesKept: StillFrameMoves = { start: NO_MOVE, end: NO_MOVE };

/**
 * The moves that settle a plate's still frames: at rest (the poster, under
 * reduced motion) and at the end of the climb. They depend on the plate's
 * size alone, and are kept for the last one asked.
 */
export function stillFrameMoves(size: PlateSize, compact: boolean, reducedMotion: boolean): StillFrameMoves {
  const key = `${size.width}x${size.height}${compact ? "c" : "w"}${reducedMotion ? "r" : ""}`;
  if (key === movesFor) {
    return movesKept;
  }
  const settle = (fraction: number, reach: number) => {
    const distance = fraction * TRAIL_LENGTH;
    return compact
      ? settleFrame(compactFrame(distance, size), size, minutesAt(fraction), compactHold(distance, size), reach)
      : settleFrame(overviewAt(distance, size), size, minutesAt(fraction), wideHold(distance, size), reach);
  };
  const start = reducedMotion ? POSTER_FRACTION : compact ? RUNNER_START.compact : RUNNER_START.wide;
  movesKept = {
    start: settle(start, SETTLE_REACH.start),
    end: reducedMotion ? NO_MOVE : settle(1, SETTLE_REACH.end),
  };
  movesFor = key;
  return movesKept;
}

/** `frame` with the still frames' moves applied, each in the share given. */
function settled(frame: CameraFrame, moves: StillFrameMoves, start: number, end: number, size: PlateSize): CameraFrame {
  if (start === 0 && end === 0) {
    return frame;
  }
  return clampFrame(
    {
      x: frame.x + moves.start.x * start + moves.end.x * end,
      y: frame.y + moves.start.y * start + moves.end.y * end,
      span: frame.span,
    },
    size,
  );
}

// ---------------------------------------------------------------- the journey
const CHECKPOINT_DISTANCES = TRAIL_CHECKPOINTS.filter(
  (checkpoint) => checkpoint.id === "cp1" || checkpoint.id === "cp2",
).map((checkpoint) => checkpoint.distance);

function sceneState(
  progress: number,
  fraction: number,
  frame: CameraFrame,
  cue: number,
): TrailJourneyState {
  const distance = fraction * TRAIL_LENGTH;
  const minutes = minutesAt(fraction);
  return {
    progress,
    distance,
    fraction,
    frame,
    minutes,
    cue,
    // A band lifts over a quarter of an hour around its time.
    shades: TRAIL_SUNRISE.slice(0, -1).map(({ minutes: until }) => 1 - smoothstep(until - 8, until + 8, minutes)),
    checkpoints: CHECKPOINT_DISTANCES.map((at) => smoothstep(at - 6, at + 2, distance)),
    arrival: smoothstep(TRAIL_LENGTH - 24, TRAIL_LENGTH - 1, distance),
  };
}

/**
 * The state of the plate at scroll `progress` (0 to 1).
 *
 * Wide plate: the sheet at rest; the camera closes in on the runner, follows
 * it up the valley, the headwall and the couloir to the pass, then pulls back
 * to the whole sheet, the route walked. Compact plate: the right-hand part of
 * the sheet, close; the runner walks from below Data Lake to the pass and the
 * frame drifts with it. Reduced motion: a still, the runner at km 5.5, 07:29.
 * The frames held still (at rest, at the end, the poster) are settled so that
 * their edges cut no name (stillFrameMoves).
 */
export function computeTrailJourney(
  progress: number,
  size: PlateSize,
  options: { compact: boolean; reducedMotion: boolean },
): TrailJourneyState {
  const p = clamp(Number.isFinite(progress) ? progress : 0, 0, 1);
  const { compact, reducedMotion } = options;

  const moves = stillFrameMoves(size, compact, reducedMotion);

  if (reducedMotion) {
    const distance = POSTER_FRACTION * TRAIL_LENGTH;
    const frame = compact ? compactFrame(distance, size) : overviewAt(distance, size);
    return sceneState(0, POSTER_FRACTION, settled(frame, moves, 1, 0, size), 0);
  }

  if (compact) {
    const start = RUNNER_START.compact;
    const fraction = lerp(start, 1, easeInOut((p - COMPACT.run[0]) / (COMPACT.run[1] - COMPACT.run[0])));
    const frame = settled(
      compactFrame(fraction * TRAIL_LENGTH, size),
      moves,
      1 - smoothstep(COMPACT_SETTLE.start[0], COMPACT_SETTLE.start[1], p),
      smoothstep(COMPACT_SETTLE.end[0], COMPACT_SETTLE.end[1], p),
      size,
    );
    return sceneState(p, fraction, frame, 1);
  }

  const start = RUNNER_START.wide;
  const fraction = lerp(start, 1, easeInOut((p - WIDE.run[0]) / (WIDE.run[1] - WIDE.run[0])));
  const zoom =
    smoothstep(WIDE.zoomIn[0], WIDE.zoomIn[1], p) * (1 - smoothstep(WIDE.zoomOut[0], WIDE.zoomOut[1], p));
  const frame = blendFrames(
    overviewAt(fraction * TRAIL_LENGTH, size),
    followFrame(fraction * TRAIL_LENGTH, size),
    zoom,
    size,
  );
  // The still frames' moves go with the overview: none while the camera is close.
  const away = 1 - zoom;
  const cue = 1 - smoothstep(WIDE.cue[0], WIDE.cue[1], p);
  return sceneState(p, fraction, settled(frame, moves, p < 0.5 ? away : 0, p < 0.5 ? 0 : away, size), cue);
}

// ---------------------------------------------------------------- the legend's profile
/** The legend's profile box (viewBox 0 0 296 68): distance and altitude axes. */
export const PROFILE_BOX = { x0: 32, x1: 284, top: 12, bottom: 52, minAltitude: 1300, maxAltitude: 2700 } as const;

export function profileX(distance: number, box: { x0: number; x1: number } = PROFILE_BOX): number {
  return box.x0 + ((box.x1 - box.x0) * distance) / TRAIL_LENGTH;
}

export function profileY(
  altitude: number,
  box: { top: number; bottom: number; minAltitude: number; maxAltitude: number } = PROFILE_BOX,
): number {
  return box.bottom - ((box.bottom - box.top) * (altitude - box.minAltitude)) / (box.maxAltitude - box.minAltitude);
}

/** The profile as a polyline in `box` ("M x y L x y ..."). */
export function profilePath(box: typeof PROFILE_BOX = PROFILE_BOX): string {
  const parts: string[] = [];
  for (let i = 0; i < TRAIL_PROFILE.length; i += 2) {
    const x = profileX(at(TRAIL_PROFILE, i), box).toFixed(1);
    const y = profileY(at(TRAIL_PROFILE, i + 1), box).toFixed(1);
    parts.push(`${x} ${y}`);
  }
  return `M${parts.join("L")}`;
}

// ---------------------------------------------------------------- the walked line
/**
 * The walked line is cut into short pieces that light up one after the other
 * (an opacity each), so the line grows without repainting the route: on the
 * map in pieces of about 12 units (60 m), on the legend's profile in 48.
 */
export const ROUTE_SEGMENT_LENGTH = 12;
export const PROFILE_SEGMENT_COUNT = 48;

/** A piece of a walked line: the distances it spans (map units) and its path. */
export type RouteSegment = { readonly from: number; readonly to: number; readonly d: string };

function pathNumber(value: number): string {
  return value.toFixed(1);
}

function buildRouteSegments(): RouteSegment[] {
  const segments: RouteSegment[] = [];
  const count = Math.ceil(TRAIL_LENGTH / ROUTE_SEGMENT_LENGTH);
  const vertices = TRAIL_ROUTE_POINTS.length / ROUTE_STRIDE;
  for (let k = 0; k < count; k += 1) {
    const from = (k * TRAIL_LENGTH) / count;
    const to = ((k + 1) * TRAIL_LENGTH) / count;
    const start = routePointAt(from);
    let d = `M${pathNumber(start.x)} ${pathNumber(start.y)}`;
    for (let i = 0; i < vertices; i += 1) {
      const distance = at(TRAIL_ROUTE_POINTS, i * ROUTE_STRIDE + 2);
      if (distance > from && distance < to) {
        d += `L${pathNumber(at(TRAIL_ROUTE_POINTS, i * ROUTE_STRIDE))} ${pathNumber(at(TRAIL_ROUTE_POINTS, i * ROUTE_STRIDE + 1))}`;
      }
    }
    const end = routePointAt(to);
    d += `L${pathNumber(end.x)} ${pathNumber(end.y)}`;
    segments.push({ from, to, d });
  }
  return segments;
}

function buildProfileSegments(): RouteSegment[] {
  const segments: RouteSegment[] = [];
  const points = TRAIL_PROFILE.length / 2;
  const point = (distance: number) =>
    `${pathNumber(profileX(distance))} ${pathNumber(profileY(altitudeAt(distance)))}`;
  for (let k = 0; k < PROFILE_SEGMENT_COUNT; k += 1) {
    const from = (k * TRAIL_LENGTH) / PROFILE_SEGMENT_COUNT;
    const to = ((k + 1) * TRAIL_LENGTH) / PROFILE_SEGMENT_COUNT;
    let d = `M${point(from)}`;
    for (let i = 0; i < points; i += 1) {
      const distance = at(TRAIL_PROFILE, i * 2);
      if (distance > from && distance < to) d += `L${point(distance)}`;
    }
    d += `L${point(to)}`;
    segments.push({ from, to, d });
  }
  return segments;
}

export const ROUTE_SEGMENTS: readonly RouteSegment[] = buildRouteSegments();
export const PROFILE_SEGMENTS: readonly RouteSegment[] = buildProfileSegments();

/** How lit a piece of a walked line is when the runner has covered `distance`. */
export function segmentOpacity(segment: RouteSegment, distance: number): number {
  return clamp((distance - segment.from) / (segment.to - segment.from), 0, 1);
}

// ---------------------------------------------------------------- the readout
/**
 * The runner's readout stands on a leader above the runner, its left end a
 * little behind it. Along the way it may slide back along its rules (until
 * its right end is as far past the runner), rise on a longer leader, or hang
 * below the runner instead, to keep clear of the lettering and the marks, of
 * the route ahead, of the window's edges and of what lies over the window
 * (the legend, the title). Where it stands is planned for the whole journey
 * when the plate is laid out, so it moves early, glides, fades out and in
 * when it changes side, and never jitters; a scroll frame only reads the plan.
 */
export type ReadoutBox = {
  /** Size of the readout (px). */
  readonly width: number;
  readonly height: number;
  /** From the runner to the readout's left end at rest (px, negative: behind it). */
  readonly left: number;
  /** From the runner to the readout's near rule (px). */
  readonly gap: number;
};

/**
 * Something that lies over the plate window (window pixels at progress 0),
 * and how far it moves up over the journey (px): the title leaves with the
 * page.
 */
export type ReadoutCover = {
  readonly x0: number;
  readonly y0: number;
  readonly x1: number;
  readonly y1: number;
  readonly travel: number;
};

/**
 * The lettering of the drawn plate, measured once it is drawn: boxes in map
 * units as [x0, y0, x1, y1, band], flattened, where band is the index of the
 * sunrise band whose label it is (it fades with the band), or -1.
 */
export type ReadoutLettering = readonly number[];

/**
 * Where the readout stands: above the runner (1) or below it (-1), slid back
 * along its rules and moved away from the runner (px), and how visible it is
 * (it fades out and in when it changes side).
 */
export type ReadoutPlace = {
  readonly side: 1 | -1;
  readonly slide: number;
  readonly lift: number;
  readonly opacity: number;
};

/** The readout's place at each step of the journey (see computeReadoutPlan). */
export type ReadoutPlan = {
  readonly sides: Int8Array;
  readonly slides: Float32Array;
  readonly lifts: Float32Array;
  readonly opacities: Float32Array;
};

export const READOUT_EDGE_MARGIN = 8;
/**
 * The readout's place at rest, as scene-trail.css sets it: its near rule 40px
 * from the runner, its left end 8px behind it, on a 31px leader from the
 * runner's ring.
 */
export const READOUT_GAP = { above: 40, behind: 8 } as const;
export const READOUT_LEADER = 31;
/** From the runner's centre to the edge of its ring, where the leader starts (px). */
export const READOUT_RING = READOUT_GAP.above - READOUT_LEADER;
export const MAX_READOUT_LIFT = 40;
const LIFT_STEPS = 4;
const SLIDE_STEPS = 4;
const PLAN_SAMPLES = 160;
/**
 * A place must stay clear this many samples before and after (2.5% of the
 * travel); the plan is eased over the same span, and a change of side fades
 * out and in over it, so the readout has moved before an obstacle arrives.
 */
const PLAN_HOLD = 4;
/** Clearance kept around what the readout must not cover (px). */
const CLEARANCE = 3;
/** Costs of a place: touching something, leaving the window, moving, hanging below. */
const TOUCH_COST = 150;
const EDGE_COST = 2000;
const SLIDE_COST = 0.4;
const LIFT_COST = 1.2;
const BELOW_COST = 60;
/** Costs of a change between two steps of the journey: per pixel moved, or a change of side. */
const MOVE_COST = 1;
const SWITCH_COST = 400;
/** The route, as points the readout should not cover (map units). */
const ROUTE_KEEP_STEP = 8;
const ROUTE_KEEP_RADIUS = 4;
/**
 * What matters most: what lies over the window, then the marks on the route,
 * the lettering, the route ahead; the line already walked least of all.
 */
const COVER_WEIGHT = 6;
const MARK_WEIGHT = 3;
const LETTERING_WEIGHT = 2.5;
const AHEAD_WEIGHT = 0.8;
const WALKED_WEIGHT = 0.15;

const ROUTE_KEEP: readonly { x: number; y: number; d: number }[] = (() => {
  const points: { x: number; y: number; d: number }[] = [];
  for (let d = 0; d <= TRAIL_LENGTH; d += ROUTE_KEEP_STEP) {
    const point = routePointAt(d);
    points.push({ x: point.x, y: point.y, d });
  }
  return points;
})();

/** The farthest the readout can slide back: until its right end is as far past the runner. */
export function maxReadoutSlide(readout: ReadoutBox): number {
  return Math.max(0, readout.width + 2 * readout.left);
}

/** Where the readout's left end goes for a runner at `x`, slid back by `slide`: inside the window. */
export function readoutLeft(x: number, windowWidth: number, readout: ReadoutBox, slide = 0): number {
  const left = x + readout.left - slide;
  const maxLeft = Math.max(windowWidth - readout.width - READOUT_EDGE_MARGIN, READOUT_EDGE_MARGIN);
  return clamp(left, READOUT_EDGE_MARGIN, maxLeft);
}

/** Top and bottom of the readout (px from the runner) on a side, moved away by `lift`. */
export function readoutSpan(readout: ReadoutBox, side: 1 | -1, lift: number): { top: number; bottom: number } {
  if (side > 0) {
    const bottom = -readout.gap - lift;
    return { top: bottom - readout.height, bottom };
  }
  const top = readout.gap + lift;
  return { top, bottom: top + readout.height };
}

type Place = { side: 1 | -1; slide: number; lift: number };

/** The places the plan chooses from: above, then below. */
function readoutPlaces(readout: ReadoutBox): Place[] {
  const places: Place[] = [];
  const slideMax = maxReadoutSlide(readout);
  for (const side of [1, -1] as const) {
    for (let s = 0; s <= SLIDE_STEPS; s += 1) {
      for (let l = 0; l <= LIFT_STEPS; l += 1) {
        places.push({ side, slide: (slideMax * s) / SLIDE_STEPS, lift: (MAX_READOUT_LIFT * l) / LIFT_STEPS });
      }
    }
  }
  return places;
}

/** The route as flattened points (x, y, distance), for the readout to keep clear of. */
const ROUTE_KEEP_TABLE: Float64Array = (() => {
  const table = new Float64Array(ROUTE_KEEP.length * 3);
  ROUTE_KEEP.forEach((point, i) => {
    table[i * 3] = point.x;
    table[i * 3 + 1] = point.y;
    table[i * 3 + 2] = point.d;
  });
  return table;
})();

/**
 * Obstacles of one state, in window pixels, as boxes with a weight (x0, y0,
 * x1, y1, weight), split by the side of the runner they lie on and limited
 * to what the readout can reach. Written into reused buffers.
 */
class ObstacleBuffer {
  values: number[] = [];
  clear() {
    this.values.length = 0;
  }
}

function readoutObstacles(
  state: TrailJourneyState,
  size: PlateSize,
  readout: ReadoutBox,
  covers: readonly ReadoutCover[],
  lettering: ReadoutLettering,
  above: ObstacleBuffer,
  below: ObstacleBuffer,
): { x: number; y: number } {
  above.clear();
  below.clear();
  const ppu = size.width / state.frame.span;
  const ox = size.width / 2 - state.frame.x * ppu;
  const oy = size.height / 2 - state.frame.y * ppu;
  const here = routePointAt(state.distance);
  const runner = { x: ox + here.x * ppu, y: oy + here.y * ppu };
  const reachY = readout.gap + MAX_READOUT_LIFT + readout.height + CLEARANCE;
  const rx0 = runner.x - 2 * readout.width;
  const rx1 = runner.x + 2 * readout.width;
  const ry0 = runner.y - reachY;
  const ry1 = runner.y + reachY;
  const add = (x0: number, y0: number, x1: number, y1: number, weight: number) => {
    if (weight <= 0 || x1 + CLEARANCE <= rx0 || x0 - CLEARANCE >= rx1 || y1 + CLEARANCE <= ry0 || y0 - CLEARANCE >= ry1) {
      return;
    }
    if (y0 < runner.y) {
      above.values.push(x0 - CLEARANCE, y0 - CLEARANCE, x1 + CLEARANCE, y1 + CLEARANCE, weight);
    }
    if (y1 > runner.y) {
      below.values.push(x0 - CLEARANCE, y0 - CLEARANCE, x1 + CLEARANCE, y1 + CLEARANCE, weight);
    }
  };
  const addMapBox = (table: readonly number[], i: number, weight: number) => {
    add(ox + at(table, i) * ppu, oy + at(table, i + 1) * ppu, ox + at(table, i + 2) * ppu, oy + at(table, i + 3) * ppu, weight);
  };

  for (let i = 0; i < TRAIL_KEEP_CLEAR.length; i += 4) {
    addMapBox(TRAIL_KEEP_CLEAR, i, MARK_WEIGHT);
  }
  for (let i = 0; i < lettering.length; i += 5) {
    const band = at(lettering, i + 4);
    addMapBox(lettering, i, LETTERING_WEIGHT * (band < 0 ? 1 : (state.shades[band] ?? 1)));
  }
  const radius = ROUTE_KEEP_RADIUS * ppu;
  for (let i = 0; i < ROUTE_KEEP_TABLE.length; i += 3) {
    const x = ox + (ROUTE_KEEP_TABLE[i] ?? 0) * ppu;
    const y = oy + (ROUTE_KEEP_TABLE[i + 1] ?? 0) * ppu;
    const walked = (ROUTE_KEEP_TABLE[i + 2] ?? 0) < state.distance;
    add(x - radius, y - radius, x + radius, y + radius, walked ? WALKED_WEIGHT : AHEAD_WEIGHT);
  }
  for (const cover of covers) {
    const rise = cover.travel * state.progress;
    add(cover.x0, cover.y0 - rise, cover.x1, cover.y1 - rise, COVER_WEIGHT);
  }
  return runner;
}

/**
 * The cost of one place of the readout in one state, against the obstacles
 * on its side of the runner.
 */
function placeCost(
  place: Place,
  runner: { x: number; y: number },
  obstacles: readonly number[],
  size: PlateSize,
  readout: ReadoutBox,
): number {
  let cost = SLIDE_COST * place.slide + LIFT_COST * place.lift + (place.side < 0 ? BELOW_COST : 0);
  const wanted = runner.x + readout.left - place.slide;
  const x0 = readoutLeft(runner.x, size.width, readout, place.slide);
  const x1 = x0 + readout.width;
  const span = readoutSpan(readout, place.side, place.lift);
  const y0 = runner.y + span.top;
  const y1 = runner.y + span.bottom;
  const pushed = Math.abs(x0 - wanted);
  if (pushed > 0.5) {
    cost += EDGE_COST + 10 * pushed;
  }
  const outside = Math.max(0, READOUT_EDGE_MARGIN - y0) + Math.max(0, y1 - (size.height - READOUT_EDGE_MARGIN));
  if (outside > 0) {
    cost += EDGE_COST + 10 * outside;
  }
  for (let i = 0; i < obstacles.length; i += 5) {
    const w = Math.min(x1, at(obstacles, i + 2)) - Math.max(x0, at(obstacles, i));
    if (w <= 0) {
      continue;
    }
    const h = Math.min(y1, at(obstacles, i + 3)) - Math.max(y0, at(obstacles, i + 1));
    if (h > 0) {
      cost += at(obstacles, i + 4) * (TOUCH_COST + w * h);
    }
  }
  return cost;
}

/**
 * Plans the readout's place along the whole journey: at each of 161 steps it
 * may stand at 50 places (two sides, five slides, five lifts); a place costs
 * what it covers and how far it is from rest, a move costs the distance
 * moved, a change of side a fixed price. The cheapest path through the steps
 * (dynamic programming) is then eased. Computed from the journey's own
 * mathematics and the sizes measured when the plate is laid out: nothing is
 * read from the page.
 *
 * With `only`, the plan holds a single step: the best place at that progress,
 * for the first frame, while the whole plan waits for an idle moment.
 */
export function computeReadoutPlan(
  size: PlateSize,
  options: { compact: boolean; reducedMotion: boolean },
  readout: ReadoutBox,
  covers: readonly ReadoutCover[] = [],
  lettering: ReadoutLettering = [],
  only?: number,
): ReadoutPlan {
  const places = readoutPlaces(readout);
  const count = places.length;
  const half = count / 2;
  const fallback: Place = { side: 1, slide: 0, lift: 0 };
  const placeOf = (c: number) => places[c] ?? fallback;
  // Under reduced motion the plate is a still: one state.
  const single = options.reducedMotion || only !== undefined;
  const samples = single ? 1 : PLAN_SAMPLES + 1;
  const raw = new Float32Array(samples * count);
  const above = new ObstacleBuffer();
  const below = new ObstacleBuffer();
  for (let k = 0; k < samples; k += 1) {
    const state = computeTrailJourney(single ? (only ?? 0) : k / PLAN_SAMPLES, size, options);
    const runner = readoutObstacles(state, size, readout, covers, lettering, above, below);
    for (let c = 0; c < count; c += 1) {
      const place = placeOf(c);
      raw[k * count + c] = placeCost(place, runner, place.side > 0 ? above.values : below.values, size, readout);
    }
  }

  // A place counts as clear only if it stays clear a little before and after.
  const held = new Float32Array(raw.length);
  for (let k = 0; k < samples; k += 1) {
    const j0 = Math.max(0, k - PLAN_HOLD);
    const j1 = Math.min(samples - 1, k + PLAN_HOLD);
    for (let c = 0; c < count; c += 1) {
      let worst = 0;
      for (let j = j0; j <= j1; j += 1) {
        worst = Math.max(worst, raw[j * count + c] ?? 0);
      }
      held[k * count + c] = worst;
    }
  }

  // The cheapest path through the steps: a move within a side costs the
  // distance moved; a change of side, a fixed price from the cheapest place
  // on the other side.
  const move = new Float32Array(half * half);
  for (let c = 0; c < half; c += 1) {
    for (let b = 0; b < half; b += 1) {
      const here = placeOf(c);
      const there = placeOf(b);
      move[c * half + b] = MOVE_COST * (Math.abs(here.slide - there.slide) + Math.abs(here.lift - there.lift));
    }
  }
  const total = new Float32Array(raw.length);
  const from = new Int16Array(raw.length);
  for (let c = 0; c < count; c += 1) {
    total[c] = held[c] ?? 0;
  }
  for (let k = 1; k < samples; k += 1) {
    const previous = (k - 1) * count;
    const cheapest = [0, 0];
    for (let side = 0; side < 2; side += 1) {
      let best = side * half;
      for (let b = side * half; b < (side + 1) * half; b += 1) {
        if ((total[previous + b] ?? 0) < (total[previous + best] ?? 0)) {
          best = b;
        }
      }
      cheapest[side] = best;
    }
    for (let c = 0; c < count; c += 1) {
      const side = c < half ? 0 : 1;
      const offset = side * half;
      const switchFrom = cheapest[1 - side] ?? 0;
      let best = (total[previous + switchFrom] ?? 0) + SWITCH_COST;
      let bestFrom = switchFrom;
      for (let b = 0; b < half; b += 1) {
        const value = (total[previous + offset + b] ?? 0) + (move[(c - offset) * half + b] ?? 0);
        if (value < best) {
          best = value;
          bestFrom = offset + b;
        }
      }
      total[k * count + c] = best + (held[k * count + c] ?? 0);
      from[k * count + c] = bestFrom;
    }
  }
  const path = new Int16Array(samples);
  let last = 0;
  for (let c = 1; c < count; c += 1) {
    if ((total[(samples - 1) * count + c] ?? 0) < (total[(samples - 1) * count + last] ?? 0)) {
      last = c;
    }
  }
  path[samples - 1] = last;
  for (let k = samples - 1; k > 0; k -= 1) {
    path[k - 1] = from[k * count + (path[k] ?? 0)] ?? 0;
  }

  // Eased within each run on one side, so a move is a glide; faded out and
  // in around each change of side.
  const sides = new Int8Array(samples);
  const slides = new Float32Array(samples);
  const lifts = new Float32Array(samples);
  const opacities = new Float32Array(samples);
  const placeAt = (k: number) => placeOf(path[k] ?? 0);
  let first = 0;
  while (first < samples) {
    const side = placeAt(first).side;
    let end = first;
    while (end < samples - 1 && placeAt(end + 1).side === side) end += 1;
    for (let k = first; k <= end; k += 1) {
      let slide = 0;
      let lift = 0;
      let n = 0;
      for (let j = Math.max(first, k - PLAN_HOLD); j <= Math.min(end, k + PLAN_HOLD); j += 1) {
        slide += placeAt(j).slide;
        lift += placeAt(j).lift;
        n += 1;
      }
      sides[k] = side;
      slides[k] = slide / n;
      lifts[k] = lift / n;
      // Steps from the nearest change of side (none at the ends of the journey).
      const before = first > 0 ? k - first : Infinity;
      const after = end < samples - 1 ? end - k : Infinity;
      opacities[k] = clamp(Math.min(before, after) / PLAN_HOLD, 0, 1);
    }
    // A stay on one side too short to show the readout whole is skipped: it
    // stays faded out from one change to the next rather than flashing in.
    if (first > 0 && end < samples - 1 && end - first < 2 * PLAN_HOLD) {
      opacities.fill(0, first, end + 1);
    }
    first = end + 1;
  }
  return { sides, slides, lifts, opacities };
}

/**
 * Scroll (px) over which the readout fades out before a change of side and
 * in after it: a few pixels, so that wherever the reader stops it is either
 * legible or absent, never left half-faded (it changes side unseen, over
 * the step of the plan where it is faded out).
 */
export const READOUT_FADE = 8;

/**
 * The readout's place at `progress`, from a plan of computeReadoutPlan.
 * `fade` is the length (in progress) of its fade at a change of side; by
 * default the plan's own, PLAN_HOLD steps (the hook passes READOUT_FADE of
 * the shell's scroll).
 */
export function readoutPlaceAt(plan: ReadoutPlan, progress: number, fade?: number): ReadoutPlace {
  const samples = plan.slides.length;
  const sideOf = (k: number): 1 | -1 => ((plan.sides[k] ?? 1) < 0 ? -1 : 1);
  if (samples === 0) {
    return { side: 1, slide: 0, lift: 0, opacity: 1 };
  }
  if (samples === 1) {
    return { side: sideOf(0), slide: plan.slides[0] ?? 0, lift: plan.lifts[0] ?? 0, opacity: plan.opacities[0] ?? 1 };
  }
  const u = clamp(progress, 0, 1) * (samples - 1);
  const i = Math.min(Math.floor(u), samples - 2);
  const t = u - i;
  // The plan's opacity is the distance to the nearest change of side, in
  // PLAN_HOLD steps up to 1: read it as a distance in progress.
  const hold = PLAN_HOLD / (samples - 1);
  const away = lerp(plan.opacities[i] ?? 1, plan.opacities[i + 1] ?? 1, t) * hold;
  const span = fade === undefined ? hold : Math.min(Math.max(fade, 0), hold);
  const opacity = span > 0 ? clamp(away / span, 0, 1) : away > 0 ? 1 : 0;
  if (sideOf(i) !== sideOf(i + 1)) {
    // Both ends are faded out: the readout changes side unseen.
    const k = t < 0.5 ? i : i + 1;
    return { side: sideOf(k), slide: plan.slides[k] ?? 0, lift: plan.lifts[k] ?? 0, opacity };
  }
  return {
    side: sideOf(i),
    slide: lerp(plan.slides[i] ?? 0, plan.slides[i + 1] ?? 0, t),
    lift: lerp(plan.lifts[i] ?? 0, plan.lifts[i + 1] ?? 0, t),
    opacity,
  };
}
