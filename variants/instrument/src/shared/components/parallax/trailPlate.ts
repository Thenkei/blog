/**
 * The Trail plate's arithmetic, free of the DOM: where the drawing sits in its
 * box (framing), where the runner starts, where a label fits, where the runner
 * stands for a distance. The scene measures its box once per resize and calls
 * these; nothing here runs during scroll except the interpolations.
 *
 * Scene coordinates are those of the comp: a 1440 x 726 plate, scene (x, y)
 * drawn at box (offsetX + x * scale, offsetY + y * scale).
 */

import type { TrailProfileSample, TrailRouteVertex } from "./mountainRoute";

export type Rect = {
  left: number;
  top: number;
  right: number;
  bottom: number;
};

export type PlateFramingMode = "wide" | "compact";

export type PlateFraming = {
  mode: PlateFramingMode;
  width: number;
  height: number;
  /** Box px per scene px. */
  scale: number;
  /** Box position of scene (0, 0). */
  offsetX: number;
  offsetY: number;
};

export type FramingInput = {
  width: number;
  height: number;
  /** The hero copy over the plate, in box px (title, tagline, sentence). */
  copy: readonly Rect[];
  /** Topmost lines of the drawing, [x0, y0, x1, y1, ...] in scene px. */
  toplines: readonly (readonly number[])[];
  /** Leftmost scene x the drawing covers. */
  extentLeft: number;
};

export const PLATE_WIDTH = 1440;
export const PLATE_HEIGHT = 726;

/** Below this box aspect ratio the plate looks at the climb (compact). */
export const WIDE_MIN_ASPECT = 1.15;

/** The part of the scene the compact framing keeps: the climb and the pass. */
export const COMPACT_SUBJECT = { left: 806, top: 90, bottom: 560 } as const;
/** The compact framing does not enlarge the drawing past this. */
const COMPACT_MAX_SCALE = 1.25;
/** Space kept between the hero copy and the topmost lines, in px. */
export const COPY_CLEARANCE = 8;
/** The wide framing may shrink the drawing to this share of its fit. */
const WIDE_MIN_SHRINK = 0.6;

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

export function toBox(
  framing: PlateFraming,
  x: number,
  y: number,
): [number, number] {
  return [
    framing.offsetX + x * framing.scale,
    framing.offsetY + y * framing.scale,
  ];
}

/** The viewBox that draws scene px into the box with this framing. */
export function viewBoxOf(framing: PlateFraming): string {
  const { scale, offsetX, offsetY, width, height } = framing;
  return [-offsetX / scale, -offsetY / scale, width / scale, height / scale]
    .map((value) => Number(value.toFixed(3)))
    .join(" ");
}

function expand(rect: Rect, by: number): Rect {
  return {
    left: rect.left - by,
    top: rect.top - by,
    right: rect.right + by,
    bottom: rect.bottom + by,
  };
}

/** Does the segment (x0, y0)-(x1, y1) cross the rectangle? (Liang-Barsky) */
export function segmentHitsRect(
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  rect: Rect,
): boolean {
  const dx = x1 - x0;
  const dy = y1 - y0;
  let t0 = 0;
  let t1 = 1;
  const edges: [number, number][] = [
    [-dx, x0 - rect.left],
    [dx, rect.right - x0],
    [-dy, y0 - rect.top],
    [dy, rect.bottom - y0],
  ];

  for (const [p, q] of edges) {
    if (p === 0) {
      if (q < 0) {
        return false;
      }
      continue;
    }

    const t = q / p;
    if (p < 0) {
      if (t > t1) {
        return false;
      }
      t0 = Math.max(t0, t);
    } else {
      if (t < t0) {
        return false;
      }
      t1 = Math.min(t1, t);
    }
  }

  return t0 <= t1;
}

export function rectsOverlap(a: Rect, b: Rect): boolean {
  return (
    a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom
  );
}

/** Distance from the point (x, y) to the rectangle: 0 inside it. */
export function pointRectDistance(x: number, y: number, rect: Rect): number {
  return Math.hypot(
    Math.max(rect.left - x, 0, x - rect.right),
    Math.max(rect.top - y, 0, y - rect.bottom),
  );
}

/** Distance from the point (x, y) to the segment (x0, y0)-(x1, y1). */
function pointSegmentDistance(
  x: number,
  y: number,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
): number {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const lengthSquared = dx * dx + dy * dy;
  const t =
    lengthSquared > 0
      ? clamp(((x - x0) * dx + (y - y0) * dy) / lengthSquared, 0, 1)
      : 0;
  return Math.hypot(x - (x0 + t * dx), y - (y0 + t * dy));
}

/**
 * Shortest distance between the segment (x0, y0)-(x1, y1) and the rectangle:
 * 0 when they meet; otherwise it is reached at an end of the segment or at a
 * corner of the rectangle.
 */
export function segmentRectDistance(
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  rect: Rect,
): number {
  if (segmentHitsRect(x0, y0, x1, y1, rect)) {
    return 0;
  }
  return Math.min(
    pointRectDistance(x0, y0, rect),
    pointRectDistance(x1, y1, rect),
    pointSegmentDistance(rect.left, rect.top, x0, y0, x1, y1),
    pointSegmentDistance(rect.right, rect.top, x0, y0, x1, y1),
    pointSegmentDistance(rect.left, rect.bottom, x0, y0, x1, y1),
    pointSegmentDistance(rect.right, rect.bottom, x0, y0, x1, y1),
  );
}

function toplinesHitCopy(
  scale: number,
  offsetX: number,
  offsetY: number,
  input: FramingInput,
): boolean {
  const zones = input.copy.map((rect) => expand(rect, COPY_CLEARANCE));
  if (zones.length === 0) {
    return false;
  }

  for (const line of input.toplines) {
    for (let index = 0; index + 3 < line.length; index += 2) {
      const x0 = offsetX + (line[index] ?? 0) * scale;
      const y0 = offsetY + (line[index + 1] ?? 0) * scale;
      const x1 = offsetX + (line[index + 2] ?? 0) * scale;
      const y1 = offsetY + (line[index + 3] ?? 0) * scale;
      if (zones.some((zone) => segmentHitsRect(x0, y0, x1, y1, zone))) {
        return true;
      }
    }
  }

  return false;
}

/**
 * Wide boxes show the whole plate, anchored bottom-right like the comp, and
 * shrink it until its topmost lines clear the hero copy. Tall boxes look at
 * the climb under the copy.
 */
export function computePlateFraming(input: FramingInput): PlateFraming {
  const width = Math.max(1, input.width);
  const height = Math.max(1, input.height);
  // Never frame wider than the drawing: its left edge stays out of the box.
  const coverScale = width / (PLATE_WIDTH - input.extentLeft);

  if (width / height >= WIDE_MIN_ASPECT) {
    const fit = Math.min(width / PLATE_WIDTH, height / PLATE_HEIGHT);
    const floor = Math.max(coverScale, fit * WIDE_MIN_SHRINK);
    let scale = Math.max(fit, coverScale);

    while (
      scale > floor &&
      toplinesHitCopy(
        scale,
        width - PLATE_WIDTH * scale,
        height - PLATE_HEIGHT * scale,
        input,
      )
    ) {
      scale = Math.max(floor, scale * 0.97);
    }

    return {
      mode: "wide",
      width,
      height,
      scale,
      offsetX: width - PLATE_WIDTH * scale,
      offsetY: height - PLATE_HEIGHT * scale,
    };
  }

  const copyBottom = input.copy.reduce(
    (bottom, rect) => Math.max(bottom, rect.bottom),
    0,
  );
  const freeTop = Math.min(copyBottom + COPY_CLEARANCE, height * 0.6);
  const subjectWidth = PLATE_WIDTH - COMPACT_SUBJECT.left;
  const subjectHeight = COMPACT_SUBJECT.bottom - COMPACT_SUBJECT.top;
  const scale = Math.max(
    coverScale,
    Math.min(
      width / subjectWidth,
      (height - freeTop) / subjectHeight,
      COMPACT_MAX_SCALE,
    ),
  );

  return {
    mode: "compact",
    width,
    height,
    scale,
    offsetX: width - PLATE_WIDTH * scale,
    // The subject starts under the copy, and the ground always reaches the
    // bottom of the box.
    offsetY: Math.max(
      freeTop - COMPACT_SUBJECT.top * scale,
      height - PLATE_HEIGHT * scale,
    ),
  };
}

// ---------------------------------------------------------------- route

export type RoutePoint = { x: number; y: number };

/** Index of the vertex that starts the segment holding `km`. */
function segmentIndexAt(
  vertices: readonly TrailRouteVertex[],
  km: number,
): number {
  let low = 0;
  let high = vertices.length - 1;
  while (high - low > 1) {
    const middle = (low + high) >> 1;
    if ((vertices[middle]?.[2] ?? 0) <= km) {
      low = middle;
    } else {
      high = middle;
    }
  }
  return low;
}

/** The point of the route at `km`, in scene px (linear between vertices). */
export function routePointAt(
  vertices: readonly TrailRouteVertex[],
  km: number,
): RoutePoint {
  const first = vertices[0];
  const last = vertices[vertices.length - 1];
  if (!first || !last) {
    return { x: 0, y: 0 };
  }
  if (km <= first[2]) {
    return { x: first[0], y: first[1] };
  }
  if (km >= last[2]) {
    return { x: last[0], y: last[1] };
  }

  const index = segmentIndexAt(vertices, km);
  const from = vertices[index] ?? first;
  const to = vertices[index + 1] ?? last;
  const span = to[2] - from[2];
  const t = span > 0 ? (km - from[2]) / span : 0;
  return {
    x: from[0] + (to[0] - from[0]) * t,
    y: from[1] + (to[1] - from[1]) * t,
  };
}

/** Share of segment `index` (from vertex index to index + 1) behind `km`. */
export function segmentReveal(
  vertices: readonly TrailRouteVertex[],
  index: number,
  km: number,
): number {
  const from = vertices[index];
  const to = vertices[index + 1];
  if (!from || !to) {
    return 0;
  }
  const span = to[2] - from[2];
  if (span <= 0) {
    return km >= to[2] ? 1 : 0;
  }
  return clamp((km - from[2]) / span, 0, 1);
}

/** Altitude at `km` from the profile samples (linear interpolation). */
export function altitudeAt(
  profile: readonly TrailProfileSample[],
  km: number,
): number {
  const first = profile[0];
  const last = profile[profile.length - 1];
  if (!first || !last) {
    return 0;
  }
  if (km <= first[0]) {
    return first[1];
  }
  if (km >= last[0]) {
    return last[1];
  }

  let low = 0;
  let high = profile.length - 1;
  while (high - low > 1) {
    const middle = (low + high) >> 1;
    if ((profile[middle]?.[0] ?? 0) <= km) {
      low = middle;
    } else {
      high = middle;
    }
  }
  const from = profile[low] ?? first;
  const to = profile[high] ?? last;
  const span = to[0] - from[0];
  return span > 0 ? from[1] + ((to[1] - from[1]) * (km - from[0])) / span : from[1];
}

export type EntrySample = { x: number; y: number; length: number };

/**
 * Where the runner starts: the first sample after which the route never
 * leaves the visible area again. With the whole route in view this is the
 * trailhead; when the frame cuts the start, the run begins where the trail
 * enters the picture for good. Samples are in box px; `length` is any
 * distance along the route (km here).
 */
export function computeTrailEntry(
  samples: readonly EntrySample[],
  visible: Rect,
): number {
  let entry: number | null = null;

  for (let index = samples.length - 1; index >= 0; index -= 1) {
    const sample = samples[index];
    if (!sample) {
      continue;
    }
    const inside =
      sample.x >= visible.left &&
      sample.x <= visible.right &&
      sample.y >= visible.top &&
      sample.y <= visible.bottom;
    if (!inside) {
      break;
    }
    entry = sample.length;
  }

  return entry ?? 0;
}

// ---------------------------------------------------------------- labels

export type LabelPlacement = {
  /** Offset of the text anchor from the mark, in px. */
  dx: number;
  dy: number;
  align: "start" | "end";
};

export type LabelRequest = {
  id: string;
  /** Mark position in box px (before any plane shift). */
  x: number;
  y: number;
  /** Text box around the anchor: width, and how far it reaches above and below. */
  width: number;
  ascent: number;
  descent: number;
  placements: readonly LabelPlacement[];
};

export type PlacedLabel = LabelPlacement & { x: number; y: number; box: Rect };

/** A line a label keeps clear of, such as the stretch the runner covers. */
export type LabelPath = {
  /** Its vertices, in box px, in the labels' plane. */
  points: readonly (readonly [number, number])[];
  /** No label comes closer than this to any of its segments, in px. */
  clearance: number;
};

export type LabelArea = {
  /** The visible box: a mark outside it gets no label. */
  frame: Rect;
  /** Where labels may go, in box px. */
  bounds: Rect;
  /** Where they may not (the hero copy). */
  avoid: readonly Rect[];
  /** Lines they keep clear of (the runner's way). */
  paths?: readonly LabelPath[];
  /** How far labels keep from one another (their halos), in px. */
  gap?: number;
  /** The label's plane moves down by up to this many px while scrolling. */
  drift: number;
};

/** Whether the path comes closer to the box than its clearance. */
export function pathComesWithin(path: LabelPath, box: Rect): boolean {
  for (let index = 0; index + 1 < path.points.length; index += 1) {
    const from = path.points[index];
    const to = path.points[index + 1];
    if (
      from &&
      to &&
      segmentRectDistance(from[0], from[1], to[0], to[1], box) < path.clearance
    ) {
      return true;
    }
  }
  return false;
}

/** The text box a placement gives the label, in box px. */
export function placementBox(
  request: Pick<LabelRequest, "x" | "y" | "width" | "ascent" | "descent">,
  placement: LabelPlacement,
): Rect {
  const x = request.x + placement.dx;
  const left = placement.align === "start" ? x : x - request.width;
  const y = request.y + placement.dy;
  return {
    left,
    right: left + request.width,
    top: y - request.ascent,
    bottom: y + request.descent,
  };
}

/**
 * Places labels in order: each takes its first placement that stays inside
 * the box for the whole scroll and clears the copy, the paths and the labels
 * placed before it; a label with no such placement is not drawn.
 */
export function placeLabels(
  requests: readonly LabelRequest[],
  area: LabelArea,
): Map<string, PlacedLabel | null> {
  const placed = new Map<string, PlacedLabel | null>();
  const taken: Rect[] = [];

  for (const request of requests) {
    let result: PlacedLabel | null = null;
    // A label names a mark the reader can see: none for a mark out of frame.
    const markInside =
      request.x >= area.frame.left &&
      request.x <= area.frame.right &&
      request.y >= area.frame.top &&
      request.y + area.drift <= area.frame.bottom;

    for (const placement of markInside ? request.placements : []) {
      const box = placementBox(request, placement);
      const fits =
        box.left >= area.bounds.left &&
        box.right <= area.bounds.right &&
        box.top >= area.bounds.top &&
        box.bottom + area.drift <= area.bounds.bottom;
      if (
        fits &&
        !area.avoid.some((rect) => rectsOverlap(rect, box)) &&
        !(area.paths ?? []).some((path) => pathComesWithin(path, box)) &&
        !taken.some((rect) => rectsOverlap(expand(rect, area.gap ?? 0), box))
      ) {
        result = {
          ...placement,
          x: request.x + placement.dx,
          y: request.y + placement.dy,
          box,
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

/**
 * Width of a label line, on the safe side. Names are capitals in the label
 * face: about 0.7em per character, 0.79em with the 0.09em tracking. Values
 * are in the mono face, exactly 0.6em per character.
 */
export function estimateTextWidth(
  text: string,
  fontSize: number,
  kind: "name" | "value",
): number {
  const perCharacter = kind === "name" ? 0.79 : 0.6;
  return text.length * perCharacter * fontSize;
}
