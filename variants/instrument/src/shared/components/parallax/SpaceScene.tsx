import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import { useTranslation } from "react-i18next";
import { normalizeLocale } from "../../routing";
import { ShipMarker } from "../rocket/ShipMarker";
import {
  getLoadedSpacePlate,
  loadSpacePlate,
  type SpacePlate,
} from "./loadSpacePlate";
import type { PlacedLabel, SpaceLabelTexts, SpaceLayout } from "./spacePlate";
import type { Rect } from "./trailPlate";
import {
  STAR_DRIFT,
  type RocketCameraVars,
  type SpaceSceneHandle,
} from "./useRocketCamera";

type SpaceSceneProps = {
  /** Registers the scene with the camera (null when it unmounts). */
  onReady?: ((scene: SpaceSceneHandle | null) => void) | undefined;
};

const PHONE_QUERY = "(max-width: 760px)";

// ---------------------------------------------------------------- formats

function useSpaceFormats(locale: string, caShort: string) {
  return useMemo(() => {
    const fixed = (digits: number) =>
      new Intl.NumberFormat(locale, {
        minimumFractionDigits: digits,
        maximumFractionDigits: digits,
      });
    const one = fixed(1);
    const two = fixed(2);
    const whole = new Intl.NumberFormat(locale, { maximumFractionDigits: 0 });
    // SI grouping in both languages: a narrow no-break space ("60 268").
    const grouped = (value: number) =>
      whole
        .formatToParts(value)
        .map((part) => (part.type === "group" ? "\u202f" : part.value))
        .join("");
    const sign = (value: number) => (value < 0 ? "\u2212" : "+");

    return {
      one: (value: number) => one.format(value),
      two: (value: number) => two.format(value),
      speed: (value: number) => `${two.format(value)}\u00a0km/s`,
      km: (value: number) => `${grouped(value)}\u00a0km`,
      /** The clock: "T−6.9 h", "T+0.4 h", closest approach itself by name. */
      time: (value: number) => {
        const tenths = Math.round(value * 10);
        if (tenths === 0) {
          return caShort;
        }
        return `T${sign(tenths)}${one.format(Math.abs(tenths) / 10)}\u00a0h`;
      },
      /** A whole hour on a scale: "T−8 h", or "−8 h" where room is short. */
      hour: (value: number, prefix = true) =>
        value === 0
          ? caShort
          : `${prefix ? "T" : ""}${sign(value)}${Math.abs(value)}\u00a0h`,
      /** Planet radii on the frame: "−8", "0 R", "+2". */
      radii: (value: number) =>
        value === 0 ? "0\u00a0R" : `${sign(value)}${Math.abs(value)}`,
    };
  }, [locale, caShort]);
}

type SpaceFormats = ReturnType<typeof useSpaceFormats>;

/** The ship's reading on the plate: "T−6.9 h · 18.04 km/s", as the comp tags it. */
function shipReading(format: SpaceFormats, time: number, speed: number): string {
  return `${format.time(time)} · ${format.speed(speed)}`;
}

// ---------------------------------------------------------------- measure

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
 * The boxes of the hero copy's text (not its blocks), relative to the plate:
 * the title across its glyphs and down its line box plus descenders, the
 * tagline, the sentence and, up to 1100px, the link to the Logbook. Text that
 * sits below the plate (the link, in the strip on wider screens) is left out.
 */
function measureCopy(plate: HTMLElement, origin: DOMRect): Rect[] {
  const stage = plate.closest(".rocket-camera-stage");
  if (!stage || typeof document.createRange !== "function") {
    return [];
  }

  const rects: Rect[] = [];
  const range = document.createRange();
  for (const element of stage.querySelectorAll<HTMLElement>(
    ".hero-content .hero-title, .hero-content .hero-subtitle, .hero-content .hero-about, .hero-content .hero-signal",
  )) {
    range.selectNodeContents(element);
    const text =
      typeof range.getBoundingClientRect === "function"
        ? relativeRect(range.getBoundingClientRect(), origin)
        : null;
    if (!text || text.top >= origin.height) {
      continue;
    }
    if (element.classList.contains("hero-title")) {
      const block = element.getBoundingClientRect();
      const fontSize =
        Number.parseFloat(window.getComputedStyle(element).fontSize) || 0;
      rects.push({
        left: text.left,
        right: text.right,
        top: block.top - origin.top,
        bottom: block.bottom - origin.top + fontSize * 0.15,
      });
    } else if (element.classList.contains("hero-signal")) {
      // The link's whole target, not only its words.
      const block = relativeRect(element.getBoundingClientRect(), origin);
      rects.push(block ?? text);
    } else {
      rects.push(text);
    }
  }
  range.detach();
  return rects;
}

/**
 * Whether the link to the Logbook takes more than one line. Above 1100px it
 * closes the strip's identification, which then leaves out the flyby's line
 * to make room for the second one (scene-space.css).
 */
function signalWraps(stage: Element | null): boolean {
  const link = stage?.querySelector(".hero-content .hero-signal");
  if (!link || typeof document.createRange !== "function") {
    return false;
  }

  const range = document.createRange();
  range.selectNodeContents(link);
  const rects =
    typeof range.getClientRects === "function" ? Array.from(range.getClientRects()) : [];
  range.detach();
  const lines = new Set(
    rects.filter((rect) => rect.width > 0).map((rect) => Math.round(rect.bottom)),
  );
  return lines.size > 1;
}

// ---------------------------------------------------------------- writes

type Elements = {
  stars: HTMLElement | null;
  ship: HTMLElement | null;
  /** The ship's reading: a wrapper that follows the ship, a text per place. */
  tag: HTMLElement | null;
  tagPlaces: SVGTextElement[];
  plateLit: SVGElement[];
  stripLit: SVGElement[];
  stripMarker: HTMLElement | null;
  received: HTMLElement[];
  readoutTime: HTMLElement[];
  readoutSpeed: HTMLElement[];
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

function writeText(written: Written, element: Element | null | undefined, text: string) {
  if (!element) {
    return;
  }
  const entry = entryOf(written, element);
  if (entry.text === text) {
    return;
  }
  entry.text = text;
  element.textContent = text;
}

// ---------------------------------------------------------------- geometry

type Segment = {
  /** Sample index of the segment's start. */
  index: number;
  /** The static part of its transform: to its start, along it. */
  place: string;
  length: number;
};

function segmentBetween(
  index: number,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
): Segment {
  const degrees = (Math.atan2(y1 - y0, x1 - x0) * 180) / Math.PI;
  return {
    index,
    place: `translate(${x0.toFixed(2)} ${y0.toFixed(2)}) rotate(${degrees.toFixed(3)})`,
    length: Math.hypot(x1 - x0, y1 - y0),
  };
}

type StripVariant = "wide" | "compact";

type StripGeometry = {
  frame: SpacePlate["STRIP_WIDE"] | SpacePlate["STRIP_COMPACT"];
  /** x as a share of the time axis, 0 to 1. */
  share: (t: number) => number;
  /** y in px of the plot. */
  y: (v: number) => number;
  trace: string;
  area: string;
  segments: Segment[];
};

function stripGeometry(plate: SpacePlate, variant: StripVariant): StripGeometry {
  const frame = variant === "wide" ? plate.STRIP_WIDE : plate.STRIP_COMPACT;
  const share = plate.stripShare;
  const y = (v: number) => plate.stripY(frame, v);
  const samples = plate.SPACE_COURSE.map((sample, index) => ({ sample, index })).filter(
    ({ sample }) =>
      sample[0] >= plate.STRIP_SPAN.start - 1e-6 && sample[0] <= plate.STRIP_SPAN.end + 1e-6,
  );
  const points = samples.map(({ sample }) => [1000 * share(sample[0]), y(sample[3])] as const);
  const trace = points
    .map(([px, py], index) => `${index === 0 ? "M" : "L"}${px.toFixed(1)} ${py.toFixed(1)}`)
    .join("");
  const segments: Segment[] = [];
  for (let k = 0; k + 1 < points.length; k += 1) {
    const a = points[k];
    const b = points[k + 1];
    const index = samples[k]?.index;
    if (a && b && index !== undefined) {
      segments.push(segmentBetween(index, a[0], a[1], b[0], b[1]));
    }
  }
  return {
    frame,
    share,
    y,
    trace,
    area: `${trace}L1000 ${frame.base}L0 ${frame.base}Z`,
    segments,
  };
}

// ---------------------------------------------------------------- the scene

export function SpaceScene({ onReady }: SpaceSceneProps) {
  const { t, i18n } = useTranslation();
  const locale = normalizeLocale(i18n.resolvedLanguage ?? i18n.language);
  const caShort = t("space.closestShort");
  const format = useSpaceFormats(locale, caShort);
  const [plate, setPlate] = useState(getLoadedSpacePlate);
  const plateRef = useRef<HTMLDivElement | null>(null);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const [layout, setLayout] = useState<SpaceLayout | null>(null);
  const [wraps, setWraps] = useState(false);
  const layoutRef = useRef<SpaceLayout | null>(null);
  const moduleRef = useRef<SpacePlate | null>(plate);
  const elementsRef = useRef<Elements | null>(null);
  const writtenRef = useRef<Written>(new WeakMap());
  const varsRef = useRef<RocketCameraVars | null>(null);

  // The drawing is a chunk of its own (loadSpacePlate.ts); the app entry asks
  // for it early on the home page in Space, so it is usually here already.
  useEffect(() => {
    if (plate) {
      return;
    }

    let cancelled = false;
    loadSpacePlate().then(
      (module) => {
        if (!cancelled) {
          setPlate(() => module);
        }
      },
      () => {
        // The copy stays on the plain stage; the chunk failure itself is
        // handled by the preload-error recovery.
      },
    );

    return () => {
      cancelled = true;
    };
  }, [plate]);

  const texts = useMemo<SpaceLabelTexts | null>(() => {
    if (!plate) {
      return null;
    }
    const flyby = plate.SPACE_FLYBY;
    return {
      saturn: {
        name: t("space.saturn"),
        value: `R ${format.km(flyby.planet.radiusKm)}`,
      },
      closest: {
        name: t("space.closest"),
        value: `${format.two(flyby.periapsisRadii)}\u00a0R · ${format.speed(flyby.vPeriapsis)}`,
      },
      burn: {
        name: flyby.burn.id,
        value: t("space.burn", { value: format.one(flyby.burn.deltaV) }),
      },
      moons: {
        mimas: t("space.moons.mimas"),
        enceladus: t("space.moons.enceladus"),
        tethys: t("space.moons.tethys"),
      },
      cassini: t("space.cassini"),
      sun: t("space.sun"),
      reference: { name: t("space.canopus"), value: t("space.starTracker") },
      ship: (time, speed) => shipReading(format, time, speed),
      hour: (value) => format.hour(value),
      frame: (value) => format.radii(value),
    };
  }, [plate, t, format]);

  const course = useMemo(() => {
    if (!plate) {
      return null;
    }
    const samples = plate.SPACE_COURSE;
    return {
      plan: samples
        .map(([, x, y], index) => `${index === 0 ? "M" : "L"}${x} ${y}`)
        .join(""),
      segments: samples.slice(0, -1).map(([, x, y], index) => {
        const next = samples[index + 1] ?? samples[index];
        return segmentBetween(index, x, y, next?.[1] ?? x, next?.[2] ?? y);
      }),
    };
  }, [plate]);

  const strip = useMemo(() => {
    if (!plate || !layout) {
      return null;
    }
    return stripGeometry(plate, layout.phone ? "compact" : "wide");
  }, [plate, layout]);

  const draw = useCallback(
    (vars: RocketCameraVars) => {
      varsRef.current = vars;
      const current = layoutRef.current;
      const elements = elementsRef.current;
      const module = moduleRef.current;
      if (!current || !elements || !module || !course) {
        return;
      }

      const written = writtenRef.current;
      const { framing, window: flight } = current;
      const time = vars.poster
        ? flight.poster
        : flight.start + vars.journey * (flight.end - flight.start);

      writeTransform(
        written,
        elements.stars,
        `translate3d(${vars.starShiftX.toFixed(2)}px, ${vars.starShiftY.toFixed(2)}px, 0)`,
      );

      const point = module.courseAt(module.SPACE_COURSE, time);
      const [x, y] = module.toBox(framing, point.x, point.y);
      writeTransform(
        written,
        elements.ship,
        `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) rotate(${point.heading.toFixed(1)}deg)`,
      );
      const timeText = format.time(time);
      const speedText = format.speed(point.v);

      // The ship's reading follows it; the layout says, sample by sample,
      // in which place it has room and where it has none.
      const { shipTag } = current;
      if (elements.tag && shipTag.steps.length > 0) {
        writeTransform(
          written,
          elements.tag,
          `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`,
        );
        const sample = Math.round(
          (time - (module.SPACE_COURSE[0]?.[0] ?? 0)) / module.SPACE_FLYBY.sampleStep,
        );
        const step =
          shipTag.steps[
            Math.min(Math.max(sample - shipTag.first, 0), shipTag.steps.length - 1)
          ];
        elements.tagPlaces.forEach((element, place) => {
          const shown = step?.shown === true && step.place === place;
          if (shown) {
            writeText(written, element, `${timeText} · ${speedText}`);
          }
          writeOpacity(written, element, shown ? "1" : "0");
        });
      }

      // The course behind the ship: each segment is a line drawn along x from
      // its start, turned into place and stretched to the share flown. A
      // segment ahead of the ship is transparent, so its round cap shows no
      // dot.
      elements.plateLit.forEach((element, k) => {
        const index = current.segments[k];
        const segment = index === undefined ? undefined : course.segments[index];
        if (!segment) {
          return;
        }
        const share = module.segmentShare(module.SPACE_COURSE, segment.index, time);
        writeOpacity(written, element, share > 0 ? "1" : "0");
        writeTransform(written, element, `${segment.place} scale(${share.toFixed(4)} 1)`);
      });

      if (strip) {
        strip.segments.forEach((segment, k) => {
          const element = elements.stripLit[k];
          const share = module.segmentShare(module.SPACE_COURSE, segment.index, time);
          writeOpacity(written, element, share > 0 ? "1" : "0");
          writeTransform(written, element, `${segment.place} scale(${share.toFixed(4)} 1)`);
        });
        // The marker is as wide as the plot, so a percentage of its own width
        // is a time along the axis.
        writeTransform(
          written,
          elements.stripMarker,
          `translate3d(${(strip.share(time) * 100).toFixed(3)}%, ${strip.y(point.v).toFixed(2)}px, 0)`,
        );
      }

      // A transmission is received once the ship has passed it.
      module.SPACE_FLYBY.transmissions.forEach((at, index) => {
        writeOpacity(written, elements.received[index], time >= at ? "1" : "0");
      });

      for (const element of elements.readoutTime) {
        writeText(written, element, timeText);
      }
      for (const element of elements.readoutSpeed) {
        writeText(written, element, speedText);
      }
    },
    [course, strip, format],
  );

  // Measure the box and the copy, frame the plate; again on every resize and
  // once the fonts have loaded (the title's width changes).
  useLayoutEffect(() => {
    moduleRef.current = plate;
    const element = plateRef.current;
    if (!plate || !texts || !element) {
      return;
    }

    let cancelled = false;
    const stage = element.closest(".rocket-camera-stage");
    const measure = () => {
      if (cancelled) {
        return;
      }
      const origin = element.getBoundingClientRect();
      const phone =
        typeof window.matchMedia === "function" &&
        window.matchMedia(PHONE_QUERY).matches;
      const next = plate.computeSpaceLayout({
        width: origin.width,
        height: origin.height,
        copy: measureCopy(element, origin),
        phone,
        texts,
        starDrift: Math.abs(STAR_DRIFT.wide.x),
      });
      setLayout((previous) =>
        previous && plate.sameSpaceLayout(previous, next) ? previous : next,
      );
      setWraps(signalWraps(stage));
    };

    measure();

    // The plate's box, and each block of the copy: the title's width changes
    // when the fonts arrive, the link's lines with the language.
    const observer =
      typeof ResizeObserver === "undefined" ? null : new ResizeObserver(measure);
    observer?.observe(element);
    stage
      ?.querySelectorAll(".hero-content .hero-title, .hero-content .hero-meta, .hero-content .hero-signal")
      .forEach((block) => observer?.observe(block));
    void document.fonts?.ready.then(measure);

    return () => {
      cancelled = true;
      observer?.disconnect();
    };
  }, [plate, texts]);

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
      stars: root.querySelector<HTMLElement>(".space-layer-stars"),
      ship: root.querySelector<HTMLElement>(".space-ship"),
      tag: root.querySelector<HTMLElement>(".space-ship-tag"),
      tagPlaces: all<SVGTextElement>(".space-ship-tag-text"),
      plateLit: all<SVGElement>(".space-route-lit .space-lit-segment"),
      stripLit: all<SVGElement>(".space-strip-lit .space-lit-segment"),
      stripMarker: root.querySelector<HTMLElement>(".space-strip-marker"),
      received: all<HTMLElement>(".space-strip-received"),
      readoutTime: all<HTMLElement>(".space-readout-time"),
      readoutSpeed: all<HTMLElement>(".space-readout-speed"),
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

  const framing = layout?.framing ?? null;
  const viewBox = plate && framing ? plate.viewBoxOf(framing) : "0 0 1440 726";
  const at = (x: number, y: number): [number, number] =>
    plate && framing ? plate.toBox(framing, x, y) : [x, y];
  const label = (id: string) => layout?.labels.get(id) ?? null;
  const wide = framing?.mode === "wide";
  const flyby = plate?.SPACE_FLYBY ?? null;
  const [caX, caY] = flyby ? at(flyby.closestApproach.x, flyby.closestApproach.y) : [0, 0];
  const [burnX, burnY] = flyby ? at(flyby.burn.x, flyby.burn.y) : [0, 0];

  return (
    <div
      ref={rootRef}
      className="space-scene"
      data-framing={framing?.mode ?? "wide"}
      data-ready={layout ? "true" : "false"}
      data-signal-wraps={wraps ? "true" : "false"}
      {...(flyby
        ? {
            role: "img",
            "aria-label": t("space.plateLabel", {
              turn: format.one(flyby.turnDegrees),
              radii: format.two(flyby.periapsisRadii),
              speed: format.two(flyby.vPeriapsis),
            }),
          }
        : { "aria-hidden": true })}
    >
      <div className="space-plate" ref={plateRef}>
        <div
          className="space-layer space-layer-stars"
          aria-hidden="true"
        >
          <svg
            className="space-layer-art"
            viewBox={viewBox}
            preserveAspectRatio="none"
            focusable="false"
          >
            {layout?.stars.map((stars) => (
              <path
                key={`${stars.size}-${stars.bright ? "b" : "d"}`}
                className={`space-stars space-stars-${stars.size}${stars.bright ? " space-stars-bright" : ""}`}
                d={stars.d}
              />
            ))}
          </svg>
          {plate && label("reference") ? (
            <svg className="space-annotations" focusable="false">
              <ReferenceStar
                at={at(plate.REFERENCE_STAR.x, plate.REFERENCE_STAR.y)}
                placed={label("reference")}
                gap={layout?.phone ? 18 : 16}
                name={texts?.reference.name ?? ""}
                value={texts?.reference.value ?? ""}
              />
            </svg>
          ) : null}
        </div>

        <div
          className="space-layer space-layer-system"
          aria-hidden="true"
        >
          <svg className="space-annotations" focusable="false">
            {layout?.orbits.map((orbit) => (
              <path key={orbit.id} className="space-orbit" d={orbit.d} />
            ))}
          </svg>
          <svg
            className="space-layer-art"
            viewBox={viewBox}
            preserveAspectRatio="none"
            focusable="false"
          >
            {plate && layout ? (
              <g
                transform={`translate(${plate.PLANET.x} ${plate.PLANET.y}) rotate(${plate.PLANET.tilt})`}
              >
                {plate.RINGS.back.map((ring) => (
                  <path
                    key={ring.role}
                    className={`space-ring space-ring-${ring.role}`}
                    d={ring.d}
                  />
                ))}
                <ellipse className="space-planet-lit" rx={plate.PLANET.rx} ry={plate.PLANET.ry} />
                <path className="space-parallel" d={plate.PARALLELS.lines} />
                <path
                  className="space-parallel space-parallel-equator"
                  d={plate.PARALLELS.equator}
                />
                <g transform={`scale(1 ${plate.PLANET.oblateness})`}>
                  <path
                    className="space-planet-night"
                    transform={`rotate(${plate.PLANET.nightRotate})`}
                    d={plate.NIGHT_SIDE}
                  />
                </g>
                <ellipse className="space-planet-limb" rx={plate.PLANET.rx} ry={plate.PLANET.ry} />
                {plate.RINGS.front.map((ring) => (
                  <path
                    key={ring.role}
                    className={`space-ring space-ring-${ring.role}`}
                    d={ring.d}
                  />
                ))}
              </g>
            ) : null}
          </svg>
        </div>

        <div className="space-layer space-layer-course" aria-hidden="true">
          <svg
            className="space-course"
            viewBox={viewBox}
            preserveAspectRatio="none"
            focusable="false"
          >
            {plate && layout && course ? (
              <>
                <path
                  className="space-asymptote"
                  d={`M${plate.ASYMPTOTE[0]} ${plate.ASYMPTOTE[1]}L${plate.ASYMPTOTE[2]} ${plate.ASYMPTOTE[3]}`}
                />
                <path
                  className="space-ca-leader"
                  d={`M${plate.PLANET.x} ${plate.PLANET.y}L${plate.SPACE_FLYBY.closestApproach.x} ${plate.SPACE_FLYBY.closestApproach.y}`}
                />
                <path className="space-route-plan" d={course.plan} />
                <path className="space-route-flown" d={layout.flown} />
              </>
            ) : null}
            <g className="space-route-lit">
              {course
                ? layout?.segments.map((index) => (
                    <line
                      key={index}
                      className="space-lit-segment"
                      x2={(course.segments[index]?.length ?? 0).toFixed(2)}
                    />
                  ))
                : null}
            </g>
          </svg>
        </div>

        <div
          className="space-layer space-layer-marks"
          aria-hidden="true"
        >
          <svg className="space-annotations" focusable="false">
            {layout?.ticks.map((tick) => {
              const half = tick.t % 2 === 0 ? 7 : 4;
              return (
                <path
                  key={tick.t}
                  className="space-tick"
                  d={`M${(tick.x - tick.nx * half).toFixed(1)} ${(tick.y - tick.ny * half).toFixed(1)}L${(tick.x + tick.nx * half).toFixed(1)} ${(tick.y + tick.ny * half).toFixed(1)}`}
                />
              );
            })}
            {flyby && layout ? (
              <BurnMark
                x={burnX}
                y={burnY}
                tx={flyby.burn.tx}
                ty={flyby.burn.ty}
              />
            ) : null}
            {layout?.moons.map((moon) => (
              <circle
                key={moon.id}
                className="space-moon"
                cx={moon.x.toFixed(1)}
                cy={moon.y.toFixed(1)}
                r="3"
              />
            ))}
            <g className="space-arrival">
              {flyby && layout ? (
                <circle className="space-arrival-mark" cx={caX.toFixed(1)} cy={caY.toFixed(1)} r="5" />
              ) : null}
            </g>
            {layout && texts ? <Labels layout={layout} texts={texts} /> : null}
          </svg>
        </div>

        {/* The ship's reading, the comp's "T−6.9 h · 18.04 km/s" (wide
            plates): it follows the ship by a transform; draw() shows the
            place the layout found room in, and writes the figures only when
            they change. */}
        {plate && layout && layout.shipTag.steps.length > 0 ? (
          <div className="space-ship-tag" aria-hidden="true">
            <svg className="space-annotations" focusable="false">
              {plate.SHIP_TAG.places.map((place) => (
                <text
                  key={place.id}
                  className={`space-ship-tag-text space-ship-tag-${place.id} space-halo`}
                  x={place.dx}
                  y={place.dy}
                  textAnchor={place.align}
                />
              ))}
            </svg>
          </div>
        ) : null}

        <div className="space-ship" aria-hidden="true">
          <ShipMarker />
        </div>

        {wide && layout ? (
          <svg className="space-frame" aria-hidden="true" focusable="false">
            <path
              className="space-frame-ticks"
              d={layout.frame
                .map((tick) => `M${tick.x.toFixed(1)} 0v${Number.isInteger(tick.k) ? 9 : 5}`)
                .join("")}
            />
            {layout.frame
              .filter((tick) => tick.label)
              .map((tick) => (
                <text
                  key={tick.k}
                  className="space-frame-label"
                  x={tick.x.toFixed(1)}
                  y="22"
                  textAnchor="middle"
                >
                  {format.radii(tick.k)}
                </text>
              ))}
          </svg>
        ) : null}
      </div>

      <div className="space-strip" aria-hidden="true">
        <div className="container grid space-strip-grid">
          <div className="space-strip-id">
            <p className="space-strip-title">
              <span className="space-strip-plate">{t("space.plate")} · </span>
              <span className="space-strip-profile">{t("space.profile")}</span>
              <span className="space-strip-profile-short">{t("space.profileShort")}</span>
            </p>
            {flyby ? (
              <>
                <p className="space-strip-data space-strip-flyby">
                  <b>{t("space.flyby")}</b>
                  {` · e\u00a0${format.two(flyby.eccentricity)} · `}
                  {t("space.turn", { value: format.one(flyby.turnDegrees) })}
                </p>
                <p className="space-strip-data space-strip-now">
                  <span className="space-strip-now-name">{t("space.now")} </span>
                  <b className="space-readout-time" />
                  {" · "}
                  <span className="space-readout-speed" />
                </p>
              </>
            ) : null}
          </div>
          <div className="space-strip-chart">
            {plate && strip && layout ? (
              <StripPlot
                variant={layout.phone ? "compact" : "wide"}
                plate={plate}
                strip={strip}
                format={format}
                burnName={plate.SPACE_FLYBY.burn.id}
              />
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- parts

function BurnMark({ x, y, tx, ty }: { x: number; y: number; tx: number; ty: number }) {
  // Two bars across the course, 6px apart: the comp's burn mark.
  const nx = -ty;
  const ny = tx;
  const bar = (along: number) =>
    `M${(x + tx * along - nx * 8).toFixed(1)} ${(y + ty * along - ny * 8).toFixed(1)}L${(x + tx * along + nx * 8).toFixed(1)} ${(y + ty * along + ny * 8).toFixed(1)}`;
  return <path className="space-burn" d={`${bar(-3)}${bar(3)}`} />;
}

function leaderPath(points: readonly number[] | undefined): string {
  if (!points || points.length < 4) {
    return "";
  }
  let d = "";
  for (let index = 0; index + 1 < points.length; index += 2) {
    d += `${index === 0 ? "M" : "L"}${(points[index] ?? 0).toFixed(1)} ${(points[index + 1] ?? 0).toFixed(1)}`;
  }
  return d;
}

function PairLabel({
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
    <>
      {placed.leader ? <path className="space-leader" d={leaderPath(placed.leader)} /> : null}
      <text
        className={`space-label space-halo${strong ? " space-label-strong" : ""}`}
        x={placed.x.toFixed(1)}
        y={placed.y.toFixed(1)}
        textAnchor={placed.align}
      >
        <tspan className="space-label-name">{name}</tspan>
        <tspan className="space-label-value" x={placed.x.toFixed(1)} dy={gap}>
          {value}
        </tspan>
      </text>
    </>
  );
}

function ReferenceStar({
  at,
  placed,
  name,
  value,
  gap,
}: {
  at: [number, number];
  placed: PlacedLabel | null;
  name: string;
  value: string;
  gap: number;
}) {
  const [x, y] = at;
  if (!placed) {
    return null;
  }
  return (
    <g className="space-reference">
      <path
        className="space-leader"
        d={`M${(x - 13).toFixed(1)} ${y.toFixed(1)}h8M${(x + 5).toFixed(1)} ${y.toFixed(1)}h8M${x.toFixed(1)} ${(y - 13).toFixed(1)}v8M${x.toFixed(1)} ${(y + 5).toFixed(1)}v8`}
      />
      <circle className="space-reference-star" cx={x.toFixed(1)} cy={y.toFixed(1)} r="1.7" />
      <PairLabel placed={placed} name={name} value={value} gap={gap} />
    </g>
  );
}

function Labels({
  layout,
  texts,
}: {
  layout: SpaceLayout;
  texts: SpaceLabelTexts;
}) {
  const gap = layout.phone ? 18 : 16;
  const label = (id: string) => layout.labels.get(id) ?? null;
  const closest = label("closest");
  const saturn = label("saturn");
  const burn = label("burn");
  const cassini = label("cassini");
  const sun = label("sun");

  return (
    <>
      {saturn ? (
        <PairLabel placed={saturn} name={texts.saturn.name} value={texts.saturn.value} gap={gap} strong />
      ) : null}
      {closest ? (
        <PairLabel
          placed={closest}
          name={texts.closest.name}
          value={texts.closest.value}
          gap={gap}
          strong
        />
      ) : null}
      {burn ? (
        <PairLabel placed={burn} name={texts.burn.name} value={texts.burn.value} gap={gap} />
      ) : null}
      {cassini ? (
        <>
          <path className="space-leader" d={leaderPath(cassini.leader)} />
          <text
            className="space-label-value space-halo"
            x={cassini.x.toFixed(1)}
            y={cassini.y.toFixed(1)}
            textAnchor={cassini.align}
          >
            {texts.cassini}
          </text>
        </>
      ) : null}
      {layout.moons.map((moon) => {
        const placed = label(`moon-${moon.id}`);
        return placed ? (
          <text
            key={moon.id}
            className="space-label-name space-halo"
            x={placed.x.toFixed(1)}
            y={placed.y.toFixed(1)}
            textAnchor={placed.align}
          >
            {texts.moons[moon.id] ?? moon.id}
          </text>
        ) : null;
      })}
      {sun ? (
        <g className="space-sun">
          <path
            className="space-leader"
            d={`M${(sun.x - 10).toFixed(1)} ${(sun.y - 3).toFixed(1)}L${(sun.x - 64).toFixed(1)} ${(sun.y + 5).toFixed(1)}`}
          />
          <path
            className="space-arrow"
            d={`M${(sun.x - 64).toFixed(1)} ${(sun.y + 5).toFixed(1)}l9 -5.4l1.2 8z`}
          />
          <text
            className="space-label-name space-halo"
            x={sun.x.toFixed(1)}
            y={sun.y.toFixed(1)}
            textAnchor="start"
          >
            {texts.sun}
          </text>
        </g>
      ) : null}
      {layout.ticks.map((tick) => {
        const placed = label(`hour-${tick.t}`);
        return placed ? (
          <text
            key={tick.t}
            className="space-label-value space-halo"
            x={placed.x.toFixed(1)}
            y={placed.y.toFixed(1)}
            textAnchor="start"
          >
            {texts.hour(tick.t)}
          </text>
        ) : null;
      })}
    </>
  );
}

function StripPlot({
  variant,
  plate,
  strip,
  format,
  burnName,
}: {
  variant: StripVariant;
  plate: SpacePlate;
  strip: StripGeometry;
  format: SpaceFormats;
  burnName: string;
}) {
  const wide = variant === "wide";
  const flyby = plate.SPACE_FLYBY;
  const { frame } = strip;
  const tickLabels = wide ? [-8, -6, -4, -2, 0, 2] : [-8, -4, 0, 2];
  const speedAt = (time: number) => plate.courseAt(plate.SPACE_COURSE, time).v;
  const burnY = strip.y(speedAt(flyby.burn.t));
  const closestY = strip.y(flyby.vPeriapsis);
  const first = plate.SPACE_COURSE.find((sample) => sample[0] >= plate.STRIP_SPAN.start - 1e-6);

  return (
    <div className={`space-strip-plot space-strip-plot-${variant}`}>
      <svg
        className="space-strip-svg"
        viewBox={frame.viewBox}
        preserveAspectRatio="none"
        focusable="false"
      >
        <path className="space-strip-area" d={strip.area} />
        <path className="space-strip-axis" d={frame.axis} />
        <path className="space-strip-ticks" d={frame.ticks} />
        <path className="space-strip-trace" d={strip.trace} />
        <g className="space-strip-lit">
          {strip.segments.map((segment) => (
            <line
              key={segment.index}
              className="space-lit-segment"
              x2={segment.length.toFixed(2)}
            />
          ))}
        </g>
        <path
          className="space-strip-leader"
          d={`M${(1000 * strip.share(flyby.burn.t)).toFixed(1)} ${(burnY - 7).toFixed(1)}V${wide ? 18 : 2}`}
        />
        {wide ? (
          <path
            className="space-strip-leader space-strip-leader-closest"
            d={`M${(1000 * strip.share(0)).toFixed(1)} ${(closestY + 6).toFixed(1)}V${frame.base}`}
          />
        ) : null}
      </svg>
      {tickLabels.map((hour) => (
        <span
          key={hour}
          className="space-strip-tick"
          style={{ "--at": strip.share(hour) } as CSSProperties}
        >
          {format.hour(hour, wide)}
        </span>
      ))}
      <span
        className="space-strip-burn"
        style={
          {
            "--at": strip.share(flyby.burn.t),
            "--y": `${burnY.toFixed(1)}px`,
          } as CSSProperties
        }
      >
        <span className="space-strip-burn-mark" />
        <span className="space-strip-label">
          <span className="space-strip-name">{burnName}</span>
          {wide ? <span className="space-strip-value">{format.speed(flyby.burn.v)}</span> : null}
        </span>
      </span>
      <span
        className="space-strip-closest"
        style={
          {
            "--at": strip.share(0),
            "--y": `${closestY.toFixed(1)}px`,
          } as CSSProperties
        }
      >
        <span className="space-strip-closest-mark" />
        {/* Named by its mark, the axis's CA and the plate: the value alone,
            on one line the marker's ring passes over (spacePlate.ts,
            STRIP_MARKS). */}
        {wide ? (
          <span className="space-strip-label">
            <span className="space-strip-value">
              {`${format.speed(flyby.vPeriapsis)} · ${format.km(flyby.periapsisKm)}`}
            </span>
          </span>
        ) : null}
      </span>
      {wide && first ? (
        <span
          className="space-strip-start"
          style={{ "--y": `${strip.y(first[3]).toFixed(1)}px` } as CSSProperties}
        >
          {format.speed(first[3])}
        </span>
      ) : null}
      {flyby.transmissions.map((time) => (
        <span
          key={time}
          className="space-strip-transmission"
          style={{ "--at": strip.share(time) } as CSSProperties}
        >
          <span className="space-strip-received" />
        </span>
      ))}
      <span className="space-strip-marker">
        <span className="space-strip-marker-mark">
          <svg viewBox="-12 -12 24 24" width="24" height="24" focusable="false">
            <circle className="space-ship-ring" r="10" />
            <circle className="space-ship-dot" r="4" />
          </svg>
        </span>
      </span>
    </div>
  );
}
