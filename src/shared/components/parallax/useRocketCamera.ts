import { useCallback, useLayoutEffect, useRef, type RefObject } from "react";
import { SHIP_EXTENT } from "../rocket/RocketShipArtwork";
import { SPACE_COURSE } from "./spaceCourse";
import {
  computeCinematicProgress,
  findSceneHost,
  measureCinematicScroll,
  useCinematicScroll,
  type CinematicProgressRenderer,
} from "./useCinematicScroll";

/**
 * The camera of the Space scene. The chart and the planet stand still; the
 * reader's scroll flies the ship along its course, lights the leg behind it
 * and the waypoints it passes. At layout the camera frames the scene for the
 * stage: how large, which part, where the ship starts and where it leaves.
 *
 * On scroll it reads no geometry and writes a transform and opacities, each
 * on the element it moves: the transform of the ship's own small layer, the
 * opacity of the one or two legs of the course the ship crosses and of a
 * waypoint as it lights, and the caption's --hero-hint-opacity (its
 * invitation to scroll). Nothing a plane or the stage would pass on to the
 * drawing under it: that restyled and repainted the whole course plane at
 * every frame (30 frames a second on a throttled phone).
 */

export type StageBox = {
  left: number;
  top: number;
  right: number;
  bottom: number;
};

export type SpaceFramingInput = {
  /** The stage, in CSS pixels. */
  width: number;
  height: number;
  /** The compact framing (phones, portrait windows). */
  compact: boolean;
  /** The page's column line: where the copy starts, from the stage's left. */
  inset: number;
  /** The copy's lines (label, name, introduction, signal), stage pixels. */
  copy?: readonly StageBox[] | undefined;
  /** The caption's lines. */
  plate?: readonly StageBox[] | undefined;
};

export type SpaceFraming = {
  /** CSS pixels per scene unit. */
  scale: number;
  /** The scene point at the stage's top left corner. */
  left: number;
  top: number;
  /** How much the ship and the waypoint rings are enlarged in this frame. */
  mark: number;
  /** The share of the course behind the ship when the reader arrives... */
  entry: number;
  /** ...and once it has left the frame, when the scroll through the scene
   * ends: the last stretch of scroll still moves it. */
  exit: number;
  /** Where the ship stands in the still of the reduced-motion poster. */
  poster: number;
  /** The caption keeps its place at the foot of the stage. On a stage too
   * short for the copy, the drawing and the caption together, the caption
   * (a decoration, hidden from assistive technology) gives way. */
  plate: boolean;
  /** The planet and the course are in the frame. When no frame can hold
   * them clear of the copy, the stage shows the chart alone. */
  subject: boolean;
};

export type SpaceCoursePoint = {
  x: number;
  y: number;
  /** Heading, in degrees, clockwise from +x (the screen's y points down). */
  angle: number;
};

const { course: COURSE, planet: PLANET, extent: EXTENT } = SPACE_COURSE;
const SAMPLES = COURSE.samples;
const SAMPLE_COUNT = SAMPLES.length / 2 - 1;
const [, SECOND_WAYPOINT, LAST_WAYPOINT] = COURSE.waypoints;
const SEGMENTS = COURSE.segments;

/** The scale of the comp's 1440 x 900 frame, where marks have their size. */
const REFERENCE_SCALE = (900 - 64) / 1080;
const MAX_MARK = 1.8;
/** Radius of a waypoint's ring, in scene units before enlargement. */
const RING = 8.5;
/** The comp's right edge: the frame of the chart alone, when nothing else fits. */
const RIGHT_EDGE = 1920;
/** In the compact frame the ship starts a little inside the column line. */
const COMPACT_START = 14;
/** Room the copy and the caption keep around their words, in pixels. */
const COPY_CLEARANCE = 20;
const PLATE_CLEARANCE = 14;
/** The planet, its ring and its moons keep more: a body that came as close
 * to the words as the course may pass reads as touching them (a 360 x 640
 * window set the limb level with the signal's underline). */
const PLANET_AIR = 8;
/** Room a label of the course keeps from the planet's disc, in pixels. */
const LABEL_PLANET_AIR = 12;
/** Room between the ship's nose and the first waypoint ahead of it. */
const AHEAD_GAP = 28;
/** Room the ship keeps from the stage's top and bottom edges, in pixels. */
const EDGE_ROOM = 16;
/** The subject of the compact frame, top to bottom, in scene units: from
 * above the last waypoint to below the course under the planet. */
const SUBJECT_TOP = 215;
const SUBJECT_BOTTOM = 865;
const FRAMING_STEP = 0.985;
/** The smallest planet worth keeping the caption for: its radius, as a share
 * of the stage's shorter side. Below it the caption gives the room back. */
const MIN_PLANET = 0.16;
/** A waypoint lights over this share of the course as the ship reaches it. */
const WAYPOINT_RAMP = 0.006;
/** The still: past the closest approach, climbing towards the last waypoint. */
const POSTER_SHARE = 0.42;

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

function smoothstep(start: number, end: number, value: number): number {
  const t = clamp((value - start) / (end - start), 0, 1);
  return t * t * (3 - 2 * t);
}

export const computeRocketProgress = computeCinematicProgress;

function sampleAt(index: number): { x: number; y: number } {
  const i = clamp(index, 0, SAMPLE_COUNT);
  return { x: SAMPLES[2 * i] ?? 0, y: SAMPLES[2 * i + 1] ?? 0 };
}

function headingAt(index: number): number {
  const before = sampleAt(Math.max(0, index - 1));
  const after = sampleAt(Math.min(SAMPLE_COUNT, index + 1));
  return (Math.atan2(after.y - before.y, after.x - before.x) * 180) / Math.PI;
}

/** The ship's place and heading at a share of the course (0 to 1). */
export function sampleSpaceCourse(fraction: number): SpaceCoursePoint {
  const position = clamp(fraction, 0, 1) * SAMPLE_COUNT;
  const index = Math.min(Math.floor(position), SAMPLE_COUNT - 1);
  const t = position - index;
  const a = sampleAt(index);
  const b = sampleAt(index + 1);
  const angleA = headingAt(index);
  let angleB = headingAt(index + 1);
  if (angleB - angleA > 180) angleB -= 360;
  if (angleA - angleB > 180) angleB += 360;

  return {
    x: a.x + (b.x - a.x) * t,
    y: a.y + (b.y - a.y) * t,
    angle: angleA + (angleB - angleA) * t,
  };
}

/** The share of the course where it crosses a vertical line of the scene. */
export function courseFractionAtX(x: number): number {
  if (x <= sampleAt(0).x) {
    return 0;
  }
  if (x >= sampleAt(SAMPLE_COUNT).x) {
    return 1;
  }
  let low = 0;
  let high = SAMPLE_COUNT;
  while (high - low > 1) {
    const middle = (low + high) >> 1;
    if (sampleAt(middle).x <= x) {
      low = middle;
    } else {
      high = middle;
    }
  }
  const a = sampleAt(low);
  const b = sampleAt(high);
  return (low + (x - a.x) / (b.x - a.x || 1)) / SAMPLE_COUNT;
}

/** The share of the course behind the ship, for a scroll progress. */
export function computeFlightFraction(
  progress: number,
  framing: Pick<SpaceFraming, "entry" | "exit" | "poster">,
  reducedMotion = false,
): number {
  if (reducedMotion) {
    return framing.poster;
  }
  return framing.entry + (framing.exit - framing.entry) * clamp(progress, 0, 1);
}

/** How lit a waypoint is (0 to 1) once the ship has flown a share. */
export function computeWaypointLight(flight: number, at: number): number {
  return smoothstep(at - WAYPOINT_RAMP, at + WAYPOINT_RAMP / 3, flight);
}

/** The caption's invitation to scroll goes once the flight has started. */
export function computeCueOpacity(progress: number): number {
  return 1 - smoothstep(0.01, 0.08, progress);
}

function markScale(scale: number): number {
  return clamp(REFERENCE_SCALE / scale, 1, MAX_MARK);
}

function inflate(box: StageBox, margin: number): StageBox {
  return {
    left: box.left - margin,
    top: box.top - margin,
    right: box.right + margin,
    bottom: box.bottom + margin,
  };
}

function overlaps(a: StageBox, b: StageBox): boolean {
  return a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
}

function circleMeetsBox(x: number, y: number, r: number, box: StageBox): boolean {
  const dx = x - clamp(x, box.left, box.right);
  const dy = y - clamp(y, box.top, box.bottom);
  return dx * dx + dy * dy < r * r;
}

/** The outline of the ring, in scene units. */
const RING_OUTLINE = Array.from({ length: 180 }, (_, index) => {
  const t = (index / 180) * Math.PI * 2;
  const tilt = (PLANET.tilt * Math.PI) / 180;
  const x = PLANET.ring.rx * Math.cos(t);
  const y = PLANET.ring.ry * Math.sin(t);
  return {
    x: PLANET.x + x * Math.cos(tilt) - y * Math.sin(tilt),
    y: PLANET.y + x * Math.sin(tilt) + y * Math.cos(tilt),
  };
});

/** Is a scene point inside the ring's outer ellipse? */
function insideRing(x: number, y: number): boolean {
  const tilt = (PLANET.tilt * Math.PI) / 180;
  const dx = x - PLANET.x;
  const dy = y - PLANET.y;
  const u = dx * Math.cos(tilt) + dy * Math.sin(tilt);
  const v = -dx * Math.sin(tilt) + dy * Math.cos(tilt);
  return (u / PLANET.ring.rx) ** 2 + (v / PLANET.ring.ry) ** 2 <= 1;
}

const RING_BOUNDS = {
  left: Math.min(...RING_OUTLINE.map((point) => point.x)),
  right: Math.max(...RING_OUTLINE.map((point) => point.x)),
  top: Math.min(...RING_OUTLINE.map((point) => point.y)),
  bottom: Math.max(...RING_OUTLINE.map((point) => point.y)),
};

type Frame = { scale: number; left: number; top: number };

function toStage(frame: Frame, point: { x: number; y: number }) {
  return {
    x: (point.x - frame.left) * frame.scale,
    y: (point.y - frame.top) * frame.scale,
  };
}

/** The planet, its ring and its moons, in scene units. */
const SYSTEM_BOUNDS = {
  left: Math.min(RING_BOUNDS.left, PLANET.x - PLANET.r, ...PLANET.moons.map((moon) => moon.x - moon.r)),
  right: Math.max(RING_BOUNDS.right, PLANET.x + PLANET.r, ...PLANET.moons.map((moon) => moon.x + moon.r)),
  top: Math.min(RING_BOUNDS.top, PLANET.y - PLANET.r, ...PLANET.moons.map((moon) => moon.y - moon.r)),
  bottom: Math.max(RING_BOUNDS.bottom, PLANET.y + PLANET.r, ...PLANET.moons.map((moon) => moon.y + moon.r)),
};

function union(boxes: readonly StageBox[]): StageBox | undefined {
  if (boxes.length === 0) {
    return undefined;
  }
  return {
    left: Math.min(...boxes.map((box) => box.left)),
    top: Math.min(...boxes.map((box) => box.top)),
    right: Math.max(...boxes.map((box) => box.right)),
    bottom: Math.max(...boxes.map((box) => box.bottom)),
  };
}

function contains(box: StageBox, x: number, y: number): boolean {
  return x > box.left && x < box.right && y > box.top && y < box.bottom;
}

/** Does the ring or a moon (with its ring) come within the box? */
function ringOrMoonMeets(frame: Frame, box: StageBox): boolean {
  const { scale } = frame;
  for (const moon of PLANET.moons) {
    const center = toStage(frame, moon);
    if (circleMeetsBox(center.x, center.y, (moon.r + 6) * scale, box)) {
      return true;
    }
  }
  const xs = [box.left, (box.left + box.right) / 2, box.right];
  const ys = [box.top, (box.top + box.bottom) / 2, box.bottom];
  if (
    xs.some((x) => ys.some((y) => insideRing(x / scale + frame.left, y / scale + frame.top)))
  ) {
    return true;
  }
  return RING_OUTLINE.some((point) => {
    const at = toStage(frame, point);
    return contains(box, at.x, at.y);
  });
}

/** Does any of the drawing's subject come within the boxes? */
function subjectMeets(frame: Frame, boxes: readonly StageBox[], fromIndex: number): boolean {
  const area = union(boxes);
  if (!area) {
    return false;
  }
  const { scale } = frame;
  const system: StageBox = {
    left: (SYSTEM_BOUNDS.left - frame.left) * scale,
    right: (SYSTEM_BOUNDS.right - frame.left) * scale,
    top: (SYSTEM_BOUNDS.top - frame.top) * scale,
    bottom: (SYSTEM_BOUNDS.bottom - frame.top) * scale,
  };
  if (overlaps(system, inflate(area, PLANET_AIR))) {
    const planet = toStage(frame, PLANET);
    const planetRadius = PLANET.r * scale;
    for (const words of boxes) {
      const box = inflate(words, PLANET_AIR);
      if (!overlaps(system, box)) {
        continue;
      }
      if (circleMeetsBox(planet.x, planet.y, planetRadius, box)) {
        return true;
      }
      for (const moon of PLANET.moons) {
        const center = toStage(frame, moon);
        if (circleMeetsBox(center.x, center.y, moon.r * scale, box)) {
          return true;
        }
      }
      // The ring: its outline, and the box's corners inside it.
      const corners = [
        [box.left, box.top],
        [box.right, box.top],
        [box.left, box.bottom],
        [box.right, box.bottom],
      ] as const;
      if (
        corners.some(([x, y]) =>
          insideRing(x / scale + frame.left, y / scale + frame.top),
        )
      ) {
        return true;
      }
      for (const point of RING_OUTLINE) {
        const at = toStage(frame, point);
        if (contains(box, at.x, at.y)) {
          return true;
        }
      }
    }
  }
  // The course, from where it enters the frame on.
  for (let index = fromIndex; index <= SAMPLE_COUNT; index++) {
    const at = toStage(frame, sampleAt(index));
    if (contains(area, at.x, at.y) && boxes.some((box) => contains(box, at.x, at.y))) {
      return true;
    }
  }
  return false;
}

/** The corners of the ship's box, plume included, in its own units. */
const SHIP_CORNERS = [
  [SHIP_EXTENT.plume, -SHIP_EXTENT.halfSpan],
  [SHIP_EXTENT.plume, SHIP_EXTENT.halfSpan],
  [SHIP_EXTENT.nose, -SHIP_EXTENT.halfSpan],
  [SHIP_EXTENT.nose, SHIP_EXTENT.halfSpan],
] as const;

/** The box on the stage of the ship, plume included, at a share of the course. */
function shipBoxAt(frame: Frame, mark: number, fraction: number): StageBox {
  const at = sampleSpaceCourse(fraction);
  const angle = (at.angle * Math.PI) / 180;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const corners = SHIP_CORNERS.map(([x, y]) =>
    toStage(frame, {
      x: at.x + (x * cos - y * sin) * mark,
      y: at.y + (x * sin + y * cos) * mark,
    }),
  );
  return {
    left: Math.min(...corners.map((corner) => corner.x)),
    top: Math.min(...corners.map((corner) => corner.y)),
    right: Math.max(...corners.map((corner) => corner.x)),
    bottom: Math.max(...corners.map((corner) => corner.y)),
  };
}

/** Has the whole ship, plume included, left the frame (by its right or its
 * top edge: the course climbs to the right) at this sample of the course? */
function shipHasLeft(frame: Frame, width: number, mark: number, index: number): boolean {
  const at = sampleAt(index);
  const angle = (headingAt(index) * Math.PI) / 180;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  let right = true;
  let above = true;
  for (const [x, y] of SHIP_CORNERS) {
    const corner = toStage(frame, {
      x: at.x + (x * cos - y * sin) * mark,
      y: at.y + (x * sin + y * cos) * mark,
    });
    right = right && corner.x > width;
    above = above && corner.y < 0;
  }
  return right || above;
}

type Framed = Omit<SpaceFraming, "plate" | "subject">;

/**
 * One way to frame the stage. The ship starts on the page's column line,
 * under the copy, as in the comp; on a stage too low for the course to pass
 * under the copy (a landscape phone, a short window), it starts right of
 * the copy instead. The caption keeps its place, or gives it to the drawing.
 */
type Attempt = {
  start: "column" | "side";
  plate: boolean;
};

const COLUMN_FIRST: readonly Attempt[] = [
  { start: "column", plate: true },
  { start: "column", plate: false },
  { start: "side", plate: true },
  { start: "side", plate: false },
];
const SIDE_FIRST: readonly Attempt[] = [
  { start: "side", plate: true },
  { start: "side", plate: false },
  { start: "column", plate: true },
  { start: "column", plate: false },
];
/** Where the copy reaches further down the stage than this share of its
 * height, the course has no room to pass under it: the ship starts beside
 * it. */
const SIDE_SHARE = 0.72;

type TrialOptions = {
  /** Where the ship starts, in stage pixels from the left. */
  line: number;
  /** The waypoints the ship must still have ahead of it, inside the frame. */
  required: readonly (typeof COURSE.waypoints)[number][];
  /** The ring stays whole on the left too. */
  ringWhole: boolean;
};

/**
 * Tries one frame: returns the flight it allows, or null if the frame cuts
 * the subject, sets it under the copy or the caption, or starts the ship
 * where it cannot fly. The cheap tests come first.
 */
function tryFrame(
  input: SpaceFramingInput,
  frame: Frame,
  marks: readonly StageBox[],
  options: TrialOptions,
): Framed | null {
  const { width, height } = input;
  const { scale, left, top } = frame;
  if (
    left < EXTENT.left ||
    top < EXTENT.top ||
    left + width / scale > EXTENT.right ||
    top + height / scale > EXTENT.bottom
  ) {
    return null;
  }

  // The planet whole; the ring whole on the right, and on the left too
  // unless the frame lets it run off the edge.
  const mark = markScale(scale);
  const ring = RING * mark * scale;
  const inside = (point: { x: number; y: number }, margin: number) =>
    point.x >= margin &&
    point.x <= width - margin &&
    point.y >= margin &&
    point.y <= height - margin;
  const planet = toStage(frame, PLANET);
  if (!inside(planet, PLANET.r * scale + 6)) {
    return null;
  }
  if ((RING_BOUNDS.right - left) * scale > width - 10) {
    return null;
  }
  if (options.ringWhole && (RING_BOUNDS.left - left) * scale < 10) {
    return null;
  }

  // The course comes in from beyond the left edge, never from an open end
  // inside the frame; the ship starts on its line, nose towards the
  // waypoints.
  if (sampleAt(0).x > left - 40 / scale) {
    return null;
  }
  const entry = courseFractionAtX(options.line / scale + left);
  const start = toStage(frame, sampleSpaceCourse(entry));
  const shipBox: StageBox = {
    left: start.x + SHIP_EXTENT.bell * mark * scale,
    right: start.x + SHIP_EXTENT.nose * mark * scale,
    top: start.y - SHIP_EXTENT.halfSpan * mark * scale,
    bottom: start.y + SHIP_EXTENT.halfSpan * mark * scale,
  };
  if (shipBox.top < EDGE_ROOM || shipBox.bottom > height - EDGE_ROOM) {
    return null;
  }

  // A waypoint ahead keeps its distance from the nose; one already passed
  // is not under the ship; none is under the copy or the caption.
  for (const waypoint of COURSE.waypoints) {
    const at = toStage(frame, waypoint);
    if (waypoint.at > entry) {
      if (at.x - ring - shipBox.right < AHEAD_GAP && inside(at, -ring)) {
        return null;
      }
    } else if (circleMeetsBox(at.x, at.y, ring + 4, shipBox)) {
      return null;
    }
    if (
      options.required.includes(waypoint) &&
      !(waypoint.at > entry && inside(at, ring + 10))
    ) {
      return null;
    }
    if (marks.some((box) => circleMeetsBox(at.x, at.y, ring, box))) {
      return null;
    }
  }
  if (marks.some((box) => overlaps(box, shipBox))) {
    return null;
  }

  const fromIndex = Math.max(0, Math.floor(courseFractionAtX(left) * SAMPLE_COUNT));
  if (subjectMeets(frame, marks, fromIndex)) {
    return null;
  }

  // The flight ends as the ship leaves the frame, plume and all.
  let exit = 1;
  for (let index = Math.ceil(LAST_WAYPOINT.at * SAMPLE_COUNT); index <= SAMPLE_COUNT; index++) {
    if (shipHasLeft(frame, width, mark, index)) {
      exit = index / SAMPLE_COUNT;
      break;
    }
  }

  const periapsis = COURSE.periapsis.at;
  const poster = clamp(
    periapsis + (LAST_WAYPOINT.at - periapsis) * POSTER_SHARE,
    entry,
    exit,
  );

  return { scale, left, top, mark, entry, exit, poster };
}

/** Right edges a frame may take, in scene units: the comp's first. */
const WIDE_EDGES = [1920, 1960, 2000] as const;
const COMPACT_EDGES = [1920, 1960, 2000, 1880] as const;
/** The vertical search, in stage pixels each way from the preferred place. */
const SHIFT_STEP = 10;
const SHIFT_STEPS = 60;

/**
 * The largest scale, down from one that covers the stage, at which a frame
 * passes: right-anchored like the comp; centred on the scene's height, or
 * on the room between the copy and the caption when the ship starts under
 * the copy in a compact frame; then moved up and down by steps until the
 * subject clears both.
 */
function search(
  input: SpaceFramingInput,
  copy: readonly StageBox[],
  attempt: Attempt,
  plate: readonly StageBox[],
): Framed | null {
  const { width, height, compact } = input;
  const marks = attempt.plate ? [...copy, ...plate] : copy;
  const copyRight = Math.max(0, ...copy.map((box) => box.right));
  const options: TrialOptions = {
    line:
      attempt.start === "side"
        ? copyRight + AHEAD_GAP
        : input.inset + (compact ? COMPACT_START : 0),
    required:
      compact || attempt.start === "side"
        ? [SECOND_WAYPOINT, LAST_WAYPOINT]
        : COURSE.waypoints,
    ringWhole: !compact,
  };
  if (options.line > width * 0.75) {
    return null;
  }
  const banded = compact && attempt.start === "column";
  const copyBottom = Math.max(0, ...copy.map((box) => box.bottom));
  const plateTop = attempt.plate
    ? Math.min(height, ...plate.map((box) => box.top))
    : height;

  const cover = Math.max(width / 1920, height / 1080);
  const floor = Math.max(
    width / (EXTENT.right - EXTENT.left),
    height / (EXTENT.bottom - EXTENT.top),
  );
  for (let scale = cover; scale >= floor; scale *= FRAMING_STEP) {
    const middle = banded
      ? (SUBJECT_TOP + SUBJECT_BOTTOM) / 2 - (copyBottom + plateTop) / 2 / scale
      : 540 - height / 2 / scale;
    for (const edge of compact ? COMPACT_EDGES : WIDE_EDGES) {
      const left = edge - width / scale;
      for (let step = 0; step <= SHIFT_STEPS; step++) {
        // 0, then a step further down, a step further up, two steps down...
        const shift =
          step === 0 ? 0 : (step % 2 === 1 ? 1 : -1) * Math.ceil(step / 2) * SHIFT_STEP;
        const trial = tryFrame(input, { scale, left, top: middle - shift / scale }, marks, options);
        if (trial) {
          return trial;
        }
      }
    }
  }
  return null;
}

/**
 * Frames the scene in a stage: the largest frame in which the subject stands
 * clear of the copy and the caption, the ship starts on the page's column
 * line with the waypoints ahead of it, and the frame stays inside the drawn
 * sky. Where that leaves too small a planet, the next attempt: without the
 * caption, then with the ship starting right of the copy. A stage too small
 * for any frame keeps the chart alone.
 */
export function computeSpaceFraming(input: SpaceFramingInput): SpaceFraming {
  const width = Math.max(1, input.width);
  const height = Math.max(1, input.height);
  const sized = { ...input, width, height };
  const copy = (input.copy ?? []).map((box) => inflate(box, COPY_CLEARANCE));
  const plate = (input.plate ?? []).map((box) => inflate(box, PLATE_CLEARANCE));
  const enough = MIN_PLANET * Math.min(width, height);

  const copyBottom = Math.max(0, ...(input.copy ?? []).map((box) => box.bottom));
  const attempts = copyBottom > SIDE_SHARE * height ? SIDE_FIRST : COLUMN_FIRST;
  let best: SpaceFraming | null = null;
  for (const attempt of attempts) {
    if (!attempt.plate && plate.length === 0) {
      continue;
    }
    const framed = search(sized, copy, attempt, plate);
    if (!framed) {
      continue;
    }
    const result = { ...framed, plate: attempt.plate, subject: true };
    if (PLANET.r * framed.scale >= enough) {
      return result;
    }
    if (!best || framed.scale > best.scale) {
      best = result;
    }
  }
  if (best) {
    return best;
  }

  // Nothing fits: the chart alone, as the comp frames it.
  const scale = Math.max(width / 1920, height / 1080);
  return {
    scale,
    left: RIGHT_EDGE - width / scale,
    top: 540 - height / 2 / scale,
    mark: markScale(scale),
    entry: 0,
    exit: 1,
    poster: 0,
    plate: true,
    subject: false,
  };
}

/* ------------------------------------------------------------ the stage */

function rectWithin(rect: DOMRect | DOMRectReadOnly, outer: DOMRect): StageBox {
  return {
    left: rect.left - outer.left,
    top: rect.top - outer.top,
    right: rect.right - outer.left,
    bottom: rect.bottom - outer.top,
  };
}

/** The boxes of the lines of text inside an element (its words, not its block). */
function lineBoxes(element: Element | null, stage: DOMRect): StageBox[] {
  if (!element) {
    return [];
  }
  const range = document.createRange();
  range.selectNodeContents(element);
  const rects = Array.from(range.getClientRects?.() ?? []).filter(
    (rect) => rect.width > 0 && rect.height > 0,
  );
  range.detach?.();
  if (rects.length === 0) {
    const rect = element.getBoundingClientRect();
    return rect.width > 0 ? [rectWithin(rect, stage)] : [];
  }
  return rects.map((rect) => rectWithin(rect, stage));
}

/** The ship's own drawing box, in its units (the nose along +x): the layer it
 * flies in is this box at the frame's scale, its origin on the course. */
const SHIP_BOX = {
  left: SHIP_EXTENT.plume - 2,
  top: -SHIP_EXTENT.halfSpan - 1.5,
  width: SHIP_EXTENT.nose + 3 - (SHIP_EXTENT.plume - 2),
  height: 2 * SHIP_EXTENT.halfSpan + 3,
} as const;

export const SHIP_VIEW_BOX = [SHIP_BOX.left, SHIP_BOX.top, SHIP_BOX.width, SHIP_BOX.height].join(" ");

/**
 * What the scroll writes on, each value on the element that shows it: the
 * ship's own small layer (its transform), the legs of the flown course and
 * the waypoints' lit cores (their opacity), and the caption (its cue). No
 * value is inherited: a property on a plane, or on the stage, would restyle
 * everything under it and repaint the plane at every frame.
 */
type FlightTargets = {
  ship: SVGSVGElement | null;
  legs: SVGElement[];
  waypoints: SVGElement[];
  plate: HTMLElement | null;
};

type Flight = FlightTargets & {
  framing: SpaceFraming | null;
  /** What is on screen, so a frame writes only what has changed: the one or
   * two legs the ship crosses, a waypoint as it lights. */
  shown: {
    legs: string[];
    waypoints: string[];
    ship: string;
    cue: string;
  };
};

export function findFlightTargets(stage: HTMLElement): FlightTargets {
  return {
    ship: stage.querySelector<SVGSVGElement>(".rocket-ship-layer"),
    legs: Array.from(stage.querySelectorAll<SVGElement>(".space-course-flown")),
    waypoints: Array.from(stage.querySelectorAll<SVGElement>(".space-waypoint-lit")),
    plate: stage.querySelector<HTMLElement>(":scope > .hero-plate"),
  };
}

export function createFlight(stage: HTMLElement, framing: SpaceFraming | null): Flight {
  return {
    ...findFlightTargets(stage),
    framing,
    shown: { legs: [], waypoints: [], ship: "", cue: "" },
  };
}

function setBox(element: Element | null, box: StageBox | undefined, frame: Frame) {
  if (!element) {
    return;
  }
  if (!box) {
    element.setAttribute("width", "0");
    element.setAttribute("height", "0");
    return;
  }
  element.setAttribute("x", (frame.left + box.left / frame.scale).toFixed(1));
  element.setAttribute("y", (frame.top + box.top / frame.scale).toFixed(1));
  element.setAttribute("width", ((box.right - box.left) / frame.scale).toFixed(1));
  element.setAttribute("height", ((box.bottom - box.top) / frame.scale).toFixed(1));
}

/** A label of the course, with the places it may take, best first (stage
 * pixels), and the box it measured at the first of them. */
type LabelTrial = {
  label: SVGTextElement;
  candidates: readonly { x: number; y: number }[];
  measured?: StageBox;
};

/**
 * Frames the scene in the stage and sets what depends on the frame: the view
 * box of the planes, the ship's layer, the quiet zones behind the copy and
 * the caption, the asterisms they would cut, the chart's labels along the
 * edges, the legend, the labels of the course. Runs at layout only, in three
 * passes: it writes what sizes the labels and sets each where it may stand,
 * measures them all at once (one layout), then places them by arithmetic
 * and writes the result. It never reads a box after a write in between.
 */
function frameScene(
  stage: HTMLElement,
  compact: boolean,
  reducedMotion: boolean,
): SpaceFraming | null {
  const stageRect = stage.getBoundingClientRect();
  if (!(stageRect.width > 0) || !(stageRect.height > 0)) {
    return null;
  }

  // 1. What the page has laid out: the copy and the caption.
  const copyElement = stage.querySelector<HTMLElement>(".hero-content");
  // The signal's lines, from its mark on the left (drawn before the words).
  const signal = copyElement?.querySelector(".hero-signal");
  const signalLeft = signal ? signal.getBoundingClientRect().left - stageRect.left : 0;
  const copy = copyElement
    ? [
        ...Array.from(copyElement.querySelectorAll(".hero-subtitle > span")).map(
          (span) => rectWithin(span.getBoundingClientRect(), stageRect),
        ),
        ...Array.from(copyElement.querySelectorAll(".hero-title-text")).map((element) =>
          rectWithin(element.getBoundingClientRect(), stageRect),
        ),
        ...lineBoxes(copyElement.querySelector(".hero-standfirst"), stageRect),
        ...lineBoxes(signal ?? null, stageRect).map((box) => ({
          ...box,
          left: Math.min(box.left, signalLeft),
        })),
      ].filter((box) => box.right > box.left)
    : [];
  const plateElement = stage.querySelector<HTMLElement>(".hero-plate");
  const plate = plateElement
    ? [
        ...Array.from(plateElement.querySelectorAll(".hero-plate-label")).map(
          (element) => rectWithin(element.getBoundingClientRect(), stageRect),
        ),
        ...lineBoxes(plateElement.querySelector(".hero-plate-caption"), stageRect),
      ].filter((box) => box.right > box.left)
    : [];
  const inset = copyElement
    ? copyElement.getBoundingClientRect().left - stageRect.left
    : Math.max(20, (stageRect.width - 1200) / 2);

  const framing = computeSpaceFraming({
    width: stageRect.width,
    height: stageRect.height,
    compact,
    inset,
    copy,
    plate,
  });
  const { scale, left, top, mark } = framing;
  const frame = { scale, left, top };
  const unit = 1 / scale;

  // 2. Writes: the frame, and each label where it may first stand.
  stage.style.setProperty("--space-unit", unit.toFixed(4));
  stage.style.setProperty("--space-mark", mark.toFixed(4));
  stage.dataset.framing = compact ? "compact" : "wide";
  stage.dataset.plate = framing.plate ? "in" : "out";
  stage.dataset.subject = framing.subject ? "in" : "out";

  const viewBox = [
    left,
    top,
    stageRect.width / scale,
    stageRect.height / scale,
  ]
    .map((value) => value.toFixed(2))
    .join(" ");
  for (const plane of stage.querySelectorAll<SVGSVGElement>(".rocket-layer")) {
    plane.setAttribute("viewBox", viewBox);
    plane.setAttribute("preserveAspectRatio", "xMidYMid slice");
  }

  // The ship's layer: its drawing box at this frame's size, turning about
  // the ship's origin, which the flight sets on the course.
  const ship = stage.querySelector<SVGSVGElement>(".rocket-ship-layer");
  if (ship) {
    const size = mark * scale;
    ship.style.width = `${(SHIP_BOX.width * size).toFixed(2)}px`;
    ship.style.height = `${(SHIP_BOX.height * size).toFixed(2)}px`;
    ship.style.transformOrigin = `${(-SHIP_BOX.left * size).toFixed(2)}px ${(-SHIP_BOX.top * size).toFixed(2)}px`;
  }

  const toScene = (x: number, y: number) => ({
    x: left + x / scale,
    y: top + y / scale,
  });
  const copyArea = union(copy);
  // A caption that gave its room to the drawing takes none.
  const plateArea = framing.plate ? union(plate) : undefined;
  setBox(
    stage.querySelector('[data-veil="copy"]'),
    copyArea && inflate(copyArea, 16),
    frame,
  );
  setBox(
    stage.querySelector('[data-veil="plate"]'),
    plateArea && inflate(plateArea, 12),
    frame,
  );

  // An asterism the copy or the caption would cut is left out of the frame.
  const keepOut = [copyArea && inflate(copyArea, 20), plateArea && inflate(plateArea, 14)]
    .filter((box): box is StageBox => Boolean(box));
  for (const group of stage.querySelectorAll<SVGGElement>(".space-asterism")) {
    const box = SPACE_COURSE.chart.asterisms[Number(group.dataset.asterism)];
    if (!box) {
      continue;
    }
    const [x0, y0, x1, y1] = box;
    const onStage = {
      left: (x0 - left) * scale,
      top: (y0 - top) * scale,
      right: (x1 - left) * scale,
      bottom: (y1 - top) * scale,
    };
    group.dataset.fit = keepOut.some((area) => overlaps(area, onStage)) ? "out" : "in";
  }

  // The course's labels: a waypoint's under its ring (the last one at its
  // left), the closest approach under the course, right of its point. A
  // frame without the course has none.
  const ring = RING * mark * scale;
  const trials: LabelTrial[] = [];
  COURSE.waypoints.forEach((waypoint, index) => {
    const label = stage.querySelector<SVGTextElement>(`[data-label="waypoint-${index + 1}"]`);
    if (!label) {
      return;
    }
    const at = toStage(frame, waypoint);
    const last = index === COURSE.waypoints.length - 1;
    label.setAttribute("text-anchor", last ? "end" : "middle");
    trials.push({
      label,
      candidates: !framing.subject
        ? []
        : last
          ? [
              { x: at.x - ring - 10, y: at.y + 4 },
              { x: at.x + ring + 64, y: at.y + 4 },
            ]
          : [
              { x: at.x, y: at.y + ring + 17 },
              { x: at.x, y: at.y - ring - 9 },
            ],
    });
  });
  const periapsisLabel = stage.querySelector<SVGTextElement>('[data-label="periapsis"]');
  if (periapsisLabel) {
    const at = toStage(frame, COURSE.periapsis);
    trials.push({
      label: periapsisLabel,
      candidates: framing.subject
        ? [
            { x: at.x + 14, y: at.y + 26 },
            { x: at.x + 22, y: at.y + 6 },
          ]
        : [],
    });
  }
  for (const trial of trials) {
    const first = trial.candidates[0];
    if (first) {
      const point = toScene(first.x, first.y);
      trial.label.setAttribute("x", point.x.toFixed(1));
      trial.label.setAttribute("y", point.y.toFixed(1));
    }
  }

  // The chart's furniture: right ascension along the top edge, declination
  // in the margin left of the column line, where there is one.
  const pole = SPACE_COURSE.chart.pole;
  const raLine = toScene(0, 20);
  const rightAscensions = Array.from(
    stage.querySelectorAll<SVGTextElement>("[data-right-ascension]"),
  );
  for (const label of rightAscensions) {
    const angle = (Number(label.dataset.rightAscension) * Math.PI) / 180;
    const x = pole.x + (raLine.y - pole.y) * Math.tan(angle);
    label.setAttribute("x", (x + 6 / scale).toFixed(1));
    label.setAttribute("y", raLine.y.toFixed(1));
  }
  const margin = inset;
  const declinations = Array.from(
    stage.querySelectorAll<SVGTextElement>("[data-declination]"),
  );
  for (const label of declinations) {
    const radius = Number(label.dataset.declination);
    const x = toScene(margin / 2, 0).x;
    const dx = x - pole.x;
    const y = pole.y + Math.sqrt(Math.max(0, radius * radius - dx * dx)) - 7 / scale;
    label.setAttribute("x", x.toFixed(1));
    label.setAttribute("y", y.toFixed(1));
  }

  // The legend, in the bottom right corner, on the caption's line.
  const legend = stage.querySelector<SVGGElement>(".space-legend");
  if (legend) {
    const labelBox = framing.plate ? plate[0] : undefined;
    const baseline = labelBox ? labelBox.bottom - 4 : stageRect.height - 26;
    const legendWidth = 210;
    const corner = toScene(stageRect.width - inset - legendWidth, baseline - 8);
    legend.setAttribute(
      "transform",
      `translate(${corner.x.toFixed(1)} ${corner.y.toFixed(1)}) scale(${unit.toFixed(4)})`,
    );
  }

  // 3. One read: every label where it was just set.
  const measure = (element: Element) => rectWithin(element.getBoundingClientRect(), stageRect);
  for (const trial of trials) {
    if (trial.candidates.length > 0) {
      trial.measured = measure(trial.label);
    }
  }
  const raBoxes = rightAscensions.map(measure);
  const decBoxes = declinations.map(measure);
  const legendBox = legend ? measure(legend) : undefined;

  // 4. Places, by arithmetic, then the writes. What the labels must not
  // cover: the copy, the caption, the ship where the reader first sees it
  // (where its flight starts, or where the poster holds it), the planet, and
  // each other.
  const taken: StageBox[] = [
    ...keepOut,
    inflate(shipBoxAt(frame, mark, reducedMotion ? framing.poster : framing.entry), 8),
  ];
  const planet = toStage(frame, PLANET);
  const fits = (box: StageBox, margin = 8) =>
    box.left >= margin &&
    box.top >= margin &&
    box.right <= stageRect.width - margin &&
    box.bottom <= stageRect.height - margin &&
    !taken.some((area) => overlaps(area, box)) &&
    !circleMeetsBox(planet.x, planet.y, PLANET.r * scale + LABEL_PLANET_AIR, box) &&
    !ringOrMoonMeets(frame, inflate(box, 4));
  // A label the frame keeps lays the sky over the stars behind it. Its box
  // at another place is its measured box moved by the difference.
  for (const { label, candidates, measured } of trials) {
    const veil = stage.querySelector(`[data-veil="${label.dataset.label ?? ""}"]`);
    const origin = candidates[0];
    const placed =
      measured && origin
        ? candidates
            .map((candidate) => {
              const dx = candidate.x - origin.x;
              const dy = candidate.y - origin.y;
              return {
                candidate,
                box: {
                  left: measured.left + dx,
                  right: measured.right + dx,
                  top: measured.top + dy,
                  bottom: measured.bottom + dy,
                },
              };
            })
            .find(({ box }) => fits(box))
        : undefined;
    if (placed) {
      const point = toScene(placed.candidate.x, placed.candidate.y);
      label.setAttribute("x", point.x.toFixed(1));
      label.setAttribute("y", point.y.toFixed(1));
      label.dataset.fit = "in";
      taken.push(inflate(placed.box, 6));
      setBox(veil, inflate(placed.box, 14), frame);
    } else {
      label.dataset.fit = "out";
      setBox(veil, undefined, frame);
    }
  }
  rightAscensions.forEach((label, index) => {
    const box = raBoxes[index]!;
    label.dataset.fit = !compact && fits(box, 6) ? "in" : "out";
    if (label.dataset.fit === "in") {
      taken.push(inflate(box, 24));
    }
  });
  declinations.forEach((label, index) => {
    const box = decBoxes[index]!;
    label.dataset.fit =
      !compact && margin >= 72 && box.left >= 6 && box.right <= margin - 8 && fits(box, 6)
        ? "in"
        : "out";
  });
  if (legend && legendBox) {
    legend.dataset.fit = !compact && fits(legendBox, 6) ? "in" : "out";
  }

  return framing;
}

/** What a frame of the flight shows, before it is written to the page. */
export type FlightFrame = {
  /** Opacity of the caption's invitation to scroll. */
  cue: number;
  /** The share of the course behind the ship; null before the scene is framed. */
  flight: number | null;
  /** How lit each waypoint is, in the order of the course. */
  waypoints: number[];
};

export function computeFlightFrame(
  progress: number,
  framing: Pick<SpaceFraming, "entry" | "exit" | "poster"> | null,
  reducedMotion: boolean,
): FlightFrame {
  const cue = reducedMotion ? 1 : computeCueOpacity(progress);
  if (!framing) {
    return { cue, flight: null, waypoints: [] };
  }
  const flight = computeFlightFraction(progress, framing, reducedMotion);
  return {
    cue,
    flight,
    waypoints: COURSE.waypoints.map((waypoint) => computeWaypointLight(flight, waypoint.at)),
  };
}

/**
 * How lit a leg of the flown course is (0 to 1): it lights over its own
 * length once the ship has passed its end, so the lit line stays under the
 * ship's plume and never runs ahead of the nose.
 */
export function computeLegLight(flight: number, index: number, legs: number = SEGMENTS): number {
  return clamp((flight - (index + 1) / legs) * legs, 0, 1);
}

/** Where the ship's layer stands on the stage: a transform, in pixels. */
export function computeShipTransform(framing: Frame & { mark: number }, flight: number): string {
  const at = sampleSpaceCourse(flight);
  const size = framing.mark * framing.scale;
  const x = (at.x - framing.left) * framing.scale + SHIP_BOX.left * size;
  const y = (at.y - framing.top) * framing.scale + SHIP_BOX.top * size;
  return `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0) rotate(${at.angle.toFixed(2)}deg)`;
}

/** An opacity as the page writes it: three decimals at most. */
function opacityText(value: number): string {
  return String(Math.round(value * 1000) / 1000);
}

/**
 * Writes a frame of the flight: the ship's transform, the opacity of the
 * legs and waypoints that changed, the caption's cue. Nothing else, and no
 * value any other element inherits.
 */
export function applyFlight(flight: Flight, progress: number, reducedMotion: boolean) {
  const frame = computeFlightFrame(progress, flight.framing, reducedMotion);
  const { shown } = flight;
  const cue = frame.cue.toFixed(3);
  if (cue !== shown.cue) {
    flight.plate?.style.setProperty("--hero-hint-opacity", cue);
    shown.cue = cue;
  }
  if (frame.flight === null || !flight.framing) {
    return;
  }
  const ship = computeShipTransform(flight.framing, frame.flight);
  if (ship !== shown.ship && flight.ship) {
    flight.ship.style.transform = ship;
    shown.ship = ship;
  }
  flight.legs.forEach((leg, index) => {
    const opacity = opacityText(computeLegLight(frame.flight!, index, flight.legs.length));
    if (opacity !== shown.legs[index]) {
      leg.style.opacity = opacity;
      shown.legs[index] = opacity;
    }
  });
  flight.waypoints.forEach((core, index) => {
    const opacity = opacityText(frame.waypoints[index] ?? 0);
    if (opacity !== shown.waypoints[index]) {
      core.style.opacity = opacity;
      shown.waypoints[index] = opacity;
    }
  });
}

type UseRocketCameraOptions = {
  /** The scene's own element: the camera finds its stage and shell from it. */
  sceneRef: RefObject<Element | null>;
  isReducedMotion: boolean;
  compactLayout: boolean;
};

/** What the camera frames the scene by, besides the stage and the shell. */
const observeCopy = (stage: HTMLElement) =>
  [stage.querySelector(".hero-content"), stage.querySelector(".hero-plate")].filter(
    (element): element is Element => element !== null,
  );

/**
 * The camera of the Space scene, called by the scene itself: it comes with
 * the scene's chunk, so the other themes never download it.
 */
export function useRocketCamera({
  sceneRef,
  isReducedMotion,
  compactLayout,
}: UseRocketCameraOptions) {
  const flightRef = useRef<Flight | null>(null);
  const progressRef = useRef(0);

  const render = useCallback<CinematicProgressRenderer>(
    (stage, progress, reducedMotion) => {
      progressRef.current = progress;
      flightRef.current ??= createFlight(stage, null);
      applyFlight(flightRef.current, progress, reducedMotion);
    },
    [],
  );

  /**
   * Frames the scene again and puts the ship back on its course: when the
   * scene mounts, the stage or the copy changes size, the fonts arrive, or
   * the framing switches between wide and compact. It renders the current
   * scroll position itself, so the first paint is already in place.
   */
  const refresh = useCallback(() => {
    const host = findSceneHost(sceneRef.current);
    if (!host) {
      return;
    }
    const { stage } = host;

    flightRef.current = createFlight(
      stage,
      frameScene(stage, compactLayout, isReducedMotion),
    );
    let progress = progressRef.current;
    if (!isReducedMotion) {
      const { startY, range } = measureCinematicScroll(host);
      progress = computeCinematicProgress(window.scrollY, startY, range);
    }
    render(stage, progress, isReducedMotion);
  }, [compactLayout, isReducedMotion, render, sceneRef]);

  useLayoutEffect(() => {
    refresh();
    // The copy, the caption and the labels are measured in their own fonts.
    const fonts = typeof document === "undefined" ? undefined : document.fonts;
    fonts?.addEventListener("loadingdone", refresh);

    return () => {
      fonts?.removeEventListener("loadingdone", refresh);
      flightRef.current = null;
    };
  }, [refresh]);

  useCinematicScroll({
    sceneRef,
    enabled: true,
    isReducedMotion,
    renderProgress: render,
    onResize: refresh,
    observe: observeCopy,
  });

  return { refresh };
}
