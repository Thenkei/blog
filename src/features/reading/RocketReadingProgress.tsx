import {
  useLayoutEffect,
  useMemo,
  useState,
  useSyncExternalStore,
} from "react";
import { useTranslation } from "react-i18next";
import { ShipMarker } from "../../shared/components/rocket/ShipMarker";
import type { PostLocale } from "../posts/content";
import {
  BAND_PLOT_WIDTH,
  bandPlotPath,
  bandPlotY,
  ReadingBand,
  type BandReadout,
} from "./ReadingBand";
import {
  ascentAltitudeKm,
  computeRocketReadingState,
  formatMissionTime,
  ORBIT_ALTITUDE_KM,
  type RocketReadingPhase,
} from "./readingProgressState";
import type { ReadingStore } from "./readingStore";
import { useMediaQuery } from "./useMediaQuery";

type RocketReadingProgressProps = {
  store: ReadingStore;
  label: string;
  locale: PostLocale;
};

const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";
/** The ship has left the pad once the reader is past this percentage. */
const LAUNCH_THRESHOLD = 0.5;
const ASCENT_SAMPLES = 100;

/** The ascent, altitude over mission time, sampled every 5.2 s. */
export const SPACE_BAND_TRACE = bandPlotPath(
  Array.from({ length: ASCENT_SAMPLES + 1 }, (_, index) => {
    const share = index / ASCENT_SAMPLES;
    return [
      share * BAND_PLOT_WIDTH,
      bandPlotY(ascentAltitudeKm(share) / ORBIT_ALTITUDE_KM),
    ] as const;
  }),
);

function heightAt(progress: number): number {
  return bandPlotY(computeRocketReadingState(progress).altitudeKm / ORBIT_ALTITUDE_KM);
}

/**
 * Space: reading is an ascent to orbit, from liftoff (T+00:00) to orbit
 * insertion at 200 km (T+08:40). Mission time, and with it the ship, moves
 * linearly with reading; the altitude follows the ascent curve that is drawn.
 * Leaving the pad (from the reader's scrolling, not from a page opened
 * mid-article) sends one ring out from the pad, except under reduced motion.
 * The band is not rendered under `COMPACT_READING_QUERY`.
 */
export function RocketReadingProgress({
  store,
  label,
  locale,
}: RocketReadingProgressProps) {
  const { t } = useTranslation();
  const isReducedMotion = useMediaQuery(REDUCED_MOTION_QUERY);
  const [phase, setPhase] = useState<RocketReadingPhase>(
    () => computeRocketReadingState(store.getProgress()).phase,
  );
  const [launchSequence, setLaunchSequence] = useState(0);
  const started = useSyncExternalStore(
    store.subscribe,
    () => store.getSnapshot().started,
  );

  useLayoutEffect(() => {
    let armed = store.getProgress() <= LAUNCH_THRESHOLD;
    const follow = (progress: number, source: "scroll" | "layout") => {
      setPhase(computeRocketReadingState(progress).phase);
      if (source !== "scroll") {
        // Opening the page, a resize: where the ship is, not a departure.
        armed = progress <= LAUNCH_THRESHOLD;
      } else if (progress <= LAUNCH_THRESHOLD) {
        armed = true;
      } else if (armed) {
        armed = false;
        setLaunchSequence((sequence) => sequence + 1);
      }
    };
    follow(store.getProgress(), "layout");
    return store.onFrame(follow);
  }, [store]);

  const readout = useMemo(() => {
    const kilometres = new Intl.NumberFormat(locale, {
      maximumFractionDigits: 0,
      useGrouping: false,
    });
    return (value: number): BandReadout => {
      const state = computeRocketReadingState(value);
      return [
        formatMissionTime(state.missionSeconds),
        `${kilometres.format(state.altitudeKm)}\u00a0km`,
      ];
    };
  }, [locale]);

  const orbiting = phase === "orbit";
  const endLabel = `${t("reading.orbit")} · ${ORBIT_ALTITUDE_KM}\u00a0km`;

  return (
    <ReadingBand
      store={store}
      className="rocket-progress"
      labelClassName="rocket-progress-label"
      label={label}
      trace={SPACE_BAND_TRACE}
      heightAt={heightAt}
      readout={readout}
      endLabel={endLabel}
      endReached={orbiting}
      marker={<ShipMarker className="reading-band-marker" />}
      attributes={{
        "data-flight-phase": phase,
        "data-orbiting": orbiting ? "true" : "false",
        "data-started": started ? "true" : "false",
        "data-launch-sequence": String(launchSequence),
        "data-reduced-motion": isReducedMotion ? "true" : "false",
      }}
    >
      {launchSequence > 0 && !isReducedMotion ? (
        <span
          key={launchSequence}
          className="rocket-progress-launch-effects"
          data-launch-sequence={launchSequence}
        >
          <span className="rocket-progress-launch-ring" />
          <span className="rocket-progress-launch-ring" />
        </span>
      ) : null}
    </ReadingBand>
  );
}
