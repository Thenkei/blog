import {
  useCallback,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import { useTranslation } from "react-i18next";
import { normalizeLocale } from "../../routing";
import {
  TRAIL_PROFILE,
  TRAIL_ROUTE,
  TRAIL_ROUTE_VERTICES,
} from "./mountainRoute";
import {
  BEARING_ENE_X,
  BEARING_TICKS,
  FAR_PLANE,
  NEAR_PLANE,
  PLATE_EXTENT,
  ROUTE_PLAN_PATH,
  SPOT_HEIGHTS,
  STRIP_COMPACT,
  STRIP_WIDE,
  TOPLINES,
} from "./mountainSceneGeometry";
import {
  PLANE_DRIFT,
  type MountainSceneHandle,
  type MultiplaneCameraVars,
} from "./useMultiplaneCamera";
import {
  PLATE_HEIGHT,
  PLATE_WIDTH,
  altitudeAt,
  computePlateFraming,
  computeTrailEntry,
  estimateTextWidth,
  pathComesWithin,
  placeLabels,
  placementBox,
  pointRectDistance,
  rectsOverlap,
  routePointAt,
  segmentReveal,
  toBox,
  viewBoxOf,
  type LabelPlacement,
  type LabelRequest,
  type PlacedLabel,
  type PlateFraming,
  type Rect,
} from "./trailPlate";

type MountainSceneProps = {
  /** Registers the scene with the camera (null when it unmounts). */
  onReady?: ((scene: MountainSceneHandle | null) => void) | undefined;
};

// ---------------------------------------------------------------- constants

/** The comp opens the wide plate with the runner 0.8 km up the valley. */
const WIDE_START_KM = 0.8;
/** The runner's ring stays this far inside the plate. */
const RUNNER_MARGIN = 18;
/**
 * How far labels keep from the runner's way: the ring's radius (10px, plus
 * half its line) and 4px, so the ring never touches a label as it passes.
 */
const RUNNER_CLEARANCE = 10.5 + 4;
/**
 * The sun: at first light (scroll 0) a half sun on the ridge, as in the comp;
 * it rises this many scene px, clear of the ridge, by the time the runner
 * reaches the pass.
 */
const SUN_RISE = 16;
const SUN = { x: 1290, y: 205, r: 13 } as const;
const DAWN = { x: 1290, y: 236, inner: 98, outer: 164, arcs: [232, 300] } as const;
/**
 * The leader from the bearing scale ends on the top of the sun. Its fixed
 * part stops where the risen sun's top will be; the last SUN_RISE px belong
 * to the sun and rise with it, so the leader always ends on the sun.
 */
const SUN_TOP = SUN.y - SUN.r;
const SUN_LEADER_END = SUN_TOP - SUN_RISE;
/** Labels keep this far from the hero copy, in px. */
const COPY_GAP = 6;
const PHONE_QUERY = "(max-width: 760px)";

/**
 * Label type, in px: the stylesheet sets the same sizes (scene-trail.css),
 * and the halo's reach around the glyphs, half its stroke.
 */
const LABEL_TYPE = {
  desktop: { name: 11, value: 12, lineGap: 16, frame: 11, halo: 6 },
  phone: { name: 13, value: 14, lineGap: 18, frame: 14, halo: 8 },
} as const;

type LabelType = (typeof LABEL_TYPE)[keyof typeof LABEL_TYPE];

// The two checkpoints, the pass and the start, as the comp places their
// labels; the second placement is the way out when the first is cut.
const CHECKPOINT_PLACEMENTS: Record<string, readonly LabelPlacement[]> = {
  cp1: [
    { dx: -52, dy: -62, align: "end" },
    { dx: 52, dy: -62, align: "start" },
  ],
  cp2: [
    { dx: 26, dy: 66, align: "start" },
    { dx: 26, dy: -52, align: "start" },
    { dx: -26, dy: 66, align: "end" },
  ],
};
// Under the pass, as the comp sets it, or right of it; where the last
// switchbacks come too close to those (portrait and short plates), the
// nearest free place further down and left, in 4px steps. layoutScene takes
// first those whose halo stays under the skyline, then those whose halo
// stays off the dawn glow: the halo is in the page colour, so across the
// ridge it cuts the line, and on the glow it shows as a dark patch.
const PASS_PLACEMENTS: readonly LabelPlacement[] = [
  { dx: -20, dy: 24, align: "end" },
  { dx: 20, dy: 24, align: "start" },
  ...Array.from({ length: 13 * 9 }, (_, index) => ({
    dx: -20 - 4 * Math.floor(index / 9),
    dy: 8 + 4 * (index % 9),
    align: "end" as const,
  }))
    .filter(({ dx, dy }) => dx !== -20 || dy !== 24)
    .sort(
      (a, b) =>
        Math.hypot(a.dx + 20, a.dy - 24) - Math.hypot(b.dx + 20, b.dy - 24),
    ),
];
// The last resort, so the pass keeps its name: left of the flag, across it.
const PASS_LAST_RESORT: LabelPlacement = { dx: -20, dy: -8, align: "end" };
/** The skyline's line and the coarse outline's error (TOPLINES), in px. */
const RIDGE_MARGIN = 2;
const START_PLACEMENTS: readonly LabelPlacement[] = [
  { dx: -1, dy: -30, align: "start" },
];

// ---------------------------------------------------------------- layout

type FirstLight = {
  sunX: number;
  sunTop: number;
  label: PlacedLabel | null;
};

export type SceneLayout = {
  framing: PlateFraming;
  phone: boolean;
  /** Where the runner stands at the start of the scroll, in km. */
  startKm: number;
  labels: Map<string, PlacedLabel | null>;
  firstLight: FirstLight;
  /** Which of the two dawn arcs stay clear of the copy. */
  arcs: readonly boolean[];
  /** Frame-scale labels that clear the copy (wide only). */
  frameLabels: ReadonlySet<number>;
};

const DEFAULT_FRAMING: PlateFraming = {
  mode: "wide",
  width: PLATE_WIDTH,
  height: PLATE_HEIGHT,
  scale: 1,
  offsetX: 0,
  offsetY: 0,
};

function relativeRect(rect: DOMRect, origin: DOMRect): Rect | null {
  if (rect.width <= 0 || rect.height <= 0) {
    return null;
  }

  return {
    left: rect.left - origin.left,
    top: rect.top - origin.top,
    right: rect.right - origin.left,
    bottom: rect.bottom - origin.top,
  };
}

/**
 * The boxes of the hero copy's text (not its blocks), relative to the plate.
 * The title is measured across its glyphs and down its line box, plus its
 * descenders (the range of a 0.92 line-height title reaches far above the
 * letters, into the frame scale).
 */
function measureCopy(plate: HTMLElement, origin: DOMRect): Rect[] {
  const stage = plate.closest(".mountain-camera-stage");
  if (!stage || typeof document.createRange !== "function") {
    return [];
  }

  const rects: Rect[] = [];
  const range = document.createRange();
  for (const element of stage.querySelectorAll<HTMLElement>(
    ".hero-content .hero-title, .hero-content .hero-subtitle, .hero-content .hero-about",
  )) {
    range.selectNodeContents(element);
    const text =
      typeof range.getBoundingClientRect === "function"
        ? relativeRect(range.getBoundingClientRect(), origin)
        : null;
    if (!text) {
      continue;
    }
    if (element.classList.contains("hero-title")) {
      const block = element.getBoundingClientRect();
      const fontSize = Number.parseFloat(window.getComputedStyle(element).fontSize) || 0;
      rects.push({
        left: text.left,
        right: text.right,
        top: block.top - origin.top,
        bottom: block.bottom - origin.top + fontSize * 0.15,
      });
    } else {
      rects.push(text);
    }
  }
  range.detach();
  return rects;
}

function labelBox(type: LabelType, name: string, value: string) {
  return {
    width: Math.max(
      estimateTextWidth(name, type.name, "name"),
      estimateTextWidth(value, type.value, "value"),
    ),
    ascent: type.name * 0.8,
    descent: type.lineGap + type.value * 0.3,
  };
}

export type LabelTexts = {
  start: { name: string; value: string };
  checkpoints: { id: string; name: string; value: string }[];
  pass: { name: string; value: string };
  firstLight: { name: string; value: string };
};

/** What the layout depends on: the plate's box, the copy over it, the type. */
export type SceneBox = {
  width: number;
  height: number;
  /** The hero copy's text boxes, relative to the plate. */
  copy: readonly Rect[];
  /** Phone label type (the stylesheet's 760px breakpoint). */
  phone: boolean;
};

function computeLayout(
  plate: HTMLElement,
  texts: LabelTexts,
): SceneLayout {
  const origin = plate.getBoundingClientRect();
  return layoutScene(
    {
      width: origin.width,
      height: origin.height,
      copy: measureCopy(plate, origin),
      phone:
        typeof window.matchMedia === "function" &&
        window.matchMedia(PHONE_QUERY).matches,
    },
    texts,
  );
}

/** Frames the plate for its box and places the labels: no DOM is read. */
export function layoutScene(box: SceneBox, texts: LabelTexts): SceneLayout {
  const { copy, phone } = box;
  const type = phone ? LABEL_TYPE.phone : LABEL_TYPE.desktop;
  const framing = computePlateFraming({
    width: box.width,
    height: box.height,
    copy,
    toplines: TOPLINES,
    extentLeft: PLATE_EXTENT.left,
  });
  const { width, height } = framing;
  const drift = PLANE_DRIFT.wide.near;

  // The runner starts where the route is in frame for good.
  const entry = computeTrailEntry(
    TRAIL_ROUTE_VERTICES.map(([x, y, km]) => {
      const [bx, by] = toBox(framing, x, y);
      return { x: bx, y: by, length: km };
    }),
    {
      left: RUNNER_MARGIN,
      top: RUNNER_MARGIN,
      right: width - RUNNER_MARGIN,
      bottom: height - RUNNER_MARGIN - drift,
    },
  );
  const startKm = Math.min(
    Math.max(entry, framing.mode === "wide" ? WIDE_START_KM : 0),
    TRAIL_ROUTE.totalKm,
  );

  const avoid = copy.map((rect) => ({
    left: rect.left - COPY_GAP,
    top: rect.top - COPY_GAP,
    right: rect.right + COPY_GAP,
    bottom: rect.bottom + COPY_GAP,
  }));
  // The frame scale owns the top strip of a wide plate.
  const top = framing.mode === "wide" ? 34 : 8;
  const frame = { left: 0, top: 0, right: width, bottom: height };
  // The way the runner covers, from its first position to the pass. Labels
  // and runner share the near plane, so it is the same for the whole scroll
  // and for the still.
  const start = routePointAt(TRAIL_ROUTE_VERTICES, startKm);
  const runnerWay = {
    points: [
      toBox(framing, start.x, start.y),
      ...TRAIL_ROUTE_VERTICES.filter(([, , km]) => km > startKm).map(([x, y]) =>
        toBox(framing, x, y),
      ),
    ],
    clearance: RUNNER_CLEARANCE,
  };
  const area = {
    frame,
    bounds: { left: 8, top, right: width - 8, bottom: height - 6 },
    avoid,
    paths: [runnerWay],
    // A halo would cut into the next label's text.
    gap: type.halo,
    drift,
  };

  const at = (x: number, y: number) => toBox(framing, x, y);
  const requests: LabelRequest[] = [];
  const [passX, passY] = at(TRAIL_ROUTE.pass.x, TRAIL_ROUTE.pass.y);
  const pass = {
    x: passX,
    y: passY,
    ...labelBox(type, texts.pass.name, texts.pass.value),
  };
  // The pass label sits by the ridge: its halo keeps under the skyline (the
  // skyline shares the labels' plane), or else off the dawn glow, which sits
  // further back (the label's plane moves down by up to drift past it).
  const haloOf = (placement: LabelPlacement) => {
    const box = placementBox(pass, placement);
    return {
      left: box.left - type.halo,
      top: box.top - type.halo,
      right: box.right + type.halo,
      bottom: box.bottom + type.halo,
    };
  };
  const skyline: [number, number][] = [];
  const outline = TOPLINES[0] ?? [];
  for (let index = 0; index + 1 < outline.length; index += 2) {
    skyline.push(at(outline[index] ?? 0, outline[index + 1] ?? 0));
  }
  const ridge = { points: skyline, clearance: RIDGE_MARGIN };
  const underRidge = (placement: LabelPlacement) =>
    !pathComesWithin(ridge, haloOf(placement));
  const [dawnX, dawnY] = at(DAWN.x, DAWN.y);
  const offDawn = (placement: LabelPlacement) => {
    const halo = haloOf(placement);
    return (
      pointRectDistance(dawnX, dawnY, { ...halo, bottom: halo.bottom + drift }) >
      DAWN.outer * framing.scale
    );
  };
  requests.push({
    id: "pass",
    ...pass,
    placements: [
      ...PASS_PLACEMENTS.filter(underRidge),
      ...PASS_PLACEMENTS.filter(
        (placement) => !underRidge(placement) && offDawn(placement),
      ),
      PASS_LAST_RESORT,
    ],
  });
  for (const checkpoint of [...TRAIL_ROUTE.checkpoints].reverse()) {
    const [x, y] = at(checkpoint.x, checkpoint.y);
    const text = texts.checkpoints.find((item) => item.id === checkpoint.id);
    requests.push({
      id: checkpoint.id,
      x,
      y,
      ...labelBox(type, text?.name ?? "", text?.value ?? ""),
      placements: CHECKPOINT_PLACEMENTS[checkpoint.id] ?? [],
    });
  }
  const [startX, startY] = at(TRAIL_ROUTE.start.x, TRAIL_ROUTE.start.y);
  requests.push({
    id: "start",
    x: startX,
    y: startY,
    ...labelBox(type, texts.start.name, texts.start.value),
    placements: START_PLACEMENTS,
  });
  SPOT_HEIGHTS.forEach((spot, index) => {
    if (spot.mark === "dot" && framing.mode !== "wide") {
      return;
    }
    const [x, y] = at(spot.x, spot.y);
    const valueWidth = estimateTextWidth(String(spot.altitude), type.value, "value");
    const side = spot.side === "start" ? 1 : -1;
    requests.push({
      id: `spot-${index}`,
      x,
      y,
      width: valueWidth,
      ascent: type.value * 0.8,
      descent: type.value * 0.25,
      placements: [
        {
          dx: side * (spot.mark === "dot" ? 10 : 12),
          dy: spot.mark === "dot" ? -9 : -8,
          align: spot.side,
        },
        {
          dx: -side * (spot.mark === "dot" ? 10 : 12),
          dy: spot.mark === "dot" ? -9 : -8,
          align: spot.side === "start" ? "end" : "start",
        },
      ],
    });
  });
  const labels = placeLabels(requests, area);

  // First light: a leader from the top of the plate to the sun, its label
  // beside the leader, on whichever side fits.
  const [sunX, sunTop] = at(SUN.x, SUN_LEADER_END);
  const firstLightBox = labelBox(type, texts.firstLight.name, texts.firstLight.value);
  const firstLightLabels = placeLabels(
    [
      {
        id: "first-light",
        x: sunX,
        y: 48,
        ...firstLightBox,
        placements: [
          { dx: 9, dy: 0, align: "start" },
          { dx: -9, dy: 0, align: "end" },
        ],
      },
    ],
    {
      frame,
      bounds: { left: 8, top: 8, right: width - 8, bottom: sunTop - 8 },
      avoid,
      drift: PLANE_DRIFT.wide.sky,
    },
  );
  // The leader runs from the top of the plate down to the sun (at first
  // light, its lowest): it must not cross the copy either. The comp keeps
  // this label off phones.
  const [, sunTopAtRest] = at(SUN.x, SUN_TOP);
  const leaderClear = !avoid.some(
    (rect) => sunX >= rect.left && sunX <= rect.right && rect.top < sunTopAtRest,
  );
  const firstLightLabel =
    framing.mode === "wide" && leaderClear
      ? (firstLightLabels.get("first-light") ?? null)
      : null;

  // Dawn arcs: drawn only where they stay off the copy.
  const arcs = DAWN.arcs.map((radius) => {
    const r = radius * framing.scale;
    return !avoid.some((rect) => {
      const nearestX = Math.min(Math.max(dawnX, rect.left), rect.right);
      const nearestY = Math.min(Math.max(dawnY, rect.top), rect.bottom);
      const nearest = Math.hypot(nearestX - dawnX, nearestY - dawnY);
      const farthest = Math.max(
        ...[
          [rect.left, rect.top],
          [rect.right, rect.top],
          [rect.left, rect.bottom],
          [rect.right, rect.bottom],
        ].map(([x = 0, y = 0]) => Math.hypot(x - dawnX, y - dawnY)),
      );
      return nearest <= r && farthest >= r;
    });
  });

  const frameLabels = new Set<number>();
  if (framing.mode === "wide") {
    const halfWidth = estimateTextWidth("000°", type.frame, "value") / 2;
    for (const [x, az] of BEARING_TICKS) {
      if (az % 5 !== 0) {
        continue;
      }
      const bx = framing.offsetX + x * framing.scale;
      const box = { left: bx - halfWidth, right: bx + halfWidth, top: 10, bottom: 26 };
      if (
        box.left >= 4 &&
        box.right <= width - 4 &&
        !avoid.some((rect) => rectsOverlap(rect, box))
      ) {
        frameLabels.add(az);
      }
    }
  }

  return {
    framing,
    phone,
    startKm,
    labels,
    firstLight: { sunX, sunTop, label: firstLightLabel },
    arcs,
    frameLabels,
  };
}

// ---------------------------------------------------------------- formats

function useFormats(locale: string) {
  return useMemo(() => {
    const decimal = new Intl.NumberFormat(locale, {
      minimumFractionDigits: 1,
      maximumFractionDigits: 1,
    });
    const whole = new Intl.NumberFormat(locale, {
      maximumFractionDigits: 0,
      useGrouping: false,
    });
    return {
      decimal: (value: number) => decimal.format(value),
      km: (value: number) => `${decimal.format(value)}\u00a0km`,
      metres: (value: number) => `${whole.format(value)}\u00a0m`,
      climb: (value: number) => `+${whole.format(value)}\u00a0m`,
      descent: (value: number) => `\u2212${whole.format(value)}\u00a0m`,
      number: (value: number) => whole.format(value),
    };
  }, [locale]);
}

// ---------------------------------------------------------------- strip

type StripGeometry = typeof STRIP_WIDE | typeof STRIP_COMPACT;

function stripY(strip: StripGeometry, altitude: number): number {
  return (
    strip.base -
    ((altitude - TRAIL_ROUTE.altitudeMin) /
      (TRAIL_ROUTE.altitudeMax - TRAIL_ROUTE.altitudeMin)) *
      (strip.base - strip.top)
  );
}

function share(km: number): number {
  return km / TRAIL_ROUTE.totalKm;
}

function Marker({ className }: { className: string }) {
  return (
    <span className={className}>
      <svg viewBox="-12 -12 24 24" width="24" height="24" focusable="false">
        <circle className="mountain-marker-ring" r="10" />
        <circle className="mountain-marker-dot" r="4" />
      </svg>
    </span>
  );
}

function segmentAngle(x0: number, y0: number, x1: number, y1: number) {
  return {
    length: Math.hypot(x1 - x0, y1 - y0),
    degrees: (Math.atan2(y1 - y0, x1 - x0) * 180) / Math.PI,
  };
}

function StripPlot({
  variant,
  strip,
  names,
  format,
}: {
  variant: "wide" | "compact";
  strip: StripGeometry;
  names: { checkpoints: string[]; pass: string };
  format: ReturnType<typeof useFormats>;
}) {
  const wide = variant === "wide";
  const tickLabels = wide ? [0, 2, 4, 6, 8, 10, 12] : [0, 4, 8, 12];
  const passY = stripY(strip, TRAIL_ROUTE.pass.altitude);

  return (
    <div className={`mountain-strip-plot mountain-strip-plot-${variant}`}>
      <svg
        className="mountain-strip-svg"
        viewBox={strip.viewBox}
        preserveAspectRatio="none"
        focusable="false"
      >
        <path className="mountain-strip-area" d={strip.area} />
        <path className="mountain-strip-axis" d={strip.axis} />
        <path className="mountain-strip-ticks" d={strip.ticks} />
        <path className="mountain-strip-trace" d={strip.trace} />
        <g className="mountain-strip-lit">
          {strip.lit.slice(1).map((vertex, index) => (
            <line
              key={vertex[2]}
              className="mountain-lit-segment"
              x2={segmentAngle(
                strip.lit[index]?.[0] ?? 0,
                strip.lit[index]?.[1] ?? 0,
                vertex[0],
                vertex[1],
              ).length.toFixed(2)}
            />
          ))}
        </g>
        {TRAIL_ROUTE.checkpoints.map((checkpoint) => {
          const x = (1000 * share(checkpoint.km)).toFixed(1);
          const y = stripY(strip, checkpoint.altitude);
          return (
            <path
              key={checkpoint.id}
              className="mountain-strip-leader"
              d={`M${x} ${(y - 6).toFixed(1)}V${wide ? 16 : 9}`}
            />
          );
        })}
        <path
          className="mountain-strip-pole"
          d={`M1000 ${passY.toFixed(1)}V${wide ? 12 : 0}`}
        />
      </svg>
      {tickLabels.map((km) => (
        <span
          key={km}
          className={
            km === 0
              ? "mountain-strip-tick mountain-strip-tick-origin"
              : "mountain-strip-tick"
          }
          style={{ "--at": share(km) } as CSSProperties}
        >
          {km === 0 ? `${format.number(0)}\u00a0km` : format.number(km)}
        </span>
      ))}
      {TRAIL_ROUTE.checkpoints.map((checkpoint, index) => (
        <span
          key={checkpoint.id}
          className="mountain-strip-checkpoint"
          style={
            {
              "--at": share(checkpoint.km),
              "--y": `${stripY(strip, checkpoint.altitude).toFixed(1)}px`,
            } as CSSProperties
          }
        >
          <span className="mountain-strip-mark" />
          <span className="mountain-strip-label">
            <span className="mountain-strip-name">{names.checkpoints[index]}</span>
            {wide ? (
              <span className="mountain-strip-value">
                {format.metres(checkpoint.altitude)}
              </span>
            ) : null}
          </span>
        </span>
      ))}
      <span
        className="mountain-strip-pass"
        style={{ "--y": `${(wide ? 12 : 0).toFixed(1)}px` } as CSSProperties}
      >
        <svg viewBox="0 0 9 6" width="9" height="6" focusable="false">
          <path className="mountain-strip-flag" d="M0 0l9 3l-9 3z" />
        </svg>
        {wide ? (
          <span className="mountain-strip-label">
            <span className="mountain-strip-name">{names.pass}</span>
            <span className="mountain-strip-value">
              {format.metres(TRAIL_ROUTE.pass.altitude)}
            </span>
          </span>
        ) : null}
      </span>
      {wide ? (
        <span
          className="mountain-strip-start"
          style={
            {
              "--y": `${stripY(strip, TRAIL_ROUTE.start.altitude).toFixed(1)}px`,
            } as CSSProperties
          }
        >
          {format.metres(TRAIL_ROUTE.start.altitude)}
        </span>
      ) : null}
      <span className="mountain-strip-marker">
        <Marker className="mountain-marker" />
      </span>
    </div>
  );
}

// ---------------------------------------------------------------- the scene

type LitSegment = {
  /** The static part of the segment's transform: to its start, along it. */
  place: string;
};

function litSegments(
  vertices: readonly (readonly [number, number, number])[],
): LitSegment[] {
  return vertices.slice(0, -1).map(([x, y], index) => {
    const next = vertices[index + 1] ?? vertices[index] ?? [x, y, 0];
    const { degrees } = segmentAngle(x, y, next[0], next[1]);
    return { place: `translate(${x} ${y}) rotate(${degrees.toFixed(3)})` };
  });
}

const PLATE_SEGMENTS = litSegments(TRAIL_ROUTE_VERTICES);
const WIDE_STRIP_SEGMENTS = litSegments(STRIP_WIDE.lit);
const COMPACT_STRIP_SEGMENTS = litSegments(STRIP_COMPACT.lit);

type Elements = {
  planes: HTMLElement[];
  sun: SVGElement | null;
  runner: HTMLElement | null;
  plateLit: SVGElement[];
  wideLit: SVGElement[];
  compactLit: SVGElement[];
  wideMarker: HTMLElement | null;
  compactMarker: HTMLElement | null;
  readoutKm: HTMLElement[];
  readoutAltitude: HTMLElement[];
};

/** Last values written to each node, so a frame writes only what changed. */
type Written = WeakMap<Element, { transform?: string; opacity?: string; text?: string }>;

function entryOf(written: Written, element: Element) {
  let entry = written.get(element);
  if (!entry) {
    entry = {};
    written.set(element, entry);
  }
  return entry;
}

/**
 * HTML nodes move with a CSS transform; SVG nodes with their transform
 * attribute, whose origin is always the user-space origin.
 */
function writeTransform(
  written: Written,
  element: Element | null | undefined,
  value: string,
) {
  if (!element) {
    return;
  }
  const entry = entryOf(written, element);
  if (entry.transform === value) {
    return;
  }
  entry.transform = value;
  if (element instanceof HTMLElement) {
    element.style.transform = value;
  } else {
    element.setAttribute("transform", value);
  }
}

function writeOpacity(
  written: Written,
  element: HTMLElement | SVGElement | null | undefined,
  value: string,
) {
  if (!element) {
    return;
  }
  const entry = entryOf(written, element);
  if (entry.opacity === value) {
    return;
  }
  entry.opacity = value;
  element.style.opacity = value;
}

/**
 * A plane's drift, in CSS px, rounded to whole device pixels. Its hairlines
 * then stay on the pixel grid (half a pixel off, each would spread over two
 * rows and go soft), and a plane is redrawn only on the few frames where it
 * moves by a pixel: the write is skipped while the value stays the same.
 */
function onDevicePixels(value: number): string {
  const ratio = window.devicePixelRatio || 1;
  return String(Math.round(value * ratio) / ratio);
}

function writeText(written: Written, element: HTMLElement, text: string) {
  const entry = entryOf(written, element);
  if (entry.text === text) {
    return;
  }
  entry.text = text;
  element.textContent = text;
}

/**
 * The lit part of a route: each segment is a line drawn along x from its
 * start, turned into place and stretched to the share already run. A segment
 * ahead of the runner is transparent, so its round cap shows no dot.
 */
function revealSegments(
  written: Written,
  elements: SVGElement[],
  segments: readonly LitSegment[],
  vertices: readonly (readonly [number, number, number])[],
  km: number,
) {
  elements.forEach((element, index) => {
    const segment = segments[index];
    if (!segment) {
      return;
    }
    const reveal = segmentReveal(vertices, index, km);
    writeOpacity(written, element, reveal > 0 ? "1" : "0");
    writeTransform(
      written,
      element,
      `${segment.place} scale(${reveal.toFixed(4)} 1)`,
    );
  });
}

export function MountainScene({ onReady }: MountainSceneProps) {
  const { t, i18n } = useTranslation();
  const locale = normalizeLocale(i18n.resolvedLanguage ?? i18n.language);
  const format = useFormats(locale);
  const plateRef = useRef<HTMLDivElement | null>(null);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const [layout, setLayout] = useState<SceneLayout | null>(null);
  const layoutRef = useRef<SceneLayout | null>(null);
  const elementsRef = useRef<Elements | null>(null);
  const writtenRef = useRef<Written>(new WeakMap());
  const varsRef = useRef<MultiplaneCameraVars | null>(null);

  const names = useMemo(
    () => ({
      checkpoints: TRAIL_ROUTE.checkpoints.map((_, index) =>
        t("trail.checkpoint", { number: index + 1 }),
      ),
      pass: t("trail.pass"),
      start: t("trail.start"),
      firstLight: t("trail.firstLight"),
    }),
    [t],
  );

  const texts = useMemo<LabelTexts>(
    () => ({
      start: {
        name: names.start,
        value: format.metres(TRAIL_ROUTE.start.altitude),
      },
      checkpoints: TRAIL_ROUTE.checkpoints.map((checkpoint, index) => ({
        id: checkpoint.id,
        name: names.checkpoints[index] ?? "",
        value: `${format.km(checkpoint.km)} · ${format.climb(checkpoint.dplus)}`,
      })),
      pass: {
        name: names.pass,
        value: `${format.metres(TRAIL_ROUTE.pass.altitude)} · ${format.km(TRAIL_ROUTE.totalKm)}`,
      },
      firstLight: { name: names.firstLight, value: "06:42 · az 073°" },
    }),
    [format, names],
  );

  const draw = useCallback(
    (vars: MultiplaneCameraVars) => {
      varsRef.current = vars;
      const current = layoutRef.current;
      const elements = elementsRef.current;
      if (!current || !elements) {
        return;
      }

      const written = writtenRef.current;
      const { framing } = current;
      const km =
        current.startKm + vars.journey * (TRAIL_ROUTE.totalKm - current.startKm);

      const shifts = [vars.skyShift, vars.farShift, vars.nearShift];
      elements.planes.forEach((plane, index) => {
        writeTransform(
          written,
          plane,
          `translate3d(0, ${onDevicePixels(shifts[index] ?? 0)}px, 0)`,
        );
      });

      // The sun clears the ridge (scene px, inside the sky's drawing).
      writeTransform(
        written,
        elements.sun,
        `translate(0 ${(-SUN_RISE * vars.dawn).toFixed(2)})`,
      );

      const point = routePointAt(TRAIL_ROUTE_VERTICES, km);
      const [x, y] = toBox(framing, point.x, point.y);
      writeTransform(
        written,
        elements.runner,
        `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`,
      );
      revealSegments(written, elements.plateLit, PLATE_SEGMENTS, TRAIL_ROUTE_VERTICES, km);

      // The strip's marker is as wide as its plot, so a percentage of its
      // own width is a distance along the chart.
      const altitude = altitudeAt(TRAIL_PROFILE, km);
      const along = share(km);
      writeTransform(
        written,
        elements.wideMarker,
        `translate3d(${(along * 100).toFixed(3)}%, ${stripY(STRIP_WIDE, altitude).toFixed(2)}px, 0)`,
      );
      writeTransform(
        written,
        elements.compactMarker,
        `translate3d(${(along * 100).toFixed(3)}%, ${stripY(STRIP_COMPACT, altitude).toFixed(2)}px, 0)`,
      );
      revealSegments(written, elements.wideLit, WIDE_STRIP_SEGMENTS, STRIP_WIDE.lit, km);
      revealSegments(written, elements.compactLit, COMPACT_STRIP_SEGMENTS, STRIP_COMPACT.lit, km);

      const kmText = format.km(km);
      const altitudeText = format.metres(altitude);
      for (const element of elements.readoutKm) {
        writeText(written, element, kmText);
      }
      for (const element of elements.readoutAltitude) {
        writeText(written, element, altitudeText);
      }
    },
    [format],
  );

  // Measure the box and the copy, frame the plate; again on every resize and
  // once the fonts have loaded (the title's width changes).
  useLayoutEffect(() => {
    const plate = plateRef.current;
    if (!plate) {
      return;
    }

    let cancelled = false;
    const measure = () => {
      if (cancelled) {
        return;
      }
      const next = computeLayout(plate, texts);
      setLayout((previous) =>
        previous && sameLayout(previous, next) ? previous : next,
      );
    };

    measure();

    const stage = plate.closest(".mountain-camera-stage");
    const copy = stage?.querySelector(".hero-content");
    const observer =
      typeof ResizeObserver === "undefined" ? null : new ResizeObserver(measure);
    observer?.observe(plate);
    if (copy) {
      observer?.observe(copy);
    }
    void document.fonts?.ready.then(measure);

    return () => {
      cancelled = true;
      observer?.disconnect();
    };
  }, [texts]);

  // After each layout: collect the nodes the camera moves, forget what was
  // written (React may have replaced nodes) and draw the last state again.
  useLayoutEffect(() => {
    layoutRef.current = layout;
    const root = rootRef.current;
    if (!root) {
      return;
    }

    const all = <T extends Element>(selector: string) =>
      Array.from(root.querySelectorAll<T>(selector));
    elementsRef.current = {
      planes: all<HTMLElement>(".mountain-layer"),
      sun: root.querySelector<SVGElement>(".mountain-sun"),
      runner: root.querySelector<HTMLElement>(".mountain-cinematic-runner"),
      plateLit: all<SVGElement>(".mountain-route-lit .mountain-lit-segment"),
      wideLit: all<SVGElement>(".mountain-strip-plot-wide .mountain-lit-segment"),
      compactLit: all<SVGElement>(
        ".mountain-strip-plot-compact .mountain-lit-segment",
      ),
      wideMarker: root.querySelector<HTMLElement>(
        ".mountain-strip-plot-wide .mountain-strip-marker",
      ),
      compactMarker: root.querySelector<HTMLElement>(
        ".mountain-strip-plot-compact .mountain-strip-marker",
      ),
      readoutKm: all<HTMLElement>(".mountain-readout-km"),
      readoutAltitude: all<HTMLElement>(".mountain-readout-altitude"),
    };
    writtenRef.current = new WeakMap();
    if (varsRef.current) {
      draw(varsRef.current);
    }
  }, [layout, draw]);

  // Register with the camera once the first layout is drawn.
  const ready = layout !== null;
  useLayoutEffect(() => {
    if (!ready || !onReady) {
      return;
    }
    onReady({ draw });
    return () => {
      onReady(null);
    };
  }, [ready, onReady, draw]);

  const framing = layout?.framing ?? DEFAULT_FRAMING;
  const labelType = layout?.phone ? LABEL_TYPE.phone : LABEL_TYPE.desktop;
  const viewBox = viewBoxOf(framing);
  const at = (x: number, y: number) => toBox(framing, x, y);
  const label = (id: string) => layout?.labels.get(id) ?? null;
  const wideFrame = framing.mode === "wide";

  const [passX, passY] = at(TRAIL_ROUTE.pass.x, TRAIL_ROUTE.pass.y);
  const [startX, startY] = at(TRAIL_ROUTE.start.x, TRAIL_ROUTE.start.y);
  const passLabel = label("pass");
  const startLabel = label("start");
  const firstLight = layout?.firstLight ?? null;

  return (
    <div
      ref={rootRef}
      className="mountain-scene"
      data-framing={framing.mode}
      role="img"
      aria-label={t("trail.plateLabel", {
        distance: format.decimal(TRAIL_ROUTE.totalKm),
        altitude: format.number(TRAIL_ROUTE.pass.altitude),
      })}
    >
      <div className="mountain-plate" ref={plateRef}>
        <div className="mountain-layer mountain-layer-sky" aria-hidden="true">
          <svg
            className="mountain-layer-art"
            viewBox={viewBox}
            preserveAspectRatio="none"
            focusable="false"
          >
            <g className="mountain-dawn">
              <circle
                className="mountain-dawn-disc mountain-dawn-outer"
                cx={DAWN.x}
                cy={DAWN.y}
                r={DAWN.outer}
              />
              <circle
                className="mountain-dawn-disc"
                cx={DAWN.x}
                cy={DAWN.y}
                r={DAWN.inner}
              />
            </g>
            {DAWN.arcs.map((radius, index) =>
              layout?.arcs[index] === false ? null : (
                <circle
                  key={radius}
                  className="mountain-dawn-arc"
                  cx={DAWN.x}
                  cy={DAWN.y}
                  r={radius}
                />
              ),
            )}
            <g className="mountain-sun">
              {firstLight?.label ? (
                <path
                  className="mountain-leader"
                  d={`M${SUN.x} ${SUN_LEADER_END}V${SUN_TOP}`}
                />
              ) : null}
              <circle cx={SUN.x} cy={SUN.y} r={SUN.r} />
            </g>
          </svg>
          {firstLight?.label ? (
            <svg className="mountain-annotations" focusable="false">
              <path
                className="mountain-leader"
                d={`M${firstLight.sunX.toFixed(1)} 9V${firstLight.sunTop.toFixed(1)}`}
              />
              <PlateLabel
                placed={firstLight.label}
                gap={labelType.lineGap}
                name={texts.firstLight.name}
                value={texts.firstLight.value}
              />
            </svg>
          ) : null}
        </div>

        <div className="mountain-layer mountain-layer-far" aria-hidden="true">
          <svg
            className="mountain-layer-art"
            viewBox={viewBox}
            preserveAspectRatio="none"
            focusable="false"
          >
            <path className="mountain-ground" d={FAR_PLANE.backGround} />
            <path className="mountain-far-ridge mountain-far-ridge-back" d={FAR_PLANE.backRidge} />
            <path className="mountain-ground" d={FAR_PLANE.frontGround} />
            <path className="mountain-far-ridge" d={FAR_PLANE.frontRidge} />
          </svg>
        </div>

        <div className="mountain-layer mountain-layer-near" aria-hidden="true">
          <svg
            className="mountain-layer-art"
            viewBox={viewBox}
            preserveAspectRatio="none"
            focusable="false"
          >
            <path className="mountain-ground" d={NEAR_PLANE.ground} />
            <path className="mountain-contours" d={NEAR_PLANE.contours} />
            <path className="mountain-contours mountain-contours-index" d={NEAR_PLANE.index} />
            <path className="mountain-skyline" d={NEAR_PLANE.skyline} />
          </svg>
          <div className="mountain-route-layer">
            <svg
              className="mountain-route"
              viewBox={viewBox}
              preserveAspectRatio="none"
              focusable="false"
            >
              <g className="mountain-trail-journey">
                <path className="mountain-route-line" d={ROUTE_PLAN_PATH} />
                <g className="mountain-route-lit">
                  {TRAIL_ROUTE_VERTICES.slice(1).map((vertex, index) => (
                    <line
                      key={vertex[2]}
                      className="mountain-lit-segment"
                      x2={segmentAngle(
                        TRAIL_ROUTE_VERTICES[index]?.[0] ?? 0,
                        TRAIL_ROUTE_VERTICES[index]?.[1] ?? 0,
                        vertex[0],
                        vertex[1],
                      ).length.toFixed(2)}
                    />
                  ))}
                </g>
              </g>
            </svg>
          </div>
          <svg className="mountain-annotations" focusable="false">
            {SPOT_HEIGHTS.map((spot, index) => {
              if (spot.mark === "dot" && !wideFrame) {
                return null;
              }
              const [x, y] = at(spot.x, spot.y);
              const placed = label(`spot-${index}`);
              return (
                <g key={spot.altitude} className="mountain-spot">
                  {spot.mark === "summit" ? (
                    <path
                      className="mountain-spot-summit"
                      d={`M${x.toFixed(1)} ${(y - 6).toFixed(1)}l5.2 9h-10.4z`}
                    />
                  ) : (
                    <circle
                      className="mountain-spot-dot"
                      cx={x.toFixed(1)}
                      cy={y.toFixed(1)}
                      r="1.6"
                    />
                  )}
                  {placed ? (
                    <text
                      className="mountain-label-value"
                      x={placed.x.toFixed(1)}
                      y={placed.y.toFixed(1)}
                      textAnchor={placed.align}
                    >
                      {format.number(spot.altitude)}
                    </text>
                  ) : null}
                </g>
              );
            })}

            <g className="mountain-start">
              <rect
                className="mountain-start-mark"
                x={(startX - 3.5).toFixed(1)}
                y={(startY - 3.5).toFixed(1)}
                width="7"
                height="7"
              />
              {startLabel ? (
                <PlateLabel
                  placed={startLabel}
                  gap={labelType.lineGap}
                  name={texts.start.name}
                  value={texts.start.value}
                />
              ) : null}
            </g>

            {TRAIL_ROUTE.checkpoints.map((checkpoint, index) => {
              const [x, y] = at(checkpoint.x, checkpoint.y);
              const placed = label(checkpoint.id);
              const text = texts.checkpoints[index];
              return (
                <g
                  key={checkpoint.id}
                  className="mountain-checkpoint"
                  data-checkpoint={checkpoint.id}
                >
                  {placed ? (
                    <>
                      <path
                        className="mountain-leader"
                        d={leaderPath(x, y, placed)}
                      />
                      <PlateLabel
                        placed={placed}
                        gap={labelType.lineGap}
                        name={text?.name ?? ""}
                        value={text?.value ?? ""}
                      />
                    </>
                  ) : null}
                  <circle
                    className="mountain-checkpoint-mark"
                    cx={x.toFixed(1)}
                    cy={y.toFixed(1)}
                    r="5"
                  />
                </g>
              );
            })}

            <g className="mountain-pass">
              <path
                className="mountain-pass-pole"
                d={`M${passX.toFixed(1)} ${passY.toFixed(1)}v-34`}
              />
              <path
                className="mountain-pass-flag"
                d={`M${passX.toFixed(1)} ${(passY - 34).toFixed(1)}l15 5l-15 5z`}
              />
              <circle
                className="mountain-pass-mark"
                cx={passX.toFixed(1)}
                cy={passY.toFixed(1)}
                r="3"
              />
              {passLabel ? (
                <PlateLabel
                  placed={passLabel}
                  gap={labelType.lineGap}
                  name={texts.pass.name}
                  value={texts.pass.value}
                  strong
                />
              ) : null}
            </g>
          </svg>
          <div className="mountain-cinematic-runner">
            <Marker className="mountain-marker" />
          </div>
        </div>

        {wideFrame ? (
          <svg className="mountain-frame" aria-hidden="true" focusable="false">
            <path
              className="mountain-frame-ticks"
              d={BEARING_TICKS.map(([x, az]) => {
                const bx = framing.offsetX + x * framing.scale;
                return `M${bx.toFixed(1)} 0v${az % 5 === 0 ? 9 : 5}`;
              }).join("")}
            />
            <path
              className="mountain-frame-ticks"
              d={`M${(framing.offsetX + BEARING_ENE_X * framing.scale).toFixed(1)} 0v13`}
            />
            {BEARING_TICKS.filter(([, az]) => layout?.frameLabels.has(az)).map(
              ([x, az]) => (
                <text
                  key={az}
                  className="mountain-frame-label"
                  x={(framing.offsetX + x * framing.scale).toFixed(1)}
                  y="22"
                  textAnchor="middle"
                >
                  {`${String(az).padStart(3, "0")}°`}
                </text>
              ),
            )}
            <text
              className="mountain-frame-label"
              x={(framing.offsetX + BEARING_ENE_X * framing.scale).toFixed(1)}
              y="27"
              textAnchor="middle"
            >
              ENE
            </text>
          </svg>
        ) : null}
      </div>

      <div className="mountain-strip" aria-hidden="true">
        <div className="container grid mountain-strip-grid">
          <div className="mountain-strip-id">
            <p className="mountain-strip-title">
              <span className="mountain-strip-plate">{t("trail.plate")} · </span>
              {t("trail.profile")}
            </p>
            <p className="mountain-strip-data mountain-strip-totals">
              <b>{format.km(TRAIL_ROUTE.totalKm)}</b>
              {" · "}
              {format.climb(TRAIL_ROUTE.dplus)}
              {" · "}
              {format.descent(TRAIL_ROUTE.dminus)}
            </p>
            <p className="mountain-strip-data mountain-strip-contours">
              {t("trail.contours", {
                interval: TRAIL_ROUTE.contourInterval,
                index: TRAIL_ROUTE.indexInterval,
              })}
            </p>
            <p className="mountain-strip-data mountain-strip-position">
              <span className="mountain-strip-position-name">
                {t("trail.position")}{" "}
              </span>
              <b className="mountain-readout-km" />
              {" · "}
              <span className="mountain-readout-altitude" />
            </p>
          </div>
          <div className="mountain-strip-chart">
            <StripPlot variant="wide" strip={STRIP_WIDE} names={names} format={format} />
            <StripPlot
              variant="compact"
              strip={STRIP_COMPACT}
              names={names}
              format={format}
            />
          </div>
        </div>
      </div>
    </div>
  );
}

function leaderPath(x: number, y: number, placed: PlacedLabel): string {
  // From the edge of the checkpoint ring towards the label, stopping short of
  // its text.
  const toX = placed.x;
  const toY = placed.dy < 0 ? placed.box.bottom + 2 : placed.box.top - 2;
  const length = Math.hypot(toX - x, toY - y);
  if (length < 8) {
    return "";
  }
  const ux = (toX - x) / length;
  const uy = (toY - y) / length;
  return `M${(x + ux * 7).toFixed(1)} ${(y + uy * 7).toFixed(1)}L${toX.toFixed(1)} ${toY.toFixed(1)}`;
}

function PlateLabel({
  placed,
  name,
  value,
  gap,
  strong = false,
}: {
  placed: PlacedLabel;
  name: string;
  value: string;
  /** Baseline to baseline, in px. */
  gap: number;
  strong?: boolean;
}) {
  return (
    <text
      className={`mountain-label mountain-halo${strong ? " mountain-label-strong" : ""}`}
      x={placed.x.toFixed(1)}
      y={placed.y.toFixed(1)}
      textAnchor={placed.align}
    >
      <tspan className="mountain-label-name">{name}</tspan>
      <tspan
        className="mountain-label-value"
        x={placed.x.toFixed(1)}
        dy={gap}
      >
        {value}
      </tspan>
    </text>
  );
}

function sameLayout(a: SceneLayout, b: SceneLayout): boolean {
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
    Math.abs(a.startKm - b.startKm) > 1e-3 ||
    a.firstLight.label?.align !== b.firstLight.label?.align ||
    a.arcs.join() !== b.arcs.join() ||
    [...a.frameLabels].join() !== [...b.frameLabels].join()
  ) {
    return false;
  }
  for (const [id, placed] of a.labels) {
    const other = b.labels.get(id);
    if ((placed === null) !== (other === null || other === undefined)) {
      return false;
    }
    if (placed && other && (placed.dx !== other.dx || placed.dy !== other.dy)) {
      return false;
    }
  }
  return true;
}
