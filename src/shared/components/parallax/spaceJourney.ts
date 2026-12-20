import {
  SPACE_CLOCK,
  SPACE_COURSE_STRIDE,
  SPACE_COURSE_TABLE,
  SPACE_FIXES,
  SPACE_PERIAPSIS,
  SPACE_PLANET,
  SPACE_SHEET,
  type SpaceFlownPiece,
} from "./spaceCourse";

/**
 * The flight across Chart II, as plain functions of the scroll: where the
 * ship is, what the camera frames, what the clock reads and what has lit up.
 * No DOM here: `useRocketCamera` writes the result as transforms and
 * opacities, and the reading device can reuse the course helpers.
 *
 * Units: chart units for positions (the sheet is 1360 by 780, drawn over a
 * bleed of 80), CSS pixels for the plate's window, hours for the flight's
 * clock (T+00:00 where the plotted course starts; one equal-time tick of the
 * chart is one hour).
 */

/** Everything drawn: the sheet and its bleed. */
export const CHART_EXTENT = {
  x: -SPACE_SHEET.bleed,
  y: -SPACE_SHEET.bleed,
  width: SPACE_SHEET.width + 2 * SPACE_SHEET.bleed,
  height: SPACE_SHEET.height + 2 * SPACE_SHEET.bleed,
} as const;

export type PlateSize = { readonly width: number; readonly height: number };

/** Centre and visible width of the camera, in chart units. */
export type CameraFrame = { readonly x: number; readonly y: number; readonly span: number };

/** A box in the plate window's pixels. */
export type WindowBox = { readonly x0: number; readonly y0: number; readonly x1: number; readonly y1: number };

export type ShipPose = {
  readonly x: number;
  readonly y: number;
  /** Heading along the course, degrees (0 points right, positive turns down). */
  readonly angle: number;
  readonly hours: number;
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

// ---------------------------------------------------------------- the course
const ROWS = SPACE_COURSE_TABLE.length / SPACE_COURSE_STRIDE;

function column(row: number, field: 0 | 1 | 2 | 3): number {
  return at(SPACE_COURSE_TABLE, row * SPACE_COURSE_STRIDE + field);
}

/** The ship on its course at `hours` (clamped to the plotted course). */
export function shipAt(hours: number): ShipPose {
  const h = clamp(hours, SPACE_CLOCK.first, SPACE_CLOCK.last);
  let lo = 0;
  let hi = ROWS - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (column(mid, 2) <= h) {
      lo = mid;
    } else {
      hi = mid;
    }
  }
  const h0 = column(lo, 2);
  const h1 = column(hi, 2);
  const t = h1 > h0 ? clamp((h - h0) / (h1 - h0), 0, 1) : 0;
  return {
    x: lerp(column(lo, 0), column(hi, 0), t),
    y: lerp(column(lo, 1), column(hi, 1), t),
    angle: lerp(column(lo, 3), column(hi, 3), t),
    hours: h,
  };
}

/** Distance from the planet's centre, in planet radii. */
export function radiiFromPlanet(point: { x: number; y: number }): number {
  return Math.hypot(point.x - SPACE_PLANET.x, point.y - SPACE_PLANET.y) / SPACE_PLANET.r;
}

/** "T+08:10": the flight's clock, in hours and minutes since the start of the plotted course. */
export function formatFlightClock(hours: number): string {
  const minutes = Math.max(0, Math.round(hours * 60));
  const h = Math.floor(minutes / 60);
  return `T+${String(h).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
}

/** The ship's readout: clock and distance from the planet ("T+00:00 · 6.5 R"). */
export function formatShipReadout(hours: number, locale: string): string {
  const radii = new Intl.NumberFormat(locale, {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  }).format(radiiFromPlanet(shipAt(hours)));
  return `${formatFlightClock(hours)} \u00b7 ${radii}\u00a0R`;
}

// ---------------------------------------------------------------- what lights up
/** How lit a piece of the flown line is when the ship's clock reads `hours`. */
export function pieceOpacity(piece: SpaceFlownPiece, hours: number): number {
  return clamp((hours - piece.from) / (piece.to - piece.from), 0, 1);
}

/** How lit each fix is (1, 2, 3): it fills as the ship reaches it. */
export function fixesLit(hours: number): number[] {
  return SPACE_FIXES.map((fix) => smoothstep(fix.hours - 0.2, fix.hours, hours));
}

/**
 * How far the ship has arrived at periapsis, 0 to 1, when it comes to rest
 * at `end` (arrivalHours): the mark fills over the last 0.35 hours.
 */
export function arrivalAt(hours: number, end: number = SPACE_PERIAPSIS.hours): number {
  return smoothstep(end - 0.35, end, hours);
}

/**
 * The ship's drawing about its origin, in the window's pixels (scene-space.css
 * draws it at 1.25px a unit: 19 units behind, 23 ahead, 13 to each side).
 */
export const SHIP_BOX = { behind: 23.75, ahead: 28.75, side: 16.25 } as const;
/** The periapsis mark's outer radius (its ring, r 4.2, and half its stroke), chart units. */
const PERIAPSIS_MARK_R = 4.8;
/** Room (px) the ship keeps from the periapsis mark when it comes to rest. */
const PERIAPSIS_CLEAR = 4;

/**
 * Room (px) between the ship's drawing at `ship` and the periapsis mark, on
 * a plate drawn at `scale` px per chart unit; negative where they overlap.
 */
export function periapsisClearance(ship: ShipPose, scale: number): number {
  const dx = (SPACE_PERIAPSIS.x - ship.x) * scale;
  const dy = (SPACE_PERIAPSIS.y - ship.y) * scale;
  const heading = (ship.angle * Math.PI) / 180;
  const along = dx * Math.cos(heading) + dy * Math.sin(heading);
  const across = dy * Math.cos(heading) - dx * Math.sin(heading);
  const outAlong = Math.max(0, along - SHIP_BOX.ahead, -SHIP_BOX.behind - along);
  const outAcross = Math.max(0, Math.abs(across) - SHIP_BOX.side);
  return Math.hypot(outAlong, outAcross) - PERIAPSIS_MARK_R * scale;
}

let lastArrival: { scale: number; hours: number } = { scale: Number.NaN, hours: SPACE_PERIAPSIS.hours };

/**
 * When the ship comes to rest (hours) on a plate drawn at `scale` px per
 * chart unit, or at least that: the last whole minute before periapsis at
 * which its drawing (drawn at reading size whatever the zoom) keeps clear of
 * the mark. The ship stops at the mark, the mark still in sight ahead of it,
 * as on the comp's phone plate.
 */
export function arrivalHours(scale: number): number {
  if (scale === lastArrival.scale) {
    return lastArrival.hours;
  }
  let hours = SPACE_PERIAPSIS.hours;
  for (let minutes = 0; minutes <= 60; minutes += 1) {
    hours = SPACE_PERIAPSIS.hours - minutes / 60;
    if (periapsisClearance(shipAt(hours), scale) >= PERIAPSIS_CLEAR) {
      break;
    }
  }
  lastArrival = { scale, hours };
  return hours;
}

/**
 * How much of the ship's readout shows (0 to 1), from how far the ship has
 * arrived: all of it through the flight, then it hands over to the periapsis
 * mark, whose figure it repeats. Hung behind the ship at periapsis, it would
 * lie on the planet's limb and over the periapsis line once the camera pulls
 * back; the plate at rest at the end, and the poster, show the mark clear.
 */
export function readoutShown(arrival: number): number {
  return 1 - clamp(arrival, 0, 1);
}

// ---------------------------------------------------------------- the camera
/** Pixels per chart unit when `frame` fills a window of `size`. */
export function frameScale(frame: CameraFrame, size: PlateSize): number {
  return size.width / frame.span;
}

/** Keeps a frame on the drawn chart. */
export function clampFrame(frame: CameraFrame, size: PlateSize): CameraFrame {
  const aspect = size.width / Math.max(size.height, 1);
  const span = Math.min(frame.span, CHART_EXTENT.width, CHART_EXTENT.height * aspect);
  const halfW = span / 2;
  const halfH = span / aspect / 2;
  return {
    x: clamp(frame.x, CHART_EXTENT.x + halfW, CHART_EXTENT.x + CHART_EXTENT.width - halfW),
    y: clamp(frame.y, CHART_EXTENT.y + halfH, CHART_EXTENT.y + CHART_EXTENT.height - halfH),
    span,
  };
}

/** Where a chart point appears in the window (CSS pixels). */
export function projectToWindow(
  point: { x: number; y: number },
  frame: CameraFrame,
  size: PlateSize,
): { x: number; y: number } {
  const scale = frameScale(frame, size);
  return {
    x: size.width / 2 + (point.x - frame.x) * scale,
    y: size.height / 2 + (point.y - frame.y) * scale,
  };
}

export type CameraTransform = { readonly x: number; readonly y: number; readonly scale: number };

/**
 * The transform of the camera layer (laid out at `layoutScale` pixels per
 * unit, its top-left corner on the extent's) that shows `frame`.
 */
export function cameraTransform(frame: CameraFrame, size: PlateSize, layoutScale: number): CameraTransform {
  const scale = frameScale(frame, size);
  return {
    x: size.width / 2 - scale * (frame.x - CHART_EXTENT.x),
    y: size.height / 2 - scale * (frame.y - CHART_EXTENT.y),
    scale: scale / layoutScale,
  };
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

// ---------------------------------------------------------------- the plate at rest (wide)
/**
 * The readout hangs on a leader from the ship: up and ahead (right), up and
 * behind (left), or down and ahead. In px, as scene-space.css sets them: the
 * leader runs 24px across and 26px up or down from 9px off the ship's
 * centre, and the readout's rule ends there, 35px above or below it.
 */
export const READOUT_REACH = 24;
export const READOUT_RISE = 35;
/**
 * The ship in the window's pixels (it is drawn at reading size whatever the
 * zoom), with its readout above it: the box they need around the ship.
 */
export const SHIP_ROOM = { behind: 30, ahead: 30, above: 62, below: 24 } as const;
/** Room kept between what the plate shows and the window's edges, and around what lies over it (px). */
const EDGE = 12;
const COVER_GAP = 10;
/** The periapsis readout and the fixes' readouts, in chart units (as SpaceCourseLayer sets them). */
export const PERIAPSIS_LABEL = { dx: 16, dy: 22, width: 136 } as const;
export const FIX_LABEL = { dy: 25, halfWidth: 25 } as const;

/** A box in chart units: x0, y0, x1, y1. */
export type ChartBox = readonly [number, number, number, number];

/** What the plate must show when the ship stands at `startHours`, in chart units. */
function keptBoxes(startHours: number): ChartBox[] {
  const boxes: ChartBox[] = [];
  const [px0, py0, px1, py1] = SPACE_PLANET.box;
  boxes.push([px0 - 4, py0 - 4, px1 + 4, py1 + 4]);
  const pp = SPACE_PERIAPSIS;
  boxes.push([pp.x - 6, pp.y - 6, pp.x + PERIAPSIS_LABEL.dx + PERIAPSIS_LABEL.width, pp.y + PERIAPSIS_LABEL.dy + 4]);
  for (const fix of SPACE_FIXES) {
    boxes.push([fix.x - 11, fix.y - 11, fix.x + 11, fix.y + 11]);
    boxes.push([fix.x - FIX_LABEL.halfWidth, fix.y + FIX_LABEL.dy - 10, fix.x + FIX_LABEL.halfWidth, fix.y + FIX_LABEL.dy + 4]);
  }
  for (let h = startHours; h < SPACE_PERIAPSIS.hours; h += 0.25) {
    const p = shipAt(h);
    boxes.push([p.x - 4, p.y - 4, p.x + 4, p.y + 4]);
  }
  return boxes;
}

/** The ship and its readout at rest, in window pixels relative to the ship. */
function shipRoom(readoutWidth: number): WindowBox {
  return {
    x0: -SHIP_ROOM.behind,
    y0: -SHIP_ROOM.above,
    x1: Math.max(SHIP_ROOM.ahead, readoutWidth - 16),
    y1: SHIP_ROOM.below,
  };
}

export type RestPlan = {
  /** The frame at rest, and at the end of the flight. */
  readonly frame: CameraFrame;
  /** Where the ship stands at rest (hours): 0, or later on a plate too narrow for the whole course. */
  readonly startHours: number;
};

/**
 * Ship positions the plan may start from, earliest first (hours): always
 * before the first fix, so the flight passes all three.
 */
const START_CHOICES = Array.from({ length: 9 }, (_, i) => i * 0.25);

/**
 * What each start keeps in view, worked out once: the ship, the boxes as
 * flat coordinates (x0, y0, x1, y1 per box) and their bounding box.
 */
type KeptStart = {
  readonly startHours: number;
  readonly ship: ShipPose;
  readonly boxes: Float64Array;
  readonly bounds: ChartBox;
};

const KEPT_STARTS: readonly KeptStart[] = START_CHOICES.map((startHours) => {
  const boxes = keptBoxes(startHours);
  const flat = new Float64Array(boxes.length * 4);
  let [bx0, by0, bx1, by1] = [Infinity, Infinity, -Infinity, -Infinity];
  boxes.forEach(([x0, y0, x1, y1], index) => {
    flat.set([x0, y0, x1, y1], index * 4);
    bx0 = Math.min(bx0, x0);
    by0 = Math.min(by0, y0);
    bx1 = Math.max(bx1, x1);
    by1 = Math.max(by1, y1);
  });
  return { startHours, ship: shipAt(startHours), boxes: flat, bounds: [bx0, by0, bx1, by1] };
});

export type RestOptions = {
  /** What lies over the plate's window (px), the one to give way last first. */
  readonly covers?: readonly WindowBox[];
  /** Size of the ship's readout (px). */
  readonly readout?: { readonly width: number; readonly height: number };
  /** The chart's lettering and the course's marks (chart units), which the readout should not cover. */
  readonly lettering?: readonly ChartBox[];
};

/** Room kept between the readout and the lettering at rest (px). */
const LETTER_GAP = 4;

/**
 * Plans already worked out, by plate and options. The plate is measured
 * again on every resize, on the fonts' and the chart's arrival and on each
 * theme change; an unchanged plate is not planned twice.
 */
const restPlans = new Map<string, RestPlan>();
const REST_PLANS_KEPT = 16;

/** How many frames `planRest` has tried (tests bound the search with it). */
export const restPlanning = { candidates: 0 };

/** Forgets the plans worked out so far and zeroes the count of frames tried. */
export function resetRestPlanning(): void {
  restPlans.clear();
  restPlanning.candidates = 0;
}

/**
 * Composes a wide plate at rest. The camera shows the sheet as large as it
 * can (filling the window, down to showing the bleed) with the planet, the
 * periapsis, the fixes, the course still to fly and the ship with its
 * readout all in the window and clear of what lies over it (the legend, the
 * title block), the readout clear of the lettering too. The ship starts
 * later on the course if the window is too narrow for all of it. Among the
 * frames that fit, the sheet stays centred and its top edge (the hour
 * figures) stays in view when it can.
 *
 * A search over scales, starts and positions, nearest to the preferred
 * frame first. It allocates nothing per frame tried: the kept boxes of each
 * start are worked out once, a cover that misses their bounding box is
 * passed at once, and the boxes are tested row by row (the boxes a cover
 * meets across a row of frames do not depend on the frame's position along
 * it). The same plan comes back for the same plate without a search.
 */
export function planRest(size: PlateSize, options: RestOptions = {}): RestPlan {
  const { covers = [], readout = { width: 150, height: 22 }, lettering = [] } = options;
  const key = JSON.stringify([size.width, size.height, covers, readout, lettering]);
  const known = restPlans.get(key);
  if (known) {
    return known;
  }
  const plan = searchRest(size, covers, readout, lettering);
  if (restPlans.size >= REST_PLANS_KEPT) {
    const oldest = restPlans.keys().next();
    if (!oldest.done) {
      restPlans.delete(oldest.value);
    }
  }
  restPlans.set(key, plan);
  return plan;
}

function searchRest(
  size: PlateSize,
  covers: readonly WindowBox[],
  readout: { readonly width: number; readonly height: number },
  lettering: readonly ChartBox[],
): RestPlan {
  const { width: w, height: h } = size;
  const sheetW = SPACE_SHEET.width;
  const sheetH = SPACE_SHEET.height;
  const fill = Math.max(w / sheetW, h / sheetH);
  const least = Math.max(w / CHART_EXTENT.width, h / CHART_EXTENT.height);
  const room = shipRoom(readout.width);
  const steps = 24;

  // The readout hangs ahead of the ship at rest; at a scale `s` its box, in
  // chart units, depends only on where the ship stands.
  const legible = (ship: { x: number; y: number }, s: number): boolean => {
    const x0 = ship.x + READOUT_REACH / s;
    const y1 = ship.y - READOUT_RISE / s;
    const chip: ChartBox = [x0, y1 - readout.height / s, x0 + readout.width / s, y1];
    const gap = LETTER_GAP / s;
    return lettering.every(
      ([bx0, by0, bx1, by1]) => !(chip[0] < bx1 + gap && chip[2] > bx0 - gap && chip[1] < by1 + gap && chip[3] > by0 - gap),
    );
  };

  // Each cover's edges pushed out by the gap, once: the tests below compare
  // a box in window pixels, (chart - corner) * scale, with these.
  const coverTotal = covers.length;
  const left = Float64Array.from(covers, (cover) => cover.x0 - COVER_GAP);
  const right = Float64Array.from(covers, (cover) => cover.x1 + COVER_GAP);
  const top = Float64Array.from(covers, (cover) => cover.y0 - COVER_GAP);
  const bottom = Float64Array.from(covers, (cover) => cover.y1 + COVER_GAP);
  // Per row of frames and per cover: is the ship's box level with the cover,
  // and which kept boxes are (their offsets in `boxes`)?
  const boxSlots = Math.max(...KEPT_STARTS.map((kept) => kept.boxes.length / 4));
  const shipLevel = new Uint8Array(coverTotal);
  const hits = new Int32Array(coverTotal * boxSlots);
  const hitCount = new Int32Array(coverTotal);
  const lastHit = new Int32Array(coverTotal);

  // A frame clear of the covers, in the order of preference, or null.
  const search = (step: number, kept: KeptStart, coverCount: number): RestPlan | null => {
    const s = fill - ((fill - least) * step) / steps;
    const viewW = w / s;
    const viewH = h / s;
    const { ship, boxes, bounds } = kept;
    const kx0 = Math.min(ship.x + room.x0 / s, bounds[0]);
    const ky0 = Math.min(ship.y + room.y0 / s, bounds[1]);
    const kx1 = Math.max(ship.x + room.x1 / s, bounds[2]);
    const ky1 = Math.max(ship.y + room.y1 / s, bounds[3]);
    const margin = EDGE / s;
    const xLo = Math.max(CHART_EXTENT.x, kx1 + margin - viewW);
    const xHi = Math.min(CHART_EXTENT.x + CHART_EXTENT.width - viewW, kx0 - margin);
    const yLo = Math.max(CHART_EXTENT.y, ky1 + margin - viewH);
    const yHi = Math.min(CHART_EXTENT.y + CHART_EXTENT.height - viewH, ky0 - margin);
    if (xLo > xHi || yLo > yHi) {
      return null;
    }
    // Preferred: the sheet centred across, its top edge at the window's top.
    const xPreferred = clamp((sheetW - viewW) / 2, xLo, xHi);
    const yPreferred = clamp(viewH >= sheetH ? (sheetH - viewH) / 2 : 0, yLo, yHi);
    const xs = candidates(xLo, xHi, xPreferred, 12);
    const ys = candidates(yLo, yHi, yPreferred, 24);
    for (const y0 of ys) {
      const shipY = (ship.y - y0) * s;
      const shipTop = shipY + room.y0;
      const shipBottom = shipY + room.y1;
      for (let c = 0; c < coverCount; c += 1) {
        const coverTop = top[c]!;
        const coverBottom = bottom[c]!;
        shipLevel[c] = shipTop < coverBottom && shipBottom > coverTop ? 1 : 0;
        let count = 0;
        // A cover the kept boxes' bounds pass above or below meets none of them.
        if ((bounds[1] - y0) * s < coverBottom && (bounds[3] - y0) * s > coverTop) {
          for (let i = 0; i < boxes.length; i += 4) {
            if ((boxes[i + 1]! - y0) * s < coverBottom && (boxes[i + 3]! - y0) * s > coverTop) {
              hits[c * boxSlots + count] = i;
              count += 1;
            }
          }
        }
        hitCount[c] = count;
        lastHit[c] = 0;
      }
      for (const x0 of xs) {
        restPlanning.candidates += 1;
        const shipX = (ship.x - x0) * s;
        const shipLeft = shipX + room.x0;
        const shipRight = shipX + room.x1;
        let clear = true;
        for (let c = 0; c < coverCount && clear; c += 1) {
          const coverLeft = left[c]!;
          const coverRight = right[c]!;
          if (shipLevel[c] === 1 && shipLeft < coverRight && shipRight > coverLeft) {
            clear = false;
            break;
          }
          const count = hitCount[c]!;
          // The box that stopped the last frame of the row is tried first:
          // the next frame, a step along, is usually stopped by it too.
          for (let k = 0; k < count; k += 1) {
            const slot = (lastHit[c]! + k) % count;
            const i = hits[c * boxSlots + slot]!;
            if ((boxes[i]! - x0) * s < coverRight && (boxes[i + 2]! - x0) * s > coverLeft) {
              lastHit[c] = slot;
              clear = false;
              break;
            }
          }
        }
        if (clear) {
          return {
            frame: { x: x0 + viewW / 2, y: y0 + viewH / 2, span: viewW },
            startHours: kept.startHours,
          };
        }
      }
    }
    return null;
  };

  // `lettered` is false on the pass that lets the lettering under the
  // readout go: it then only tries what the pass before it skipped for the
  // lettering, the rest having been tried with the same covers already.
  const tryPlan = (coverCount: number, lettered: boolean): RestPlan | null => {
    for (let step = 0; step <= steps; step += 1) {
      const s = fill - ((fill - least) * step) / steps;
      for (const kept of KEPT_STARTS) {
        if (legible(kept.ship, s) !== lettered) {
          continue;
        }
        const plan = search(step, kept, coverCount);
        if (plan) {
          return plan;
        }
      }
    }
    return null;
  };

  // Each pass in turn, in the order of preference: past every scale and
  // start, the lettering under the readout gives way first, then what lies
  // over the plate: the title block (it leaves with the page), then the
  // legend. A pass that lets the lettering go comes after the one that kept
  // it with the same covers; its frames are tried in the same order.
  const passes: (readonly [number, boolean])[] = [];
  for (const coverCount of [...new Set([coverTotal, Math.min(coverTotal, 1), 0])]) {
    passes.push([coverCount, true], [coverCount, false]);
  }
  let plan: RestPlan | null = null;
  for (const [coverCount, lettered] of passes) {
    plan = tryPlan(coverCount, lettered);
    if (plan) {
      break;
    }
  }
  if (plan) {
    return plan;
  }
  return {
    frame: clampFrame({ x: sheetW / 2, y: sheetH / 2, span: w / fill }, size),
    startHours: 0,
  };
}

// ---------------------------------------------------------------- names under the title block (wide)
/**
 * The chart's names that the title block cuts at rest, partly under it and
 * partly out ("Pleia" beside the block). A cartographer keeps names off a
 * cartouche's edge: the plate hides those while the block stands over the
 * chart, and shows them when it goes (`useRocketCamera`). `names` in chart
 * units; `block` in window pixels, at progress 0, its double rule included.
 */
export function namesCutAtRest(
  names: readonly ChartBox[],
  block: WindowBox,
  frame: CameraFrame,
  size: PlateSize,
): boolean[] {
  return names.map(([x0, y0, x1, y1]) => {
    const a = projectToWindow({ x: x0, y: y0 }, frame, size);
    const b = projectToWindow({ x: x1, y: y1 }, frame, size);
    const overlaps = a.x < block.x1 && b.x > block.x0 && a.y < block.y1 && b.y > block.y0;
    const under = a.x >= block.x0 && b.x <= block.x1 && a.y >= block.y0 && b.y <= block.y1;
    return overlaps && !under;
  });
}

/** Values from lo to hi, nearest to `preferred` first. */
function candidates(lo: number, hi: number, preferred: number, count: number): number[] {
  if (hi - lo < 1e-6) {
    return [lo];
  }
  const values = Array.from({ length: count + 1 }, (_, i) => lo + ((hi - lo) * i) / count);
  values.push(preferred);
  return values.sort((a, b) => Math.abs(a - preferred) - Math.abs(b - preferred));
}

// ---------------------------------------------------------------- following the ship
/** Closest view on a wide plate, relative to the plate at rest. */
export const FOLLOW_ZOOM = 1.45;
/** Where the ship rides in the window while the camera follows it (fractions of its size). */
const FOLLOW_AT = { x: 0.42, y: 0.52 } as const;
/**
 * Lead room towards the planet. While the ship flies the low course, far
 * from the planet, the frame reaches at least to the planet's centre
 * (`reach`, chart units right of it), so the planet shows as its limb with
 * the rings' arcs over the ship's way, never as a corner of rings cut by the
 * neatline. The ship rides no further back than `shipFrom` of the window,
 * and the camera eases from this hold into following over `blend` of it.
 */
const PLANET_LEAD = { reach: 0, shipFrom: 0.14, blend: 0.12 } as const;

/** The larger of a and b, rounded over a width k: a camera that starts moving does so gently. */
function smoothMax(a: number, b: number, k: number): number {
  const d = a - b;
  if (Math.abs(d) >= k) {
    return Math.max(a, b);
  }
  return (a + b) / 2 + (d * d) / (4 * k) + k / 4;
}

function followFrame(hours: number, size: PlateSize, rest: CameraFrame): CameraFrame {
  const span = rest.span / FOLLOW_ZOOM;
  const aspect = size.width / Math.max(size.height, 1);
  const ship = shipAt(hours);
  const towardPlanet = Math.min(
    SPACE_PLANET.x + PLANET_LEAD.reach - span / 2,
    ship.x + span * (0.5 - PLANET_LEAD.shipFrom),
  );
  return clampFrame(
    {
      x: smoothMax(ship.x + span * (0.5 - FOLLOW_AT.x), towardPlanet, span * PLANET_LEAD.blend),
      y: ship.y + (span / aspect) * (0.5 - FOLLOW_AT.y),
      span,
    },
    size,
  );
}

// ---------------------------------------------------------------- compact plates
/**
 * A compact plate (a phone, a tablet upright, a phone on its side) shows the
 * right-hand part of the sheet, close, as the comp's phone plate does: the
 * planet in the middle, and the ship crossing the last fix to periapsis.
 */
export const COMPACT_START = SPACE_FIXES[2].hours - 0.6;
/** The chart units a compact plate shows across, as the comp's phone plate (366px for 444 units). */
const COMPACT_SPAN = 444;
/** Largest scale of a compact plate (a tablet shows more of the sheet rather than larger). */
const COMPACT_SCALE_MAX = 1.25;
/** Room kept on a compact plate (px): behind the ship, beyond periapsis. */
const COMPACT_ROOM = { behind: 56, beyond: 30 } as const;
/**
 * Height of the sheet a compact plate keeps in view: from the planet's top
 * to below the last fix's readout and the ship's first position (the ship
 * is about 30 units tall at a phone's scale; a compact plate shows no
 * readout for it).
 */
const COMPACT_DEPTH = {
  top: SPACE_PLANET.box[1] - 14,
  bottom: Math.max(SPACE_FIXES[2].y + FIX_LABEL.dy + 14, shipAt(COMPACT_START).y + 40),
} as const;
/** On a short compact plate (a phone on its side): from the planet's equator to the last fix's readout. */
const COMPACT_SHORT = { top: SPACE_PLANET.y - 30, bottom: SPACE_FIXES[2].y + FIX_LABEL.dy + 14 } as const;

export function compactScale(size: PlateSize): number {
  const byWidth = size.width / COMPACT_SPAN;
  const fullDepth = COMPACT_DEPTH.bottom - COMPACT_DEPTH.top;
  const byHeight = size.height / fullDepth;
  const scale = Math.min(byWidth, COMPACT_SCALE_MAX);
  if (byHeight >= scale * 0.92) {
    return Math.min(scale, byHeight);
  }
  // A short window: the planet's upper half gives way before the scale does.
  return Math.min(scale, size.height / (COMPACT_SHORT.bottom - COMPACT_SHORT.top));
}

/**
 * The frame of a compact plate: the planet centred across, unless the ship
 * (with room behind it) or periapsis would leave the window; then it moves
 * just enough, the ship first.
 */
export function compactFrame(hours: number, size: PlateSize): CameraFrame {
  const scale = compactScale(size);
  const span = size.width / scale;
  const viewH = size.height / scale;
  const ship = shipAt(hours);
  const keepShip = ship.x - COMPACT_ROOM.behind / scale + span / 2;
  const keepPeriapsis = SPACE_PERIAPSIS.x + COMPACT_ROOM.beyond / scale - span / 2;
  const x = Math.min(keepShip, Math.max(keepPeriapsis, SPACE_PLANET.x));
  const fullDepth = COMPACT_DEPTH.bottom - COMPACT_DEPTH.top;
  const top =
    viewH >= fullDepth
      ? COMPACT_DEPTH.top - (viewH - fullDepth) / 2
      : Math.min(COMPACT_DEPTH.bottom, Math.max(COMPACT_SHORT.bottom, COMPACT_SHORT.top + viewH)) - viewH;
  return clampFrame({ x, y: top + viewH / 2, span }, size);
}

// ---------------------------------------------------------------- the ship's readout
/** Room the readout keeps from the window's edges (px). */
const READOUT_EDGE = 8;
/** Band of room (px) over which the readout cross-fades from one place to the next: short, so a still rarely catches two. */
const READOUT_SWITCH = 16;
/** Length of the readout's rule (px) that stays beyond the leader when the readout slides. */
const READOUT_HOLD = 16;

export type ReadoutPlace = "ahead" | "behind" | "below";
export type ReadoutWeights = { readonly ahead: number; readonly behind: number; readonly below: number };
export type ReadoutSize = { readonly width: number; readonly height: number };

/** How far (px) a readout hung ahead may slide back along its rule (readoutSlide). */
function slack(box: ReadoutSize): number {
  return Math.max(0, box.width - READOUT_HOLD);
}

/**
 * Room (px) the readout at `place` leaves to the window's edges; negative
 * where it would stick out. A readout hung ahead counts the room it gains by
 * sliding back toward the ship; one hung behind does not (sliding forward it
 * would cover the course ahead).
 */
export function readoutRoom(
  place: ReadoutPlace,
  ship: { x: number; y: number },
  size: PlateSize,
  box: ReadoutSize,
): number {
  const across = READOUT_REACH + box.width + READOUT_EDGE;
  const down = READOUT_RISE + box.height + READOUT_EDGE;
  switch (place) {
    case "ahead":
      return Math.min(size.width - (ship.x + across) + slack(box), ship.y - down);
    case "behind":
      return Math.min(ship.x - across, ship.y - down);
    case "below":
      return Math.min(size.width - (ship.x + across) + slack(box), size.height - (ship.y + down));
  }
}

/**
 * How far (px) the readout at `place` slides along its rule, toward the ship,
 * to stay inside the window (near its right edge, on a narrow plate):
 * negative to the left. The leader still meets the rule, at least
 * READOUT_HOLD px from its far end. 0 where it fits.
 */
export function readoutSlide(
  place: ReadoutPlace,
  ship: { x: number; y: number },
  size: PlateSize,
  box: ReadoutSize,
): number {
  if (place === "behind") {
    const left = ship.x - READOUT_REACH - box.width;
    return clamp(READOUT_EDGE - left, 0, slack(box));
  }
  const right = ship.x + READOUT_REACH + box.width;
  const back = clamp(right - (size.width - READOUT_EDGE), 0, slack(box));
  return back > 0 ? -back : 0;
}

/** The readout's box (window px) at `place`, slid along its rule by `slide`. */
export function readoutBox(
  place: ReadoutPlace,
  ship: { x: number; y: number },
  box: ReadoutSize,
  slide = 0,
): WindowBox {
  const x0 = (place === "behind" ? ship.x - READOUT_REACH - box.width : ship.x + READOUT_REACH) + slide;
  const y0 = place === "below" ? ship.y + READOUT_RISE : ship.y - READOUT_RISE - box.height;
  return { x0, y0, x1: x0 + box.width, y1: y0 + box.height };
}

/**
 * Takes the places in order: each shows as far as the window has room for
 * it, out of what the places before it left; the last takes the rest.
 */
function weightsInOrder(
  order: readonly ReadoutPlace[],
  ship: { x: number; y: number },
  size: PlateSize,
  box: ReadoutSize,
): ReadoutWeights {
  const weights = { ahead: 0, behind: 0, below: 0 };
  let left = 1;
  order.forEach((place, index) => {
    const fits = index === order.length - 1 ? 1 : smoothstep(0, READOUT_SWITCH, readoutRoom(place, ship, size, box));
    const weight = left * fits;
    weights[place] += weight;
    left -= weight;
  });
  return weights;
}

/**
 * The readout's places, best first: ahead of the ship (the comp's label)
 * until the course climbs to periapsis, then behind it, clear of the climb.
 * While the camera follows the ship the readout keeps its place on the
 * screen, and the chart passes under it.
 */
const EARLY_ORDER: readonly ReadoutPlace[] = ["ahead", "behind", "below"];
const LATE_ORDER: readonly ReadoutPlace[] = ["behind", "ahead", "below"];

/**
 * How much each of the readout's three places shows (they cross-fade, and
 * add up to 1), for the ship at `ship` (window px): the place the journey
 * prefers (`state.readoutSide`, 0 ahead to 1 behind) where the window has
 * room for it, else the next. A compact plate shows no readout (as in the
 * comp's phone plate).
 */
export function readoutPlacement(
  readoutSide: number,
  ship: { x: number; y: number },
  size: PlateSize,
  box: ReadoutSize,
): ReadoutWeights {
  const early = weightsInOrder(EARLY_ORDER, ship, size, box);
  const late = weightsInOrder(LATE_ORDER, ship, size, box);
  const t = clamp(readoutSide, 0, 1);
  return {
    ahead: lerp(early.ahead, late.ahead, t),
    behind: lerp(early.behind, late.behind, t),
    below: lerp(early.below, late.below, t),
  };
}

// ---------------------------------------------------------------- the journey
/**
 * Scroll timeline of a wide plate (fractions of the shell's travel): the
 * camera closes in on the ship, follows it to periapsis and pulls back to
 * the plate at rest until the stage lets go, so no scroll is dead.
 */
const WIDE = {
  zoomIn: [0.02, 0.2],
  fly: [0.05, 0.86],
  zoomOut: [0.8, 1],
  cue: [0, 0.04],
} as const;
/** A compact plate: the ship reaches periapsis just before the stage lets go, so the arrival is seen. */
const COMPACT = { fly: [0, 0.97] } as const;

export type SpaceJourneyState = {
  readonly progress: number;
  readonly ship: ShipPose;
  readonly frame: CameraFrame;
  /** Opacity of the scroll cue. */
  readonly cue: number;
  /** How lit each fix is (1, 2, 3). */
  readonly fixes: readonly number[];
  /** How far the ship has arrived at periapsis, 0 to 1. */
  readonly arrival: number;
  /**
   * Where a wide plate would have the readout, 0 ahead of the ship to 1
   * behind it (past the last fix the course climbs ahead); readoutPlacement
   * adds the window's edges.
   */
  readonly readoutSide: number;
};

/**
 * When a wide plate's readout moves from ahead of the ship to behind it
 * (hours): towards the last fix the course climbs to the right, into the
 * readout's place, and the fix's ring would pass under it. Short, so the
 * two places are seen together over a few pixels of scroll only.
 */
const READOUT_TURN = { from: SPACE_FIXES[2].hours - 1.3, to: SPACE_FIXES[2].hours - 1.0 } as const;

function sceneState(progress: number, hours: number, frame: CameraFrame, cue: number, end: number): SpaceJourneyState {
  return {
    progress,
    ship: shipAt(hours),
    frame,
    cue,
    fixes: fixesLit(hours),
    arrival: arrivalAt(hours, end),
    readoutSide: smoothstep(READOUT_TURN.from, READOUT_TURN.to, hours),
  };
}

/**
 * When the flight ends on this plate (hours), and the hours the
 * reduced-motion poster shows: the ship at the periapsis mark, short of it
 * (arrivalHours), at the plate's smallest scale (the wide plate at rest, the
 * compact plate before its frame is kept on the chart).
 */
export function flightEnd(size: PlateSize, compact: boolean, rest: RestPlan): number {
  return arrivalHours(compact ? compactScale(size) : frameScale(clampFrame(rest.frame, size), size));
}

/**
 * The state of the plate at scroll `progress` (0 to 1).
 *
 * Wide plate: the chart at rest, the ship at T+00:00 (later on a narrow
 * window); the camera closes in, follows the ship past the three fixes to
 * the periapsis mark, then pulls back to the whole chart, the course flown.
 * Compact plate: the planet, close, and the ship crossing the last fix to
 * the mark while the frame drifts with it. Reduced motion: a still, the
 * ship at the mark. The ship comes to rest just short of it (flightEnd).
 */
export function computeSpaceJourney(
  progress: number,
  size: PlateSize,
  options: { compact: boolean; reducedMotion: boolean; rest: RestPlan },
): SpaceJourneyState {
  const p = clamp(Number.isFinite(progress) ? progress : 0, 0, 1);
  const { compact, reducedMotion, rest } = options;

  const end = flightEnd(size, compact, rest);

  if (reducedMotion) {
    const frame = compact ? compactFrame(end, size) : clampFrame(rest.frame, size);
    return sceneState(0, end, frame, 0, end);
  }

  if (compact) {
    const hours = lerp(COMPACT_START, end, easeInOut((p - COMPACT.fly[0]) / (COMPACT.fly[1] - COMPACT.fly[0])));
    return sceneState(p, hours, compactFrame(hours, size), 1, end);
  }

  const hours = lerp(rest.startHours, end, easeInOut((p - WIDE.fly[0]) / (WIDE.fly[1] - WIDE.fly[0])));
  const zoom = smoothstep(WIDE.zoomIn[0], WIDE.zoomIn[1], p) * (1 - smoothstep(WIDE.zoomOut[0], WIDE.zoomOut[1], p));
  const frame = blendFrames(clampFrame(rest.frame, size), followFrame(hours, size, rest.frame), zoom, size);
  return sceneState(p, hours, frame, 1 - smoothstep(WIDE.cue[0], WIDE.cue[1], p), end);
}

/** Pixels per chart unit at the closest frame: the scale the camera layer is laid out at. */
export function layerScale(size: PlateSize, compact: boolean, rest: RestPlan): number {
  if (compact) {
    return compactScale(size);
  }
  return frameScale(rest.frame, size) * FOLLOW_ZOOM;
}
