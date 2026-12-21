import { afterEach, describe, expect, it, vi } from "vitest";
import {
  chooseScaleBar,
  computeCameraProgress,
} from "../../src/shared/components/parallax/useMultiplaneCamera";
import { measureCinematicTrack } from "../../src/shared/components/parallax/useCinematicScroll";
import { measureTitleBlock, titleBlockShown, TITLE_RULE } from "../../src/shared/components/parallax/stageCopy";
import {
  COMPACT_SCALE,
  COMPACT_SCALE_MAX,
  MAP_EXTENT,
  MAX_READOUT_LIFT,
  POSTER_FRACTION,
  PROFILE_BOX,
  PROFILE_SEGMENTS,
  PROFILE_SEGMENT_COUNT,
  READOUT_EDGE_MARGIN,
  READOUT_FADE,
  READOUT_GAP,
  ROUTE_SEGMENTS,
  ROUTE_SEGMENT_LENGTH,
  RUNNER_START,
  SETTLE_REACH,
  WIDE_SCALE_MIN,
  WIDE_ZOOM,
  altitudeAt,
  cameraTransform,
  clampFrame,
  compactFrame,
  compactScale,
  computeReadoutPlan,
  computeTrailJourney,
  cutLettering,
  followSpan,
  formatClock,
  formatReadout,
  layerScale,
  maxReadoutSlide,
  minutesAt,
  overviewAt,
  overviewFrame,
  profilePath,
  profileX,
  profileY,
  projectToWindow,
  readoutLeft,
  readoutPlaceAt,
  readoutSpan,
  routePointAt,
  segmentOpacity,
  smoothstep,
  stillFrameMoves,
  trackPointAt,
  type CameraFrame,
  type FrameMove,
  type PlateSize,
  type ReadoutBox,
  type ReadoutPlace,
  type ReadoutPlan,
  type TrailJourneyState,
} from "../../src/shared/components/parallax/trailJourney";
import {
  TRAIL_CHECKPOINTS,
  TRAIL_LENGTH,
  TRAIL_LETTERING,
  TRAIL_PROFILE,
  TRAIL_SHEET,
  TRAIL_SUNRISE,
} from "../../src/shared/components/parallax/trailRoute";

/** Plate windows measured in the browser at the brief's viewports (CSS px). */
const WIDE_PLATES: readonly PlateSize[] = [
  { width: 934, height: 638 }, // 1024 x 768
  { width: 1190, height: 590 }, // 1280 x 720
  { width: 1350, height: 770 }, // 1440 x 900
  { width: 1830, height: 950 }, // 1920 x 1080
];
const COMPACT_PLATES: readonly PlateSize[] = [
  { width: 286, height: 310 }, // 320 x 568
  { width: 326, height: 300 }, // 360 x 640
  { width: 356, height: 498 }, // 390 x 844
  { width: 496, height: 304 }, // 844 x 390
  { width: 694, height: 714 }, // 768 x 1024
];
/**
 * Wide plates and their legend (window px, measured in the browser): the
 * brief's, a window too square for the sheet (the plate keeps its
 * proportions), short laptop windows, and small ones where the legend keeps
 * its profile alone.
 */
const WIDE_LEGENDS: readonly { window: string; plate: PlateSize; legend: readonly [number, number, number, number] }[] = [
  { window: "1024x768", plate: { width: 934, height: 638 }, legend: [346, 445, 908, 612] },
  { window: "1280x720", plate: { width: 1190, height: 590 }, legend: [534, 417, 1164, 564] },
  { window: "1440x900", plate: { width: 1350, height: 770 }, legend: [694, 597, 1324, 744] },
  { window: "1920x1080", plate: { width: 1830, height: 950 }, legend: [1174, 777, 1804, 924] },
  { window: "1280x1024", plate: { width: 1190, height: 815 }, legend: [534, 642, 1164, 789] },
  { window: "1366x657", plate: { width: 1276, height: 527 }, legend: [620, 354, 1250, 501] },
  { window: "1181x700", plate: { width: 1091, height: 570 }, legend: [435, 397, 1065, 544] },
  { window: "1440x540", plate: { width: 1350, height: 410 }, legend: [1000, 270, 1324, 384] },
  { window: "1024x657", plate: { width: 934, height: 527 }, legend: [626, 394, 908, 501] },
  { window: "960x700", plate: { width: 870, height: 548 }, legend: [562, 415, 844, 522] },
];
/** Half the runner's mark (its ring and a little air), px. */
const RUNNER_MARK = 12;
const DESKTOP = { width: 1350, height: 770 };
const PHONE = { width: 356, height: 498 };

const WIDE = { compact: false, reducedMotion: false };
const COMPACT = { compact: true, reducedMotion: false };
const POSTER = { compact: false, reducedMotion: true };
const COMPACT_POSTER = { compact: true, reducedMotion: true };

/** The readout as the browser lays it out: 179 x 21 on a wide stage, 229 x 26 on a phone. */
function readoutBox(compact: boolean): ReadoutBox {
  return {
    width: compact ? 229 : 179,
    height: compact ? 26 : 21,
    left: -READOUT_GAP.behind,
    gap: READOUT_GAP.above,
  };
}

const START = TRAIL_CHECKPOINTS[0]!;
const CACHE_HUT = TRAIL_CHECKPOINTS[1]!;
const DATA_LAKE = TRAIL_CHECKPOINTS[2]!;
const PASS = TRAIL_CHECKPOINTS[3]!;
/** The flag at the pass, as TrailPlate draws it: the pennant reaches 15 units right, the pole 27 up. */
const PENNANT_REACH = 15;
const POLE_HEIGHT = 27;

function steps(count: number): number[] {
  return Array.from({ length: count + 1 }, (_, index) => index / count);
}

function journey(size: PlateSize, options: typeof WIDE, count = 1000): TrailJourneyState[] {
  return steps(count).map((progress) => computeTrailJourney(progress, size, options));
}

/** Where the runner stands in the plate's window. */
function runnerInWindow(state: TrailJourneyState, size: PlateSize) {
  return projectToWindow(routePointAt(state.distance), state.frame, size);
}

/** Smallest distance from a point to the window's edges (negative: outside). */
function margin(point: { x: number; y: number }, size: PlateSize): number {
  return Math.min(point.x, size.width - point.x, point.y, size.height - point.y);
}

/** The edges of a camera frame, in map units. */
function frameEdges(frame: { x: number; y: number; span: number }, size: PlateSize) {
  const halfHeight = (frame.span * size.height) / size.width / 2;
  return {
    left: frame.x - frame.span / 2,
    right: frame.x + frame.span / 2,
    top: frame.y - halfHeight,
    bottom: frame.y + halfHeight,
  };
}

/** The readout's box in the window for a place, with the runner at `runner`. */
function readoutRect(runner: { x: number; y: number }, size: PlateSize, box: ReadoutBox, place: Omit<ReadoutPlace, "opacity">) {
  const x0 = readoutLeft(runner.x, size.width, box, place.slide);
  const span = readoutSpan(box, place.side, place.lift);
  return { x0, x1: x0 + box.width, y0: runner.y + span.top, y1: runner.y + span.bottom };
}

function overlapArea(a: { x0: number; x1: number; y0: number; y1: number }, b: { x0: number; x1: number; y0: number; y1: number }): number {
  const width = Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0);
  const height = Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0);
  return width > 0 && height > 0 ? width * height : 0;
}

/** `frame` moved by `move` (map units), kept on the drawn map. */
function movedFrame(frame: CameraFrame, move: FrameMove, size: PlateSize): CameraFrame {
  return clampFrame({ x: frame.x + move.x, y: frame.y + move.y, span: frame.span }, size);
}

/**
 * The weight of the lettering that a window's edges cut, counted on the
 * window itself (px): a label is whole when it keeps 2px inside the edges,
 * out of sight when it lies 1px beyond them, and an edge that shows the
 * sheet's own edge (its 6 units of bleed at the sides) cuts nothing. A
 * sunrise time counts until its band has lifted.
 */
function cutInWindow(frame: CameraFrame, size: PlateSize, minutes: number): number {
  const edges = frameEdges(frame, size);
  const showsLeft = edges.left <= -6 + 0.5;
  const showsRight = edges.right >= TRAIL_SHEET.width + 6 - 0.5;
  const showsTop = edges.top <= 0.5;
  const showsBottom = edges.bottom >= TRAIL_SHEET.height - 0.5;
  let cut = 0;
  for (const label of TRAIL_LETTERING) {
    if (label.until >= 0 && minutes >= label.until) {
      continue;
    }
    let seen = false;
    let whole = true;
    for (let index = 0; index < label.boxes.length; index += 4) {
      const topLeft = projectToWindow({ x: label.boxes[index]!, y: label.boxes[index + 1]! }, frame, size);
      const bottomRight = projectToWindow({ x: label.boxes[index + 2]!, y: label.boxes[index + 3]! }, frame, size);
      if (bottomRight.x > -1 && topLeft.x < size.width + 1 && bottomRight.y > -1 && topLeft.y < size.height + 1) {
        seen = true;
      }
      if (
        (!showsLeft && topLeft.x < 2) ||
        (!showsRight && bottomRight.x > size.width - 2) ||
        (!showsTop && topLeft.y < 2) ||
        (!showsBottom && bottomRight.y > size.height - 2)
      ) {
        whole = false;
      }
    }
    if (seen && !whole) {
      cut += label.weight;
    }
  }
  return cut;
}

describe("Trail scroll progress", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("normalizes and clamps progress from the available scrub range", () => {
    expect(computeCameraProgress(100, 200, 1000)).toBe(0);
    expect(computeCameraProgress(700, 200, 1000)).toBeCloseTo(0.5, 5);
    expect(computeCameraProgress(1300, 200, 1000)).toBe(1);
  });

  it("starts the journey when the stage sticks under the header and ends when it lets go", () => {
    const shell = document.createElement("section");
    const sticky = document.createElement("div");
    const stage = document.createElement("section");
    sticky.style.position = "sticky";
    sticky.style.top = "64px";
    sticky.append(stage);
    shell.append(sticky);
    document.body.append(shell);
    try {
      vi.spyOn(window, "scrollY", "get").mockReturnValue(120);
      vi.spyOn(shell, "getBoundingClientRect").mockReturnValue({
        x: 0,
        y: 500,
        top: 500,
        left: 0,
        right: 1440,
        bottom: 2900,
        width: 1440,
        height: 2400,
        toJSON: () => ({}),
      });
      vi.spyOn(shell, "offsetHeight", "get").mockReturnValue(2400);
      vi.spyOn(sticky, "offsetHeight", "get").mockReturnValue(836);
      vi.spyOn(stage, "offsetHeight", "get").mockReturnValue(836);

      // The shell's top reaches the sticky box's top (the header's height)
      // 64px before it reaches the top of the window.
      expect(measureCinematicTrack(shell, stage)).toEqual({ startY: 120 + 500 - 64, range: 2400 - 836 });

      // Without a sticky box (or with one at the top of the window).
      sticky.style.position = "";
      expect(measureCinematicTrack(shell, stage)).toEqual({ startY: 120 + 500, range: 2400 - 836 });
    } finally {
      shell.remove();
    }
  });
});

describe("Trail route, clock and readout text", () => {
  it("runs from Localhost through both checkpoints to Release Pass", () => {
    for (const checkpoint of TRAIL_CHECKPOINTS) {
      const point = routePointAt(checkpoint.distance);
      expect(Math.hypot(point.x - checkpoint.x, point.y - checkpoint.y)).toBeLessThan(0.5);
      expect(altitudeAt(checkpoint.distance)).toBeCloseTo(checkpoint.altitude, 0);
    }
    expect(START.distance).toBe(0);
    expect(PASS.distance).toBe(TRAIL_LENGTH);
    // Outside the route, the ends.
    expect(routePointAt(-10)).toMatchObject({ x: START.x, y: START.y });
    expect(routePointAt(TRAIL_LENGTH + 100)).toMatchObject({ x: PASS.x, y: PASS.y });
    // Uphill all the way, give or take a few metres.
    expect(altitudeAt(TRAIL_LENGTH) - altitudeAt(0)).toBeGreaterThan(1200);
  });

  it("keeps the comp's clock: 05:40 at the trailhead, 08:12 at the pass", () => {
    expect(formatClock(minutesAt(0))).toBe("05:40");
    expect(formatClock(minutesAt(1))).toBe("08:12");
    expect(formatClock(minutesAt(POSTER_FRACTION))).toBe("07:29");
    expect(formatClock(minutesAt(2))).toBe("08:12");
    expect(formatClock(599.6)).toBe("10:00");
  });

  it("formats the readout in the reader's language, on unbreakable spaces", () => {
    const start = RUNNER_START.wide * TRAIL_LENGTH;
    const poster = POSTER_FRACTION * TRAIL_LENGTH;

    expect(formatReadout(start, "en")).toBe("05:45 \u00b7 km\u00a00.2 \u00b7 1403\u00a0m");
    expect(formatReadout(poster, "en")).toBe("07:29 \u00b7 km\u00a05.5 \u00b7 2253\u00a0m");
    expect(formatReadout(poster, "fr")).toBe("07:29 \u00b7 km\u00a05,5 \u00b7 2253\u00a0m");
    expect(formatReadout(TRAIL_LENGTH, "en")).toBe("08:12 \u00b7 km\u00a07.7 \u00b7 2617\u00a0m");
  });
});

describe("Trail journey on a wide plate", () => {
  it("walks the runner from the trailhead to the pass, never backwards", () => {
    for (const size of WIDE_PLATES) {
      const states = journey(size, WIDE);

      expect(states[0]?.fraction).toBeCloseTo(RUNNER_START.wide, 6);
      expect(states[0]?.distance).toBeCloseTo(RUNNER_START.wide * TRAIL_LENGTH, 6);
      expect(states.at(-1)?.fraction).toBe(1);
      expect(states.at(-1)?.distance).toBeCloseTo(TRAIL_LENGTH, 6);
      states.slice(1).forEach((state, index) => {
        const before = states[index]!;
        expect(state.fraction).toBeGreaterThanOrEqual(before.fraction);
        expect(state.minutes).toBeGreaterThanOrEqual(before.minutes);
      });
    }
  });

  it("rests on the whole sheet, closes in on the runner, and pulls back at the pass", () => {
    for (const size of WIDE_PLATES) {
      const overview = clampFrame(overviewFrame(size), size);
      const start = computeTrailJourney(0, size, WIDE);
      const middle = computeTrailJourney(0.5, size, WIDE);
      const end = computeTrailJourney(1, size, WIDE);

      for (const state of [start, end]) {
        expect(state.frame.x).toBeCloseTo(overview.x, 6);
        expect(state.frame.y).toBeCloseTo(overview.y, 6);
        expect(state.frame.span).toBeCloseTo(overview.span, 6);
      }
      // The closest view: the overview zoomed in, and at least WIDE_SCALE_MIN
      // pixels per map unit (closer still on the smaller plates).
      expect(middle.frame.span).toBeCloseTo(followSpan(size, false), 6);
      expect(followSpan(size, false)).toBeCloseTo(Math.min(overview.span / WIDE_ZOOM, size.width / WIDE_SCALE_MIN), 6);
      expect(size.width / followSpan(size, false)).toBeGreaterThanOrEqual(WIDE_SCALE_MIN - 1e-9);
      // At the end the flag is up, both checkpoints are lit, every band has lifted.
      expect(end.arrival).toBe(1);
      expect(end.checkpoints).toEqual([1, 1]);
      expect(end.shades).toEqual([0, 0, 0]);
    }
  });

  it("shows the whole route, the top of the sheet included, at rest and at the end", () => {
    for (const size of WIDE_PLATES) {
      const edges = frameEdges(clampFrame(overviewFrame(size), size), size);

      expect(edges.left).toBeLessThanOrEqual(-6 + 1e-6);
      expect(edges.right).toBeGreaterThanOrEqual(TRAIL_SHEET.width + 6 - 1e-6);
      // The grid references along the top stay; a very wide plate is cropped at the bottom.
      expect(edges.top).toBeLessThanOrEqual(1e-6);
      for (let distance = 0; distance <= TRAIL_LENGTH; distance += 8) {
        const point = routePointAt(distance);
        expect(point.y).toBeGreaterThan(edges.top);
        expect(point.y).toBeLessThan(edges.bottom);
      }
    }
    // Wider than the sheet with its bleed: cropped at the bottom, the top kept.
    const banner = { width: 2400, height: 600 };
    const edges = frameEdges(clampFrame(overviewFrame(banner), banner), banner);
    expect(edges.top).toBeCloseTo(0, 6);
    expect(edges.left).toBeCloseTo(MAP_EXTENT.x, 6);
    expect(edges.right).toBeCloseTo(MAP_EXTENT.x + MAP_EXTENT.width, 6);
  });

  it("keeps the runner in frame all the way", () => {
    for (const size of WIDE_PLATES) {
      for (const state of journey(size, WIDE)) {
        expect(margin(runnerInWindow(state, size), size)).toBeGreaterThan(24);
      }
    }
  });

  it("keeps the runner in a short window's overview: less of the top, not the trailhead", () => {
    for (const { plate } of WIDE_LEGENDS) {
      for (const state of journey(plate, WIDE, 400)) {
        expect(margin(runnerInWindow(state, plate), plate)).toBeGreaterThanOrEqual(30 - 1e-6);
      }
      const poster = computeTrailJourney(0, plate, POSTER);
      expect(margin(runnerInWindow(poster, plate), plate)).toBeGreaterThanOrEqual(30 - 1e-6);
    }
    // 1366 x 657: the sheet's top-aligned overview would leave the trailhead
    // below the window; at rest the frame is lower, at the pass it is the
    // overview again.
    const short = { width: 1276, height: 527 };
    const overview = clampFrame(overviewFrame(short), short);
    expect(runnerInWindow({ ...computeTrailJourney(0, short, WIDE), frame: overview }, short).y).toBeGreaterThan(short.height);
    expect(computeTrailJourney(0, short, WIDE).frame.y).toBeGreaterThan(overview.y);
    expect(overviewAt(TRAIL_LENGTH, short)).toEqual(overview);
    const end = computeTrailJourney(1, short, WIDE).frame;
    expect(end.y).toBeCloseTo(overview.y, 6);
    expect(end.span).toBeCloseTo(overview.span, 6);
  });

  it("keeps the runner clear of the legend, set in the plate's bottom right", () => {
    for (const { window, plate, legend } of WIDE_LEGENDS) {
      for (const state of journey(plate, WIDE, 1000)) {
        const runner = runnerInWindow(state, plate);
        const clear = Math.max(
          legend[0] - (runner.x + RUNNER_MARK),
          runner.x - RUNNER_MARK - legend[2],
          legend[1] - (runner.y + RUNNER_MARK),
          runner.y - RUNNER_MARK - legend[3],
        );
        expect(clear, `${window} at ${state.progress}`).toBeGreaterThan(8);
      }
    }
  });

  it("holds the route ahead above the middle of the window when the camera is free", () => {
    const state = computeTrailJourney(0.5, DESKTOP, WIDE);
    // 36 map units ahead of the runner (LEAD), at 40% of the window's height.
    const ahead = projectToWindow(trackPointAt(state.distance + 36), state.frame, DESKTOP);
    expect(ahead.y).toBeCloseTo(0.4 * DESKTOP.height, 6);
    expect(ahead.x).toBeCloseTo(DESKTOP.width / 2, 6);
  });

  it("never shows past the drawn map", () => {
    for (const size of [...WIDE_PLATES, { width: 2400, height: 600 }]) {
      for (const state of journey(size, WIDE, 200)) {
        const edges = frameEdges(state.frame, size);
        expect(edges.left).toBeGreaterThanOrEqual(MAP_EXTENT.x - 1e-6);
        expect(edges.right).toBeLessThanOrEqual(MAP_EXTENT.x + MAP_EXTENT.width + 1e-6);
        expect(edges.top).toBeGreaterThanOrEqual(MAP_EXTENT.y - 1e-6);
        expect(edges.bottom).toBeLessThanOrEqual(MAP_EXTENT.y + MAP_EXTENT.height + 1e-6);
      }
    }
  });

  it("lights the checkpoints in order, lifts the sunrise bands in order, raises the flag last", () => {
    const states = journey(DESKTOP, WIDE);
    const start = states[0]!;

    expect(start.cue).toBe(1);
    expect(start.shades).toEqual([1, 1, 1]);
    expect(start.checkpoints).toEqual([0, 0]);
    expect(start.arrival).toBe(0);
    states.slice(1).forEach((state, index) => {
      const before = states[index]!;
      state.shades.forEach((shade, band) => {
        expect(shade).toBeLessThanOrEqual(before.shades[band]!);
      });
      state.checkpoints.forEach((lit, checkpoint) => {
        expect(lit).toBeGreaterThanOrEqual(before.checkpoints[checkpoint]!);
      });
      expect(state.arrival).toBeGreaterThanOrEqual(before.arrival);
      expect(state.cue).toBeLessThanOrEqual(before.cue);
    });
    // Cache Hut is lit before the runner nears Data Lake, and the flag goes up after both.
    const firstLit = (index: number) => states.findIndex((state) => (state.checkpoints[index] ?? 0) >= 1);
    expect(firstLit(0)).toBeLessThan(states.findIndex((state) => (state.checkpoints[1] ?? 0) > 0));
    expect(firstLit(1)).toBeLessThan(states.findIndex((state) => state.arrival > 0));
    expect(states.find((state) => state.distance >= CACHE_HUT.distance + 2)?.checkpoints[0]).toBe(1);
    expect(states.find((state) => state.distance >= DATA_LAKE.distance + 2)?.checkpoints[1]).toBe(1);
    // Three bands lift during the climb, each at its time on the clock (the
    // fourth, 08:40, is after the runner's arrival).
    expect(start.shades).toHaveLength(TRAIL_SUNRISE.length - 1);
    TRAIL_SUNRISE.slice(0, -1).forEach((band, index) => {
      const lifting = states.find((state) => (state.shades[index] ?? 1) < 0.5);
      expect(lifting).toBeDefined();
      expect(Math.abs(lifting!.minutes - band.minutes)).toBeLessThan(1);
    });
  });

  it("shows the scroll cue only at rest", () => {
    expect(computeTrailJourney(0, DESKTOP, WIDE).cue).toBe(1);
    expect(computeTrailJourney(0.02, DESKTOP, WIDE).cue).toBeGreaterThan(0);
    expect(computeTrailJourney(0.04, DESKTOP, WIDE).cue).toBe(0);
    expect(computeTrailJourney(0.5, DESKTOP, WIDE).cue).toBe(0);
  });

  it("keeps the title block whole or gone: it goes the moment its double rule reaches the header's edge", () => {
    // The block's outer edge 26px under the stage's top edge (the header's).
    const top = 26;
    expect(titleBlockShown(0, top)).toBe(1);
    expect(titleBlockShown(top, top)).toBe(1);
    expect(titleBlockShown(top + 0.5, top)).toBe(0);
    expect(titleBlockShown(top + 400, top)).toBe(0);
    // Never half shown, and never back once gone as the page moves on: the
    // stylesheet fades it between the two states, so wherever the scroll
    // rests it is either whole, below the header, or not there at all.
    let last = 1;
    for (let shift = 0; shift <= 260; shift += 0.5) {
      const shown = titleBlockShown(shift, top);
      expect([0, 1]).toContain(shown);
      expect(shown).toBeLessThanOrEqual(last);
      if (shown === 1) {
        expect(top - shift).toBeGreaterThanOrEqual(0);
      }
      last = shown;
    }
    // A block already under the header at rest (a short window) shows until
    // the page moves.
    expect(titleBlockShown(0, -12)).toBe(1);
    expect(titleBlockShown(1, -12)).toBe(0);
  });

  it("measures the title block from its double rule", () => {
    const stage = document.createElement("section");
    const plate = document.createElement("div");
    const copy = document.createElement("div");
    plate.append(copy);
    stage.append(plate);
    const place = (element: HTMLElement, parent: HTMLElement | null, top: number) => {
      Object.defineProperty(element, "offsetParent", { configurable: true, get: () => parent });
      Object.defineProperty(element, "offsetTop", { configurable: true, get: () => top });
      Object.defineProperty(element, "offsetLeft", { configurable: true, get: () => 0 });
    };
    place(plate, stage, 40);
    place(copy, plate, 31);
    expect(measureTitleBlock(stage, copy)).toBe(40 + 31 - TITLE_RULE);
    // Not laid out in the stage (jsdom, a hidden stage): nothing to measure.
    place(copy, null, 0);
    expect(measureTitleBlock(stage, copy)).toBeNull();
    expect(measureTitleBlock(stage, null)).toBeNull();
  });

  it("stays continuous: nothing jumps between two adjacent frames", () => {
    for (const size of WIDE_PLATES) {
      const states = journey(size, WIDE, 2000);
      states.slice(1).forEach((state, index) => {
        const before = states[index]!;
        const pixelsPerUnit = size.width / state.frame.span;
        expect(Math.abs(state.frame.x - before.frame.x) * pixelsPerUnit).toBeLessThan(0.01 * size.width);
        expect(Math.abs(state.frame.y - before.frame.y) * pixelsPerUnit).toBeLessThan(0.01 * size.height);
        expect(Math.abs(Math.log(state.frame.span / before.frame.span))).toBeLessThan(0.01);
        expect(state.fraction - before.fraction).toBeLessThan(0.005);
        expect(Math.abs(state.cue - before.cue)).toBeLessThan(0.05);
        state.shades.forEach((shade, band) => {
          expect(Math.abs(shade - before.shades[band]!)).toBeLessThan(0.05);
        });
      });
    }
  });

  it("is laid out at its closest zoom and only ever scaled down", () => {
    for (const size of WIDE_PLATES) {
      const layout = layerScale(size, false);
      for (const state of journey(size, WIDE, 200)) {
        expect(cameraTransform(state.frame, size, layout).scale).toBeLessThanOrEqual(1 + 1e-9);
      }
      expect(cameraTransform(computeTrailJourney(0.5, size, WIDE).frame, size, layout).scale).toBeCloseTo(1, 9);
    }
  });

  it("moves the map layer exactly where the runner and the marks are projected", () => {
    const size = DESKTOP;
    const layout = layerScale(size, false);
    for (const progress of [0, 0.3, 0.7, 1]) {
      const { frame } = computeTrailJourney(progress, size, WIDE);
      const transform = cameraTransform(frame, size, layout);
      for (const point of [START, CACHE_HUT, DATA_LAKE, PASS, routePointAt(777)]) {
        // The layer is laid out at `layout` pixels per unit from the extent's
        // corner, then translated and scaled about its top-left corner.
        const laidOut = { x: (point.x - MAP_EXTENT.x) * layout, y: (point.y - MAP_EXTENT.y) * layout };
        const shown = projectToWindow(point, frame, size);
        expect(transform.x + laidOut.x * transform.scale).toBeCloseTo(shown.x, 6);
        expect(transform.y + laidOut.y * transform.scale).toBeCloseTo(shown.y, 6);
      }
    }
  });
});

describe("Trail journey on a compact plate", () => {
  it("walks the runner from below Data Lake to the pass, never backwards", () => {
    for (const size of COMPACT_PLATES) {
      const states = journey(size, COMPACT);

      expect(states[0]?.fraction).toBeCloseTo(RUNNER_START.compact, 6);
      expect(RUNNER_START.compact).toBe(POSTER_FRACTION);
      expect(states.at(-1)?.fraction).toBe(1);
      expect(states.at(-1)?.arrival).toBe(1);
      states.slice(1).forEach((state, index) => {
        expect(state.fraction).toBeGreaterThanOrEqual(states[index]!.fraction);
      });
    }
  });

  it("keeps the runner, the pass and its whole flag in frame on every phone and tablet plate", () => {
    for (const size of COMPACT_PLATES) {
      for (const state of journey(size, COMPACT)) {
        const pixelsPerUnit = size.width / state.frame.span;
        const pass = projectToWindow(PASS, state.frame, size);

        expect(margin(runnerInWindow(state, size), size)).toBeGreaterThan(16);
        expect(pass.x + PENNANT_REACH * pixelsPerUnit).toBeLessThanOrEqual(size.width - 4);
        expect(pass.y - POLE_HEIGHT * pixelsPerUnit).toBeGreaterThanOrEqual(0);
        expect(margin(pass, size)).toBeGreaterThan(0);
      }
    }
  });

  it("holds one scale, larger on a larger plate, between the comp's phone scale and a ceiling", () => {
    for (const size of COMPACT_PLATES) {
      const scale = compactScale(size);
      expect(scale).toBeGreaterThanOrEqual(COMPACT_SCALE);
      expect(scale).toBeLessThanOrEqual(COMPACT_SCALE_MAX);
      for (const state of journey(size, COMPACT, 100)) {
        expect(size.width / state.frame.span).toBeCloseTo(scale, 9);
      }
      // Laid out at that scale, never scaled.
      expect(layerScale(size, true)).toBeCloseTo(scale, 9);
    }
    expect(compactScale({ width: 286, height: 310 })).toBe(COMPACT_SCALE);
    expect(compactScale({ width: 694, height: 714 })).toBeGreaterThan(compactScale({ width: 356, height: 498 }));
    expect(compactScale({ width: 356, height: 498 })).toBeGreaterThanOrEqual(compactScale({ width: 326, height: 300 }));
    expect(compactScale({ width: 4000, height: 4000 })).toBe(COMPACT_SCALE_MAX);
  });

  it("drifts with the runner without a jolt", () => {
    for (const size of COMPACT_PLATES) {
      const states = journey(size, COMPACT, 2000);
      states.slice(1).forEach((state, index) => {
        const before = states[index]!;
        const pixelsPerUnit = size.width / state.frame.span;
        expect(Math.abs(state.frame.x - before.frame.x) * pixelsPerUnit).toBeLessThan(2);
        expect(Math.abs(state.frame.y - before.frame.y) * pixelsPerUnit).toBeLessThan(2);
      });
    }
  });

  it("frames what is left of the climb: the runner behind, the pass ahead", () => {
    const size = PHONE;
    const moves = stillFrameMoves(size, true, false);
    // On the way, the frame holds the runner and the pass alone.
    for (const progress of [0.25, 0.5, 0.75]) {
      const state = computeTrailJourney(progress, size, COMPACT);
      expect(state.frame).toEqual(compactFrame(state.distance, size));
    }
    // At rest and at the pass it is that frame, settled (see "Trail still frames").
    const rest = computeTrailJourney(0, size, COMPACT);
    expect(rest.frame).toEqual(movedFrame(compactFrame(rest.distance, size), moves.start, size));
    for (const progress of [0.97, 1]) {
      const state = computeTrailJourney(progress, size, COMPACT);
      expect(state.frame).toEqual(movedFrame(compactFrame(state.distance, size), moves.end, size));
    }
    for (const progress of [0, 0.25, 0.5, 0.75, 0.97, 1]) {
      const state = computeTrailJourney(progress, size, COMPACT);
      expect(runnerInWindow(state, size).x).toBeLessThanOrEqual(projectToWindow(PASS, state.frame, size).x + 1e-6);
    }
  });
});

describe("Trail reduced-motion poster", () => {
  it("is one still, whatever the scroll", () => {
    for (const options of [POSTER, COMPACT_POSTER]) {
      const size = options.compact ? PHONE : DESKTOP;
      const poster = computeTrailJourney(0, size, options);
      for (const progress of [0.3, 0.9, 1, Number.NaN]) {
        expect(computeTrailJourney(progress, size, options)).toEqual(poster);
      }
      expect(poster.progress).toBe(0);
      expect(poster.cue).toBe(0);
    }
  });

  it("shows the runner below Data Lake at km 5.5, 07:29, Cache Hut lit and the last band still over the pass", () => {
    const poster = computeTrailJourney(0, DESKTOP, POSTER);

    expect(poster.fraction).toBe(POSTER_FRACTION);
    expect(poster.distance).toBeGreaterThan(CACHE_HUT.distance);
    expect(poster.distance).toBeLessThan(DATA_LAKE.distance);
    expect(formatClock(poster.minutes)).toBe("07:29");
    expect(poster.checkpoints).toEqual([1, 0]);
    expect(poster.shades).toEqual([0, 0, 1]);
    expect(poster.arrival).toBe(0);
  });

  it("frames the whole sheet on a wide plate, and the runner and the pass on a compact one", () => {
    for (const size of WIDE_PLATES) {
      const poster = computeTrailJourney(0, size, POSTER);
      // The whole sheet cuts no name: the still is not moved.
      expect(stillFrameMoves(size, false, true)).toEqual({ start: { x: 0, y: 0 }, end: { x: 0, y: 0 } });
      expect(poster.frame).toEqual(clampFrame(overviewFrame(size), size));
      expect(margin(runnerInWindow(poster, size), size)).toBeGreaterThan(24);
    }
    for (const size of COMPACT_PLATES) {
      const poster = computeTrailJourney(0, size, COMPACT_POSTER);
      const pixelsPerUnit = size.width / poster.frame.span;
      const pass = projectToWindow(PASS, poster.frame, size);
      // The runner and the pass, settled so that the edges cut less lettering.
      expect(poster.frame).toEqual(
        movedFrame(compactFrame(POSTER_FRACTION * TRAIL_LENGTH, size), stillFrameMoves(size, true, true).start, size),
      );
      expect(margin(runnerInWindow(poster, size), size)).toBeGreaterThan(16);
      expect(margin(pass, size)).toBeGreaterThan(0);
      expect(pass.x + PENNANT_REACH * pixelsPerUnit).toBeLessThanOrEqual(size.width - 4);
      expect(pass.y - POLE_HEIGHT * pixelsPerUnit).toBeGreaterThanOrEqual(0);
    }
  });
});

describe("Trail still frames", () => {
  /** Every plate of these tests, with its layout. */
  const PLATES: readonly (readonly [PlateSize, boolean])[] = [
    ...WIDE_LEGENDS.map(({ plate }) => [plate, false] as const),
    ...COMPACT_PLATES.map((plate) => [plate, true] as const),
    [{ width: 356, height: 350 }, true], // 390 x 844 under reduced motion
    [{ width: 886, height: 590 }, true], // 960 x 900
  ];

  it("weighs the lettering cut by the window's edges: a label whole or out of sight costs nothing, nor the sheet's edge", () => {
    let cutFrames = 0;
    let fadedTimes = 0;
    for (const [size, compact] of PLATES) {
      for (let fraction = 0; fraction <= 1; fraction += 0.125) {
        const base = compact ? compactFrame(fraction * TRAIL_LENGTH, size) : overviewAt(fraction * TRAIL_LENGTH, size);
        const pixelsPerUnit = size.width / base.span;
        for (const [dx, dy] of [[0, 0], [-60, 20], [30, -45], [75, 50], [-25, -70]] as const) {
          const frame = movedFrame(base, { x: dx / pixelsPerUnit, y: dy / pixelsPerUnit }, size);
          for (const minutes of [minutesAt(fraction), 0, 600]) {
            const cut = cutLettering(frame, size, minutes);
            expect(cut, `${size.width}x${size.height} at ${fraction} moved ${dx},${dy}`).toBe(cutInWindow(frame, size, minutes));
            if (minutes === 0 && cut > 0) {
              cutFrames += 1;
            }
          }
          // A sunrise time stops counting once its band has lifted.
          if (cutLettering(frame, size, 0) > cutLettering(frame, size, 600)) {
            fadedTimes += 1;
          }
        }
      }
    }
    expect(cutFrames).toBeGreaterThan(50);
    expect(fadedTimes).toBeGreaterThan(5);
    // The whole sheet in sight cuts nothing, at the sheet's edges included; a
    // banner's overview, cropped at the bottom, cuts what it crops.
    for (const size of WIDE_PLATES) {
      expect(cutLettering(clampFrame(overviewFrame(size), size), size, 0)).toBe(0);
    }
    const banner = { width: 2400, height: 600 };
    expect(cutLettering(clampFrame(overviewFrame(banner), banner), banner, 0)).toBeGreaterThan(0);
  });

  it("settles each still frame within its reach, never for more lettering cut, and only when the edges cut some", () => {
    for (const [size, compact] of PLATES) {
      for (const reducedMotion of [false, true]) {
        const moves = stillFrameMoves(size, compact, reducedMotion);
        const rest = reducedMotion ? POSTER_FRACTION : compact ? RUNNER_START.compact : RUNNER_START.wide;
        const stills = [
          { move: moves.start, fraction: rest, reach: SETTLE_REACH.start },
          { move: moves.end, fraction: 1, reach: SETTLE_REACH.end },
        ];
        for (const { move, fraction, reach } of stills) {
          const name = `${size.width}x${size.height} ${compact ? "compact" : "wide"}${reducedMotion ? " poster" : ""} at ${fraction}`;
          const frame = compact ? compactFrame(fraction * TRAIL_LENGTH, size) : overviewAt(fraction * TRAIL_LENGTH, size);
          const minutes = minutesAt(fraction);
          const before = cutLettering(frame, size, minutes);
          const after = cutLettering(movedFrame(frame, move, size), size, minutes);
          expect(Math.hypot(move.x, move.y) * (size.width / frame.span), name).toBeLessThanOrEqual(reach + 1e-6);
          if (before === 0 || (reducedMotion && fraction === 1)) {
            // Nothing to settle (under reduced motion, no end).
            expect(move, name).toEqual({ x: 0, y: 0 });
          } else if (move.x !== 0 || move.y !== 0) {
            expect(after, name).toBeLessThan(before);
          } else {
            expect(after, name).toBe(before);
          }
        }
      }
    }
  });

  it("leaves no name cut at rest, at the pass or in the poster of the brief's wide plates and the phone", () => {
    const short = { width: 1276, height: 527 }; // 1366 x 657
    for (const size of [...WIDE_PLATES, short]) {
      for (const state of [
        computeTrailJourney(0, size, WIDE),
        computeTrailJourney(1, size, WIDE),
        computeTrailJourney(0, size, POSTER),
      ]) {
        expect(cutLettering(state.frame, size, state.minutes), `${size.width}x${size.height} at ${state.progress}`).toBe(0);
      }
    }
    for (const progress of [0, 1]) {
      const state = computeTrailJourney(progress, PHONE, COMPACT);
      expect(cutLettering(state.frame, PHONE, state.minutes)).toBe(0);
      // Its frames as first composed cut names (Monolith at the pass).
      expect(cutLettering(compactFrame(state.distance, PHONE), PHONE, state.minutes)).toBeGreaterThan(0);
    }
    // The short window's overview at rest cut names too: it is moved down.
    const rest = computeTrailJourney(0, short, WIDE);
    expect(cutLettering(overviewAt(rest.distance, short), short, rest.minutes)).toBeGreaterThan(0);
    expect(stillFrameMoves(short, false, false).start.y).toBeGreaterThan(0);
  });

  it("eases the move out as the camera sets off and back in as it stops", () => {
    // Compact: out over the first quarter of the scroll, in from 0.75 to the arrival.
    const moves = stillFrameMoves(PHONE, true, false);
    for (let progress = 0; progress <= 1; progress += 0.01) {
      const state = computeTrailJourney(progress, PHONE, COMPACT);
      const frame = compactFrame(state.distance, PHONE);
      const start = 1 - smoothstep(0, 0.25, progress);
      const end = smoothstep(0.75, 0.97, progress);
      expect(state.frame.x).toBeCloseTo(frame.x + moves.start.x * start + moves.end.x * end, 9);
      expect(state.frame.y).toBeCloseTo(frame.y + moves.start.y * start + moves.end.y * end, 9);
    }
    // Wide: the move goes with the overview, none while the camera is close.
    const short = { width: 1276, height: 527 };
    const close = computeTrailJourney(0.5, short, WIDE);
    expect(close.frame.span).toBeCloseTo(followSpan(short, false), 9);
    const ahead = projectToWindow(trackPointAt(close.distance + 36), close.frame, short);
    expect(ahead.y).toBeCloseTo(0.4 * short.height, 6);
    expect(ahead.x).toBeCloseTo(short.width / 2, 6);
  });

  it("works the moves out once for a plate", () => {
    const first = stillFrameMoves(PHONE, true, false);
    expect(stillFrameMoves(PHONE, true, false)).toBe(first);
    const desktop = stillFrameMoves(DESKTOP, false, false);
    expect(desktop).toEqual({ start: { x: 0, y: 0 }, end: { x: 0, y: 0 } });
    expect(stillFrameMoves(PHONE, true, false)).toEqual(first);
    expect(stillFrameMoves(PHONE, true, true)).not.toEqual(first);
  });
});

describe("Trail walked line and legend", () => {
  it("cuts the route into short, contiguous pieces from the trailhead to the pass", () => {
    expect(ROUTE_SEGMENTS[0]?.from).toBe(0);
    expect(ROUTE_SEGMENTS.at(-1)?.to).toBeCloseTo(TRAIL_LENGTH, 9);
    ROUTE_SEGMENTS.forEach((segment, index) => {
      expect(segment.to - segment.from).toBeLessThanOrEqual(ROUTE_SEGMENT_LENGTH);
      expect(segment.d).toMatch(/^M[\d.]+ [\d.]+(L[\d.]+ [\d.]+)+$/);
      if (index > 0) {
        expect(segment.from).toBeCloseTo(ROUTE_SEGMENTS[index - 1]!.to, 9);
      }
    });
    expect(PROFILE_SEGMENTS).toHaveLength(PROFILE_SEGMENT_COUNT);
    expect(PROFILE_SEGMENTS[0]?.from).toBe(0);
    expect(PROFILE_SEGMENTS.at(-1)?.to).toBeCloseTo(TRAIL_LENGTH, 9);
  });

  it("lights exactly the distance walked", () => {
    for (const distance of [0, 49, 507, 1105.99, TRAIL_LENGTH]) {
      for (const segments of [ROUTE_SEGMENTS, PROFILE_SEGMENTS]) {
        const lit = segments.reduce(
          (sum, segment) => sum + segmentOpacity(segment, distance) * (segment.to - segment.from),
          0,
        );
        expect(lit).toBeCloseTo(distance, 6);
      }
    }
    const piece = ROUTE_SEGMENTS[3]!;
    expect(segmentOpacity(piece, piece.from - 1)).toBe(0);
    expect(segmentOpacity(piece, (piece.from + piece.to) / 2)).toBeCloseTo(0.5, 9);
    expect(segmentOpacity(piece, piece.to + 1)).toBe(1);
  });

  it("draws the profile in the legend's box, from the trailhead's altitude to the pass's", () => {
    expect(profileX(0)).toBe(PROFILE_BOX.x0);
    expect(profileX(TRAIL_LENGTH)).toBe(PROFILE_BOX.x1);
    expect(profileY(PROFILE_BOX.minAltitude)).toBe(PROFILE_BOX.bottom);
    expect(profileY(PROFILE_BOX.maxAltitude)).toBe(PROFILE_BOX.top);
    const path = profilePath();
    expect(path.startsWith(`M${PROFILE_BOX.x0.toFixed(1)} ${profileY(START.altitude).toFixed(1)}`)).toBe(true);
    expect(path.endsWith(`L${PROFILE_BOX.x1.toFixed(1)} ${profileY(PASS.altitude).toFixed(1)}`)).toBe(true);
    expect(path.split("L")).toHaveLength(TRAIL_PROFILE.length / 2);
  });

  it("chooses the longest scale bar that fits at the closest zoom", () => {
    expect(chooseScaleBar(0.4)).toBe(1000);
    expect(chooseScaleBar(COMPACT_SCALE)).toBe(500);
    expect(chooseScaleBar(1)).toBe(500);
    expect(chooseScaleBar(COMPACT_SCALE_MAX)).toBe(250);
    expect(chooseScaleBar(30)).toBe(100);
  });
});

describe("Trail runner readout", () => {
  const box = readoutBox(false);

  it("stands on its leader above the runner, its left end a little behind it", () => {
    expect(readoutLeft(400, 1350, box)).toBe(400 - READOUT_GAP.behind);
    expect(readoutLeft(400, 1350, box, 50)).toBe(400 - READOUT_GAP.behind - 50);
    expect(readoutSpan(box, 1, 0)).toEqual({ top: -READOUT_GAP.above - box.height, bottom: -READOUT_GAP.above });
    expect(readoutSpan(box, 1, 12)).toEqual({ top: -READOUT_GAP.above - 12 - box.height, bottom: -READOUT_GAP.above - 12 });
    expect(readoutSpan(box, -1, 0)).toEqual({ top: READOUT_GAP.above, bottom: READOUT_GAP.above + box.height });
    expect(readoutSpan(box, -1, 12)).toEqual({ top: READOUT_GAP.above + 12, bottom: READOUT_GAP.above + 12 + box.height });
    // It slides back until its right end is as far past the runner as its left end was behind it.
    expect(maxReadoutSlide(box)).toBe(box.width - 2 * READOUT_GAP.behind);
    expect(maxReadoutSlide({ ...box, width: 10 })).toBe(0);
  });

  it("never leaves the window sideways", () => {
    expect(readoutLeft(2, 1350, box)).toBe(READOUT_EDGE_MARGIN);
    expect(readoutLeft(1349, 1350, box)).toBe(1350 - box.width - READOUT_EDGE_MARGIN);
    expect(readoutLeft(100, 1350, box, 500)).toBe(READOUT_EDGE_MARGIN);
    // A window narrower than the readout keeps its left end in.
    expect(readoutLeft(50, 120, box)).toBe(READOUT_EDGE_MARGIN);
  });

  it("plans one place per step of the journey, within its range, fading when it changes side", () => {
    for (const size of [...WIDE_PLATES, ...COMPACT_PLATES]) {
      const compact = COMPACT_PLATES.includes(size);
      const readout = readoutBox(compact);
      const plan = computeReadoutPlan(size, compact ? COMPACT : WIDE, readout);
      const samples = plan.slides.length;

      expect(samples).toBe(161);
      expect(plan.sides).toHaveLength(samples);
      expect(plan.lifts).toHaveLength(samples);
      expect(plan.opacities).toHaveLength(samples);
      const changes: number[] = [];
      for (let k = 0; k < samples; k += 1) {
        expect([1, -1]).toContain(plan.sides[k]);
        expect(plan.slides[k]).toBeGreaterThanOrEqual(0);
        expect(plan.slides[k]).toBeLessThanOrEqual(maxReadoutSlide(readout) + 1e-3);
        expect(plan.lifts[k]).toBeGreaterThanOrEqual(0);
        expect(plan.lifts[k]).toBeLessThanOrEqual(MAX_READOUT_LIFT + 1e-3);
        if (k > 0 && plan.sides[k] !== plan.sides[k - 1]) {
          changes.push(k);
          // Faded out on both sides of the change: it moves unseen.
          expect(plan.opacities[k - 1]).toBe(0);
          expect(plan.opacities[k]).toBe(0);
        }
      }
      for (let k = 0; k < samples; k += 1) {
        const nearest = Math.min(...changes.map((change) => Math.min(Math.abs(k - change), Math.abs(k - (change - 1)))));
        if (nearest >= 4) {
          expect(plan.opacities[k]).toBe(1);
        }
      }
    }
  });

  it("keeps the readout inside the window and glides from place to place", () => {
    for (const size of [...WIDE_PLATES, ...COMPACT_PLATES]) {
      const compact = COMPACT_PLATES.includes(size);
      const options = compact ? COMPACT : WIDE;
      const readout = readoutBox(compact);
      const plan = computeReadoutPlan(size, options, readout);
      const samples = plan.slides.length;
      for (let k = 0; k < samples; k += 1) {
        const state = computeTrailJourney(k / (samples - 1), size, options);
        const place = readoutPlaceAt(plan, k / (samples - 1));
        const rect = readoutRect(runnerInWindow(state, size), size, readout, place);
        expect(rect.x0).toBeGreaterThanOrEqual(READOUT_EDGE_MARGIN);
        expect(rect.x1).toBeLessThanOrEqual(size.width - READOUT_EDGE_MARGIN);
        expect(rect.y0).toBeGreaterThanOrEqual(0);
        expect(rect.y1).toBeLessThanOrEqual(size.height);
        if (k > 0 && plan.sides[k] === plan.sides[k - 1]) {
          expect(Math.abs(plan.slides[k]! - plan.slides[k - 1]!)).toBeLessThanOrEqual(maxReadoutSlide(readout) / 4);
          expect(Math.abs(plan.lifts[k]! - plan.lifts[k - 1]!)).toBeLessThanOrEqual(MAX_READOUT_LIFT / 4);
        }
      }
    }
  });

  it("plans the still alone under reduced motion, and one step for the first frame", () => {
    const still = computeReadoutPlan(DESKTOP, POSTER, box);
    expect(still.slides).toHaveLength(1);
    expect(readoutPlaceAt(still, 0)).toEqual(readoutPlaceAt(still, 0.8));

    const first = computeReadoutPlan(DESKTOP, WIDE, box, [], [], 0.5);
    const whole = computeReadoutPlan(DESKTOP, WIDE, box);
    expect(first.slides).toHaveLength(1);
    expect(readoutPlaceAt(first, 0)).toEqual(readoutPlaceAt(first, 1));
    expect(whole.slides).toHaveLength(161);
  });

  it("reads a place between two steps, and changes side only while faded out", () => {
    const plan: ReadoutPlan = {
      sides: Int8Array.from([1, 1, -1, -1]),
      slides: Float32Array.from([0, 10, 20, 20]),
      lifts: Float32Array.from([0, 8, 0, 0]),
      opacities: Float32Array.from([1, 0, 0, 1]),
    };

    expect(readoutPlaceAt(plan, 0)).toEqual({ side: 1, slide: 0, lift: 0, opacity: 1 });
    expect(readoutPlaceAt(plan, 0.125)).toEqual({ side: 1, slide: 3.75, lift: 3, opacity: 0.625 });
    expect(readoutPlaceAt(plan, 0.45)).toEqual({ side: 1, slide: 10, lift: 8, opacity: 0 });
    expect(readoutPlaceAt(plan, 0.55)).toEqual({ side: -1, slide: 20, lift: 0, opacity: 0 });
    expect(readoutPlaceAt(plan, 1)).toEqual({ side: -1, slide: 20, lift: 0, opacity: 1 });
    expect(readoutPlaceAt(plan, 7)).toEqual(readoutPlaceAt(plan, 1));
    expect(readoutPlaceAt(plan, -1)).toEqual(readoutPlaceAt(plan, 0));
    const empty: ReadoutPlan = {
      sides: new Int8Array(0),
      slides: new Float32Array(0),
      lifts: new Float32Array(0),
      opacities: new Float32Array(0),
    };
    expect(readoutPlaceAt(empty, 0.5)).toEqual({ side: 1, slide: 0, lift: 0, opacity: 1 });
  });

  it("fades the readout over a few pixels of scroll only, so it never rests half-faded", () => {
    const plan = computeReadoutPlan(DESKTOP, WIDE, box);
    const samples = plan.slides.length;
    const changes = Array.from({ length: samples - 1 }, (_, k) => k + 1).filter((k) => plan.sides[k] !== plan.sides[k - 1]);
    expect(changes.length).toBeGreaterThan(0);
    // A shell of 1500px of scroll, read every pixel: a partial opacity only
    // within READOUT_FADE pixels of a step where the readout is faded out.
    const track = 1500;
    const fade = READOUT_FADE / track;
    let partial = 0;
    for (let y = 0; y <= track; y += 1) {
      const place = readoutPlaceAt(plan, y / track, fade);
      if (place.opacity > 0 && place.opacity < 1) {
        partial += 1;
      }
    }
    expect(partial).toBeLessThanOrEqual(changes.length * 2 * READOUT_FADE);
    expect(partial / track).toBeLessThan(0.1);
    // Faded out where the plan changes side, as before.
    for (const k of changes) {
      expect(readoutPlaceAt(plan, (k - 0.5) / (samples - 1), fade).opacity).toBe(0);
    }
    // A stay on one side too short to show it whole (under twice the four
    // steps of its fades) is skipped, not flashed in.
    for (const plate of WIDE_PLATES) {
      const planned = computeReadoutPlan(plate, WIDE, box);
      const steps = planned.slides.length;
      const turns = Array.from({ length: steps - 1 }, (_, k) => k + 1).filter((k) => planned.sides[k] !== planned.sides[k - 1]);
      turns.slice(1).forEach((turn, index) => {
        const from = turns[index]!;
        if (turn - 1 - from < 8) {
          expect(Array.from(planned.opacities.slice(from, turn)).every((opacity) => opacity === 0)).toBe(true);
        }
      });
    }
  });

  describe("keeps clear", () => {
    const poster = computeTrailJourney(0, DESKTOP, POSTER);
    const runner = runnerInWindow(poster, DESKTOP);
    const rest = readoutRect(runner, DESKTOP, box, { side: 1, slide: 0, lift: 0 });
    const placeOf = (plan: ReadoutPlan) => readoutPlaceAt(plan, 0);
    const pixelsPerUnit = DESKTOP.width / poster.frame.span;
    const toMap = (x: number, y: number) => [
      poster.frame.x + (x - DESKTOP.width / 2) / pixelsPerUnit,
      poster.frame.y + (y - DESKTOP.height / 2) / pixelsPerUnit,
    ];
    /** The place at rest, in map units, as a lettering box of `band`. */
    const letteringAtRest = (band: number) => [...toMap(rest.x0, rest.y0), ...toMap(rest.x1, rest.y1), band];

    it("of what lies over the window", () => {
      // Without it, the planned place overlaps the place at rest: the test bites.
      const free = placeOf(computeReadoutPlan(DESKTOP, POSTER, box));
      expect(overlapArea(readoutRect(runner, DESKTOP, box, free), rest)).toBeGreaterThan(0);

      const covered = placeOf(computeReadoutPlan(DESKTOP, POSTER, box, [{ ...rest, travel: 0 }]));
      expect(overlapArea(readoutRect(runner, DESKTOP, box, covered), rest)).toBe(0);
    });

    it("of the title as it leaves with the page", () => {
      const progress = 0.5;
      const state = computeTrailJourney(progress, DESKTOP, WIDE);
      const here = runnerInWindow(state, DESKTOP);
      const where = readoutRect(here, DESKTOP, box, { side: 1, slide: 0, lift: 0 });
      const travel = 600;
      // At progress 0 the title lies 300px lower; at 0.5 it has moved up onto the place at rest.
      const title = { x0: where.x0, x1: where.x1, y0: where.y0 + travel * progress, y1: where.y1 + travel * progress };

      const free = readoutPlaceAt(computeReadoutPlan(DESKTOP, WIDE, box, [], [], progress), progress);
      expect(overlapArea(readoutRect(here, DESKTOP, box, free), where)).toBeGreaterThan(0);
      const moving = readoutPlaceAt(computeReadoutPlan(DESKTOP, WIDE, box, [{ ...title, travel }], [], progress), progress);
      expect(overlapArea(readoutRect(here, DESKTOP, box, moving), where)).toBe(0);
      // The same box, still, lies below and changes nothing.
      const still = readoutPlaceAt(computeReadoutPlan(DESKTOP, WIDE, box, [{ ...title, travel: 0 }], [], progress), progress);
      expect(still).toEqual(free);
    });

    it("of the lettering, unless its band has lifted", () => {
      const free = placeOf(computeReadoutPlan(DESKTOP, POSTER, box));
      // The poster's shades: the first two bands have lifted, the third is still there.
      expect(poster.shades).toEqual([0, 0, 1]);

      for (const band of [-1, 2]) {
        const place = placeOf(computeReadoutPlan(DESKTOP, POSTER, box, [], letteringAtRest(band)));
        expect(overlapArea(readoutRect(runner, DESKTOP, box, place), rest)).toBe(0);
      }
      for (const band of [0, 1]) {
        expect(placeOf(computeReadoutPlan(DESKTOP, POSTER, box, [], letteringAtRest(band)))).toEqual(free);
      }
    });
  });
});
