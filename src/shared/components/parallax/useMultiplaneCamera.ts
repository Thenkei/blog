import { useCallback, useLayoutEffect, useRef, type RefObject } from "react";
import {
  computeCinematicProgress,
  findSceneHost,
  measureCinematicScroll,
  useCinematicScroll,
  type CinematicProgressRenderer,
} from "./useCinematicScroll";
// The course only: the drawing is the scene's (this hook is part of its chunk).
import { MOUNTAIN_COURSE as SCENE } from "./mountainCourse";
import { computeRunnerPlacement, type TrailSample } from "./runnerPlacement";
import { TRAIL_RUNNER_HEIGHT } from "./TrailRunnerFigure";

/*
 * The camera of the Trail plate. The planes of the drawing hold still, as a
 * print does; the reader's scroll runs the course instead. The runner climbs
 * from the page's left column line to the pass, the trail lights up behind
 * him and each checkpoint as he reaches it, the stars fade, first light
 * grows and the sun comes up behind the shoulder, and his headlamp pales.
 *
 * Two kinds of work, kept apart:
 * - at layout (mount, resize, the scene's lazy load, fonts): the framing of
 *   the scene for this window and where the run starts. This reads geometry.
 * - on scroll: transforms and opacities, each on the element it moves,
 *   from a table of the course computed by the generator. The runner's own
 *   small layer takes a transform; the legs of the run he covers, the
 *   checkpoint he reaches, take an opacity; the planes of the light take
 *   theirs. Nothing on the stage or the journey's plane, whose drawing
 *   would inherit it and be restyled and repainted at every frame. Where
 *   the browser has scroll timelines, the camera hands the whole run to the
 *   compositor at layout, as animations of those transforms and opacities
 *   on the page's scroll (planRunKeyframes): a frame of scroll then runs no
 *   script and paints nothing. Elsewhere, and in tests, one passive
 *   listener and one animation frame (useCinematicScroll) write the same
 *   values (applyRun). This reads nothing.
 *
 * The hook comes with the scene's chunk (MountainScene calls it), so the
 * other themes never download it.
 */

type UseMultiplaneCameraOptions = {
  /** The scene's own element: the camera finds its stage and shell from it. */
  sceneRef: RefObject<Element | null>;
  isReducedMotion: boolean;
  compactLayout: boolean;
};

export type MultiplaneCameraVars = {
  /** Scroll through the scene, from 0 to 1 (fixed on the poster). */
  progress: number;
  /** How far along his run the runner is, from his start (0) to the pass (1). */
  route: number;
  /** Opacity of the stars. */
  stars: number;
  /** Opacity of first light. */
  dawn: number;
  /** How far the sun has risen, from 0 to 1. */
  sun: number;
  /** Opacity of the headlamp's cone, relative to its full strength. */
  beam: number;
  /** Opacity of the invitation to scroll. */
  hint: number;
};

/** A box in pixels from the stage's top left corner. */
export type StageBox = {
  left: number;
  right: number;
  top: number;
  bottom: number;
};

/** How the scene is framed in a stage of a given size. */
export type SceneFraming = {
  /** Pixels per scene unit. */
  scale: number;
  /** Height of the planes' box, in pixels (the view box at that scale). */
  planeHeight: number;
  /**
   * Pixels by which the scene stands above the stage's bottom edge; the
   * ground the drawing carries on below its frame fills the gap.
   */
  lift: number;
  /** Scene x at the left edge of the stage. */
  left: number;
  /** Scene y at the top edge of the stage. */
  top: number;
  /**
   * How much the marks of the course (rings, flag, runner, lines) are
   * enlarged over the plate's own size, so that they stay legible in small
   * framings.
   */
  mark: number;
  /** Share of the course behind the runner when the run starts. */
  entry: number;
  /**
   * Share of the course from which the trail behind the runner is lit: 0,
   * unless its first part runs behind the caption.
   */
  litFrom: number;
};

export type FramingInput = {
  width: number;
  height: number;
  compact: boolean;
  /** The copy block of the page. */
  copy?: StageBox | undefined;
  /** The caption of the plate (its words, not its full-width box). */
  plate?: StageBox | undefined;
};

/**
 * Reduced motion shows one frame: the light of the scroll's last quarter,
 * and the runner past the second checkpoint and the switchbacks, on the
 * last climb to the pass.
 */
export const POSTER_PROGRESS = 0.72;
export const POSTER_COURSE = 0.85;
/** The run reaches the pass here; the rest of the scroll is the arrival. */
const ARRIVAL_PROGRESS = 0.94;
/** A mark lights up over this much of the course as the runner reaches it. */
const MARK_RAMP = 0.012;
/** The figure's height on the plate, in scene units (the comp's runner). */
const RUNNER_HEIGHT = 35;
/**
 * Where the run ends, in scene units left of the pass (enlarged with the
 * marks): the runner stops beside the ring, the flag's pole on his right,
 * instead of standing on the ring with the pole through him. His hand and
 * front foot reach 11 units ahead of his feet, the ring 10.5 behind the
 * pass, and 4.5 keep them apart.
 */
const ARRIVAL_ROOM = 26;
/** Scene units covered by one stride, at the plate's size. */
const STRIDE_LENGTH = 14;
/** The window the plate was drawn for: 1440 by 900, a scale of 0.774. */
const REFERENCE_SCALE = (900 - 64) / 1080;
const MAX_MARK = 2.2;
/** Pixels kept between the copy block and the land beneath it. */
const COPY_CLEARANCE = 24;
/** Pixels kept between the runner's feet and the caption, above or beside it. */
const PLATE_CLEARANCE = 10;
/** The view boxes the comp framed: each covers the stage, anchored bottom right. */
const VIEW = {
  wide: { width: 1920, height: 1080 },
  compact: { width: 880, height: 1520 },
} as const;
const SCENE_RIGHT = 1920;
const SCENE_BOTTOM = 1080;
/** The frame keeps the summit in view, with this much sky above it. */
const SKY_KEPT = 140;
/** The ground the drawing carries on below its frame, in scene units. */
const GROUND_BELOW = SCENE.extent.floor - SCENE_BOTTOM;
/** How far the sun climbs behind the shoulder, in scene units. */
const SUN_RISE = 64;
/** The headlamp's cone at full night (its CSS opacity before the camera). */
const BEAM_OPACITY = 0.13;
/** Each round of the framing search draws the scene this much smaller. */
const FRAMING_STEP = 0.985;
/**
 * Where the run may start at the latest when the column line is behind the
 * caption: before the halfway point, with the second checkpoint and the
 * switchbacks still ahead.
 */
const LATEST_ENTRY = 0.5;

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

function smoothstep(start: number, end: number, value: number): number {
  const progress = clamp((value - start) / (end - start), 0, 1);
  return progress * progress * (3 - 2 * progress);
}

export const computeCameraProgress = computeCinematicProgress;

/** The camera's values for a scroll progress, or the poster's. */
export function computeMultiplaneVars(
  progress: number,
  reducedMotion = false,
): MultiplaneCameraVars {
  const p = reducedMotion ? POSTER_PROGRESS : clamp(progress, 0, 1);

  return {
    progress: p,
    // Moving from the first pixel of scroll, easing into the climb and out
    // of it at the pass.
    route:
      clamp(p / ARRIVAL_PROGRESS, 0, 1) * 0.45 +
      smoothstep(0, ARRIVAL_PROGRESS, p) * 0.55,
    stars: 1 - 0.82 * smoothstep(0.04, 1, p),
    dawn: 0.58 + 0.42 * smoothstep(0, 0.96, p),
    sun: smoothstep(0.12, 1, p),
    beam: 1 - 0.8 * smoothstep(0.3, 0.95, p),
    // The invitation has done its work once the run has started.
    hint: reducedMotion ? 0 : 1 - smoothstep(0.01, 0.07, p),
  };
}

/**
 * Share of the whole course behind the runner, for a point of his run, or
 * on the poster.
 */
export function computeCourseFraction(
  route: number,
  entry: number,
  reducedMotion = false,
): number {
  if (reducedMotion) {
    return Math.max(POSTER_COURSE, entry);
  }
  return entry + (1 - entry) * clamp(route, 0, 1);
}

/** How lit a mark of the course is (0 to 1) once the runner has come this far. */
export function computeMarkLight(courseFraction: number, at: number): number {
  return clamp((courseFraction - (at - MARK_RAMP)) / MARK_RAMP, 0, 1);
}

/**
 * Where the runner starts: where the trail first reaches the page's column
 * line, so he stands under the copy's left edge. On a frame wide enough to
 * show the trailhead right of that line, the run starts at the trailhead.
 */
export function computeTrailEntry(
  samples: readonly { x: number; fraction: number }[],
  columnX: number,
): number {
  const first = samples[0];
  if (!first || first.x >= columnX) {
    return 0;
  }

  return samples.find((sample) => sample.x >= columnX)?.fraction ?? 0;
}

/** The highest land (smallest y) between two scene x, from the generator. */
function highestLand(fromX: number, toX: number): number {
  const { from, step, y } = SCENE.skyline;
  const first = clamp(Math.floor((fromX - from) / step), 0, y.length - 1);
  const last = clamp(Math.ceil((toX - from) / step), 0, y.length - 1);
  let highest = SCENE_BOTTOM;
  for (let index = first; index <= last; index += 1) {
    highest = Math.min(highest, y[index] ?? SCENE_BOTTOM);
  }
  return highest;
}

type FramingTrial = {
  scale: number;
  left: number;
  lift: number;
  /** Share of the course behind the runner when the run starts. */
  entry: number;
  /** Where the trail meets the page's column line. */
  column: number;
  /** The land clears the copy. */
  clearsCopy: boolean;
};

/** Where a point of the scene stands in the stage, in pixels. */
function toStage(
  point: { x: number; y: number },
  trial: { scale: number; left: number; lift: number },
  height: number,
) {
  return {
    x: (point.x - trial.left) * trial.scale,
    y: height - trial.lift - (SCENE_BOTTOM - point.y) * trial.scale,
  };
}

/**
 * Whether a point of the trail lies behind the caption's words, or below
 * them, or, given the runner's height in pixels, whether he would run into
 * them standing there (his headlamp's cone reaches 1.6 times his height
 * ahead of his feet, his back half his height behind).
 */
function onPlate(
  at: { x: number; y: number },
  plate: StageBox,
  figure = 0,
): boolean {
  return (
    at.x > plate.left - PLATE_CLEARANCE - 1.6 * figure &&
    at.x < plate.right + PLATE_CLEARANCE + 0.5 * figure &&
    at.y > plate.top - PLATE_CLEARANCE
  );
}

function markScale(scale: number): number {
  return clamp((REFERENCE_SCALE / scale) ** 0.6, 1, MAX_MARK);
}

/**
 * The scene at one scale: how far it may be lifted, and where the run can
 * start, at the column line or further on, clear of the caption.
 */
function tryFraming(
  scale: number,
  { width, height, copy, plate }: FramingInput,
): FramingTrial {
  const left = SCENE_RIGHT - width / scale;
  // The ground below the frame and the summit at the top bound the lift.
  let liftMax = Math.min(
    GROUND_BELOW * scale,
    height - (SCENE_BOTTOM - SKY_KEPT) * scale,
  );
  if (copy && copy.right > copy.left) {
    const land = highestLand(
      left + copy.left / scale,
      left + copy.right / scale,
    );
    liftMax = Math.min(
      liftMax,
      height - copy.bottom - COPY_CLEARANCE - (SCENE_BOTTOM - land) * scale,
    );
  }
  const clearsCopy = liftMax >= 0;
  const column = computeTrailEntry(
    ENTRY_SAMPLES,
    left + (copy?.left ?? 0) / scale,
  );
  const trial = { scale, left, lift: 0, entry: column, column, clearsCopy };
  if (!plate) {
    return trial;
  }

  // The first point from the column line on where the runner clears the
  // caption, lifting the scene as little as it takes.
  const figure = RUNNER_HEIGHT * markScale(scale) * scale;
  const room = Math.max(liftMax, 0);
  for (
    let index = Math.round(column * SAMPLE_COUNT);
    index <= SAMPLE_COUNT;
    index += 1
  ) {
    const start = toStage(sampleAt(index), trial, height);
    const lift = onPlate(start, plate, figure)
      ? start.y - (plate.top - PLATE_CLEARANCE)
      : 0;
    if (lift <= room) {
      return { ...trial, lift, entry: index / SAMPLE_COUNT };
    }
  }
  return { ...trial, entry: 1 };
}

/**
 * Frames the scene in a stage, the comp's way to begin with: the view box
 * covers the stage, anchored at the bottom right, the land going on to the
 * left as far as the stage is wide. Then it draws the scene smaller, a step
 * at a time, until
 * - the land clears the copy of the page (short windows), and
 * - the runner starts above the caption, at the copy's column line or at
 *   least before the halfway point, the scene being lifted on the ground it
 *   carries below its frame if need be (short phones).
 * It never draws it so small that the stage would show past the drawing.
 * When no framing keeps both, the copy wins, and the run starts where the
 * runner comes out from behind the caption.
 */
export function computeSceneFraming(input: FramingInput): SceneFraming {
  const { width, height, compact, plate } = input;
  const view = compact ? VIEW.compact : VIEW.wide;
  const least = Math.max(
    width / (SCENE_RIGHT - SCENE.extent.left),
    height / (SCENE_BOTTOM - SCENE.extent.top),
  );
  const cover = Math.max(width / view.width, height / view.height);
  const first = Math.max(
    Math.min(cover, height / (SCENE_BOTTOM - SKY_KEPT)),
    least,
  );

  let chosen: FramingTrial | null = null;
  let clearOfCopy: FramingTrial | null = null;
  for (let scale = first; ; scale *= FRAMING_STEP) {
    const trial = tryFraming(Math.max(scale, least), input);
    if (trial.clearsCopy) {
      if (trial.entry <= Math.max(trial.column, LATEST_ENTRY)) {
        chosen = trial;
        break;
      }
      if (!clearOfCopy || trial.entry < clearOfCopy.entry) {
        clearOfCopy = trial;
      }
    }
    if (scale <= least) {
      break;
    }
  }
  const framing = chosen ?? clearOfCopy ?? tryFraming(least, input);

  // The trail is lit only after its last stretch behind the caption.
  let litFrom = 0;
  if (plate) {
    for (
      let index = Math.round(framing.entry * SAMPLE_COUNT);
      index >= 0;
      index -= 1
    ) {
      if (onPlate(toStage(sampleAt(index), framing, height), plate)) {
        litFrom = Math.min((index + 1) / SAMPLE_COUNT, framing.entry);
        break;
      }
    }
  }

  return {
    scale: framing.scale,
    planeHeight: view.height * framing.scale,
    lift: framing.lift,
    left: framing.left,
    top: SCENE_BOTTOM - (height - framing.lift) / framing.scale,
    mark: markScale(framing.scale),
    entry: framing.entry,
    litFrom,
  };
}

/* The course as the generator measured it: a point every 0.5 km. */
const SAMPLES = SCENE.course.samples;
const SAMPLE_COUNT = SAMPLES.length / 2 - 1;

function sampleAt(index: number): { x: number; y: number } {
  const clamped = clamp(index, 0, SAMPLE_COUNT);
  return { x: SAMPLES[clamped * 2] ?? 0, y: SAMPLES[clamped * 2 + 1] ?? 0 };
}

/** The point of the course at a fraction of it, with the way it runs there. */
export function sampleCourse(fraction: number): TrailSample {
  const position = clamp(fraction, 0, 1) * SAMPLE_COUNT;
  const index = Math.min(Math.floor(position), SAMPLE_COUNT - 1);
  const t = position - index;
  const a = sampleAt(index);
  const b = sampleAt(index + 1);
  // The direction over a little more than one sample, so the lean does not
  // twitch where the samples meet.
  const before = sampleAt(index - 1);
  const after = sampleAt(index + 2);

  return {
    x: a.x + (b.x - a.x) * t,
    y: a.y + (b.y - a.y) * t,
    dx: after.x - before.x,
    dy: after.y - before.y,
  };
}

const ENTRY_SAMPLES = Array.from({ length: SAMPLE_COUNT + 1 }, (_, index) => ({
  x: sampleAt(index).x,
  fraction: index / SAMPLE_COUNT,
}));

/** The run as the camera framed it. */
export type Course = {
  /** Share of the course behind the runner when the scroll starts. */
  entry: number;
  /** Share of the course from which the trail is lit. */
  litFrom: number;
  /** Where the run ends: the runner stops beside the pass. */
  arrival: number;
  /** Pixels per scene unit, and the scene point at the stage's top left. */
  scale: number;
  left: number;
  top: number;
  /** Pixels per unit of the 66-unit figure. */
  figure: number;
  /** Share of the course covered by one stride. */
  stride: number;
  /** How far the sun rises over the scroll, in pixels (up is negative). */
  sunRise: number;
};

/** Share of the course where the runner stops, beside the pass: the last
 * point of the course that far left of it, for marks enlarged this much. */
export function computeArrival(mark: number): number {
  const target = SCENE.course.pass.x - ARRIVAL_ROOM * mark;
  for (let index = SAMPLE_COUNT; index > 0; index -= 1) {
    const a = sampleAt(index - 1);
    const b = sampleAt(index);
    if (a.x <= target) {
      const t = b.x > target ? (target - a.x) / (b.x - a.x || 1) : 1;
      return (index - 1 + t) / SAMPLE_COUNT;
    }
  }
  return 1;
}

/**
 * How lit a leg of the run is (0 to 1): it lights over its own length as
 * the runner covers it, from where the run is lit. A leg the caption hides
 * (before `litFrom`) stays dark.
 */
export function computeLegLight(
  courseFraction: number,
  index: number,
  legs: number,
  litFrom = 0,
): number {
  const end = (index + 1) / legs;
  if (end <= litFrom) {
    return 0;
  }
  const start = Math.max(index / legs, litFrom);
  return clamp((courseFraction - start) / (end - start), 0, 1);
}

function rectWithin(rect: DOMRect, outer: DOMRect): StageBox {
  return {
    left: rect.left - outer.left,
    right: rect.right - outer.left,
    top: rect.top - outer.top,
    bottom: rect.bottom - outer.top,
  };
}

function union(boxes: StageBox[]): StageBox | undefined {
  const drawn = boxes.filter((box) => box.right > box.left);
  if (drawn.length === 0) {
    return undefined;
  }
  return {
    left: Math.min(...drawn.map((box) => box.left)),
    right: Math.max(...drawn.map((box) => box.right)),
    top: Math.min(...drawn.map((box) => box.top)),
    bottom: Math.max(...drawn.map((box) => box.bottom)),
  };
}

/** The box of an element's words, line by line, rather than of its block. */
function wordsOf(element: Element, outer: DOMRect): StageBox {
  const lines: StageBox[] = [];
  const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    if (!node.textContent?.trim()) {
      continue;
    }
    range.selectNodeContents(node);
    for (const rect of range.getClientRects()) {
      lines.push(rectWithin(rect, outer));
    }
  }
  return union(lines) ?? rectWithin(element.getBoundingClientRect(), outer);
}

function intersects(a: StageBox, b: StageBox, margin: number): boolean {
  return (
    a.left < b.right + margin &&
    a.right > b.left - margin &&
    a.top < b.bottom + margin &&
    a.bottom > b.top - margin
  );
}

/** Stars this close to the copy, in pixels, are hidden with it. */
const VEIL_MARGIN = { x: 24, y: 16 } as const;
/** The valley's shadow is full this far above the caption's words, in pixels... */
const FOOT_GAP = 6;
/** ...and fades out over this height above that. */
const FOOT_FADE = 36;

/** Whether a polyline (in pixels) passes through a box, or near it. */
function crosses(
  points: readonly { x: number; y: number }[],
  box: StageBox,
  margin: number,
): boolean {
  const left = box.left - margin;
  const right = box.right + margin;
  const top = box.top - margin;
  const bottom = box.bottom + margin;
  for (let index = 1; index < points.length; index += 1) {
    const a = points[index - 1];
    const b = points[index];
    if (!a || !b || Math.max(a.x, b.x) < left || Math.min(a.x, b.x) > right) {
      continue;
    }
    // The part of the segment between the box's left and right edges.
    const dx = b.x - a.x;
    const from = dx === 0 ? 0 : clamp((left - a.x) / dx, 0, 1);
    const to = dx === 0 ? 1 : clamp((right - a.x) / dx, 0, 1);
    const y0 = a.y + (b.y - a.y) * Math.min(from, to);
    const y1 = a.y + (b.y - a.y) * Math.max(from, to);
    if (Math.max(y0, y1) >= top && Math.min(y0, y1) <= bottom) {
      return true;
    }
  }
  return false;
}

/** The skyline of the slope around the pass, from the generator. */
const RIM = Array.from({ length: SCENE.course.rim.length / 2 }, (_, index) => ({
  x: SCENE.course.rim[index * 2] ?? 0,
  y: SCENE.course.rim[index * 2 + 1] ?? 0,
}));

/** The polyline's y at x (points in increasing x), held flat past its ends. */
function yAlong(points: readonly { x: number; y: number }[], x: number): number {
  const first = points[0];
  if (!first || x <= first.x) {
    return first?.y ?? 0;
  }
  for (let index = 1; index < points.length; index += 1) {
    const a = points[index - 1];
    const b = points[index];
    if (a && b && x <= b.x) {
      return a.y + ((b.y - a.y) * (x - a.x)) / (b.x - a.x || 1);
    }
  }
  return points[points.length - 1]?.y ?? 0;
}

/** Share of the course where the last climb to the pass begins. */
const LAST_CLIMB = 0.8;

/** Pixels kept between the name of the pass and what the run passes through. */
const PASS_LABEL_CLEARANCE = 6;

/**
 * Where the name of the pass stands, in scene units: its right end and its
 * baseline. Under its ring, centred on it (moved left where the frame's
 * right edge would cut it), and below everything the run passes through:
 * the last climb with the runner's feet on it, the ring and the skyline of
 * the slope. The runner's figure stands above the trail and the name below
 * it, so he never crosses it, on the climb or at the pass. (The wedge above
 * the climb, where the comp set it, is never as tall as the name and the
 * runner together.)
 */
export function placePassLabel(
  scale: number,
  /** The label's width and the height of its letters, ascender to descender, in pixels. */
  size: { width: number; ink: number },
  /** The scene x of the frame's right edge. */
  frameRight: number = SCENE_RIGHT,
): { x: number; baseline: number } {
  const climb: { x: number; y: number }[] = [];
  for (
    let index = Math.ceil(LAST_CLIMB * SAMPLE_COUNT);
    index <= SAMPLE_COUNT;
    index += 1
  ) {
    const point = sampleAt(index);
    if (point.x > (climb[climb.length - 1]?.x ?? -Infinity)) {
      climb.push(point);
    }
  }
  const { pass } = SCENE.course;
  const mark = markScale(scale);
  const runner = RUNNER_HEIGHT * mark;
  const ring = 10.5 * mark;
  const clear = PASS_LABEL_CLEARANCE / scale;
  const width = size.width / scale;
  const right = Math.min(pass.x + width / 2, frameRight - 8 / scale);
  const left = right - width;
  const covered = (points: readonly { x: number; y: number }[], from: number) => [
    yAlong(points, from),
    yAlong(points, right),
    ...points.filter((point) => point.x > from && point.x < right).map((point) => point.y),
  ];
  const top = Math.max(
    // The climb, from where the runner's back foot is when his front foot
    // is over the name's left end; his feet reach a tenth of his height
    // below the trail.
    ...covered(climb, left - 0.45 * runner).map((y) => y + 0.1 * runner + clear),
    ...covered(RIM, left).map((y) => y + clear),
    right > pass.x - ring - clear ? pass.y + ring + clear : -Infinity,
  );
  return { x: right, baseline: top + (size.ink * 0.75) / scale };
}

/** The runner's own layer: the figure's drawing box, in its units (feet on
 * the origin, facing right, the headlamp's cone ahead). */
const RUNNER_BOX = { left: -30, top: -80, width: 160, height: 84 } as const;
export const RUNNER_VIEW_BOX = [
  RUNNER_BOX.left,
  RUNNER_BOX.top,
  RUNNER_BOX.width,
  RUNNER_BOX.height,
].join(" ");

/**
 * Frames the scene in the stage, then places the start and the end of the
 * run, the runner's layer, the veil over the stars behind the copy and the
 * legend for that framing. Runs at layout only, in three passes: it writes
 * what sizes the legend, measures every label at once (one layout), then
 * places the name of the pass by arithmetic and writes the result. It never
 * reads a box after a write in between.
 */
function frameScene(stage: HTMLElement, compact: boolean): Course | null {
  const stageRect = stage.getBoundingClientRect();
  if (!(stageRect.width > 0) || !(stageRect.height > 0)) {
    return null;
  }

  // 1. What the page has laid out. The copy's words, from the column line:
  // its block runs the width of its column, and a summit may stand to the
  // right of its lines.
  const copyElement = stage.querySelector<HTMLElement>(".hero-content");
  const copy = copyElement
    ? {
        ...wordsOf(copyElement, stageRect),
        left: rectWithin(copyElement.getBoundingClientRect(), stageRect).left,
      }
    : undefined;
  // The caption's words: its box runs the width of the column.
  const caption = stage.querySelector<HTMLElement>(".hero-plate");
  const plate = caption
    ? union(
        [...caption.children].map((child) =>
          rectWithin(child.getBoundingClientRect(), stageRect),
        ),
      ) ?? rectWithin(caption.getBoundingClientRect(), stageRect)
    : undefined;
  const framing = computeSceneFraming({
    width: stageRect.width,
    height: stageRect.height,
    compact,
    copy,
    plate,
  });
  const { scale } = framing;

  // 2. Writes.
  stage.style.setProperty("--mtn-plane-h", `${framing.planeHeight.toFixed(2)}px`);
  stage.style.setProperty("--mtn-lift", `${framing.lift.toFixed(2)}px`);
  stage.style.setProperty("--mtn-unit", (1 / scale).toFixed(4));
  stage.style.setProperty("--mtn-mark", framing.mark.toFixed(4));

  const veil = stage.querySelector<SVGRectElement>(".mountain-star-veil");
  if (veil && copy) {
    const x = framing.left + (copy.left - VEIL_MARGIN.x) / scale;
    const y = framing.top + (copy.top - VEIL_MARGIN.y) / scale;
    veil.setAttribute("x", x.toFixed(1));
    veil.setAttribute("y", y.toFixed(1));
    veil.setAttribute(
      "width",
      ((copy.right - copy.left + 2 * VEIL_MARGIN.x) / scale).toFixed(1),
    );
    veil.setAttribute(
      "height",
      ((copy.bottom - copy.top + 2 * VEIL_MARGIN.y) / scale).toFixed(1),
    );
  }

  // The valley floor in shadow, from just above the caption's words down.
  // Drawn under the near land, it shows only where a short window sets the
  // caption over the far ridges, and darkens them there.
  const foot = stage.querySelector<SVGRectElement>(".mountain-foot-shade");
  const footInk = stage.querySelector<SVGLinearGradientElement>("#mtn-foot");
  if (foot && footInk && plate) {
    const shaded = framing.top + (plate.top - FOOT_GAP) / scale;
    const clear = shaded - FOOT_FADE / scale;
    const { left, right, floor } = SCENE.extent;
    footInk.setAttribute("y1", clear.toFixed(1));
    footInk.setAttribute("y2", shaded.toFixed(1));
    foot.setAttribute("x", String(left));
    foot.setAttribute("y", clear.toFixed(1));
    foot.setAttribute("width", String(right - left));
    foot.setAttribute("height", Math.max(floor - clear, 0).toFixed(1));
  }

  // Where the first part of the trail runs behind the caption, the planned
  // course is cut out of the caption's corner of the stage (it does not
  // move): the run comes out from behind the words, and no stub of it is
  // left in the margin beside them.
  const corner: StageBox | undefined =
    plate && framing.litFrom > 0
      ? {
          left: -Infinity,
          right: plate.right + PLATE_CLEARANCE,
          top: plate.top - PLATE_CLEARANCE,
          bottom: Infinity,
        }
      : undefined;
  const course = stage.querySelector<SVGGElement>(".mountain-course");
  const cut = stage.querySelector<SVGPathElement>(".mountain-course-clip");
  if (course && cut) {
    if (corner) {
      const { left, right, top, floor } = SCENE.extent;
      const x1 = framing.left + corner.right / scale;
      const y0 = framing.top + corner.top / scale;
      const box = (ax: number, ay: number, bx: number, by: number) =>
        `M${ax.toFixed(1)} ${ay.toFixed(1)}H${bx.toFixed(1)}V${by.toFixed(1)}H${ax.toFixed(1)}Z`;
      cut.setAttribute("d", box(left, top, right, floor) + box(left, y0, x1, floor));
      course.setAttribute("clip-path", "url(#mtn-course-clip)");
    } else {
      course.removeAttribute("clip-path");
    }
  }

  // The runner's layer: the figure's box at this framing's size, turning
  // about his feet, which the run sets on the course.
  const figure = (RUNNER_HEIGHT / TRAIL_RUNNER_HEIGHT) * framing.mark * scale;
  const runnerLayer = stage.querySelector<SVGSVGElement>(".mountain-runner-layer");
  if (runnerLayer) {
    runnerLayer.style.width = `${(RUNNER_BOX.width * figure).toFixed(2)}px`;
    runnerLayer.style.height = `${(RUNNER_BOX.height * figure).toFixed(2)}px`;
    runnerLayer.style.transformOrigin = `${(-RUNNER_BOX.left * figure).toFixed(2)}px ${(-RUNNER_BOX.top * figure).toFixed(2)}px`;
  }

  // A checkpoint the stage would cut, that the caption would cover (small
  // phones in French, where the caption takes three lines) or that stands
  // in the part of the course cut out of the caption's corner is left out,
  // and its label with it.
  const ring = 8.5 * framing.mark * scale;
  const leftOut = new Set<string>();
  SCENE.course.checkpoints.forEach((checkpoint, index) => {
    const mark = stage.querySelector<SVGGElement>(
      `.mountain-checkpoint[data-at="${checkpoint.at}"]`,
    );
    if (!mark) {
      return;
    }
    const x = (checkpoint.x - framing.left) * scale;
    const y = (checkpoint.y - framing.top) * scale;
    const box = { left: x - ring, right: x + ring, top: y - ring, bottom: y + ring };
    const out =
      box.left < 2 ||
      box.right > stageRect.width - 2 ||
      box.top < 2 ||
      box.bottom > stageRect.height - 2 ||
      (plate !== undefined && intersects(box, plate, 6)) ||
      (corner !== undefined && intersects(box, corner, 0));
    mark.dataset.fit = out ? "out" : "in";
    if (out) {
      leftOut.add(`checkpoint-${index + 1}`);
    }
  });

  // 3. One read: every label of the legend, where it stands now.
  const labels = Array.from(stage.querySelectorAll<SVGTextElement>("[data-label]"));
  const boxes = labels.map((label) => rectWithin(label.getBoundingClientRect(), stageRect));

  // 4. Places, by arithmetic, then the writes.
  const toPixels = (point: { x: number; y: number }) => ({
    x: (point.x - framing.left) * scale,
    y: (point.y - framing.top) * scale,
  });

  // Where the runner stands when the run starts, with his headlamp's cone.
  const start = sampleCourse(framing.entry);
  const feet = toPixels(start);
  const height = RUNNER_HEIGHT * framing.mark * scale;
  const runnerBox: StageBox = {
    left: feet.x - 0.45 * height,
    right: feet.x + 1.6 * height,
    top: feet.y - 1.05 * height,
    bottom: feet.y + 0.1 * height,
  };

  // The name of the pass, under its ring and below the last climb: its box
  // there is its measured box, moved from where it stood.
  const passIndex = labels.findIndex((label) => label.dataset.label === "pass");
  const passLabel = labels[passIndex];
  const passBox = boxes[passIndex];
  if (passLabel && passBox) {
    // Its letters run from about 0.75 of the name's size above the
    // baseline to 0.25 below; its box is a whole line high.
    const place = placePassLabel(
      scale,
      {
        width: passBox.right - passBox.left,
        ink: (passBox.bottom - passBox.top) * 0.72,
      },
      framing.left + stageRect.width / scale,
    );
    const from = toPixels({
      x: Number(passLabel.getAttribute("x") ?? SCENE.course.pass.x),
      y: Number(passLabel.getAttribute("y") ?? SCENE.course.pass.y),
    });
    const to = toPixels({ x: place.x, y: place.baseline });
    const dx = to.x - from.x;
    const dy = to.y - from.y;
    boxes[passIndex] = {
      left: passBox.left + dx,
      right: passBox.right + dx,
      top: passBox.top + dy,
      bottom: passBox.bottom + dy,
    };
    passLabel.setAttribute("x", place.x.toFixed(1));
    passLabel.setAttribute("y", place.baseline.toFixed(1));
  }

  // The legend: a label the stage would cut, or that would run into the
  // copy, the caption, the runner at his start, the trail or the skyline of
  // the slope, is left out of this framing.
  const trail = Array.from({ length: SAMPLE_COUNT + 1 }, (_, index) =>
    toPixels(sampleAt(index)),
  );
  const rim = RIM.map(toPixels);
  labels.forEach((label, index) => {
    const box = boxes[index]!;
    const inFrame =
      box.left >= 8 &&
      box.right <= stageRect.width - 8 &&
      box.top >= 8 &&
      box.bottom <= stageRect.height - 8;
    const isPass = index === passIndex;
    // The name of the pass was set clear of the trail and the skyline by
    // its letters; its box is a whole line high, so only the checkpoints
    // are tested again.
    const clear =
      [copy, plate, runnerBox].every(
        (obstacle) => !obstacle || !intersects(box, obstacle, 12),
      ) &&
      (isPass || (!crosses(trail, box, 2) && !crosses(rim, box, 2)));
    const fits = inFrame && clear && !leftOut.has(label.dataset.label ?? "");
    label.dataset.fit = fits ? "in" : "out";
  });

  return {
    entry: framing.entry,
    litFrom: framing.litFrom,
    arrival: computeArrival(framing.mark),
    scale,
    left: framing.left,
    top: framing.top,
    figure,
    stride: (STRIDE_LENGTH * framing.mark) / SCENE.course.length,
    sunRise: -SUN_RISE * scale,
  };
}

/**
 * What the scroll writes to, each value on the element that shows it: the
 * planes of the light (the stars, first light, the sun), the legs of the
 * run, the lit cores of the marks, the runner's layer and the caption.
 * Never the stage or the journey's plane: a value set there would restyle,
 * and repaint, everything drawn under it at every frame.
 */
type RunTargets = {
  stars: SVGElement | null;
  dawn: SVGElement | null;
  sun: SVGElement | null;
  legs: SVGElement[];
  /** The lit cores: the checkpoints in order, then the pass. */
  marks: SVGElement[];
  runner: SVGSVGElement | null;
  figure: SVGGElement | null;
  /** The headlamp's cone, which pales as the day comes. */
  beam: SVGElement | null;
  caption: HTMLElement | null;
};

/** What is on screen, by element or by name, so a frame writes only what
 * has changed. */
type Shown = Map<Element | string, string>;

function findRunTargets(stage: HTMLElement): RunTargets {
  return {
    stars: stage.querySelector<SVGElement>(".mountain-stars"),
    dawn: stage.querySelector<SVGElement>(".mountain-dawn"),
    sun: stage.querySelector<SVGElement>(".mountain-sun"),
    legs: Array.from(stage.querySelectorAll<SVGElement>(".mountain-route-leg")),
    marks: [
      ...SCENE.course.checkpoints.map((_, index) =>
        stage.querySelector<SVGElement>(`.mountain-checkpoint-${index + 1}-lit`),
      ),
      stage.querySelector<SVGElement>(".mountain-pass-lit"),
    ].filter((mark): mark is SVGElement => mark !== null),
    runner: stage.querySelector<SVGSVGElement>(".mountain-runner-layer"),
    figure: stage.querySelector<SVGGElement>(".mountain-cinematic-runner"),
    beam: stage.querySelector<SVGElement>(".mountain-runner-layer .mountain-runner-beam"),
    caption: stage.querySelector<HTMLElement>(".hero-plate"),
  };
}

/** Where the runner's layer stands on the stage: a transform, in pixels. */
export function computeRunnerTransform(
  course: Pick<Course, "scale" | "left" | "top" | "figure">,
  runFraction: number,
): string {
  const placement = computeRunnerPlacement(sampleCourse(runFraction));
  const x = (placement.x - course.left) * course.scale + RUNNER_BOX.left * course.figure;
  const y = (placement.y - course.top) * course.scale + RUNNER_BOX.top * course.figure;
  const flip = placement.facing === 1 ? "" : " scaleX(-1)";
  return `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0) rotate(${placement.rotate.toFixed(1)}deg)${flip}`;
}

/** An opacity as the page writes it: three decimals at most. */
function opacityText(value: number): string {
  return String(Math.round(value * 1000) / 1000);
}

/** Applies a value, unless it is already the one on screen. */
function write(shown: Shown, key: Element | string | null, value: string, apply: () => void) {
  if (key === null || shown.get(key) === value) {
    return;
  }
  apply();
  shown.set(key, value);
}

function applyRun(
  targets: RunTargets,
  shown: Shown,
  vars: MultiplaneCameraVars,
  courseFraction: number,
  course: Course | null,
) {
  // Each value on the element that shows it, as an opacity or a transform:
  // a custom property would restyle the element and all it holds.
  const setOpacity = (element: SVGElement | null, value: number) => {
    const opacity = opacityText(value);
    write(shown, element, opacity, () => {
      if (element) {
        element.style.opacity = opacity;
      }
    });
  };
  setOpacity(targets.stars, vars.stars);
  setOpacity(targets.dawn, vars.dawn);
  // The headlamp's cone, on the runner's own small layer.
  setOpacity(targets.beam, BEAM_OPACITY * vars.beam);
  write(shown, targets.caption && "--hero-hint-opacity", vars.hint.toFixed(3), () =>
    targets.caption?.style.setProperty("--hero-hint-opacity", vars.hint.toFixed(3)),
  );
  if (course) {
    const { sun } = targets;
    const rise = `translate3d(0, ${(vars.sun * course.sunRise).toFixed(2)}px, 0)`;
    write(shown, sun, rise, () => {
      if (sun) {
        sun.style.transform = rise;
      }
    });
  }

  // The runner stops beside the pass; the trail is lit behind him, up to
  // where he stands, and the pass lights as he arrives.
  const run = Math.min(courseFraction, course?.arrival ?? 1);
  const litFrom = course?.litFrom ?? 0;
  targets.legs.forEach((leg, index) => {
    setOpacity(leg, computeLegLight(run, index, targets.legs.length, litFrom));
  });
  const ats = [...SCENE.course.checkpoints.map((checkpoint) => checkpoint.at), 1];
  targets.marks.forEach((mark, index) => {
    setOpacity(mark, computeMarkLight(courseFraction, ats[index] ?? 1));
  });

  if (!course) {
    return;
  }
  const { runner, figure } = targets;
  const transform = computeRunnerTransform(course, run);
  write(shown, runner && "transform", transform, () => {
    if (runner) {
      runner.style.transform = transform;
    }
  });
  const stride = Math.floor(run / course.stride) % 2 === 0 ? "a" : "b";
  write(shown, figure && "stride", stride, () => {
    if (figure) {
      figure.dataset.stride = stride;
    }
  });
}

/** One value of the run, as the scroll's progress (0 to 1) sets it. */
type ProgressCurve = (progress: number) => number;

/**
 * An opacity that rises between two points of the scroll's progress (a leg
 * of the run, a mark): animated over that stretch of the scroll only, so
 * the hundred legs cost the page nothing while the runner is elsewhere.
 */
export type RunRamp = {
  from: number;
  to: number;
  /** Opacities at even steps from `from` to `to` (the run eases within). */
  opacity: number[];
};

/** Steps of a ramp: enough for its light to stay with the runner where the
 * run eases, at the pass. */
const RAMP_STEPS = 4;

/**
 * Keyframes of the whole run, one list per element that moves, laid on the
 * scroll's progress (offset 0 where the stage sticks, 1 where it lets go).
 * The same values applyRun writes at each frame, so the compositor can run
 * them on the scroll alone. A constant is a number: written once, at
 * layout, not animated.
 */
export type RunKeyframes = {
  stars: Keyframe[];
  dawn: Keyframe[];
  sun: Keyframe[];
  beam: Keyframe[];
  cue: Keyframe[];
  runner: Keyframe[];
  /** The two strides, by opacity: one shows while the other hides. */
  strides: [Keyframe[], Keyframe[]];
  legs: (RunRamp | number)[];
  marks: (RunRamp | number)[];
};

/** Samples of the smooth values (the light, the sun, the runner's way). */
const TIMELINE_SAMPLES = 400;

/** The first progress at which a rising curve reaches a value, or null if
 * it never does. */
function firstProgress(curve: ProgressCurve, value: number): number | null {
  if (curve(0) >= value) {
    return 0;
  }
  if (curve(1) < value) {
    return null;
  }
  let low = 0;
  let high = 1;
  for (let step = 0; step < 40; step += 1) {
    const middle = (low + high) / 2;
    if (curve(middle) >= value) {
      high = middle;
    } else {
      low = middle;
    }
  }
  return high;
}

/** Samples a value at even steps of progress, keeping only the keyframes
 * where it changes (the first and last of a still stretch). */
function sampledKeyframes(
  property: "opacity" | "transform",
  value: (progress: number) => number | string,
): Keyframe[] {
  const frames: Keyframe[] = [];
  for (let index = 0; index <= TIMELINE_SAMPLES; index += 1) {
    const offset = index / TIMELINE_SAMPLES;
    const current = value(offset);
    const last = frames[frames.length - 1];
    const beforeLast = frames[frames.length - 2];
    if (
      last &&
      beforeLast &&
      last[property] === current &&
      beforeLast[property] === current
    ) {
      last.offset = offset;
    } else {
      frames.push({ offset, [property]: current });
    }
  }
  return frames;
}

/** An opacity that rises from 0 to 1 between two levels of a rising curve
 * (a leg of the run, a mark), or the constant it holds over the run. */
function rampBetween(
  curve: ProgressCurve,
  light: (level: number) => number,
  from: number,
  to: number,
): RunRamp | number {
  const start = firstProgress(curve, from);
  if (start === null) {
    // Never reached.
    return light(curve(0));
  }
  // Where it is fully lit, or where the run stops short of that.
  const end = firstProgress(curve, Math.min(to, curve(1))) ?? 1;
  const opacity = Array.from({ length: RAMP_STEPS + 1 }, (_, step) =>
    light(curve(start + ((end - start) * step) / RAMP_STEPS)),
  );
  const first = opacity[0] ?? 0;
  return opacity.every((value) => value === first)
    ? first
    : { from: start, to: end, opacity };
}

/**
 * The run as keyframes on the scroll's progress, for a framing. The light
 * and the runner's way are sampled; the strides switch, and the runner
 * turns round on a switchback, at the exact progress where they do, by two
 * keyframes at one offset; the legs and the marks light between the two
 * points of progress where the runner enters and leaves them.
 */
export function planRunKeyframes(course: Course, legCount: number): RunKeyframes {
  const varsAt = (progress: number) => computeMultiplaneVars(progress);
  const reached: ProgressCurve = (progress) =>
    computeCourseFraction(varsAt(progress).route, course.entry);
  const run: ProgressCurve = (progress) => Math.min(reached(progress), course.arrival);

  // The runner's way, turned round where the course does.
  const facingAt = (progress: number) =>
    computeRunnerPlacement(sampleCourse(run(progress))).facing;
  const runner: Keyframe[] = [];
  for (let index = 0; index <= TIMELINE_SAMPLES; index += 1) {
    const offset = index / TIMELINE_SAMPLES;
    if (index > 0 && facingAt(offset) !== facingAt((index - 1) / TIMELINE_SAMPLES)) {
      let low = (index - 1) / TIMELINE_SAMPLES;
      let high = offset;
      for (let step = 0; step < 30; step += 1) {
        const middle = (low + high) / 2;
        if (facingAt(middle) === facingAt(low)) {
          low = middle;
        } else {
          high = middle;
        }
      }
      runner.push(
        { offset: high, transform: computeRunnerTransform(course, run(low)) },
        { offset: high, transform: computeRunnerTransform(course, run(high)) },
      );
    }
    runner.push({ offset, transform: computeRunnerTransform(course, run(offset)) });
  }

  // The strides: a switch at every stride's length of the run.
  const strideAt = (progress: number) => Math.floor(run(progress) / course.stride);
  const firstStride = strideAt(0);
  const showing = (stride: number, pose: 0 | 1) => (stride % 2 === pose ? 1 : 0);
  const strides: [Keyframe[], Keyframe[]] = [
    [{ offset: 0, opacity: showing(firstStride, 0) }],
    [{ offset: 0, opacity: showing(firstStride, 1) }],
  ];
  for (let stride = firstStride + 1; stride <= strideAt(1); stride += 1) {
    const offset = firstProgress(run, stride * course.stride);
    if (offset === null) {
      break;
    }
    ([0, 1] as const).forEach((pose) => {
      strides[pose].push(
        { offset, opacity: showing(stride - 1, pose) },
        { offset, opacity: showing(stride, pose) },
      );
    });
  }
  ([0, 1] as const).forEach((pose) => {
    strides[pose].push({ offset: 1, opacity: showing(strideAt(1), pose) });
  });

  const litFrom = course.litFrom;
  const ats = [...SCENE.course.checkpoints.map((checkpoint) => checkpoint.at), 1];

  return {
    stars: sampledKeyframes("opacity", (progress) => varsAt(progress).stars),
    dawn: sampledKeyframes("opacity", (progress) => varsAt(progress).dawn),
    sun: sampledKeyframes(
      "transform",
      (progress) => `translate3d(0, ${(varsAt(progress).sun * course.sunRise).toFixed(2)}px, 0)`,
    ),
    beam: sampledKeyframes("opacity", (progress) => BEAM_OPACITY * varsAt(progress).beam),
    cue: sampledKeyframes("opacity", (progress) => varsAt(progress).hint),
    runner,
    strides,
    legs: Array.from({ length: legCount }, (_, index) =>
      rampBetween(
        run,
        (fraction) => computeLegLight(fraction, index, legCount, litFrom),
        Math.max(index / legCount, litFrom),
        (index + 1) / legCount,
      ),
    ),
    marks: ats.map((at) =>
      rampBetween(
        reached,
        (fraction) => computeMarkLight(fraction, at),
        at - MARK_RAMP,
        at,
      ),
    ),
  };
}

/**
 * Hands the run to the compositor: one animation per element that moves,
 * on the page's scroll from where the stage sticks to where it lets go.
 * Returns them, or an empty list where the browser has no scroll timelines
 * (the camera then writes each frame itself).
 */
function startRunAnimations(
  stage: HTMLElement,
  targets: RunTargets,
  course: Course,
  scroll: { startY: number; range: number },
): Animation[] {
  const scroller = document.scrollingElement;
  if (
    typeof ScrollTimeline !== "function" ||
    typeof stage.animate !== "function" ||
    !scroller ||
    !(scroll.range > 0)
  ) {
    return [];
  }
  const timeline = new ScrollTimeline({ source: scroller, axis: "block" });
  // A stretch of the run, as the scroll positions it runs between.
  const over = (from: number, to: number): KeyframeAnimationOptions => ({
    timeline,
    fill: "both",
    easing: "linear",
    rangeStart: `${(scroll.startY + from * scroll.range).toFixed(2)}px`,
    rangeEnd: `${(scroll.startY + Math.max(to * scroll.range, from * scroll.range + 0.01)).toFixed(2)}px`,
  });
  const plan = planRunKeyframes(course, targets.legs.length);
  const animations: Animation[] = [];
  const run = (
    element: Element | null | undefined,
    frames: Keyframe[] | RunRamp | number,
  ) => {
    if (!element) {
      return;
    }
    if (typeof frames === "number") {
      (element as SVGElement).style.opacity = opacityText(frames);
    } else if (Array.isArray(frames)) {
      animations.push(element.animate(frames, over(0, 1)));
    } else {
      animations.push(
        element.animate(
          frames.opacity.map((opacity) => ({ opacity })),
          over(frames.from, frames.to),
        ),
      );
    }
  };
  run(targets.stars, plan.stars);
  run(targets.dawn, plan.dawn);
  run(targets.sun, plan.sun);
  run(targets.beam, plan.beam);
  run(targets.caption?.querySelector(".hero-plate-cue"), plan.cue);
  run(targets.runner, plan.runner);
  run(targets.figure?.querySelector(".mountain-runner-pose-a"), plan.strides[0]);
  run(targets.figure?.querySelector(".mountain-runner-pose-b"), plan.strides[1]);
  targets.legs.forEach((leg, index) => run(leg, plan.legs[index] ?? 0));
  targets.marks.forEach((mark, index) => run(mark, plan.marks[index] ?? 0));
  return animations;
}

/** What the camera frames the scene by, besides the stage and the shell. */
const observeCopy = (stage: HTMLElement) => {
  const copy = stage.querySelector(".hero-content");
  return copy ? [copy] : [];
};

export function useMultiplaneCamera({
  sceneRef,
  isReducedMotion,
  compactLayout,
}: UseMultiplaneCameraOptions) {
  const courseRef = useRef<Course | null>(null);
  const targetsRef = useRef<RunTargets | null>(null);
  const shownRef = useRef<Shown>(new Map());
  const lastProgressRef = useRef<number | null>(null);
  /** The run on the compositor, when the browser has scroll timelines. */
  const animationsRef = useRef<Animation[]>([]);

  const render = useCallback<CinematicProgressRenderer>(
    (stage, progress, reducedMotion) => {
      const vars = computeMultiplaneVars(progress, reducedMotion);
      const course = courseRef.current;
      const courseFraction = computeCourseFraction(
        vars.route,
        course?.entry ?? 0,
        reducedMotion,
      );
      lastProgressRef.current = vars.progress;
      if (animationsRef.current.length > 0 && !reducedMotion) {
        // The compositor runs the scroll: nothing to write.
        return;
      }
      targetsRef.current ??= findRunTargets(stage);
      applyRun(targetsRef.current, shownRef.current, vars, courseFraction, course);
    },
    [],
  );

  /**
   * Frames the scene again and puts the runner back on the course. Needed
   * whenever the framing changes without a scroll: the scene mounting, a
   * resize, fonts arriving, or the switch between wide and compact framing.
   * It renders the current scroll position itself, so the scene's first
   * paint is already in place.
   */
  const refresh = useCallback(() => {
    const host = findSceneHost(sceneRef.current);
    if (!host) {
      return;
    }
    const { stage } = host;

    for (const animation of animationsRef.current) {
      animation.cancel();
    }
    animationsRef.current = [];
    const course = frameScene(stage, compactLayout);
    courseRef.current = course;
    const targets = findRunTargets(stage);
    targetsRef.current = targets;
    // A new framing writes everything again.
    shownRef.current = new Map();
    let progress = lastProgressRef.current ?? 0;
    if (!isReducedMotion) {
      const scroll = measureCinematicScroll(host);
      progress = computeCinematicProgress(window.scrollY, scroll.startY, scroll.range);
      if (course) {
        animationsRef.current = startRunAnimations(stage, targets, course, scroll);
      }
    }
    render(stage, progress, isReducedMotion);
  }, [compactLayout, isReducedMotion, render, sceneRef]);

  useLayoutEffect(() => {
    refresh();
    // The legend and the copy are measured in their own fonts.
    const fonts = typeof document === "undefined" ? undefined : document.fonts;
    fonts?.addEventListener("loadingdone", refresh);

    return () => {
      fonts?.removeEventListener("loadingdone", refresh);
      for (const animation of animationsRef.current) {
        animation.cancel();
      }
      animationsRef.current = [];
      courseRef.current = null;
      targetsRef.current = null;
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
