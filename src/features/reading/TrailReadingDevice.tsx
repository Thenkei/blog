import { memo, useId, useLayoutEffect, useMemo, useRef } from "react";
import { useTranslation } from "react-i18next";
import { formatReadout } from "../../shared/components/parallax/trailJourney";
import { DeviceStops } from "./DeviceStops";
import {
  TRAIL_DEVICE,
  TRAIL_DEVICE_PASS,
  trailAreaPath,
  trailProfilePath,
  trailRunnerAt,
  trailStops,
} from "./readingDeviceGeometry";
import { restingProgress } from "./readingProgressState";
import { useDeviceState } from "./useDeviceState";
import { REDUCED_MOTION_QUERY, useMediaQuery } from "./useMediaQuery";
import type { ReadingSource } from "./useReadingProgress";

const PROFILE = trailProfilePath();
const AREA = trailAreaPath();
const { x0, bottom } = TRAIL_DEVICE.box;

/**
 * Trail: the real elevation profile of the home plate's route, from
 * Localhost to Release Pass, standing on a ground line that carries the
 * article's sections as numbered rings. The runner climbs the profile as
 * the reader reads (distance linear with reading) and passes over each ring
 * as its section starts; the walked line follows it in the spot colour, and
 * the readout gives the hero's clock, distance and altitude at that point.
 * Under reduced motion the runner stands still at the start of the section
 * being read and goes from stop to stop.
 */
export const TrailReadingDevice = memo(function TrailReadingDevice({ source }: { source: ReadingSource }) {
  const { i18n } = useTranslation();
  const locale = i18n.language;
  const clipId = useId();
  const runnerRef = useRef<SVGGElement | null>(null);
  const walkedRef = useRef<SVGRectElement | null>(null);
  const readoutRef = useRef<HTMLParagraphElement | null>(null);
  const { track, reached, stage, follow } = useDeviceState();
  const still = useMediaQuery(REDUCED_MOTION_QUERY);

  useLayoutEffect(
    () =>
      source.subscribe((frame) => {
        const shown =
          still && frame.track ? restingProgress(frame.track, frame.scrollY) : frame.progress;
        const runner = trailRunnerAt(shown);
        runnerRef.current?.style.setProperty(
          "transform",
          `translate(${runner.x.toFixed(2)}px, ${runner.y.toFixed(2)}px)`,
        );
        walkedRef.current?.style.setProperty(
          "transform",
          `translate(${x0}px, 0px) scaleX(${(runner.x - x0).toFixed(2)})`,
        );
        const readout = formatReadout(runner.distance, locale);
        if (readoutRef.current && readoutRef.current.textContent !== readout) {
          readoutRef.current.textContent = readout;
        }
        follow(frame);
      }),
    [follow, locale, source, still],
  );

  const stops = useMemo(() => (track ? trailStops(track.marks) : []), [track]);
  const pass = TRAIL_DEVICE_PASS;

  return (
    <div className="reading-device reading-device-trail" data-stage={stage}>
      <svg
        className="reading-device-drawing"
        viewBox={`0 0 ${TRAIL_DEVICE.width} ${TRAIL_DEVICE.height}`}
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
              height={TRAIL_DEVICE.height}
              style={{ transform: `translate(${x0}px, 0px) scaleX(0)` }}
            />
          </clipPath>
        </defs>
        <path className="device-area" d={AREA} />
        <path className="device-ground" d={`M0 ${TRAIL_DEVICE.ground}H${TRAIL_DEVICE.width}`} />
        <path className="device-profile" d={PROFILE} />
        <path className="device-walked" d={PROFILE} clipPath={`url(#${clipId})`} />
        <g
          className="device-flag"
          transform={`translate(${pass.x.toFixed(2)} ${pass.y.toFixed(2)})`}
        >
          <path className="device-pole" d="M0 0V-14" />
          <path className="device-pennant" d="M0 -14L8 -11L0 -8Z" />
        </g>
        <DeviceStops stops={stops} reached={reached} />
        <g
          ref={runnerRef}
          className="device-runner"
          style={{ transform: `translate(${x0}px, ${bottom}px)` }}
        >
          <circle className="device-runner-halo" r={5} />
          <circle className="device-runner-dot" r={2.4} />
        </g>
      </svg>
      <p ref={readoutRef} className="readout reading-device-readout" aria-hidden="true" />
    </div>
  );
});
