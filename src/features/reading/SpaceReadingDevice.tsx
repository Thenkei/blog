import { memo, useId, useLayoutEffect, useMemo, useRef, type CSSProperties } from "react";
import { useTranslation } from "react-i18next";
import {
  SPACE_COURSE_PATH,
  SPACE_PERIAPSIS,
  SPACE_PLANET,
} from "../../shared/components/parallax/spaceCourse";
import { formatShipReadout } from "../../shared/components/parallax/spaceJourney";
import { RocketShipArtwork, SHIP_ORIGIN } from "../../shared/components/rocket/RocketShipArtwork";
import { DeviceStops } from "./DeviceStops";
import {
  SPACE_DEVICE,
  SPACE_DEVICE_SHIP,
  SPACE_DEVICE_START,
  SPACE_DEVICE_TRANSFORM,
  spaceShipAt,
  spaceStops,
} from "./readingDeviceGeometry";
import { restingProgress } from "./readingProgressState";
import { useDeviceState } from "./useDeviceState";
import { REDUCED_MOTION_QUERY, useMediaQuery } from "./useMediaQuery";
import type { ReadingFrame, ReadingSource } from "./useReadingProgress";

/** The ship's box, hung from its centre of gravity (the point the frame moves). */
const SHIP_BOX: CSSProperties = {
  width: SPACE_DEVICE_SHIP.width,
  height: SPACE_DEVICE_SHIP.height,
  left: -SPACE_DEVICE_SHIP.width * SHIP_ORIGIN.x,
  top: -SPACE_DEVICE_SHIP.height * SHIP_ORIGIN.y,
};

const CHART_TRANSFORM = `translate(${SPACE_DEVICE_TRANSFORM.x.toFixed(2)} ${SPACE_DEVICE_TRANSFORM.y.toFixed(2)}) scale(${SPACE_DEVICE_TRANSFORM.scale})`;
const START_X = SPACE_DEVICE_START.x;

/**
 * Space: Chart II's course in miniature, from T+00:00 to periapsis under
 * the planet, over a base line that carries the article's sections as
 * numbered rings. The ship (the hero's drawing) flies the course at an even
 * pace as the reader reads and passes over each ring as its section starts;
 * the flown line follows it in the spot colour, and the readout gives the
 * flight's clock and the distance from the planet in its radii. Under
 * reduced motion the ship stands still at the start of the section being
 * read and goes from stop to stop.
 */
export const SpaceReadingDevice = memo(function SpaceReadingDevice({ source }: { source: ReadingSource }) {
  const { i18n } = useTranslation();
  const locale = i18n.language;
  const clipId = useId();
  const plotRef = useRef<HTMLDivElement | null>(null);
  const shipRef = useRef<HTMLDivElement | null>(null);
  const walkedRef = useRef<SVGRectElement | null>(null);
  const readoutRef = useRef<HTMLParagraphElement | null>(null);
  /** Pixels per drawing unit: the drawing is 200 units across. */
  const scaleRef = useRef(1);
  const { track, reached, stage, follow } = useDeviceState();
  const still = useMediaQuery(REDUCED_MOTION_QUERY);

  useLayoutEffect(() => {
    const shownOf = (frame: ReadingFrame) =>
      still && frame.track ? restingProgress(frame.track, frame.scrollY) : frame.progress;
    const paint = (progress: number) => {
      const ship = spaceShipAt(progress);
      const scale = scaleRef.current;
      shipRef.current?.style.setProperty(
        "transform",
        `translate(${(ship.x * scale).toFixed(2)}px, ${(ship.y * scale).toFixed(2)}px) rotate(${ship.heading.toFixed(2)}deg)`,
      );
      walkedRef.current?.style.setProperty(
        "transform",
        `translate(${START_X.toFixed(2)}px, 0px) scaleX(${Math.max(0, ship.x - START_X).toFixed(2)})`,
      );
      const readout = formatShipReadout(ship.hours, locale);
      if (readoutRef.current && readoutRef.current.textContent !== readout) {
        readoutRef.current.textContent = readout;
      }
    };

    // The drawing scales with its box; the ship, laid over it, follows.
    const plot = plotRef.current;
    const measure = () => {
      const width = plot?.getBoundingClientRect().width ?? 0;
      scaleRef.current = width > 0 ? width / SPACE_DEVICE.width : 1;
    };
    measure();
    const resizeObserver =
      typeof ResizeObserver === "undefined" || !plot
        ? null
        : new ResizeObserver(() => {
            measure();
            paint(shownOf(source.current()));
          });
    if (plot) resizeObserver?.observe(plot);

    const unsubscribe = source.subscribe((frame) => {
      paint(shownOf(frame));
      follow(frame);
    });
    return () => {
      unsubscribe();
      resizeObserver?.disconnect();
    };
  }, [follow, locale, source, still]);

  const stops = useMemo(() => (track ? spaceStops(track.marks) : []), [track]);

  return (
    <div className="reading-device reading-device-space" data-stage={stage}>
      <div ref={plotRef} className="reading-device-plot">
        <svg
          className="reading-device-drawing"
          viewBox={`0 0 ${SPACE_DEVICE.width} ${SPACE_DEVICE.height}`}
          aria-hidden="true"
          focusable="false"
        >
          <defs>
            <clipPath id={clipId}>
              <rect
                ref={walkedRef}
                className="device-walked-clip"
                x={0}
                y={0}
                width={1}
                height={SPACE_DEVICE.height}
                style={{ transform: `translate(${START_X.toFixed(2)}px, 0px) scaleX(0)` }}
              />
            </clipPath>
          </defs>
          <g transform={CHART_TRANSFORM}>
            <circle className="device-planet" cx={SPACE_PLANET.x} cy={SPACE_PLANET.y} r={SPACE_PLANET.r} />
            <path className="device-periapsis" d={SPACE_PERIAPSIS.line} />
            <path className="device-course" d={SPACE_COURSE_PATH} />
          </g>
          <g clipPath={`url(#${clipId})`}>
            <g transform={CHART_TRANSFORM}>
              <path className="device-walked" d={SPACE_COURSE_PATH} />
            </g>
          </g>
          <path className="device-base" d={`M0 ${SPACE_DEVICE.base}H${SPACE_DEVICE.width}`} />
          <DeviceStops stops={stops} reached={reached} />
        </svg>
        <div ref={shipRef} className="device-ship">
          <div className="device-ship-box" style={SHIP_BOX}>
            <RocketShipArtwork className="device-ship-artwork" />
          </div>
        </div>
      </div>
      <p ref={readoutRef} className="readout reading-device-readout" aria-hidden="true" />
    </div>
  );
});
