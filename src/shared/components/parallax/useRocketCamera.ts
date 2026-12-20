import { useCallback, useEffect, useLayoutEffect, useRef, type RefObject } from "react";
import { useTranslation } from "react-i18next";
import {
  computeCinematicProgress,
  measureCinematicTrack,
  useCinematicScroll,
  type CinematicProgressRenderer,
} from "./useCinematicScroll";
import { SPACE_FLOWN_PIECES } from "./spaceCourse";
import { measureTitleBlock, offsetWithin, showTitleBlock, titleBlockShown, TITLE_RULE } from "./stageCopy";
import {
  cameraTransform,
  clampFrame,
  computeSpaceJourney,
  formatShipReadout,
  layerScale,
  namesCutAtRest,
  pieceOpacity,
  planRest,
  projectToWindow,
  readoutPlacement,
  readoutShown,
  readoutSlide,
  CHART_EXTENT,
  type ChartBox,
  type PlateSize,
  type RestPlan,
  type SpaceJourneyState,
  type WindowBox,
} from "./spaceJourney";

/**
 * The scroll camera of the Space plate.
 *
 * `useCinematicScroll` turns the scroll of the shell into a progress from 0
 * to 1 (one passive listener, one animation frame); `computeSpaceJourney`
 * turns the progress into a state (camera frame, ship, clock, what is lit);
 * this hook writes the state as transforms and opacities, nothing else.
 *
 * Everything it needs from the layout (the plate's size, what lies over it,
 * the readout's width, the elements) is read once, when the plate is laid
 * out: on mount, on resize, when the fonts arrive (`refresh`). A scroll frame
 * only writes, and only what changed.
 */

type UseRocketCameraOptions = {
  shellRef: RefObject<HTMLElement | null>;
  stageRef: RefObject<HTMLElement | null>;
  enabled: boolean;
  isReducedMotion: boolean;
  compactLayout: boolean;
};

/** Normalised progress through the shell's travel (see useCinematicScroll). */
export const computeRocketProgress = computeCinematicProgress;

type SpaceLayout = {
  size: PlateSize;
  rest: RestPlan;
  /** Pixels per chart unit the camera layer is laid out at (its closest zoom). */
  scale: number;
  /** Scroll travel of the shell, for the hero copy's hand-off (px). */
  travel: number;
  camera: HTMLElement;
  ship: HTMLElement | null;
  hull: HTMLElement | null;
  labels: { ahead: HTMLElement | null; behind: HTMLElement | null; below: HTMLElement | null };
  readouts: HTMLElement[];
  /** The readout of each label, which slides along its rule on a narrow plate. */
  slides: { ahead: HTMLElement | null; behind: HTMLElement | null; below: HTMLElement | null };
  /** Size of the readout (px), to keep it inside the window. */
  readoutBox: { width: number; height: number };
  pieces: SVGElement[];
  /** The lit face of each fix drawn, and the fix's number. */
  fixes: { element: SVGElement; n: number }[];
  periapsis: SVGElement | null;
  legendRings: { element: HTMLElement; n: number }[];
  copy: HTMLElement | null;
  /** Where the title block's outer top starts under the stage's top edge, unmoved (px), on a wide stage. */
  copyTop: number | null;
  cue: HTMLElement | null;
  /** The title block at rest, its double rule included (window px), and the chart's names it cuts there. */
  titleBlock: WindowBox | null;
  cutNames: SVGElement[];
};

/** What was last written, so a frame only touches what changed. */
type Written = {
  camera: string;
  ship: string;
  hull: string;
  readout: string;
  labels: { ahead: number; behind: number; below: number };
  slides: { ahead: string; behind: string; below: string };
  pieces: number[];
  fixes: number[];
  periapsis: number;
  legendRings: number[];
  copy: string;
  copyOpacity: number;
  cue: number;
  names: number;
};

function emptyWritten(): Written {
  return {
    camera: "",
    ship: "",
    hull: "",
    readout: "",
    labels: { ahead: -1, behind: -1, below: -1 },
    slides: { ahead: "", behind: "", below: "" },
    pieces: [],
    fixes: [],
    periapsis: -1,
    legendRings: [],
    copy: "",
    copyOpacity: -1,
    cue: -1,
    names: -1,
  };
}

function all<T extends Element>(root: ParentNode, selector: string): T[] {
  return Array.from(root.querySelectorAll<T>(selector));
}

/**
 * What lies over the plate window on a wide stage, in window pixels at
 * progress 0: the legend (it stays) and the title block (it leaves with the
 * page, so the plan lets it go first).
 */
function measureCovers(
  stage: HTMLElement,
  plateWindow: HTMLElement,
): { legend: WindowBox | null; title: WindowBox | null } {
  const origin = offsetWithin(plateWindow, stage);
  const boxOf = (element: HTMLElement | null): WindowBox | null => {
    const at = element && origin ? offsetWithin(element, stage) : null;
    if (!element || !origin || !at) {
      return null;
    }
    const x0 = at.x - origin.x - plateWindow.clientLeft;
    const y0 = at.y - origin.y - plateWindow.clientTop;
    return { x0, y0, x1: x0 + element.offsetWidth, y1: y0 + element.offsetHeight };
  };
  return {
    legend: boxOf(stage.querySelector<HTMLElement>(".rocket-plate .rocket-legend")),
    title: boxOf(stage.querySelector<HTMLElement>(".hero-content")),
  };
}

type Lettering = {
  /** The chart's names and the course's marks (the fixes' rings, the periapsis), which the readout keeps clear of. */
  all: ChartBox[];
  /** The chart's names alone, with their elements. */
  names: { element: SVGElement; box: ChartBox }[];
};

/**
 * The chart's lettering and the course's marks, in chart units: from their
 * boxes on the screen, through the camera layer's own box (it is only ever
 * translated and scaled). Empty until the chart has arrived, and where
 * nothing is laid out (jsdom).
 */
function measureLettering(camera: HTMLElement): Lettering {
  const lettering: Lettering = { all: [], names: [] };
  const layer = camera.getBoundingClientRect();
  if (!(layer.width > 0 && layer.height > 0)) {
    return lettering;
  }
  const kx = CHART_EXTENT.width / layer.width;
  const ky = CHART_EXTENT.height / layer.height;
  for (const element of all<SVGElement>(camera, ".space-chart text, .rocket-course text, .rocket-fix-ring, .s-peri-ring")) {
    const box = element.getBoundingClientRect();
    if (!(box.width > 0 && box.height > 0)) {
      continue;
    }
    const chartBox: ChartBox = [
      CHART_EXTENT.x + (box.left - layer.left) * kx,
      CHART_EXTENT.y + (box.top - layer.top) * ky,
      CHART_EXTENT.x + (box.right - layer.left) * kx,
      CHART_EXTENT.y + (box.bottom - layer.top) * ky,
    ];
    lettering.all.push(chartBox);
    if (element.closest(".space-chart")) {
      lettering.names.push({ element, box: chartBox });
    }
  }
  return lettering;
}

function numbered<T extends Element>(elements: T[], attribute: string, root: (element: T) => Element | null) {
  return elements.flatMap((element) => {
    const n = Number(root(element)?.getAttribute(attribute));
    return Number.isInteger(n) && n > 0 ? [{ element, n }] : [];
  });
}

/**
 * Reads the plate once and sizes the camera layer. Returns null when the
 * plate has no size (not laid out yet, or jsdom in tests): the plate then
 * keeps its static defaults.
 */
function measurePlate(shell: HTMLElement, stage: HTMLElement, compact: boolean): SpaceLayout | null {
  const plateWindow = stage.querySelector<HTMLElement>(".rocket-plate-window");
  const camera = stage.querySelector<HTMLElement>(".rocket-camera");
  if (!plateWindow || !camera) {
    return null;
  }

  const size = { width: plateWindow.clientWidth, height: plateWindow.clientHeight };
  if (!(size.width > 0 && size.height > 0)) {
    return null;
  }

  const readouts = all<HTMLElement>(stage, ".rocket-ship-readout");
  const readoutBox = { width: readouts[0]?.offsetWidth ?? 0, height: readouts[0]?.offsetHeight ?? 0 };
  const { legend, title } = compact ? { legend: null, title: null } : measureCovers(stage, plateWindow);
  const covers = [legend, title].filter((cover): cover is WindowBox => cover !== null);
  const lettering: Lettering = compact ? { all: [], names: [] } : measureLettering(camera);
  const rest = planRest(size, {
    covers,
    readout: readoutBox.width > 0 ? readoutBox : { width: 150, height: 22 },
    lettering: lettering.all,
  });
  const scale = layerScale(size, compact, rest);

  // The names the title block cuts at rest. Those an earlier plan hid are
  // shown again below; the paint hides the ones cut now.
  const titleBlock = title
    ? { x0: title.x0 - TITLE_RULE, y0: title.y0 - TITLE_RULE, x1: title.x1 + TITLE_RULE, y1: title.y1 + TITLE_RULE }
    : null;
  const cut = titleBlock
    ? namesCutAtRest(
        lettering.names.map((name) => name.box),
        titleBlock,
        clampFrame(rest.frame, size),
        size,
      )
    : [];
  const cutNames = lettering.names.filter((_, index) => cut[index]).map((name) => name.element);
  const labels = {
    ahead: stage.querySelector<HTMLElement>('.rocket-ship-label[data-side="ahead"]'),
    behind: stage.querySelector<HTMLElement>('.rocket-ship-label[data-side="behind"]'),
    below: stage.querySelector<HTMLElement>('.rocket-ship-label[data-side="below"]'),
  };
  const readoutOf = (label: HTMLElement | null) => label?.querySelector<HTMLElement>(".rocket-ship-readout") ?? null;
  const copy = stage.querySelector<HTMLElement>(".hero-content");
  const copyTop = compact ? null : measureTitleBlock(stage, copy);
  const layout: SpaceLayout = {
    size,
    rest,
    scale,
    travel: measureCinematicTrack(shell, stage).range,
    camera,
    ship: stage.querySelector<HTMLElement>(".rocket-ship"),
    hull: stage.querySelector<HTMLElement>(".rocket-ship .rocket-ship-artwork"),
    labels,
    readouts,
    slides: { ahead: readoutOf(labels.ahead), behind: readoutOf(labels.behind), below: readoutOf(labels.below) },
    readoutBox,
    pieces: all<SVGElement>(stage, ".rocket-flown-piece"),
    fixes: numbered(all<SVGElement>(stage, ".rocket-fix-lit"), "data-fix", (element) =>
      element.closest(".rocket-fix"),
    ),
    periapsis: stage.querySelector<SVGElement>(".rocket-periapsis-lit"),
    legendRings: numbered(all<HTMLElement>(stage, ".rocket-legend-ring-lit"), "data-fix", (element) =>
      element.closest("li"),
    ),
    copy,
    copyTop,
    cue: stage.querySelector<HTMLElement>(".hero-cue"),
    titleBlock,
    cutNames,
  };

  // Writes come after every read. The layer is laid out at its closest zoom
  // and only ever scaled down, so it is rasterised sharp.
  camera.style.width = `${(CHART_EXTENT.width * scale).toFixed(2)}px`;
  camera.style.height = `${(CHART_EXTENT.height * scale).toFixed(2)}px`;
  for (const name of all<SVGElement>(camera, ".space-chart text")) {
    if (name.style.opacity !== "") {
      name.style.opacity = "";
    }
  }
  return layout;
}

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
  elements: readonly (SVGElement | HTMLElement)[],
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
function paintJourney(layout: SpaceLayout, state: SpaceJourneyState, written: Written, locale: string) {
  const { size } = layout;

  const camera = cameraTransform(state.frame, size, layout.scale);
  const cameraValue = `translate3d(${px(camera.x)}, ${px(camera.y)}, 0) scale(${camera.scale.toFixed(4)})`;
  if (written.camera !== cameraValue) {
    written.camera = cameraValue;
    layout.camera.style.transform = cameraValue;
  }

  // The ship at reading size, on its course, nose along it.
  const here = projectToWindow(state.ship, state.frame, size);
  const shipValue = `translate3d(${px(here.x)}, ${px(here.y)}, 0)`;
  if (layout.ship && written.ship !== shipValue) {
    written.ship = shipValue;
    layout.ship.style.transform = shipValue;
  }
  const hullValue = `rotate(${state.ship.angle.toFixed(2)}deg)`;
  if (layout.hull && written.hull !== hullValue) {
    written.hull = hullValue;
    layout.hull.style.transform = hullValue;
  }

  // The readout: its clock, and where it hangs; it hands over to the
  // periapsis mark as the ship arrives. A compact plate hides it.
  if (layout.readoutBox.width > 0) {
    const text = formatShipReadout(state.ship.hours, locale);
    if (written.readout !== text) {
      written.readout = text;
      for (const readout of layout.readouts) {
        readout.textContent = text;
      }
    }
    const places = readoutPlacement(state.readoutSide, here, size, layout.readoutBox);
    const shown = readoutShown(state.arrival);
    for (const place of ["ahead", "behind", "below"] as const) {
      const value = quantize(places[place] * shown);
      if (written.labels[place] !== value) {
        written.labels[place] = value;
        setOpacity(layout.labels[place], value);
      }
      const slide = layout.slides[place];
      const slideValue = `translate3d(${px(readoutSlide(place, here, size, layout.readoutBox))}, 0, 0)`;
      if (slide && written.slides[place] !== slideValue) {
        written.slides[place] = slideValue;
        slide.style.transform = slideValue;
      }
    }
  }

  writeOpacities(
    layout.pieces,
    (index) => {
      const piece = SPACE_FLOWN_PIECES[index];
      return piece ? pieceOpacity(piece, state.ship.hours) : 0;
    },
    written.pieces,
  );
  writeOpacities(
    layout.fixes.map((fix) => fix.element),
    (index) => state.fixes[(layout.fixes[index]?.n ?? 0) - 1] ?? 0,
    written.fixes,
  );
  writeOpacities(
    layout.legendRings.map((ring) => ring.element),
    (index) => state.fixes[(layout.legendRings[index]?.n ?? 0) - 1] ?? 0,
    written.legendRings,
  );

  const arrival = quantize(state.arrival);
  if (layout.periapsis && written.periapsis !== arrival) {
    written.periapsis = arrival;
    setOpacity(layout.periapsis, arrival);
  }

  // The hero copy leaves with the page: it moves up exactly as far as the
  // page has scrolled since the stage stuck, towards the stage's edge (the
  // header's). It is whole or gone, as Trail's: it goes the moment its
  // double rule reaches the edge (the stylesheet fades it), so it never
  // stands there cut, half faded or as an empty frame.
  let copyShown: 0 | 1 = 1;
  if (layout.copy) {
    const shift = state.progress * layout.travel;
    const copyValue = `translate3d(0, ${px(-shift)}, 0)`;
    if (written.copy !== copyValue) {
      written.copy = copyValue;
      layout.copy.style.transform = copyValue;
    }
    copyShown = layout.copyTop === null ? 1 : titleBlockShown(shift, layout.copyTop);
    if (written.copyOpacity !== copyShown) {
      written.copyOpacity = copyShown;
      showTitleBlock(layout.copy, copyShown);
    }
  }

  const cue = quantize(state.cue);
  if (layout.cue && written.cue !== cue) {
    written.cue = cue;
    setOpacity(layout.cue, cue);
  }

  // The names the title block cuts at rest come back when it goes (the
  // stylesheet cross-fades them with it).
  if (layout.titleBlock && layout.cutNames.length > 0) {
    const names = 1 - copyShown;
    if (written.names !== names) {
      written.names = names;
      for (const name of layout.cutNames) {
        setOpacity(name, names);
      }
    }
  }
}

/** How far below the header the title block's double rule stands when the keyboard brings it back (--s4). */
const FOCUS_CLEARANCE = 16;

export function useRocketCamera({
  shellRef,
  stageRef,
  enabled,
  isReducedMotion,
  compactLayout,
}: UseRocketCameraOptions) {
  const { i18n } = useTranslation();
  const locale = i18n.language || "en";
  const layoutRef = useRef<SpaceLayout | null>(null);
  const writtenRef = useRef<Written>(emptyWritten());
  const lastRef = useRef<{ progress: number; reducedMotion: boolean } | null>(null);

  const renderProgress = useCallback<CinematicProgressRenderer>(
    (stage, progress, reducedMotion) => {
      lastRef.current = { progress, reducedMotion };
      const shell = shellRef.current;
      if (!layoutRef.current && shell) {
        layoutRef.current = measurePlate(shell, stage, compactLayout);
        writtenRef.current = emptyWritten();
      }
      const layout = layoutRef.current;
      if (!layout) {
        return;
      }
      const state = computeSpaceJourney(progress, layout.size, {
        compact: compactLayout,
        reducedMotion,
        rest: layout.rest,
      });
      paintJourney(layout, state, writtenRef.current, locale);
    },
    [compactLayout, locale, shellRef],
  );

  /**
   * Lays the plate out again and repaints the last state. Needed whenever the
   * plate changes without a scroll: a resize, the fonts arriving, the switch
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
    const plateWindow = stage?.querySelector(".rocket-plate-window");
    if (!enabled || !plateWindow || typeof ResizeObserver === "undefined") {
      return;
    }

    const observer = new ResizeObserver(refresh);
    observer.observe(plateWindow);
    return () => {
      observer.disconnect();
    };
  }, [enabled, refresh, stageRef]);

  // The readout's width (in the mono face) and the title block's size enter
  // the plan of the plate at rest: plan again once the fonts have arrived.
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

  // A reader who tabs into the title block (the signal link, by Shift+Tab
  // from the Logbook) gets the whole block, not the link alone under a
  // block that has gone: the page goes back to where the block stands
  // whole, its double rule a step below the header. The browser's own focus
  // scroll cannot do it: it places the link, and the block lives in a sticky
  // stage. Layout is read on focus only.
  useEffect(() => {
    const shell = shellRef.current;
    const stage = stageRef.current;
    const copy = stage?.querySelector<HTMLElement>(".hero-content");
    if (!enabled || isReducedMotion || compactLayout || !shell || !stage || !copy) {
      return;
    }
    const onFocus = (event: FocusEvent) => {
      const target = event.target;
      const top = layoutRef.current?.copyTop;
      if (!(target instanceof HTMLElement) || !target.matches(":focus-visible") || top == null) {
        return;
      }
      const { startY, range } = measureCinematicTrack(shell, stage);
      const whole = startY + Math.min(range, Math.max(0, top - FOCUS_CLEARANCE));
      if (window.scrollY > whole && window.scrollY < startY + range + stage.offsetHeight) {
        window.scrollTo({ top: whole, behavior: "instant" });
      }
    };
    copy.addEventListener("focusin", onFocus);
    return () => {
      copy.removeEventListener("focusin", onFocus);
    };
  }, [compactLayout, enabled, isReducedMotion, shellRef, stageRef]);

  useCinematicScroll({
    shellRef,
    stageRef,
    enabled,
    isReducedMotion,
    renderProgress,
  });

  return { refresh };
}
