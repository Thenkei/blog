import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  type RefObject,
} from "react";
import {
  computeCinematicProgress,
  useCinematicScroll,
  type CinematicProgressRenderer,
} from "./useCinematicScroll";
import {
  MOUNTAIN_SUMMIT,
  MOUNTAIN_VIEW_HEIGHTS,
  MOUNTAIN_VIEW_TOPS,
  type MountainFraming,
} from "./mountainFraming";

type UseMultiplaneCameraOptions = {
  shellRef: RefObject<HTMLElement | null>;
  stageRef: RefObject<HTMLElement | null>;
  enabled: boolean;
  isReducedMotion: boolean;
  framing: MountainFraming;
};

/**
 * What the scroll does to the trail scene, for one scroll position.
 *
 * The sky does not move: it is at infinity, and the stars and the copy live
 * in it. The two mountain planes rise with the scroll, the near one twice as
 * far as the far one: the depth is in that difference alone, so each plane
 * only translates and is never painted again while the reader scrolls. The
 * runner climbs to the flag; the stars fade, the sun clears the ridge and
 * the massif warms up. The planes' offsets are shares of the stage height
 * and the sun's are scene units, so every move is the same distance in
 * scene units in every framing.
 */
export type MultiplaneCameraVars = {
  /** Scroll through the pinned stage, from 0 to 1. */
  progress: number;
  /** Offset of the far plane (ranges, massif), % of the stage height. */
  farShift: number;
  /** Offset of the near plane (slope, trail, runner), % of the stage height. */
  nearShift: number;
  /** How far along the visible route the runner is, from 0 to 1. */
  routeProgress: number;
  runnerScale: number;
  /** First light (0) to sunrise (1). */
  dawn: number;
  /** Horizontal offset of the sun, in scene units (negative: to the left). */
  sunDrift: number;
  /** Vertical offset of the sun, in scene units (negative: up). */
  sunShift: number;
  /** Opacity of the stars. */
  starlight: number;
  /** Opacity of the sunrise light on the massif's faces. */
  alpenglow: number;
};

export type TrailSample = {
  x: number;
  y: number;
  /** Direction of travel at this point (does not need to be normalised). */
  dx: number;
  dy: number;
};

export type RunnerPlacement = {
  x: number;
  y: number;
  /** Degrees, already signed for the direction the runner faces. */
  rotate: number;
  /** 1 when running towards the right, -1 on a switchback going left. */
  facing: 1 | -1;
};

/** Where the runner stands when the scroll begins (the comp's 7.5%). */
export const ROUTE_START = 0.075;
/**
 * The reduced-motion poster: the runner between the two checkpoints, the
 * last stars, the summits in alpenglow, and the sun still half hidden behind
 * the pass, where the comp draws it (any higher, it would graze the flag or
 * the ridge).
 */
const POSTER_ROUTE = 0.5;
const POSTER_DAWN = 0.5;
const POSTER_SUN = 0;

/** Camera travel over the whole scroll, in scene units. */
const FAR_RISE = 27;
const NEAR_RISE = 54;
/**
 * The sun climbs up and a little to the left, so that at sunrise its disc
 * stands clear of the frame edge, the ridge and the flag.
 */
const SUN_RISE = 160;
const SUN_DRIFT = 28;

/**
 * The runner's size at the start of the route; it shrinks by a third as the
 * trail recedes towards the pass. The portrait and low crops show the scene
 * smaller, so the runner is drawn larger there to keep its size on screen:
 * about 40px tall at 1440 x 900, 33px at 390 x 844, 24px at 844 x 390 (a
 * landscape phone, where the low crop draws the scene at a quarter of a
 * pixel per unit).
 */
const RUNNER_SCALE: Record<MountainFraming, number> = {
  wide: 1.45,
  portrait: 1.8,
  low: 2.8,
};
const RUNNER_RECESSION = 0.3;

/** The runner leans with the slope, but only part of the way. */
const SLOPE_LEAN = 0.35;
const MAX_LEAN_DEGREES = 14;
/** Screen pixels kept between the frame edge and the runner's first step. */
const ENTRY_MARGIN_PX = 36;
/** The climb ends this many scene units below the flag, beside its pole. */
const SUMMIT_STOP = 18;
/** Scene units between two samples of the trail table. */
const SAMPLE_STEP = 4;
/** Scene units covered by one stride pose. */
const STRIDE_LENGTH = 24;
/** Screen pixels kept between the hero copy and the summit below it. */
const SUMMIT_CLEARANCE_PX = 24;

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

function smoothstep(start: number, end: number, value: number): number {
  const progress = clamp((value - start) / (end - start), 0, 1);
  return progress * progress * (3 - 2 * progress);
}

export const computeCameraProgress = computeCinematicProgress;

function toStageShare(units: number, framing: MountainFraming): number {
  return (units / MOUNTAIN_VIEW_HEIGHTS[framing]) * 100;
}

function dawnVars(dawn: number, sun = dawn) {
  return {
    dawn,
    sunDrift: -SUN_DRIFT * sun,
    sunShift: -SUN_RISE * sun,
    starlight: 1 - smoothstep(0.08, 0.7, dawn),
    alpenglow: smoothstep(0.2, 0.95, dawn),
  };
}

function runnerScaleAt(routeProgress: number, framing: MountainFraming) {
  return RUNNER_SCALE[framing] * (1 + RUNNER_RECESSION * (ROUTE_START - routeProgress));
}

/**
 * How far the portrait scene must sit lower in its frame for the summit, at
 * the end of its rise, to stay clear of the hero copy above it. Zero unless
 * the window is short for its header: a phone under 360px wide (three-row
 * header), or a short browser window. In px, from the stage height and the
 * bottom of the copy, both measured at layout.
 */
export function computeSceneDrop(
  framing: MountainFraming,
  stageHeight: number,
  copyBottom: number,
): number {
  if (framing !== "portrait" || !(stageHeight > 0)) {
    return 0;
  }

  const scale = stageHeight / MOUNTAIN_VIEW_HEIGHTS.portrait;
  const summitAtEnd =
    (MOUNTAIN_SUMMIT.y - MOUNTAIN_VIEW_TOPS.portrait - FAR_RISE) * scale;

  return Math.max(0, copyBottom + SUMMIT_CLEARANCE_PX - summitAtEnd);
}

export function computeMultiplaneVars(
  progress: number,
  framing: MountainFraming,
  reducedMotion = false,
): MultiplaneCameraVars {
  if (reducedMotion) {
    // A composed still, with the camera at rest.
    return {
      progress: 0,
      farShift: 0,
      nearShift: 0,
      routeProgress: POSTER_ROUTE,
      runnerScale: runnerScaleAt(POSTER_ROUTE, framing),
      ...dawnVars(POSTER_DAWN, POSTER_SUN),
    };
  }

  const p = clamp(progress, 0, 1);
  // Steady, with a little ease at both ends of the climb.
  const climb = p * 0.75 + smoothstep(0, 1, p) * 0.25;
  const routeProgress = ROUTE_START + (1 - ROUTE_START) * climb;

  return {
    progress: p,
    // The planes keep moving to the very end: no dead scroll before the
    // stage lets go and the page takes over.
    farShift: -toStageShare(FAR_RISE * p, framing),
    nearShift: -toStageShare(NEAR_RISE * p, framing),
    routeProgress,
    runnerScale: runnerScaleAt(routeProgress, framing),
    ...dawnVars(smoothstep(0, 1, p)),
  };
}

/**
 * Where the runner starts. On narrow frames the trailhead is outside the
 * picture, so the run begins where the trail first enters it.
 */
export function computeTrailEntry(
  samples: readonly { x: number; length: number }[],
  visibleLeft: number,
): number {
  const first = samples[0];
  if (!first || first.x >= visibleLeft) {
    return 0;
  }

  return samples.find((sample) => sample.x >= visibleLeft)?.length ?? 0;
}

export function computeRunnerPlacement(sample: TrailSample): RunnerPlacement {
  const facing = sample.dx < 0 ? -1 : 1;
  const slopeDegrees =
    (Math.atan2(sample.dy, Math.abs(sample.dx)) * 180) / Math.PI;
  const lean = clamp(
    slopeDegrees * SLOPE_LEAN,
    -MAX_LEAN_DEGREES,
    MAX_LEAN_DEGREES,
  );

  return {
    x: sample.x,
    y: sample.y,
    rotate: lean * facing,
    facing,
  };
}

/**
 * The trail as a table of points, read from the real path once per layout
 * (scene ready, resize, new framing). The scroll path only interpolates in
 * it: no SVG geometry is read while scrolling.
 */
export type TrailTable = {
  /** Length of the trail, in scene units. */
  total: number;
  /** Length at which the visible route begins. */
  entry: number;
  /** Points every SAMPLE_STEP units from the trailhead. */
  xs: Float64Array;
  ys: Float64Array;
};

export function sampleTrail(
  total: number,
  pointAt: (length: number) => { x: number; y: number },
  visibleLeft: number,
): TrailTable {
  const count = Math.ceil(total / SAMPLE_STEP);
  const xs = new Float64Array(count + 1);
  const ys = new Float64Array(count + 1);
  const samples: { x: number; length: number }[] = [];

  for (let index = 0; index <= count; index += 1) {
    const length = Math.min(total, index * SAMPLE_STEP);
    const point = pointAt(length);
    xs[index] = point.x;
    ys[index] = point.y;
    samples.push({ x: point.x, length });
  }

  return {
    total,
    entry: computeTrailEntry(samples, visibleLeft),
    xs,
    ys,
  };
}

function pointOnTable(table: TrailTable, length: number) {
  const last = table.xs.length - 1;
  const position = clamp(length / SAMPLE_STEP, 0, last);
  const index = Math.min(Math.floor(position), Math.max(0, last - 1));
  const t = clamp(position - index, 0, 1);
  const x0 = table.xs[index] ?? 0;
  const y0 = table.ys[index] ?? 0;
  const x1 = table.xs[index + 1] ?? x0;
  const y1 = table.ys[index + 1] ?? y0;

  return { x: x0 + (x1 - x0) * t, y: y0 + (y1 - y0) * t };
}

export type RunnerPose = {
  placement: RunnerPlacement;
  /** Share of the whole trail behind the runner, from 0 to 1. */
  routeFraction: number;
  stride: "a" | "b";
};

/** Where the runner stands for a share of the visible route. */
export function locateRunner(
  table: TrailTable,
  routeProgress: number,
): RunnerPose {
  const { total, entry } = table;
  const end = Math.max(entry, total - SUMMIT_STOP);
  const length = entry + clamp(routeProgress, 0, 1) * (end - entry);
  // Strides are counted from where the climb starts, so the first frame
  // shows the comp's pose.
  const start = entry + ROUTE_START * (end - entry);
  const strides = Math.floor(Math.abs(length - start) / STRIDE_LENGTH);
  const here = pointOnTable(table, length);
  const from = pointOnTable(table, Math.max(0, length - 6));
  const to = pointOnTable(table, Math.min(total, length + 6));

  return {
    placement: computeRunnerPlacement({
      x: here.x,
      y: here.y,
      dx: to.x - from.x,
      dy: to.y - from.y,
    }),
    routeFraction: total > 0 ? length / total : 0,
    stride: strides % 2 === 0 ? "a" : "b",
  };
}

/** The stage the camera draws in, measured at layout. */
export type TrailFrame = {
  framing: MountainFraming;
  /** Height of the stage, px. */
  height: number;
  /** How much lower the drawing sits (computeSceneDrop), px. */
  drop: number;
};

/**
 * The transforms of the two planes and the sun for one frame, resolved in
 * px: a translation, never a scale, so the compositor moves the layers the
 * browser painted once.
 */
export function formatTrailTransforms(
  vars: MultiplaneCameraVars,
  frame: TrailFrame,
): { far: string; near: string; sun: string } {
  const unit = frame.height / MOUNTAIN_VIEW_HEIGHTS[frame.framing];
  const plane = (share: number) =>
    `translate3d(0, ${((share / 100) * frame.height + frame.drop).toFixed(2)}px, 0)`;

  return {
    far: plane(vars.farShift),
    near: plane(vars.nearShift),
    sun:
      `translate3d(${(vars.sunDrift * unit).toFixed(2)}px, ` +
      `${(vars.sunShift * unit + frame.drop).toFixed(2)}px, 0)`,
  };
}

/**
 * What the camera moves, found and measured once per layout (scene ready,
 * resize, new framing, the copy reflowing). The scroll path only writes.
 */
type TrailLayout = {
  frame: TrailFrame;
  far: HTMLElement | null;
  near: HTMLElement | null;
  sun: SVGSVGElement | null;
  stars: HTMLElement | null;
  alpenglow: SVGSVGElement | null;
  journey: SVGGElement | null;
  /** The runner and the trail table, where the engine has SVG geometry. */
  trail: { runner: SVGGElement; table: TrailTable } | null;
};

function measureTrail(stage: HTMLElement): TrailLayout["trail"] {
  const route = stage.querySelector<SVGPathElement>(".mountain-route-line");
  const runner = stage.querySelector<SVGGElement>(".mountain-cinematic-runner");
  const viewBox = route?.ownerSVGElement?.viewBox?.baseVal;

  // jsdom (tests) and very old engines do not implement SVG geometry: the
  // runner then stays on its static default pose.
  if (
    !route ||
    !runner ||
    !viewBox ||
    typeof route.getTotalLength !== "function" ||
    typeof route.getPointAtLength !== "function"
  ) {
    return null;
  }

  // Every plane is fitted to the stage height and anchored bottom-right.
  const scale = stage.offsetHeight / viewBox.height;
  const total = route.getTotalLength();
  if (!(scale > 0) || !(total > 0)) {
    return null;
  }

  const visibleLeft =
    viewBox.x +
    viewBox.width -
    stage.offsetWidth / scale +
    ENTRY_MARGIN_PX / scale;

  return {
    runner,
    table: sampleTrail(total, (length) => route.getPointAtLength(length), visibleLeft),
  };
}

/** Bottom of the hero copy, in px from the top of the stage (layout read). */
function measureCopyBottom(stage: HTMLElement): number {
  const lines = stage.querySelectorAll<HTMLElement>(".hero-title, .hero-subtitle");
  if (lines.length === 0) {
    return 0;
  }

  const top = stage.getBoundingClientRect().top;
  let bottom = 0;
  for (const line of lines) {
    bottom = Math.max(bottom, line.getBoundingClientRect().bottom - top);
  }
  return bottom;
}

/**
 * Measures the stage and finds the scene's moving parts. The drop is also
 * written on the stage, for the sky, which only moves with it: that is the
 * one value the stage carries, and it changes with the layout, never with
 * the scroll.
 */
function measureLayout(stage: HTMLElement, framing: MountainFraming): TrailLayout {
  const height = stage.offsetHeight;
  // To a tenth of a pixel, the same for the sky and the planes.
  const drop =
    Math.round(
      computeSceneDrop(framing, height, framing === "portrait" ? measureCopyBottom(stage) : 0) *
        10,
    ) / 10;
  const dropValue = `${drop.toFixed(1)}px`;
  if (stage.style.getPropertyValue("--trail-drop") !== dropValue) {
    stage.style.setProperty("--trail-drop", dropValue);
  }

  return {
    frame: { framing, height, drop },
    far: stage.querySelector<HTMLElement>(".mountain-layer-far"),
    near: stage.querySelector<HTMLElement>(".mountain-layer-near"),
    sun: stage.querySelector<SVGSVGElement>("svg.mountain-sunrise"),
    stars: stage.querySelector<HTMLElement>(".mountain-stars"),
    alpenglow: stage.querySelector<SVGSVGElement>("svg.mountain-alpenglow"),
    journey: stage.querySelector<SVGGElement>(".mountain-trail-journey"),
    trail: measureTrail(stage),
  };
}

/**
 * Draws one frame. Nothing is written on the stage: a custom property that
 * changed there would reach every gradient of the scene, and the browser
 * would paint both planes again on every frame. The planes and the sun get
 * their transform, the stars and the sunrise light on the massif (a small
 * SVG of its own) their opacity, the runner its pose, and the group of the
 * trail alone the --route-fraction its lit steps and checkpoints read.
 */
function applyFrame(layout: TrailLayout | null, vars: MultiplaneCameraVars) {
  if (!layout) {
    return;
  }

  const transforms = formatTrailTransforms(vars, layout.frame);
  layout.far?.style.setProperty("transform", transforms.far);
  layout.near?.style.setProperty("transform", transforms.near);
  layout.sun?.style.setProperty("transform", transforms.sun);
  layout.stars?.style.setProperty("opacity", vars.starlight.toFixed(3));
  layout.alpenglow?.style.setProperty("opacity", vars.alpenglow.toFixed(3));

  let routeFraction = vars.routeProgress;
  if (layout.trail) {
    const { runner, table } = layout.trail;
    const pose = locateRunner(table, vars.routeProgress);
    const { placement } = pose;
    const size = vars.runnerScale;
    runner.setAttribute(
      "transform",
      `translate(${placement.x.toFixed(1)} ${placement.y.toFixed(1)}) ` +
        `rotate(${placement.rotate.toFixed(1)}) ` +
        `scale(${(size * placement.facing).toFixed(3)} ${size.toFixed(3)})`,
    );
    if (runner.dataset.stride !== pose.stride) {
      runner.dataset.stride = pose.stride;
    }
    routeFraction = pose.routeFraction;
  }
  layout.journey?.style.setProperty("--route-fraction", routeFraction.toFixed(4));
}

export function useMultiplaneCamera({
  shellRef,
  stageRef,
  enabled,
  isReducedMotion,
  framing,
}: UseMultiplaneCameraOptions) {
  const layoutRef = useRef<TrailLayout | null>(null);
  /** The scroll position last drawn, so a new layout redraws the same frame. */
  const lastProgressRef = useRef(0);

  /**
   * Re-measures the stage, the trail and the copy, and redraws the current
   * frame on them. Needed whenever the frame changes without a scroll: the
   * scene finishing its lazy load, a resize, a new framing, the copy
   * reflowing once its font has loaded. Never called while scrolling.
   */
  const refresh = useCallback(() => {
    const stage = stageRef.current;
    if (!stage) {
      return;
    }

    const layout = measureLayout(stage, framing);
    layoutRef.current = layout;
    applyFrame(
      layout,
      computeMultiplaneVars(lastProgressRef.current, framing, isReducedMotion),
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

    return () => {
      observer.disconnect();
      layoutRef.current = null;
    };
  }, [enabled, refresh, stageRef]);

  const renderProgress = useCallback<CinematicProgressRenderer>(
    (_stage, progress, reducedMotion) => {
      lastProgressRef.current = progress;
      applyFrame(layoutRef.current, computeMultiplaneVars(progress, framing, reducedMotion));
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

  return { refresh };
}
