import { useCallback, useEffect, useLayoutEffect, useRef, type RefObject } from "react";
import { useTranslation } from "react-i18next";
import {
  computeCinematicProgress,
  measureCinematicTrack,
  useCinematicScroll,
  type CinematicProgressRenderer,
} from "./useCinematicScroll";
import {
  MAP_EXTENT,
  PROFILE_SEGMENTS,
  READOUT_FADE,
  READOUT_GAP,
  READOUT_LEADER,
  READOUT_RING,
  ROUTE_SEGMENTS,
  altitudeAt,
  cameraTransform,
  computeReadoutPlan,
  computeTrailJourney,
  formatReadout,
  layerScale,
  profileX,
  profileY,
  projectToWindow,
  readoutLeft,
  readoutPlaceAt,
  readoutSpan,
  routePointAt,
  segmentOpacity,
  type PlateSize,
  type ReadoutBox,
  type ReadoutCover,
  type ReadoutLettering,
  type ReadoutPlan,
  type TrailJourneyState,
} from "./trailJourney";
import { TRAIL_SHEET } from "./trailRoute";
import { measureTitleBlock, offsetWithin, showTitleBlock, titleBlockShown } from "./stageCopy";

/**
 * The scroll camera of the Trail plate.
 *
 * `useCinematicScroll` turns the scroll of the shell into a progress from 0
 * to 1 (one passive listener, one animation frame); `computeTrailJourney`
 * turns the progress into a state (camera frame, runner, clock, what is lit);
 * this hook writes the state as transforms and opacities, nothing else.
 *
 * Everything it needs from the layout (the plate's size, the readout's width,
 * the elements) is read once, when the plate is laid out: on mount, on
 * resize, when the map arrives (`refresh`). A scroll frame only writes, and
 * only what changed.
 */

type UseMultiplaneCameraOptions = {
  shellRef: RefObject<HTMLElement | null>;
  stageRef: RefObject<HTMLElement | null>;
  enabled: boolean;
  isReducedMotion: boolean;
  compactLayout: boolean;
};

/** Normalised progress through the shell's travel (see useCinematicScroll). */
export function computeCameraProgress(
  scrollY: number,
  startY: number,
  range: number,
): number {
  return computeCinematicProgress(scrollY, startY, range);
}

/** Scale bar lengths (metres) the legend may show: the longest that fits. */
const SCALE_BAR_LENGTHS = [1000, 500, 250, 100] as const;
const SHORTEST_SCALE_BAR = 100;
/** Drawing units of the full bar in the legend's scale bar (its viewBox). */
const SCALE_BAR_UNITS = 100;
const METRES_PER_UNIT = 1000 / TRAIL_SHEET.unitsPerKm;

/**
 * Chooses the scale bar at a scale of the map (CSS pixels per map unit): the
 * longest length whose bar fits. Each length is at most two and a half times
 * the next, so the bar keeps 40% of its full width or more, and its label
 * stays clear of the 0.
 */
export function chooseScaleBar(pixelsPerUnit: number): number {
  return (
    SCALE_BAR_LENGTHS.find(
      (metres) => (metres / METRES_PER_UNIT) * pixelsPerUnit <= SCALE_BAR_UNITS,
    ) ?? SHORTEST_SCALE_BAR
  );
}

type TrailLayout = {
  size: PlateSize;
  /** Pixels per map unit the camera layer is laid out at (its closest zoom). */
  scale: number;
  /** Scroll travel of the shell, for the hero copy's hand-off (px). */
  travel: number;
  camera: HTMLElement;
  runner: HTMLElement | null;
  readout: HTMLElement | null;
  leader: HTMLElement | null;
  readoutBox: ReadoutBox;
  /** Where the readout stands along the journey (see computeReadoutPlan). */
  plan: ReadoutPlan;
  /** Computes the whole plan; until then `plan` holds the first frame's place. */
  planJourney: (() => ReadoutPlan) | null;
  segments: SVGElement[];
  checkpoints: SVGElement[];
  pass: SVGElement | null;
  shades: SVGElement[];
  copy: HTMLElement | null;
  /** Where the title block's outer top starts under the stage's top edge, unmoved (px): it goes when that reaches the edge. */
  copyTop: number | null;
  cue: HTMLElement | null;
  profileSegments: SVGElement[];
  legendRunner: SVGElement | null;
  scaleBar: SVGElement | null;
  scaleEnd: SVGElement | null;
};

/** What was last written, so a frame only touches what changed. */
type Written = {
  camera: string;
  runner: string;
  readout: string;
  readoutPlace: string;
  leader: string;
  readoutOpacity: number;
  copy: string;
  copyOpacity: number;
  cue: number;
  segments: number[];
  checkpoints: number[];
  pass: number;
  shades: number[];
  profileSegments: number[];
  legendRunner: string;
  scaleBar: string;
  scaleEnd: string;
  scaleLabel: string;
};

function emptyWritten(): Written {
  return {
    camera: "",
    runner: "",
    readout: "",
    readoutPlace: "",
    leader: "",
    readoutOpacity: -1,
    copy: "",
    copyOpacity: -1,
    cue: -1,
    segments: [],
    checkpoints: [],
    pass: -1,
    shades: [],
    profileSegments: [],
    legendRunner: "",
    scaleBar: "",
    scaleEnd: "",
    scaleLabel: "",
  };
}

function all<T extends Element>(root: ParentNode, selector: string): T[] {
  return Array.from(root.querySelectorAll<T>(selector));
}

/**
 * What lies over the plate window on a wide stage (the legend; the title,
 * which leaves with the page), in window pixels at progress 0.
 */
function measureCovers(
  stage: HTMLElement,
  plateWindow: HTMLElement,
  travel: number,
): ReadoutCover[] {
  const origin = offsetWithin(plateWindow, stage);
  if (!origin) {
    return [];
  }
  const covers: ReadoutCover[] = [];
  const add = (element: HTMLElement | null, moves: boolean) => {
    const at = element ? offsetWithin(element, stage) : null;
    if (!element || !at) {
      return;
    }
    const x0 = at.x - origin.x - plateWindow.clientLeft;
    const y0 = at.y - origin.y - plateWindow.clientTop;
    covers.push({
      x0,
      y0,
      x1: x0 + element.offsetWidth,
      y1: y0 + element.offsetHeight,
      travel: moves ? travel : 0,
    });
  };
  add(stage.querySelector<HTMLElement>(".mountain-plate .mountain-legend"), false);
  add(stage.querySelector<HTMLElement>(".hero-content"), true);
  return covers;
}

/** Glyphs measured together into one box of lettering. */
const GLYPHS_PER_BOX = 3;
const letteringCache = new WeakMap<Element, ReadoutLettering>();

/**
 * The lettering of the drawn plate in map units, for the readout's plan: read
 * once per drawn map (it does not change with the window), glyph by glyph so
 * that names set along a curve are boxed closely.
 */
function measureLettering(stage: HTMLElement): ReadoutLettering {
  const map = stage.querySelector<SVGSVGElement>("svg.mountain-map");
  // No map yet, or no SVG geometry to read it with (jsdom): the plan then
  // keeps clear of the marks and the route only.
  if (!map || typeof map.getCTM !== "function" || typeof DOMPoint === "undefined") {
    return [];
  }
  const cached = letteringCache.get(map);
  if (cached) {
    return cached;
  }
  const boxes: number[] = [];
  const bands = all<SVGElement>(stage, ".mountain-shade");
  for (const text of all<SVGTextElement>(stage, ".mountain-map text, .mountain-shades text")) {
    if (typeof text.getCTM !== "function" || typeof text.getExtentOfChar !== "function") {
      continue;
    }
    const rootMatrix = text.ownerSVGElement?.getCTM();
    const textMatrix = text.getCTM();
    if (!rootMatrix || !textMatrix) {
      continue;
    }
    const toMap = rootMatrix.inverse().multiply(textMatrix);
    const bandElement = text.closest(".mountain-shade");
    const band = bandElement ? bands.indexOf(bandElement as SVGElement) : -1;
    const glyphs = text.getNumberOfChars();
    for (let first = 0; first < glyphs; first += GLYPHS_PER_BOX) {
      let x0 = Infinity;
      let y0 = Infinity;
      let x1 = -Infinity;
      let y1 = -Infinity;
      for (let glyph = first; glyph < Math.min(glyphs, first + GLYPHS_PER_BOX); glyph += 1) {
        const extent = text.getExtentOfChar(glyph);
        for (const [x, y] of [
          [extent.x, extent.y],
          [extent.x + extent.width, extent.y],
          [extent.x, extent.y + extent.height],
          [extent.x + extent.width, extent.y + extent.height],
        ] as const) {
          const point = new DOMPoint(x, y).matrixTransform(toMap);
          x0 = Math.min(x0, point.x);
          y0 = Math.min(y0, point.y);
          x1 = Math.max(x1, point.x);
          y1 = Math.max(y1, point.y);
        }
      }
      if (x1 > x0 && y1 > y0) {
        boxes.push(x0, y0, x1, y1, band);
      }
    }
  }
  // Kept once the plate's fonts have arrived: until then the glyphs may be
  // a fallback's.
  if (typeof document === "undefined" || !document.fonts || document.fonts.status === "loaded") {
    letteringCache.set(map, boxes);
  }
  return boxes;
}

type IdleTask = { cancel: () => void };

/** Runs `task` when the page is idle (soon, where idle callbacks are missing). */
function whenIdle(task: () => void): IdleTask {
  if (typeof window.requestIdleCallback === "function") {
    const id = window.requestIdleCallback(task, { timeout: 300 });
    return { cancel: () => window.cancelIdleCallback(id) };
  }
  const id = window.setTimeout(task, 50);
  return { cancel: () => window.clearTimeout(id) };
}

/**
 * Reads the plate once and sizes the camera layer. Returns null when the
 * plate has no size (not laid out yet, or jsdom in tests): the plate then
 * keeps its static defaults.
 */
function measurePlate(
  shell: HTMLElement,
  stage: HTMLElement,
  compact: boolean,
  reducedMotion: boolean,
  progress: number,
): TrailLayout | null {
  const plateWindow = stage.querySelector<HTMLElement>(".mountain-plate-window");
  const camera = stage.querySelector<HTMLElement>(".mountain-camera");
  if (!plateWindow || !camera) {
    return null;
  }

  const size = { width: plateWindow.clientWidth, height: plateWindow.clientHeight };
  if (!(size.width > 0 && size.height > 0)) {
    return null;
  }

  // The legend sits on the plate on a wide stage, after the shell on a
  // compact one, where the profile is pinned under the plate and the scale
  // bar follows the scene: look for them around the shell.
  const scope = shell.parentElement ?? stage;
  const legend = scope.querySelector<HTMLElement>(".mountain-legend");
  // A phone shows no readout (scene-trail.css): then there is nothing to plan.
  const readoutElement = stage.querySelector<HTMLElement>(".mountain-runner-readout");
  const readout = readoutElement && readoutElement.offsetWidth > 0 ? readoutElement : null;
  const readoutBox: ReadoutBox = {
    width: readout?.offsetWidth ?? 0,
    height: readout?.offsetHeight ?? 0,
    left: -READOUT_GAP.behind,
    gap: READOUT_GAP.above,
  };
  const scale = layerScale(size, compact);
  const travel = measureCinematicTrack(shell, stage).range;
  const covers = readout && !compact ? measureCovers(stage, plateWindow, travel) : [];
  const lettering = readout ? measureLettering(stage) : [];
  const options = { compact, reducedMotion };
  const copy = stage.querySelector<HTMLElement>(".hero-content");
  const layout: TrailLayout = {
    size,
    scale,
    travel,
    camera,
    runner: stage.querySelector<HTMLElement>(".mountain-cinematic-runner"),
    readout,
    leader: readout ? stage.querySelector<HTMLElement>(".mountain-runner-leader") : null,
    readoutBox,
    plan: readout ? computeReadoutPlan(size, options, readoutBox, covers, lettering, progress) : NO_PLAN,
    planJourney:
      readout && !reducedMotion ? () => computeReadoutPlan(size, options, readoutBox, covers, lettering) : null,
    segments: all<SVGElement>(stage, ".mountain-route-segment"),
    checkpoints: all<SVGElement>(stage, ".mountain-checkpoint-lit"),
    pass: stage.querySelector<SVGElement>(".mountain-pass-lit"),
    shades: all<SVGElement>(stage, ".mountain-shade"),
    copy,
    copyTop: compact ? null : measureTitleBlock(stage, copy),
    cue: stage.querySelector<HTMLElement>(".hero-cue"),
    profileSegments: legend ? all<SVGElement>(legend, ".mountain-legend-walked > .pf-done") : [],
    legendRunner: legend?.querySelector<SVGElement>(".mountain-legend-runner") ?? null,
    scaleBar: scope.querySelector<SVGElement>(".mountain-scalebar-bar"),
    scaleEnd: scope.querySelector<SVGElement>(".mountain-scalebar-end"),
  };

  // Writes come after every read. The layer is laid out at its closest zoom
  // and only ever scaled down, so it is rasterised sharp.
  camera.style.width = `${(MAP_EXTENT.width * scale).toFixed(2)}px`;
  camera.style.height = `${(MAP_EXTENT.height * scale).toFixed(2)}px`;
  return layout;
}

/** The plan of a plate that shows no readout. */
const NO_PLAN: ReadoutPlan = {
  sides: new Int8Array(0),
  slides: new Float32Array(0),
  lifts: new Float32Array(0),
  opacities: new Float32Array(0),
};

function setOpacity(element: Element | null | undefined, value: number) {
  if (element instanceof HTMLElement || element instanceof SVGElement) {
    element.style.opacity = String(value);
  }
}

/** Opacities are written to three decimals: finer steps cannot be seen. */
function quantize(value: number): number {
  return Math.round(value * 1000) / 1000;
}

function writeOpacities(
  elements: readonly SVGElement[],
  values: (index: number) => number,
  written: number[],
) {
  elements.forEach((element, index) => {
    const value = quantize(values(index));
    if (written[index] !== value) {
      written[index] = value;
      setOpacity(element, value);
    }
  });
}

function px(value: number): string {
  return `${value.toFixed(2)}px`;
}

/** Writes one state of the journey. Writes only: no layout is read here. */
function paintJourney(
  layout: TrailLayout,
  state: TrailJourneyState,
  written: Written,
  locale: string,
) {
  const { size } = layout;

  const camera = cameraTransform(state.frame, size, layout.scale);
  const cameraValue = `translate3d(${px(camera.x)}, ${px(camera.y)}, 0) scale(${camera.scale.toFixed(4)})`;
  if (written.camera !== cameraValue) {
    written.camera = cameraValue;
    layout.camera.style.transform = cameraValue;
  }

  const here = projectToWindow(routePointAt(state.distance), state.frame, size);
  const runnerValue = `translate3d(${px(here.x)}, ${px(here.y)}, 0)`;
  if (layout.runner && written.runner !== runnerValue) {
    written.runner = runnerValue;
    layout.runner.style.transform = runnerValue;
  }

  if (layout.readout) {
    const text = formatReadout(state.distance, locale);
    if (written.readout !== text) {
      written.readout = text;
      layout.readout.textContent = text;
    }
    // Where the plan puts it: clear of the lettering, the marks, the route
    // ahead, and inside the window. scene-trail.css places it above the
    // runner; below it, the leader is turned over about the runner.
    const box = layout.readoutBox;
    const place = readoutPlaceAt(layout.plan, state.progress, layout.travel > 0 ? READOUT_FADE / layout.travel : undefined);
    const shift = readoutLeft(here.x, size.width, box, place.slide) - (here.x + box.left);
    const drop = readoutSpan(box, place.side, place.lift).top + box.gap + box.height;
    const placeValue = `translate(${px(shift)}, ${px(drop)})`;
    if (written.readoutPlace !== placeValue) {
      written.readoutPlace = placeValue;
      layout.readout.style.transform = placeValue;
    }
    const length = ((READOUT_LEADER + place.lift) / READOUT_LEADER).toFixed(4);
    const leaderValue =
      place.side > 0 ? `scaleY(${length})` : `translateY(${2 * READOUT_RING}px) scaleY(-${length})`;
    if (layout.leader && written.leader !== leaderValue) {
      written.leader = leaderValue;
      layout.leader.style.transform = leaderValue;
    }
    const opacity = quantize(place.opacity);
    if (written.readoutOpacity !== opacity) {
      written.readoutOpacity = opacity;
      setOpacity(layout.readout, opacity);
      setOpacity(layout.leader, opacity);
    }
  }

  writeOpacities(
    layout.segments,
    (index) => {
      const segment = ROUTE_SEGMENTS[index];
      return segment ? segmentOpacity(segment, state.distance) : 0;
    },
    written.segments,
  );
  writeOpacities(layout.checkpoints, (index) => state.checkpoints[index] ?? 0, written.checkpoints);
  writeOpacities(layout.shades, (index) => state.shades[index] ?? 1, written.shades);

  const arrival = quantize(state.arrival);
  if (layout.pass && written.pass !== arrival) {
    written.pass = arrival;
    setOpacity(layout.pass, arrival);
  }

  // The hero copy leaves with the page: it moves up exactly as far as the
  // page has scrolled since the stage stuck, towards the stage's edge (the
  // header's). It is whole or gone: it goes the moment its double rule
  // reaches the edge (the stylesheet fades it), so it never stands there
  // cut, half faded or as an empty frame.
  if (layout.copy) {
    const shift = state.progress * layout.travel;
    const copyValue = `translate3d(0, ${px(-shift)}, 0)`;
    if (written.copy !== copyValue) {
      written.copy = copyValue;
      layout.copy.style.transform = copyValue;
    }
    const copyOpacity = layout.copyTop === null ? 1 : titleBlockShown(shift, layout.copyTop);
    if (written.copyOpacity !== copyOpacity) {
      written.copyOpacity = copyOpacity;
      showTitleBlock(layout.copy, copyOpacity);
    }
  }

  const cue = quantize(state.cue);
  if (layout.cue && written.cue !== cue) {
    written.cue = cue;
    setOpacity(layout.cue, cue);
  }

  // The legend: the walked profile, the runner on it, and the scale bar at
  // the camera's current scale, as long as fits (its length changes with
  // the zoom).
  writeOpacities(
    layout.profileSegments,
    (index) => {
      const segment = PROFILE_SEGMENTS[index];
      return segment ? segmentOpacity(segment, state.distance) : 0;
    },
    written.profileSegments,
  );
  if (layout.legendRunner) {
    const value = `translate(${profileX(state.distance).toFixed(2)}px, ${profileY(altitudeAt(state.distance)).toFixed(2)}px)`;
    if (written.legendRunner !== value) {
      written.legendRunner = value;
      layout.legendRunner.style.transform = value;
    }
  }
  if (layout.scaleBar && layout.scaleEnd) {
    const pixelsPerUnit = size.width / state.frame.span;
    const metres = chooseScaleBar(pixelsPerUnit);
    const label = `${metres}\u00a0m`;
    if (written.scaleLabel !== label) {
      written.scaleLabel = label;
      layout.scaleEnd.textContent = label;
    }
    const ratio = ((metres / METRES_PER_UNIT) * pixelsPerUnit) / SCALE_BAR_UNITS;
    const barValue = `scaleX(${ratio.toFixed(4)})`;
    if (written.scaleBar !== barValue) {
      written.scaleBar = barValue;
      layout.scaleBar.style.transform = barValue;
      const endValue = `translateX(${((ratio - 1) * SCALE_BAR_UNITS).toFixed(2)}px)`;
      written.scaleEnd = endValue;
      layout.scaleEnd.style.transform = endValue;
    }
  }
}

export function useMultiplaneCamera({
  shellRef,
  stageRef,
  enabled,
  isReducedMotion,
  compactLayout,
}: UseMultiplaneCameraOptions) {
  const { i18n } = useTranslation();
  const locale = i18n.language || "en";
  const layoutRef = useRef<TrailLayout | null>(null);
  const writtenRef = useRef<Written>(emptyWritten());
  const lastRef = useRef<{ progress: number; reducedMotion: boolean } | null>(null);
  const planTaskRef = useRef<IdleTask | null>(null);

  const renderProgress = useCallback<CinematicProgressRenderer>(
    (stage, progress, reducedMotion) => {
      lastRef.current = { progress, reducedMotion };
      const shell = shellRef.current;
      const paint = (layout: TrailLayout, at: number, still: boolean) => {
        const state = computeTrailJourney(at, layout.size, { compact: compactLayout, reducedMotion: still });
        paintJourney(layout, state, writtenRef.current, locale);
      };

      if (!layoutRef.current && shell) {
        const measured = measurePlate(shell, stage, compactLayout, reducedMotion, progress);
        layoutRef.current = measured;
        writtenRef.current = emptyWritten();
        // The readout's whole plan is worked out when the page is idle; the
        // first frame uses the best place for where the page stands.
        planTaskRef.current?.cancel();
        planTaskRef.current = null;
        const planJourney = measured?.planJourney;
        if (measured && planJourney) {
          planTaskRef.current = whenIdle(() => {
            planTaskRef.current = null;
            if (layoutRef.current !== measured) {
              return;
            }
            measured.plan = planJourney();
            measured.planJourney = null;
            const last = lastRef.current;
            if (last) {
              paint(measured, last.progress, last.reducedMotion);
            }
          });
        }
      }
      const layout = layoutRef.current;
      if (!layout) {
        return;
      }
      paint(layout, progress, reducedMotion);
    },
    [compactLayout, locale, shellRef],
  );

  useEffect(
    () => () => {
      planTaskRef.current?.cancel();
      planTaskRef.current = null;
    },
    [],
  );

  /**
   * Lays the plate out again and repaints the last state. Needed whenever the
   * plate changes without a scroll: the map arriving, a resize, the switch
   * between wide and compact framing.
   */
  const refresh = useCallback(() => {
    const stage = stageRef.current;
    layoutRef.current = null;
    if (!stage || !enabled) {
      return;
    }
    const last = lastRef.current;
    if (last) {
      renderProgress(stage, last.progress, last.reducedMotion);
    }
  }, [enabled, renderProgress, stageRef]);

  // The first frame is painted before the browser paints the page, from the
  // scroll position the page opens at: the plate never shows unplaced.
  useLayoutEffect(() => {
    const shell = shellRef.current;
    const stage = stageRef.current;
    if (!enabled || !shell || !stage) {
      return;
    }

    layoutRef.current = null;
    let progress = 0;
    if (!isReducedMotion) {
      const { startY, range } = measureCinematicTrack(shell, stage);
      progress = computeCinematicProgress(window.scrollY, startY, range);
    }
    renderProgress(stage, progress, isReducedMotion);
  }, [enabled, isReducedMotion, renderProgress, shellRef, stageRef]);

  // The scroll driver re-measures the track on resize; the plate is laid out
  // again when its window changes size.
  useLayoutEffect(() => {
    const stage = stageRef.current;
    const plateWindow = stage?.querySelector(".mountain-plate-window");
    if (!enabled || !plateWindow || typeof ResizeObserver === "undefined") {
      return;
    }

    const observer = new ResizeObserver(refresh);
    observer.observe(plateWindow);
    return () => {
      observer.disconnect();
    };
  }, [enabled, refresh, stageRef]);

  // The readout keeps clear of the lettering as drawn in the plate's fonts:
  // plan again once they have arrived.
  useEffect(() => {
    const fonts = typeof document === "undefined" ? undefined : document.fonts;
    if (!enabled || !fonts || fonts.status === "loaded") {
      return;
    }
    let active = true;
    void fonts.ready.then(() => {
      if (active) {
        refresh();
      }
    });
    return () => {
      active = false;
    };
  }, [enabled, refresh]);

  useCinematicScroll({
    shellRef,
    stageRef,
    enabled,
    isReducedMotion,
    renderProgress,
  });

  return { refresh };
}
