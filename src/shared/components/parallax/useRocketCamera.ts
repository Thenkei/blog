import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type RefObject,
} from "react";
import {
  computeCinematicProgress,
  useCinematicScroll,
  type CinematicProgressRenderer,
} from "./useCinematicScroll";
import { SPACE_COURSE } from "./spaceCourse";
import {
  SPACE_MOON,
  SPACE_PLANET,
  SPACE_VIEW_HEIGHTS,
  SPACE_VIEW_RIGHT,
  SPACE_VIEW_TOPS,
  type SceneClearing,
  type SpaceFraming,
} from "./spaceFraming";

type UseRocketCameraOptions = {
  shellRef: RefObject<HTMLElement | null>;
  stageRef: RefObject<HTMLElement | null>;
  enabled: boolean;
  isReducedMotion: boolean;
  framing: SpaceFraming;
};

/**
 * What the scroll does to the Space scene, for one scroll position.
 *
 * The stars do not move: they are at infinity, and the copy lives with them.
 * The planet and the flight are one coordinate system on two planes; the
 * camera follows the ship up towards the moon, so both planes sink a little,
 * together, while the ship flies its course. At the end the ship reaches the
 * moon's orbit, which lights up. Every vertical offset is a share of the stage
 * height, so it is the same distance in scene units in every framing.
 */
export type RocketCameraVars = {
  /** Scroll through the pinned stage, from 0 to 1. */
  progress: number;
  /** How far along the visible course the ship is, from 0 to 1. */
  routeProgress: number;
  /** Offset of the planet and flight planes, % of the stage height. */
  sink: number;
  /** Opacity of the lit orbit around the moon: the arrival. */
  arrival: number;
};

/** Where the ship is when the scroll begins: the comp's fifth of the course. */
export const FLIGHT_START = 0.2;
/**
 * The reduced-motion poster: the ship past the first checkpoint it can show,
 * its wake behind it, the dotted course ahead and the moon at its end.
 */
export const POSTER_ROUTE = 0.55;

/** How far the planet and the flight sink over the whole scroll, in scene units. */
export const SPACE_SINK = 40;
/** The orbit lights up over the last stretch of the flight. */
const ARRIVAL_FROM = 0.84;

/**
 * The ship's size in each framing (the comp: 1.15, and 1.25 times that on
 * phones). The portrait and low crops show the scene smaller, so the ship is
 * drawn larger there to keep its size on screen.
 */
export const SHIP_SCALE: Record<SpaceFraming, number> = {
  wide: 1.15,
  portrait: 1.44,
  low: 1.8,
};

/** Screen pixels kept between the frame edges and the first point of the course. */
const ENTRY_MARGIN_PX = 36;
/** Screen pixels kept between the moon's orbit and the header. */
const HEADER_CLEARANCE_PX = 16;
/**
 * Screen pixels kept between a line of copy and what passes under it: the
 * moon's orbit, the course and the ship.
 */
const COPY_CLEARANCE_PX = 24;
/**
 * A line of copy that ends closer than this to the left of the orbit counts
 * as over it: the moon goes under it rather than beside its last word.
 */
const COPY_SIDE_CLEARANCE_PX = 48;
/** Screen pixels kept between the planet's limb and the hero copy. */
const PLANET_CLEARANCE_PX = 16;
/**
 * Starless sky around each line of hero copy: at least this many screen
 * pixels, and half the line's height around a larger line (the title), so
 * that no star reads as a full stop.
 */
const CLEARING_MARGIN_PX = 24;
/** Scene units either side of the ship, to read the course's direction. */
const HEADING_SPAN = 8;

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

function smoothstep(start: number, end: number, value: number): number {
  const progress = clamp((value - start) / (end - start), 0, 1);
  return progress * progress * (3 - 2 * progress);
}

export const computeRocketProgress = computeCinematicProgress;

function toStageShare(units: number, framing: SpaceFraming): number {
  return (units / SPACE_VIEW_HEIGHTS[framing]) * 100;
}

export function computeRocketVars(
  progress: number,
  framing: SpaceFraming,
  reducedMotion = false,
): RocketCameraVars {
  if (reducedMotion) {
    // A composed still, with the camera at rest.
    return { progress: 0, routeProgress: POSTER_ROUTE, sink: 0, arrival: 0 };
  }

  const p = clamp(progress, 0, 1);
  // Steady, with a little ease at both ends of the flight.
  const flight = p * 0.75 + smoothstep(0, 1, p) * 0.25;

  return {
    progress: p,
    routeProgress: FLIGHT_START + (1 - FLIGHT_START) * flight,
    // The planes keep moving to the very end: no dead scroll before the
    // stage lets go and the page takes over.
    sink: toStageShare(SPACE_SINK * p, framing),
    arrival: smoothstep(ARRIVAL_FROM, 1, p),
  };
}

/**
 * The course as a table of points (spaceCourse.ts, generated with the
 * drawing): the scroll path only interpolates in it, and nothing reads SVG
 * geometry, while scrolling or ever.
 */
export type CourseTable = {
  /** Length of the course, in scene units. */
  readonly length: number;
  /** Scene units between two points of the table. */
  readonly step: number;
  /** x0, y0, x1, y1, ...: the point at i * step, and the end. */
  readonly points: readonly number[];
};

export type ScenePoint = { x: number; y: number };

export function pointOnCourse(course: CourseTable, length: number): ScenePoint {
  const target = clamp(length, 0, course.length);
  const lastStep = Math.max(0, course.points.length / 2 - 2);
  const index = Math.min(Math.floor(target / course.step), lastStep);
  // Every step is `step` long but the last, which ends at the course's end.
  const start = index * course.step;
  const end = Math.min(start + course.step, course.length);
  const share = end > start ? (target - start) / (end - start) : 0;
  const x0 = course.points[index * 2] ?? 0;
  const y0 = course.points[index * 2 + 1] ?? 0;
  const x1 = course.points[index * 2 + 2] ?? x0;
  const y1 = course.points[index * 2 + 3] ?? y0;

  return { x: x0 + (x1 - x0) * share, y: y0 + (y1 - y0) * share };
}

/** The window the stage fills, and where the framing puts the scene in it. */
export type StageFrame = {
  framing: SpaceFraming;
  /** Stage size, in px. */
  width: number;
  height: number;
  /** How much lower the planet and flight planes sit (computeSceneDrop), in px. */
  drop: number;
};

/** Screen px per scene unit. */
export function frameScale(frame: StageFrame): number {
  return frame.height / SPACE_VIEW_HEIGHTS[frame.framing];
}

/** A scene point on the stage, in px, for the planes at rest plus the drop. */
export function toStagePoint(frame: StageFrame, point: ScenePoint): ScenePoint {
  const scale = frameScale(frame);
  return {
    x: frame.width - (SPACE_VIEW_RIGHT - point.x) * scale,
    y: (point.y - SPACE_VIEW_TOPS[frame.framing]) * scale + frame.drop,
  };
}

/**
 * Where the visible course begins. On narrow and short frames the start of
 * the course is outside the picture, so the flight begins where the course
 * first enters it, a margin inside the left and bottom edges.
 */
export function computeCourseEntry(course: CourseTable, frame: StageFrame): number {
  const scale = frameScale(frame);
  if (!(scale > 0)) {
    return 0;
  }

  const left = SPACE_VIEW_RIGHT - (frame.width - ENTRY_MARGIN_PX) / scale;
  const bottom =
    SPACE_VIEW_TOPS[frame.framing] +
    (frame.height - frame.drop - ENTRY_MARGIN_PX) / scale;
  const count = course.points.length / 2;

  for (let index = 0; index < count; index += 1) {
    const x = course.points[index * 2] ?? 0;
    const y = course.points[index * 2 + 1] ?? 0;
    if (x >= left && y <= bottom) {
      return Math.min(index * course.step, course.length);
    }
  }

  return course.length;
}

export type ShipPose = {
  x: number;
  y: number;
  /** Direction of flight, in degrees (0 points right, clockwise on screen). */
  rotate: number;
  scale: number;
  /** Share of the whole course behind the ship, from 0 to 1. */
  routeFraction: number;
};

/** Where the ship is for a share of the visible course. */
export function locateShip(
  course: CourseTable,
  entry: number,
  routeProgress: number,
  framing: SpaceFraming,
): ShipPose {
  const length = entry + clamp(routeProgress, 0, 1) * (course.length - entry);
  const here = pointOnCourse(course, length);
  const from = pointOnCourse(course, Math.max(0, length - HEADING_SPAN));
  const to = pointOnCourse(course, Math.min(course.length, length + HEADING_SPAN));

  return {
    x: here.x,
    y: here.y,
    rotate: (Math.atan2(to.y - from.y, to.x - from.x) * 180) / Math.PI,
    scale: SHIP_SCALE[framing],
    routeFraction: course.length > 0 ? length / course.length : 0,
  };
}

export function formatShipTransform(pose: ShipPose): string {
  return (
    `translate(${pose.x.toFixed(1)} ${pose.y.toFixed(1)}) ` +
    `rotate(${pose.rotate.toFixed(1)}) scale(${pose.scale.toFixed(3)})`
  );
}

/**
 * The ink of one line of hero copy (title, tagline or signal link), in px
 * from the stage's top left corner.
 */
export type CopyBox = { left: number; top: number; right: number; bottom: number };

/**
 * How far the planet and flight planes must sit lower in the frame: enough
 * for the moon's orbit to stay clear of the header, and of any line of copy
 * that reaches over it (phones held upright), for the planet's limb to stay
 * clear of the copy's lower right corners (short, narrow windows), and for
 * the course to pass under the copy, never against it (landscape phones).
 * Zero in the comp's frames; in px, from sizes measured at layout, never
 * while scrolling. The planes only sink from there, away from the copy.
 */
export function computeSceneDrop(
  frame: Omit<StageFrame, "drop">,
  headerHeight: number,
  copy: readonly CopyBox[],
  course: CourseTable = SPACE_COURSE,
): number {
  const atRest = { ...frame, drop: 0 };
  const scale = frameScale(atRest);
  if (!(scale > 0)) {
    return 0;
  }

  const orbitTop = toStagePoint(atRest, {
    x: SPACE_MOON.x - SPACE_MOON.orbit,
    y: SPACE_MOON.y - SPACE_MOON.orbit,
  });
  const centre = toStagePoint(atRest, { x: SPACE_PLANET.x, y: SPACE_PLANET.y });
  const reach = SPACE_PLANET.r * scale + PLANET_CLEARANCE_PX;
  let drop = headerHeight + HEADER_CLEARANCE_PX - orbitTop.y;

  for (const box of copy) {
    if (box.right + COPY_SIDE_CLEARANCE_PX > orbitTop.x) {
      drop = Math.max(drop, box.bottom + COPY_CLEARANCE_PX - orbitTop.y);
    }

    // The nearest point of the line to the planet's centre is its lower
    // right corner (the centre is always further right and lower).
    const across = Math.max(0, centre.x - box.right);
    if (across < reach) {
      drop = Math.max(
        drop,
        box.bottom + Math.sqrt(reach * reach - across * across) - centre.y,
      );
    }
  }

  return Math.max(0, clearCourse(atRest, Math.max(0, drop), copy, course));
}

/**
 * The course, and the ship on it, keep COPY_CLEARANCE_PX from the ink of
 * every line of copy, all through the flight: a point of the course on the
 * stage stays above a line it runs beside until the planes have sunk all
 * the way, or passes under it from the start. A drop asked for elsewhere can
 * bring a point down onto a line; the planes then go lower still, and the
 * course passes under it. Each pass only lowers the planes, so this ends.
 */
function clearCourse(
  atRest: StageFrame,
  minimum: number,
  copy: readonly CopyBox[],
  course: CourseTable,
): number {
  const sink = SPACE_SINK * frameScale(atRest);
  const count = course.points.length / 2;
  let drop = minimum;

  for (let pass = 0; pass < 16; pass += 1) {
    const before = drop;
    for (let index = 0; index < count; index += 1) {
      const point = toStagePoint(atRest, {
        x: course.points[index * 2] ?? 0,
        y: course.points[index * 2 + 1] ?? 0,
      });
      if (point.x < 0 || point.x > atRest.width) {
        continue;
      }

      for (const box of copy) {
        const across = Math.max(0, box.left - point.x, point.x - box.right);
        if (across >= COPY_CLEARANCE_PX) {
          continue;
        }

        const reach = Math.sqrt(COPY_CLEARANCE_PX * COPY_CLEARANCE_PX - across * across);
        const above = point.y + drop + sink <= box.top - reach;
        const under = point.y + drop >= box.bottom + reach;
        if (!above && !under) {
          drop = box.bottom + reach - point.y;
        }
      }
    }
    if (drop === before) {
      break;
    }
  }

  return drop;
}

/**
 * The sky around each line of copy, in the stars plane's units (it never
 * moves), with a margin: the scene draws no star there (SpaceScene.tsx).
 * Rounded out to whole units, so that the same layout gives equal boxes.
 */
export function computeStarClearings(
  frame: Omit<StageFrame, "drop">,
  copy: readonly CopyBox[],
): SceneClearing[] {
  const atRest = { ...frame, drop: 0 };
  if (!(frameScale(atRest) > 0)) {
    return [];
  }

  return copy.map((box) => {
    const margin = Math.max(CLEARING_MARGIN_PX, (box.bottom - box.top) / 2);
    const from = toScenePoint(atRest, { x: box.left - margin, y: box.top - margin });
    const to = toScenePoint(atRest, { x: box.right + margin, y: box.bottom + margin });
    return [
      Math.floor(from.x),
      Math.floor(from.y),
      Math.ceil(to.x),
      Math.ceil(to.y),
    ] as const;
  });
}

/** A point of the stage, in px, back in scene units: toStagePoint's inverse. */
export function toScenePoint(frame: StageFrame, point: ScenePoint): ScenePoint {
  const scale = frameScale(frame);
  return {
    x: SPACE_VIEW_RIGHT - (frame.width - point.x) / scale,
    y: SPACE_VIEW_TOPS[frame.framing] + (point.y - frame.drop) / scale,
  };
}

function sameClearings(
  a: readonly SceneClearing[],
  b: readonly SceneClearing[],
): boolean {
  return (
    a.length === b.length &&
    a.every((box, index) => box.every((value, edge) => value === b[index]?.[edge]))
  );
}

const NO_CLEARINGS: readonly SceneClearing[] = [];

type FlightLayout = {
  /** The two planes that move, and the ship: written to on every frame. */
  planet: HTMLElement | null;
  flight: HTMLElement | null;
  ship: SVGGElement | null;
  frame: StageFrame;
  entry: number;
  clearings: SceneClearing[];
};

/** The hero copy's ink (its text, not its boxes), relative to the stage. */
function measureCopy(stage: HTMLElement): CopyBox[] {
  const parts = stage.querySelectorAll<HTMLElement>(
    ".hero-title, .hero-subtitle, .hero-signal",
  );
  if (parts.length === 0 || typeof document.createRange !== "function") {
    return [];
  }

  const range = document.createRange();
  // jsdom has ranges without geometry: no layout, nothing to keep clear.
  if (typeof range.getBoundingClientRect !== "function") {
    range.detach();
    return [];
  }

  const origin = stage.getBoundingClientRect();
  const boxes: CopyBox[] = [];
  for (const part of parts) {
    range.selectNodeContents(part);
    const box = range.getBoundingClientRect();
    if (box.width > 0 && box.height > 0) {
      boxes.push({
        left: box.left - origin.left,
        top: box.top - origin.top,
        right: box.right - origin.left,
        bottom: box.bottom - origin.top,
      });
    }
  }
  range.detach();

  return boxes;
}

function readHeaderHeight(stage: HTMLElement): number {
  const value = parseFloat(
    getComputedStyle(stage).getPropertyValue("--global-header-height"),
  );
  return Number.isFinite(value) ? value : 0;
}

/**
 * Measures the stage and the copy, and places the course in the frame:
 * where its visible part begins and how low the planet sits, and where the
 * sky must stay clear of stars. Called when the frame changes (scene ready,
 * resize, new framing, the copy reflowing), never while scrolling.
 */
function measureFlight(stage: HTMLElement, framing: SpaceFraming): FlightLayout {
  const size = { framing, width: stage.offsetWidth, height: stage.offsetHeight };
  const copy = measureCopy(stage);
  const drop = computeSceneDrop(size, readHeaderHeight(stage), copy);
  const frame = { ...size, drop };

  return {
    planet: stage.querySelector<HTMLElement>(".rocket-layer-planet"),
    flight: stage.querySelector<HTMLElement>(".rocket-layer-flight"),
    ship: stage.querySelector<SVGGElement>(".rocket-ship"),
    frame,
    entry: computeCourseEntry(SPACE_COURSE, frame),
    clearings: computeStarClearings(size, copy),
  };
}

/**
 * The offset of the planet and flight planes, in px: the sink, a share of
 * the stage height, on top of the drop.
 */
export function formatPlaneTransform(sink: number, frame: StageFrame): string {
  const offset = (sink / 100) * frame.height + frame.drop;
  return `translate3d(0, ${offset.toFixed(2)}px, 0)`;
}

/**
 * Draws one frame. Nothing is written on the stage: a custom property that
 * changed there would reach every gradient of the sky and the planet, and
 * the browser would paint them again on every frame. The planes get their
 * transform, the flight plane alone the custom properties its wake,
 * checkpoints and lit orbit read (it has no gradient), the ship its pose.
 */
function applyFrame(layout: FlightLayout | null, vars: RocketCameraVars, framing: SpaceFraming) {
  if (!layout) {
    return;
  }

  const pose = locateShip(SPACE_COURSE, layout.entry, vars.routeProgress, framing);
  const transform = formatPlaneTransform(vars.sink, layout.frame);
  layout.planet?.style.setProperty("transform", transform);
  if (layout.flight) {
    const { style } = layout.flight;
    style.setProperty("transform", transform);
    style.setProperty("--rocket-route", pose.routeFraction.toFixed(4));
    style.setProperty("--rocket-arrival", vars.arrival.toFixed(3));
  }
  layout.ship?.setAttribute("transform", formatShipTransform(pose));
}

export function useRocketCamera({
  shellRef,
  stageRef,
  enabled,
  isReducedMotion,
  framing,
}: UseRocketCameraOptions) {
  const layoutRef = useRef<FlightLayout | null>(null);
  /** The scroll position last drawn, so a new layout redraws the same frame. */
  const lastProgressRef = useRef(0);
  const [clearings, setClearings] = useState<readonly SceneClearing[]>(NO_CLEARINGS);

  /**
   * Re-measures the frame and redraws the current scroll position in it.
   * Needed whenever the frame changes without a scroll: the scene finishing
   * its lazy load, a resize, a new framing, the copy reflowing once its font
   * has loaded. Never called while scrolling.
   */
  const refresh = useCallback(() => {
    const stage = stageRef.current;
    if (!stage) {
      return;
    }

    const layout = measureFlight(stage, framing);
    layoutRef.current = layout;
    applyFrame(
      layout,
      computeRocketVars(lastProgressRef.current, framing, isReducedMotion),
      framing,
    );
    setClearings((current) =>
      sameClearings(current, layout.clearings) ? current : layout.clearings,
    );
  }, [framing, isReducedMotion, stageRef]);

  // Once the stage is in the DOM (the scene may already be there, from an
  // earlier visit or the preload), and again for each new framing.
  useLayoutEffect(() => {
    if (enabled) {
      refresh();
    }
  }, [enabled, refresh]);

  useEffect(() => {
    const stage = stageRef.current;
    if (!enabled || !stage || typeof ResizeObserver === "undefined") {
      return;
    }

    const observer = new ResizeObserver(refresh);
    observer.observe(stage);
    const copy = stage.querySelector(".hero-content");
    if (copy) {
      observer.observe(copy);
    }

    // A web font changes the width of the copy's ink, not of its boxes: the
    // observer would not see it.
    const fonts = typeof document === "undefined" ? undefined : document.fonts;
    let active = true;
    fonts?.addEventListener?.("loadingdone", refresh);
    void fonts?.ready?.then(() => {
      if (active) {
        refresh();
      }
    });

    return () => {
      active = false;
      observer.disconnect();
      fonts?.removeEventListener?.("loadingdone", refresh);
      layoutRef.current = null;
    };
  }, [enabled, refresh, stageRef]);

  const renderProgress = useCallback<CinematicProgressRenderer>(
    (_stage, progress, reducedMotion) => {
      lastProgressRef.current = progress;
      applyFrame(layoutRef.current, computeRocketVars(progress, framing, reducedMotion), framing);
    },
    [framing],
  );

  useCinematicScroll({
    shellRef,
    stageRef,
    enabled,
    isReducedMotion,
    renderProgress,
  });

  return { refresh, clearings };
}
