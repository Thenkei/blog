/**
 * The Space plate's arithmetic, free of the DOM: where the drawing sits in its
 * box (framing), which part of the flight the scroll covers there (the flight
 * window), where the ship is at a given time, where a label fits. The scene
 * measures its box once per resize and calls these; during scroll only the
 * interpolations run.
 *
 * This module and the two generated ones it re-exports are the scene's lazy
 * chunk (loadSpacePlate.ts): Light, Dark and Trail visitors never download
 * them.
 *
 * Scene coordinates are those of the comp: a 1440 x 726 plate, Saturn's centre
 * at (1004, 420); scene (x, y) is drawn at box (offsetX + x * scale,
 * offsetY + y * scale). Times are hours from closest approach.
 */

import {
  SPACE_COURSE,
  SPACE_FLYBY,
  SPACE_PLATE_SIZE,
  type SpaceCourseSample,
} from "./spaceFlyby";
import {
  CASSINI_DIVISION,
  FRAME_TICKS,
  HOUR_TICKS,
  MOONS,
  PLANET,
  REFERENCE_STAR,
  STARS,
  STRIP_COMPACT,
  STRIP_SPAN,
  STRIP_WIDE,
  SYSTEM_OUTLINE,
} from "./spaceSceneGeometry";
import {
  rectsOverlap,
  segmentHitsRect,
  toBox,
  type PlateFraming,
  type Rect,
} from "./trailPlate";

export {
  ASYMPTOTE,
  CASSINI_DIVISION,
  FRAME_TICKS,
  HOUR_TICKS,
  MOONS,
  NIGHT_SIDE,
  PARALLELS,
  PLANET,
  REFERENCE_STAR,
  RINGS,
  STARS,
  STRIP_COMPACT,
  STRIP_SPAN,
  STRIP_WIDE,
} from "./spaceSceneGeometry";
export { SPACE_COURSE, SPACE_FLYBY, SPACE_PLATE_SIZE } from "./spaceFlyby";
export {
  estimateTextWidth,
  placeLabels,
  rectsOverlap,
  segmentHitsRect,
  toBox,
  viewBoxOf,
} from "./trailPlate";

// ---------------------------------------------------------------- constants

/** Below this box aspect ratio the plate looks at Saturn and the flyby (compact). */
export const WIDE_MIN_ASPECT = 1.15;
/**
 * What a compact framing keeps: the system, the course from the second
 * transmission to the third and the labels round them, in scene px. The right
 * edge leaves the ship's ring room at the third transmission (T+1.6 h, x
 * 1355) on a 360px phone.
 */
export const COMPACT_SUBJECT = { left: 705, right: 1400, top: 296, bottom: 628 } as const;
/**
 * The same subject without the room for the labels above the planet and under
 * closest approach: where the copy leaves too little height for the whole
 * subject, the drawing keeps the width's scale and the labels that still fit.
 */
export const COMPACT_CORE = { top: 318, bottom: 540 } as const;
/** The compact framing never enlarges the drawing past the comp's 1:1. */
const COMPACT_MAX_SCALE = 1;
/** Space between the hero copy and the planet or its rings, in px. */
export const COPY_CLEARANCE = 16;
/** The ship's ring keeps this far inside the plate and off the copy, in px. */
export const SHIP_MARGIN = 22;
/**
 * At rest the ship sits at least this far inside the plate, in px, so a piece
 * of the course it has flown shows behind it (the comp's 1440 plate opens
 * with the ship 271px in; a phone would otherwise open with it on the edge).
 */
export const START_INSET = 48;
/** The wide framing may shrink the drawing to this share of its cover scale. */
const WIDE_MIN_SHRINK = 0.5;
/** Scene px the drawing covers round the plate (stars, course): no edge shows inside. */
const DRAWING_EXTENT = { left: -420, top: -520 } as const;
/** The comp opens the wide plate here, hours. */
export const OPENING_TIME = SPACE_FLYBY.opening.t;
/** The flight ends here at the latest: past the third transmission, outbound. */
export const END_TIME = 2;
/** The still (reduced motion, short windows): past the third transmission. */
export const POSTER_TIME = 1.7;

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

// ---------------------------------------------------------------- the course

export type CoursePoint = {
  /** Plate px. */
  x: number;
  y: number;
  /** Direction of travel on the plate, degrees (0 = right, 90 = down). */
  heading: number;
  /** Speed, km/s. */
  v: number;
};

function sampleIndex(course: readonly SpaceCourseSample[], t: number): number {
  const first = course[0]?.[0] ?? 0;
  const step = SPACE_FLYBY.sampleStep;
  return clamp((t - first) / step, 0, course.length - 1);
}

function headingAt(course: readonly SpaceCourseSample[], index: number): number {
  const before = course[Math.max(index - 1, 0)];
  const after = course[Math.min(index + 1, course.length - 1)];
  if (!before || !after) {
    return 0;
  }
  return (Math.atan2(after[2] - before[2], after[1] - before[1]) * 180) / Math.PI;
}

/**
 * The ship at t hours: a linear interpolation of the equal-time samples (so a
 * steady scroll is a steady clock, and the ship runs faster near Saturn, as it
 * does). The heading is interpolated between samples, so the heading tick
 * turns smoothly round the planet.
 */
export function courseAt(
  course: readonly SpaceCourseSample[],
  t: number,
): CoursePoint {
  const position = sampleIndex(course, t);
  const index = Math.min(Math.floor(position), course.length - 2);
  const share = position - index;
  const a = course[index];
  const b = course[index + 1] ?? a;
  if (!a || !b) {
    return { x: 0, y: 0, heading: 0, v: 0 };
  }

  const headingA = headingAt(course, index);
  let headingB = headingAt(course, index + 1);
  // Take the short way round between the two headings.
  if (headingB - headingA > 180) {
    headingB -= 360;
  } else if (headingA - headingB > 180) {
    headingB += 360;
  }

  return {
    x: a[1] + (b[1] - a[1]) * share,
    y: a[2] + (b[2] - a[2]) * share,
    heading: headingA + (headingB - headingA) * share,
    v: a[3] + (b[3] - a[3]) * share,
  };
}

/**
 * How much of the segment from sample `index` to the next the ship has flown
 * at t: 0 ahead of it, 1 behind it.
 */
export function segmentShare(
  course: readonly SpaceCourseSample[],
  index: number,
  t: number,
): number {
  const a = course[index];
  const b = course[index + 1];
  if (!a || !b) {
    return 0;
  }
  return clamp((t - a[0]) / (b[0] - a[0]), 0, 1);
}

// ---------------------------------------------------------------- the strip

export type StripFrame = typeof STRIP_WIDE | typeof STRIP_COMPACT;

/** Where t falls on the velocity strip's time axis, as a share of its width. */
export function stripShare(t: number): number {
  return (t - STRIP_SPAN.start) / (STRIP_SPAN.end - STRIP_SPAN.start);
}

/** The height of a speed on the strip, px from the top of its plot. */
export function stripY(frame: StripFrame, v: number): number {
  return frame.base - ((frame.base - frame.top) * (v - frame.vlo)) / (frame.vhi - frame.vlo);
}

/**
 * The strip's labels and what they keep clear of, px in the plot, as
 * scene-space.css sets them. The marker's ring follows the trace in a 24px
 * box; a label keeps 4px from it wherever the ring passes during the flight,
 * and 6px from the transmission squares on the axis. Each line of a label
 * is 16px high; `text` is where its glyphs sit in it (11px type from 1px to
 * 15px; the phones' one-line label is 13px type on a 13px line, which its
 * glyphs fill).
 *
 * The burn's name (and, on the wide strip, its speed) ends 7px left of its
 * leader: the ship passes there before the burn, low on the trace, whereas
 * right of the leader the trace climbs into it. On the phones' strip the
 * name sits 3px into the plot, under the heading's line: as low as the ring
 * at the burn allows. Closest approach is named by its mark, the
 * axis and the plate; the wide strip sets its value on one line 9px right
 * of the leader, under the trace and over the squares: the ring passes
 * above it until the end of the flight.
 */
export const STRIP_MARKS = {
  ring: 12,
  ringGap: 4,
  squareSize: 7,
  squareGap: 6,
  line: 16,
  wide: {
    text: { top: 1, bottom: 15 },
    squareTop: 77,
    burn: { dx: -7, top: 12 },
    closest: { dx: 9, top: 56 },
  },
  compact: {
    text: { top: 0, bottom: 13 },
    squareTop: 42,
    burn: { dx: -7, top: 3 },
  },
} as const;

// ---------------------------------------------------------------- framing

export type SpaceFramingInput = {
  width: number;
  height: number;
  /** The hero copy over the plate, in box px. */
  copy: readonly Rect[];
};

function expand(rect: Rect, by: number): Rect {
  return {
    left: rect.left - by,
    top: rect.top - by,
    right: rect.right + by,
    bottom: rect.bottom + by,
  };
}

function polygonContains(points: readonly number[], x: number, y: number): boolean {
  let inside = false;
  const count = points.length / 2;
  for (let i = 0, j = count - 1; i < count; j = i, i += 1) {
    const xi = points[i * 2] ?? 0;
    const yi = points[i * 2 + 1] ?? 0;
    const xj = points[j * 2] ?? 0;
    const yj = points[j * 2 + 1] ?? 0;
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) {
      inside = !inside;
    }
  }
  return inside;
}

/** Does the closed polygon [x0, y0, x1, y1, ...] touch the rectangle? */
export function polygonHitsRect(points: readonly number[], rect: Rect): boolean {
  const count = points.length / 2;
  for (let i = 0; i < count; i += 1) {
    const j = (i + 1) % count;
    if (
      segmentHitsRect(
        points[i * 2] ?? 0,
        points[i * 2 + 1] ?? 0,
        points[j * 2] ?? 0,
        points[j * 2 + 1] ?? 0,
        rect,
      )
    ) {
      return true;
    }
  }
  return polygonContains(
    points,
    (rect.left + rect.right) / 2,
    (rect.top + rect.bottom) / 2,
  );
}

function toBoxPolygon(framing: PlateFraming, points: readonly number[]): number[] {
  return points.map((value, index) =>
    index % 2 === 0
      ? framing.offsetX + value * framing.scale
      : framing.offsetY + value * framing.scale,
  );
}

/** The rings' outer edge and the planet's limb, in box px. */
export function systemOutlines(framing: PlateFraming): number[][] {
  return [
    toBoxPolygon(framing, SYSTEM_OUTLINE.rings),
    toBoxPolygon(framing, SYSTEM_OUTLINE.planet),
  ];
}

function systemClearsCopy(framing: PlateFraming, copy: readonly Rect[]): boolean {
  const outlines = systemOutlines(framing);
  return copy.every((rect) => {
    const around = expand(rect, COPY_CLEARANCE);
    return outlines.every((outline) => !polygonHitsRect(outline, around));
  });
}

function wideFraming(input: SpaceFramingInput, scale: number): PlateFraming {
  return {
    mode: "wide",
    width: input.width,
    height: input.height,
    scale,
    offsetX: input.width - SPACE_PLATE_SIZE.width * scale,
    offsetY: input.height - SPACE_PLATE_SIZE.height * scale,
  };
}

/**
 * Wide boxes show the whole plate like the comp: anchored bottom-right, at
 * the scale that covers the box (1440 x 900 is the comp at 1:1); shrunk by 3%
 * steps until the planet and its rings clear the copy, never so far that an
 * edge of the drawing shows. Taller boxes look at Saturn and the flyby
 * (COMPACT_SUBJECT) in the room the copy leaves under it.
 */
export function computeSpaceFraming(input: SpaceFramingInput): PlateFraming {
  const { width, height, copy } = input;
  const safeWidth = Math.max(width, 1);
  const safeHeight = Math.max(height, 1);

  if (safeWidth / safeHeight >= WIDE_MIN_ASPECT) {
    const cover = Math.max(
      safeWidth / SPACE_PLATE_SIZE.width,
      safeHeight / SPACE_PLATE_SIZE.height,
    );
    const floor = Math.max(
      cover * WIDE_MIN_SHRINK,
      safeWidth / (SPACE_PLATE_SIZE.width - DRAWING_EXTENT.left),
      safeHeight / (SPACE_PLATE_SIZE.height - DRAWING_EXTENT.top),
    );
    let scale = cover;
    while (scale * 0.97 >= floor && !systemClearsCopy(wideFraming(input, scale), copy)) {
      scale *= 0.97;
    }
    return wideFraming(input, scale);
  }

  const copyBottom = copy.reduce((bottom, rect) => Math.max(bottom, rect.bottom), 0);
  const top = copyBottom + COPY_CLEARANCE;
  const room = Math.max(safeHeight - top - COPY_CLEARANCE / 2, 1);
  const subjectWidth = COMPACT_SUBJECT.right - COMPACT_SUBJECT.left;
  const widthScale = Math.min(safeWidth / subjectWidth, COMPACT_MAX_SCALE);
  const fullHeight = COMPACT_SUBJECT.bottom - COMPACT_SUBJECT.top;
  // A short room keeps the system and the course at the width's scale and
  // gives up the label room round them first.
  const subject =
    room / fullHeight >= widthScale
      ? { top: COMPACT_SUBJECT.top, bottom: COMPACT_SUBJECT.bottom }
      : COMPACT_CORE;
  const subjectHeight = subject.bottom - subject.top;
  const scale = Math.min(widthScale, room / subjectHeight);

  return {
    mode: "compact",
    width: safeWidth,
    height: safeHeight,
    scale,
    // Centred in the box across, and in the room under the copy down.
    offsetX: (safeWidth - (COMPACT_SUBJECT.left + COMPACT_SUBJECT.right) * scale) / 2,
    offsetY: top + (room - subjectHeight * scale) / 2 - subject.top * scale,
  };
}

// ---------------------------------------------------------------- the flight window

export type FlightWindow = {
  /** The ship's time at scroll 0 and at the end of the scroll, hours. */
  start: number;
  end: number;
  /** The still's time, inside the window. */
  poster: number;
};

/** Is the ship, at sample `index`, fully inside the plate and off the copy? */
function shipVisible(
  framing: PlateFraming,
  copy: readonly Rect[],
  sample: SpaceCourseSample,
): boolean {
  const [x, y] = toBox(framing, sample[1], sample[2]);
  if (
    x < SHIP_MARGIN ||
    y < SHIP_MARGIN ||
    x > framing.width - SHIP_MARGIN ||
    y > framing.height - SHIP_MARGIN
  ) {
    return false;
  }
  const ship: Rect = {
    left: x - SHIP_MARGIN,
    top: y - SHIP_MARGIN,
    right: x + SHIP_MARGIN,
    bottom: y + SHIP_MARGIN,
  };
  return !copy.some((rect) => rectsOverlap(rect, ship));
}

/**
 * The part of the flight the scroll shows in this framing: from the comp's
 * opening (T-6.9 h), or from where the ship is in the frame for good and
 * START_INSET clear of its left edge, to T+2 h, or to where it would leave
 * the frame. The ship's ring never leaves the plate and never passes under
 * the copy.
 */
export function computeFlightWindow(
  framing: PlateFraming,
  copy: readonly Rect[],
  course: readonly SpaceCourseSample[] = SPACE_COURSE,
): FlightWindow {
  const closest = Math.round(sampleIndex(course, 0));
  const visible = (index: number) => {
    const sample = course[index];
    return sample ? shipVisible(framing, copy, sample) : false;
  };

  if (!visible(closest)) {
    // A box too small to show the ship at closest approach: hold it there.
    return { start: 0, end: 0, poster: 0 };
  }

  let first = closest;
  while (first > 0 && visible(first - 1)) {
    first -= 1;
  }
  // At rest, clear of the left edge, where the course comes in.
  const settled = (index: number) => {
    const sample = course[index];
    return sample ? toBox(framing, sample[1], sample[2])[0] >= START_INSET : false;
  };
  while (first < closest && !settled(first)) {
    first += 1;
  }
  let last = closest;
  while (last < course.length - 1 && visible(last + 1)) {
    last += 1;
  }

  const entry = course[first]?.[0] ?? 0;
  const exit = course[last]?.[0] ?? 0;
  const start = Math.max(entry, OPENING_TIME);
  const end = Math.min(exit, END_TIME);
  return { start, end, poster: clamp(POSTER_TIME, start, end) };
}

// ---------------------------------------------------------------- copy gaps

/**
 * The parts of an ellipse (a moon's orbit, round the planet's centre, tilted
 * with the rings) that stay clear of the copy, as arcs of an SVG path in box
 * px. A gap opens where the orbit would pass behind the text.
 */
export function orbitPath(
  framing: PlateFraming,
  moon: (typeof MOONS)[number],
  copy: readonly Rect[],
): string {
  const { scale } = framing;
  const [cx, cy] = toBox(framing, SPACE_FLYBY.planet.x, SPACE_FLYBY.planet.y);
  const rx = moon.rx * scale;
  const ry = moon.ry * scale;
  const tilt = (-SPACE_FLYBY.planet.tiltDegrees * Math.PI) / 180;
  const cos = Math.cos(tilt);
  const sin = Math.sin(tilt);
  const at = (degrees: number): [number, number] => {
    const radians = (degrees * Math.PI) / 180;
    const x = rx * Math.cos(radians);
    const y = ry * Math.sin(radians);
    return [cx + x * cos - y * sin, cy + x * sin + y * cos];
  };
  const around = copy.map((rect) => expand(rect, COPY_CLEARANCE / 2));
  const clear = (degrees: number) => {
    const [x, y] = at(degrees);
    return !around.some(
      (rect) => x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom,
    );
  };

  const rotation = (-SPACE_FLYBY.planet.tiltDegrees).toFixed(1);
  const arc = (from: number, to: number) => {
    const [x0, y0] = at(from);
    const [x1, y1] = at(to);
    const large = to - from > 180 ? 1 : 0;
    return `M${x0.toFixed(1)} ${y0.toFixed(1)}A${rx.toFixed(1)} ${ry.toFixed(1)} ${rotation} ${large} 1 ${x1.toFixed(1)} ${y1.toFixed(1)}`;
  };

  const flags = Array.from({ length: 360 }, (_, degrees) => clear(degrees));
  if (flags.every(Boolean)) {
    return `${arc(0, 180)}${arc(180, 360).replace(/^M[^A]+/, "")}`;
  }
  if (!flags.some(Boolean)) {
    return "";
  }

  // Walk once round from a gap, collecting the clear runs.
  const startAt = flags.indexOf(false);
  let path = "";
  let runStart: number | null = null;
  for (let step = 1; step <= 360; step += 1) {
    const degrees = startAt + step;
    const isClear = flags[degrees % 360] ?? false;
    if (isClear && runStart === null) {
      runStart = degrees;
    } else if (!isClear && runStart !== null) {
      if (degrees - 1 > runStart) {
        path += arc(runStart, degrees - 1);
      }
      runStart = null;
    }
  }
  return path;
}

/** Stars of a class that stay clear of the copy, as one path of dots in scene px. */
export function starPath(
  framing: PlateFraming,
  points: readonly number[],
  copy: readonly Rect[],
  drift: number,
): string {
  const around = copy.map((rect) => expand(rect, drift + 6));
  let d = "";
  for (let index = 0; index + 1 < points.length; index += 2) {
    const x = points[index] ?? 0;
    const y = points[index + 1] ?? 0;
    const [bx, by] = toBox(framing, x, y);
    if (
      bx < -drift - 4 ||
      by < -drift - 4 ||
      bx > framing.width + drift + 4 ||
      by > framing.height + drift + 4 ||
      around.some(
        (rect) => bx >= rect.left && bx <= rect.right && by >= rect.top && by <= rect.bottom,
      )
    ) {
      continue;
    }
    d += `M${x} ${y}h0`;
  }
  return d;
}

/** The hour ticks inside the box, in box px, with the course's normal. */
export function visibleHourTicks(framing: PlateFraming) {
  return HOUR_TICKS.map(([t, x, y, nx, ny]) => {
    const [bx, by] = toBox(framing, x, y);
    return { t, x: bx, y: by, nx, ny };
  }).filter(
    (tick) =>
      tick.x > 4 && tick.x < framing.width - 4 && tick.y > 4 && tick.y < framing.height - 4,
  );
}

/** The course's segments in box px, as rectangles a label must not cover. */
export function courseObstacles(
  framing: PlateFraming,
  course: readonly SpaceCourseSample[] = SPACE_COURSE,
): Rect[] {
  const obstacles: Rect[] = [];
  for (let index = 0; index + 1 < course.length; index += 1) {
    const a = course[index];
    const b = course[index + 1];
    if (!a || !b) {
      continue;
    }
    const [x0, y0] = toBox(framing, a[1], a[2]);
    const [x1, y1] = toBox(framing, b[1], b[2]);
    if (
      Math.max(x0, x1) < 0 ||
      Math.min(x0, x1) > framing.width ||
      Math.max(y0, y1) < 0 ||
      Math.min(y0, y1) > framing.height
    ) {
      continue;
    }
    obstacles.push({
      left: Math.min(x0, x1) - 3,
      top: Math.min(y0, y1) - 3,
      right: Math.max(x0, x1) + 3,
      bottom: Math.max(y0, y1) + 3,
    });
  }
  return obstacles;
}

// ---------------------------------------------------------------- labels

export type LabelAlign = "start" | "end";

/** One way to place a label: its text anchor and, if any, its leader, in box px. */
export type LabelCandidate = {
  x: number;
  y: number;
  align: LabelAlign;
  /** A leader as [x0, y0, x1, y1, ...]: from the mark to the text. */
  leader?: readonly number[];
};

export type LabelRequest = {
  id: string;
  /** The mark the label names, box px: no label for a mark out of frame. */
  mark: readonly [number, number];
  width: number;
  /** How far the text reaches above and below its anchor. */
  ascent: number;
  descent: number;
  /**
   * How far the box the browser draws for it reaches (DRAWN_TEXT), if
   * further: what the ship's reading keeps its gap from.
   */
  drawn?: { ascent: number; descent: number };
  /** Extra room kept round the text (a label on a drifting plane). */
  pad?: number;
  candidates: readonly LabelCandidate[];
};

/** `box` places it; `drawn` is the box the browser draws for its text. */
export type PlacedLabel = LabelCandidate & { box: Rect; drawn: Rect };

export type LabelArea = {
  /** Where labels may go (and their marks must be). */
  bounds: Rect;
  /** Anything else a label may not cover. */
  blocked: (box: Rect) => boolean;
};

/**
 * Places labels in order: each takes its first candidate that stays inside
 * the bounds and clears what is blocked and the labels placed before it; a
 * label with no such candidate is not drawn.
 */
export function placeSpaceLabels(
  requests: readonly LabelRequest[],
  area: LabelArea,
): Map<string, PlacedLabel | null> {
  const placed = new Map<string, PlacedLabel | null>();
  const taken: Rect[] = [];
  const { bounds } = area;

  for (const request of requests) {
    let result: PlacedLabel | null = null;
    const [mx, my] = request.mark;
    const markInside =
      mx >= bounds.left && mx <= bounds.right && my >= bounds.top && my <= bounds.bottom;

    for (const candidate of markInside ? request.candidates : []) {
      const left = candidate.align === "start" ? candidate.x : candidate.x - request.width;
      const box: Rect = {
        left,
        right: left + request.width,
        top: candidate.y - request.ascent,
        bottom: candidate.y + request.descent,
      };
      const room = expand(box, request.pad ?? 0);
      if (
        room.left >= bounds.left &&
        room.right <= bounds.right &&
        room.top >= bounds.top &&
        room.bottom <= bounds.bottom &&
        !area.blocked(room) &&
        !taken.some((rect) => rectsOverlap(rect, room))
      ) {
        const drawn = request.drawn ?? request;
        result = {
          ...candidate,
          box,
          drawn: { ...box, top: candidate.y - drawn.ascent, bottom: candidate.y + drawn.descent },
        };
        break;
      }
    }

    if (result) {
      taken.push(result.box);
    }
    placed.set(request.id, result);
  }

  return placed;
}

// ---------------------------------------------------------------- layout

/** Label type in px: the stylesheet sets the same sizes (scene-space.css). */
export const LABEL_TYPE = {
  desktop: { name: 11, value: 12, lineGap: 16, frame: 11 },
  phone: { name: 13, value: 14, lineGap: 18, frame: 14 },
} as const;

export type LabelType = (typeof LABEL_TYPE)[keyof typeof LABEL_TYPE];

export type SpaceLabelTexts = {
  saturn: { name: string; value: string };
  closest: { name: string; value: string };
  burn: { name: string; value: string };
  /** Moon id -> name. */
  moons: Readonly<Record<string, string>>;
  cassini: string;
  sun: string;
  reference: { name: string; value: string };
  /** The ship's reading at t hours and v km/s: "T−6.9 h · 18.04 km/s". */
  ship: (t: number, v: number) => string;
  /** "T-8 h" for -8. */
  hour: (t: number) => string;
  /** "-8", "0 R", "+2" for the frame. */
  frame: (k: number) => string;
};

export type SpaceLayoutInput = {
  width: number;
  height: number;
  copy: readonly Rect[];
  phone: boolean;
  texts: SpaceLabelTexts;
  /** Largest drift of the star plane, px. */
  starDrift: number;
};

export type HourTick = { t: number; x: number; y: number; nx: number; ny: number };

export type SpaceLayout = {
  framing: PlateFraming;
  phone: boolean;
  window: FlightWindow;
  /** Star paths for this framing, in scene px, one per class. */
  stars: { size: number; bright: boolean; d: string }[];
  /** Moon orbits, box px, with gaps under the copy. */
  orbits: { id: string; d: string }[];
  /** Moons in frame, box px. */
  moons: { id: string; x: number; y: number }[];
  ticks: HourTick[];
  labels: Map<string, PlacedLabel | null>;
  /** Frame ticks (wide only): box x, and whether the number is drawn. */
  frame: { k: number; x: number; label: boolean }[];
  /** The course flown before the window opens, scene px. */
  flown: string;
  /** Sample indices of the segments the scroll lights, in order. */
  segments: number[];
  /** The ship's reading beside it (wide plates only). */
  shipTag: ShipTag;
};

export type ShipTagPlace = {
  id: string;
  dx: number;
  dy: number;
  align: "start" | "middle" | "end";
};

/**
 * Where the ship's reading may sit, px from the ship's point (its text
 * anchor). Over the course, its end past the ship, is the comp's place and
 * the first choice on the way in (the course ahead climbs, the course behind
 * falls away); higher over the ship where a label is in that place. Under
 * the course, past the ring and below the hour numbers, is the first choice
 * after closest approach (the outer side of the turn: Saturn is on the inner
 * one), and on the way in where a label takes the place over it; before the
 * ship where a label or the plate's edge is past it. It keeps `gap` px from
 * the labels (the hour numbers and the moons' names among them) and their
 * leaders, measured between the boxes the browser draws for the lines
 * (DRAWN_TEXT), and `pad` px from marks, the course, Saturn, the copy and
 * the edges of the plate, measured from its glyphs; it is hidden where no
 * place has that room. Under the course it sits low enough to pass under
 * an hour number without a break (52px), and the places over the course as
 * close to it as the ring allows, so that it still reads the ship for half
 * the flight on the smallest wide plate.
 */
export const SHIP_TAG = {
  places: [
    { id: "above", dx: 4, dy: -20, align: "end" },
    { id: "above-high", dx: -40, dy: -36, align: "start" },
    { id: "below", dx: 30, dy: 52, align: "start" },
    { id: "below-back", dx: -48, dy: 56, align: "start" },
  ],
  /** Which places come first on each leg (indices into places). */
  inbound: [0, 1, 2, 3],
  outbound: [2, 3, 0, 1],
  pad: 4,
  /**
   * From the plate's labels and their leaders, between the boxes the
   * browser draws: twice the space between a label's two lines as the
   * glyphs set it, so the reading never passes for a third line.
   */
  gap: 8,
  /** Fewest samples (0.1 h each) it stays in a place: no blinking. */
  run: 5,
} as const;

export type ShipTag = {
  /** Sample index of the first step: the window's start. */
  first: number;
  /**
   * One step per sample of the window: the place it shows in (an index into
   * SHIP_TAG.places), whether it shows, and its box there: its glyphs, and
   * the box the browser draws for the line (DRAWN_TEXT).
   */
  steps: { place: number; shown: boolean; box: Rect; drawn: Rect }[];
};

/**
 * Least room between a label and the copy, px: above or below it (12), and
 * beside it (32), so that a label never reads as part of the sentence or the
 * line next to it, nor crowds the nameplate.
 */
export const LABEL_GAP = 12;
export const LABEL_GAP_INLINE = 32;

/** The foot of the frame's numbers on the wide plate (y 22, SpaceScene.tsx). */
export const FRAME_LABEL_BOTTOM = 26;

/**
 * The box Chromium draws for a line of the plate's text, in em of its size:
 * the face's ascent and descent, the cell its 12px halo is painted round
 * (Geist Mono at 12px reaches 12px above the baseline and 4px below it,
 * Inter at 11px 11px and 3px). It is taller than the glyphs the boxes above
 * estimate (0.78em of a figure), so a gap measured on those comes out 2 to
 * 3px short on the page: the ship's reading keeps its gap from this one.
 */
export const DRAWN_TEXT = {
  name: { ascent: 1, descent: 0.3 },
  value: { ascent: 1, descent: 0.34 },
} as const;

function pairBox(type: LabelType, name: string, value: string) {
  return {
    width: Math.max(
      estimateWidth(name, type.name, "name"),
      estimateWidth(value, type.value, "value"),
    ),
    ascent: type.name * 0.8,
    descent: type.lineGap + type.value * 0.3,
    drawn: {
      ascent: type.name * DRAWN_TEXT.name.ascent,
      descent: type.lineGap + type.value * DRAWN_TEXT.value.descent,
    },
  };
}

function nameBox(type: LabelType, name: string) {
  return {
    width: estimateWidth(name, type.name, "name"),
    ascent: type.name * 0.8,
    descent: type.name * 0.3,
    drawn: {
      ascent: type.name * DRAWN_TEXT.name.ascent,
      descent: type.name * DRAWN_TEXT.name.descent,
    },
  };
}

function valueBox(size: number, value: string) {
  return {
    width: estimateWidth(value, size, "value"),
    ascent: size * 0.78,
    descent: size * 0.26,
    drawn: {
      ascent: size * DRAWN_TEXT.value.ascent,
      descent: size * DRAWN_TEXT.value.descent,
    },
  };
}

/** Names: capitals with tracking, about 0.79em a character; values: mono, 0.6em. */
function estimateWidth(text: string, size: number, kind: "name" | "value"): number {
  return text.length * (kind === "name" ? 0.79 : 0.6) * size;
}

/**
 * Everything the scene draws for one box: the framing, the flight window,
 * the stars and orbits clear of the copy, the marks in frame and where each
 * label goes. Runs on mount, on resize and when the fonts arrive; never
 * during scroll.
 */
export function computeSpaceLayout(input: SpaceLayoutInput): SpaceLayout {
  const { copy, phone, texts, starDrift } = input;
  const framing = computeSpaceFraming(input);
  const { width, height, scale } = framing;
  const at = (x: number, y: number) => toBox(framing, x, y);
  const type = phone ? LABEL_TYPE.phone : LABEL_TYPE.desktop;
  const wide = framing.mode === "wide";
  const window = computeFlightWindow(framing, copy);

  const stars = STARS.map((starClass) => ({
    size: starClass.size,
    bright: starClass.bright,
    d: starPath(framing, starClass.points, copy, starDrift),
  }));

  const orbits = MOONS.map((moon) => ({ id: moon.id, d: orbitPath(framing, moon, copy) }));

  const around = copy.map((rect) => ({
    left: rect.left - LABEL_GAP_INLINE,
    right: rect.right + LABEL_GAP_INLINE,
    top: rect.top - LABEL_GAP,
    bottom: rect.bottom + LABEL_GAP,
  }));
  const inBox = (x: number, y: number, margin: number) =>
    x >= margin && x <= width - margin && y >= margin && y <= height - margin;
  const underCopy = (x: number, y: number, margin: number) =>
    around.some(
      (rect) =>
        x >= rect.left - margin &&
        x <= rect.right + margin &&
        y >= rect.top - margin &&
        y <= rect.bottom + margin,
    );

  const moons = (wide || !phone ? MOONS : [])
    .map((moon) => {
      const [x, y] = at(moon.x, moon.y);
      return { id: moon.id, x, y };
    })
    .filter((moon) => inBox(moon.x, moon.y, 8) && !underCopy(moon.x, moon.y, 4));

  const ticks = visibleHourTicks(framing).filter((tick) => !underCopy(tick.x, tick.y, 8));

  // ---- obstacles
  const outlines = systemOutlines(framing);
  const course = courseObstacles(framing);
  const [caX, caY] = at(SPACE_FLYBY.closestApproach.x, SPACE_FLYBY.closestApproach.y);
  const [burnX, burnY] = at(SPACE_FLYBY.burn.x, SPACE_FLYBY.burn.y);
  const [refX, refY] = at(REFERENCE_STAR.x, REFERENCE_STAR.y);
  const marks: Rect[] = [
    { left: caX - 8, top: caY - 8, right: caX + 8, bottom: caY + 8 },
    { left: burnX - 11, top: burnY - 11, right: burnX + 11, bottom: burnY + 11 },
    ...moons.map((moon) => ({
      left: moon.x - 6,
      top: moon.y - 6,
      right: moon.x + 6,
      bottom: moon.y + 6,
    })),
  ];
  const blocked = (box: Rect) =>
    around.some((rect) => rectsOverlap(rect, box)) ||
    outlines.some((outline) => polygonHitsRect(outline, expand(box, 2))) ||
    course.some((rect) => rectsOverlap(rect, box)) ||
    marks.some((rect) => rectsOverlap(rect, box));

  // ---- requests, most needed first
  const requests: LabelRequest[] = [];

  const ca = pairBox(type, texts.closest.name, texts.closest.value);
  requests.push({
    id: "closest",
    mark: [caX, caY],
    ...ca,
    candidates: [
      { x: caX + 88, y: caY + 72, align: "end", leader: [caX + 5, caY + 5, caX + 30, caY + 56] },
      { x: caX - 88, y: caY + 72, align: "start", leader: [caX - 5, caY + 5, caX - 30, caY + 56] },
      // Closer, for a small framing.
      { x: caX + 56, y: caY + 46, align: "end", leader: [caX + 4, caY + 6, caX + 16, caY + 30] },
      { x: caX - 56, y: caY + 46, align: "start", leader: [caX - 4, caY + 6, caX - 16, caY + 30] },
      { x: caX + 40, y: caY + 4, align: "start", leader: [caX + 8, caY, caX + 34, caY] },
      { x: caX + 30, y: caY + 104, align: "end", leader: [caX + 2, caY + 7, caX + 16, caY + 88] },
    ],
  });

  const [cx, cy] = at(SPACE_FLYBY.planet.x, SPACE_FLYBY.planet.y);
  const rs = SPACE_FLYBY.planet.radius * scale;
  const rys = PLANET.ry * scale;
  const ringReach = 2.326 * rs;
  const saturn = pairBox(type, texts.saturn.name, texts.saturn.value);
  const upLeft: [number, number] = [cx - 0.616 * rs, cy - 0.788 * rys];
  const upRight: [number, number] = [cx + 0.616 * rs, cy - 0.788 * rys];
  const ringLeft: [number, number] = [cx - ringReach * 0.993, cy + ringReach * 0.122];
  requests.push({
    id: "saturn",
    mark: [cx, cy],
    ...saturn,
    candidates: [
      {
        x: upLeft[0] - 64,
        y: upLeft[1] - 42,
        align: "end",
        leader: [...upLeft, upLeft[0] - 46, upLeft[1] - 38, upLeft[0] - 58, upLeft[1] - 38],
      },
      // Closer, for a small framing.
      {
        x: upLeft[0] - 34,
        y: upLeft[1] - 30,
        align: "end",
        leader: [...upLeft, upLeft[0] - 20, upLeft[1] - 26, upLeft[0] - 28, upLeft[1] - 26],
      },
      {
        x: upLeft[0] - 24,
        y: upLeft[1] - 30,
        align: "end",
        leader: [...upLeft, upLeft[0] - 14, upLeft[1] - 26, upLeft[0] - 18, upLeft[1] - 26],
      },
      {
        x: upRight[0] + 64,
        y: upRight[1] - 42,
        align: "start",
        leader: [...upRight, upRight[0] + 46, upRight[1] - 38, upRight[0] + 58, upRight[1] - 38],
      },
      {
        x: ringLeft[0] - 14,
        y: ringLeft[1] - 6,
        align: "end",
      },
      {
        x: cx - saturn.width / 2,
        y: cy - rys - 18 - saturn.descent,
        align: "start",
      },
    ],
  });

  const burn = pairBox(type, texts.burn.name, texts.burn.value);
  requests.push({
    id: "burn",
    mark: [burnX, burnY],
    ...burn,
    candidates: [
      { x: burnX + 8, y: burnY - 56, align: "start", leader: [burnX, burnY - 12, burnX, burnY - 52] },
      { x: burnX - 8, y: burnY - 56, align: "end", leader: [burnX, burnY - 12, burnX, burnY - 52] },
      { x: burnX + 8, y: burnY - 86, align: "start", leader: [burnX, burnY - 12, burnX, burnY - 82] },
    ],
  });

  if (!phone) {
    const [dx, dy] = at(CASSINI_DIVISION.x, CASSINI_DIVISION.y);
    const cassini = valueBox(type.value, texts.cassini);
    requests.push({
      id: "cassini",
      mark: [dx, dy],
      ...cassini,
      candidates: [
        { x: dx + 50, y: dy - 58, align: "start", leader: [dx, dy, dx + 34, dy - 62, dx + 44, dy - 62] },
        { x: dx + 50, y: dy - 88, align: "start", leader: [dx, dy, dx + 34, dy - 92, dx + 44, dy - 92] },
      ],
    });
  }

  for (const moon of moons) {
    const name = texts.moons[moon.id] ?? moon.id;
    const box = nameBox(type, name);
    const below = { x: moon.x - box.width / 2, y: moon.y + 20, align: "start" as const };
    const above = { x: moon.x - box.width / 2, y: moon.y - 12, align: "start" as const };
    const right = { x: moon.x + 10, y: moon.y + 4, align: "start" as const };
    const left = { x: moon.x - 10, y: moon.y + 4, align: "end" as const };
    const order =
      moon.id === "mimas"
        ? [below, left, right, above]
        : moon.id === "enceladus"
          ? [right, below, above, left]
          : [above, left, right, below];
    requests.push({ id: `moon-${moon.id}`, mark: [moon.x, moon.y], ...box, candidates: order });
  }

  if (wide) {
    const reference = pairBox(type, texts.reference.name, texts.reference.value);
    requests.push({
      id: "reference",
      mark: [refX, refY],
      ...reference,
      pad: starDrift,
      candidates: [
        { x: refX + 20, y: refY - 3, align: "start" },
        { x: refX - 20, y: refY - 3, align: "end" },
      ],
    });

    // The Sun's direction is the same anywhere on the plate: the arrow sits
    // at the left edge, at the height the comp gives it.
    const [, sunY] = at(0, 477);
    const tip = Math.max(at(64, 0)[0], 24);
    const sun = nameBox(type, texts.sun);
    requests.push({
      id: "sun",
      mark: [tip, sunY],
      ...sun,
      candidates: [{ x: tip + 64, y: sunY + 4, align: "start" }],
    });
  }

  for (const tick of ticks) {
    if (tick.t % 2 !== 0 || tick.t === 0) {
      continue;
    }
    const label = texts.hour(tick.t);
    const box = valueBox(type.value, label);
    const x = tick.x + tick.nx * 24;
    const y = tick.y + tick.ny * 24 + box.ascent / 2 - 1;
    requests.push({
      id: `hour-${tick.t}`,
      mark: [tick.x, tick.y],
      ...box,
      candidates: [{ x: x - box.width / 2, y, align: "start" }],
    });
  }

  // On the wide plate, labels keep below the frame's numbers along the top.
  const bounds: Rect = {
    left: 8,
    top: wide ? FRAME_LABEL_BOTTOM + 8 : 8,
    right: width - 8,
    bottom: height - 8,
  };
  const labels = placeSpaceLabels(
    requests.filter(
      (request) => !underCopy(request.mark[0], request.mark[1], 0),
    ),
    { bounds, blocked },
  );

  const shipTag = wide
    ? shipTagSteps({ framing, window, texts, type, bounds, blocked, labels })
    : { first: 0, steps: [] };

  // The frame's numbers along the top edge: every second radius, clear of
  // the copy.
  const frame = wide
    ? FRAME_TICKS.map(([k, x]) => {
        const [bx] = at(x, 0);
        const text = texts.frame(k);
        const half = estimateWidth(text, type.frame, "value") / 2;
        const labelBox: Rect = {
          left: bx - half,
          right: bx + half,
          top: FRAME_LABEL_BOTTOM - 14,
          bottom: FRAME_LABEL_BOTTOM,
        };
        return {
          k,
          x: bx,
          label:
            Number.isInteger(k) &&
            k % 2 === 0 &&
            labelBox.left > 4 &&
            labelBox.right < width - 4 &&
            !around.some((rect) => rectsOverlap(rect, labelBox)),
        };
      }).filter((tick) => tick.x > 2 && tick.x < width - 2)
    : [];

  // The course flown before the window opens, and the segments the scroll lights.
  const first = Math.round(sampleIndexOf(window.start));
  const last = Math.round(sampleIndexOf(window.end));
  const flown = SPACE_COURSE.slice(0, first + 1)
    .map(([, x, y], index) => `${index === 0 ? "M" : "L"}${x} ${y}`)
    .join("");
  const segments: number[] = [];
  for (let index = first; index < last; index += 1) {
    segments.push(index);
  }

  return {
    framing,
    phone,
    window,
    stars,
    orbits,
    moons,
    ticks,
    labels,
    frame,
    flown,
    segments,
    shipTag,
  };
}

function sampleIndexOf(t: number): number {
  return sampleIndex(SPACE_COURSE, t);
}

/**
 * The ship's reading at each sample of the window. It stays in its place
 * while that place has room over the whole step (half a step before and
 * after, so it never runs into a label between two samples) and the leg is
 * the same; otherwise it moves to the first place of the leg's order that
 * has room for at least SHIP_TAG.run steps, so it never blinks; where none
 * has, it is hidden.
 */
function shipTagSteps({
  framing,
  window,
  texts,
  type,
  bounds,
  blocked,
  labels,
}: {
  framing: PlateFraming;
  window: FlightWindow;
  texts: SpaceLabelTexts;
  type: LabelType;
  bounds: Rect;
  blocked: (box: Rect) => boolean;
  labels: Map<string, PlacedLabel | null>;
}): ShipTag {
  const placed = Array.from(labels.values()).filter(
    (label): label is PlacedLabel => label !== null,
  );
  const leaders = placed.flatMap((label) => {
    const points = label.leader ?? [];
    const segments: number[][] = [];
    for (let index = 0; index + 3 < points.length; index += 2) {
      segments.push(points.slice(index, index + 4));
    }
    return segments;
  });
  const box = (t: number, place: ShipTagPlace) => {
    const point = courseAt(SPACE_COURSE, t);
    const [x, y] = toBox(framing, point.x, point.y);
    const width = estimateWidth(texts.ship(t, point.v), type.value, "value");
    const share = place.align === "start" ? 0 : place.align === "middle" ? 0.5 : 1;
    const left = x + place.dx - width * share;
    const baseline = y + place.dy;
    return {
      glyphs: {
        left,
        right: left + width,
        top: baseline - type.value * 0.78,
        bottom: baseline + type.value * 0.26,
      },
      drawn: {
        left,
        right: left + width,
        top: baseline - type.value * DRAWN_TEXT.value.ascent,
        bottom: baseline + type.value * DRAWN_TEXT.value.descent,
      },
    };
  };
  const clear = (t: number, place: ShipTagPlace) => {
    const { glyphs, drawn } = box(t, place);
    const room = expand(glyphs, SHIP_TAG.pad);
    // Between two lines of text, the boxes the browser draws.
    const apart = expand(drawn, SHIP_TAG.gap);
    return (
      room.left >= bounds.left &&
      room.right <= bounds.right &&
      room.top >= bounds.top &&
      room.bottom <= bounds.bottom &&
      !blocked(room) &&
      !placed.some((label) => rectsOverlap(label.drawn, apart)) &&
      !leaders.some(([x0 = 0, y0 = 0, x1 = 0, y1 = 0]) => segmentHitsRect(x0, y0, x1, y1, apart))
    );
  };
  const half = SPACE_FLYBY.sampleStep / 2;

  const first = Math.round(sampleIndexOf(window.start));
  const last = Math.round(sampleIndexOf(window.end));
  const times: number[] = [];
  for (let index = first; index <= last; index += 1) {
    times.push(SPACE_COURSE[index]?.[0] ?? 0);
  }
  const free = SHIP_TAG.places.map((place) =>
    times.map((t) => clear(t - half, place) && clear(t, place) && clear(t + half, place)),
  );
  // How many steps in a row each place has room for, from each step on.
  const room = free.map((row) => {
    const ahead = row.map(() => 0);
    for (let index = row.length - 1; index >= 0; index -= 1) {
      ahead[index] = row[index] ? (ahead[index + 1] ?? 0) + 1 : 0;
    }
    return ahead;
  });

  const steps: ShipTag["steps"] = [];
  let current: number | null = null;
  // How many steps it has shown in its place.
  let held = 0;
  times.forEach((t, index) => {
    const outbound = t > 1e-9;
    const leg: readonly number[] = outbound ? SHIP_TAG.outbound : SHIP_TAG.inbound;
    const legChanged = index > 0 && outbound && (times[index - 1] ?? 0) <= 1e-9;
    const stays = current !== null && free[current]?.[index] === true;
    // After closest approach it moves to the outbound side if that has room
    // (once it has stayed its run where it is); if not, it stays while it can.
    if (!stays || (legChanged && held >= SHIP_TAG.run)) {
      const next =
        leg.find((place) => (room[place]?.[index] ?? 0) >= SHIP_TAG.run) ??
        (stays ? current : null);
      held = next !== null && next === current ? held : 0;
      current = next;
    }
    held += current === null ? 0 : 1;
    const place = current ?? leg[0] ?? 0;
    const at: ShipTagPlace = SHIP_TAG.places[place] ?? SHIP_TAG.places[0];
    const { glyphs, drawn } = box(t, at);
    steps.push({ place, shown: current !== null, box: glyphs, drawn });
  });

  return { first, steps };
}

/** Two layouts that draw the same thing (the scene keeps the old one). */
export function sameSpaceLayout(a: SpaceLayout, b: SpaceLayout): boolean {
  const fa = a.framing;
  const fb = b.framing;
  if (
    fa.mode !== fb.mode ||
    a.phone !== b.phone ||
    Math.abs(fa.width - fb.width) > 0.5 ||
    Math.abs(fa.height - fb.height) > 0.5 ||
    Math.abs(fa.scale - fb.scale) > 1e-4 ||
    Math.abs(fa.offsetX - fb.offsetX) > 0.5 ||
    Math.abs(fa.offsetY - fb.offsetY) > 0.5 ||
    a.window.start !== b.window.start ||
    a.window.end !== b.window.end ||
    a.stars.some((stars, index) => stars.d !== b.stars[index]?.d) ||
    a.orbits.some((orbit, index) => orbit.d !== b.orbits[index]?.d) ||
    a.shipTag.first !== b.shipTag.first ||
    a.shipTag.steps.length !== b.shipTag.steps.length ||
    a.shipTag.steps.some(
      (step, index) =>
        step.shown !== b.shipTag.steps[index]?.shown ||
        step.place !== b.shipTag.steps[index]?.place,
    )
  ) {
    return false;
  }
  for (const [id, placed] of a.labels) {
    const other = b.labels.get(id) ?? null;
    if ((placed === null) !== (other === null)) {
      return false;
    }
    if (placed && other && (placed.x !== other.x || placed.y !== other.y)) {
      return false;
    }
  }
  return true;
}
