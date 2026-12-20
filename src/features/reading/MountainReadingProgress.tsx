import { useMemo, useSyncExternalStore } from "react";
import { useTranslation } from "react-i18next";
import {
  TRAIL_PROFILE,
  TRAIL_ROUTE,
} from "../../shared/components/parallax/mountainRoute";
import type { PostLocale } from "../posts/content";
import {
  BAND_PLOT_WIDTH,
  bandPlotPath,
  bandPlotY,
  ReadingBand,
  type BandReadout,
} from "./ReadingBand";
import { computeTrailReadingState } from "./readingProgressState";
import type { ReadingStore } from "./readingStore";

type MountainReadingProgressProps = {
  store: ReadingStore;
  label: string;
  locale: PostLocale;
};

const ALTITUDE_SPAN = TRAIL_ROUTE.altitudeMax - TRAIL_ROUTE.altitudeMin;

function plotY(altitude: number): number {
  return bandPlotY((altitude - TRAIL_ROUTE.altitudeMin) / ALTITUDE_SPAN);
}

/**
 * The elevation profile of the home plate's route (TRAIL_PROFILE, the same
 * samples the plate's strip draws), from the start at 1180 m to the Col de
 * l'Aube at 2483 m: distance across, altitude up.
 */
export const TRAIL_BAND_TRACE = bandPlotPath(
  TRAIL_PROFILE.map(([km, altitude]) => [
    (km / TRAIL_ROUTE.totalKm) * BAND_PLOT_WIDTH,
    plotY(altitude),
  ]),
);

function heightAt(progress: number): number {
  return plotY(computeTrailReadingState(progress).altitude);
}

/**
 * Trail: the reader runs the route of the home plate. Reading 0% is the
 * start, 100% the pass; distance is linear with reading and the altitude is
 * read off the profile, so the readout and the marker agree with the drawing.
 * The band is not rendered under `COMPACT_READING_QUERY` (phones and short
 * windows get the ruler).
 */
export function MountainReadingProgress({
  store,
  label,
  locale,
}: MountainReadingProgressProps) {
  const { t } = useTranslation();
  const summit = useSyncExternalStore(
    store.subscribe,
    () => store.getSnapshot().atEnd,
  );

  const readout = useMemo(() => {
    const kilometres = new Intl.NumberFormat(locale, {
      minimumFractionDigits: 1,
      maximumFractionDigits: 1,
    });
    const metres = new Intl.NumberFormat(locale, {
      maximumFractionDigits: 0,
      useGrouping: false,
    });
    return (value: number): BandReadout => {
      const state = computeTrailReadingState(value);
      return [
        `${kilometres.format(state.km)}\u00a0km`,
        `${metres.format(state.altitude)}\u00a0m`,
      ];
    };
  }, [locale]);

  const endLabel = `${t("trail.pass")} · ${new Intl.NumberFormat(locale, {
    useGrouping: false,
  }).format(TRAIL_ROUTE.pass.altitude)}\u00a0m`;

  return (
    <ReadingBand
      store={store}
      className="mountain-progress"
      labelClassName="mountain-progress-label"
      label={label}
      trace={TRAIL_BAND_TRACE}
      heightAt={heightAt}
      readout={readout}
      endLabel={endLabel}
      endReached={summit}
      marker={
        <span className="mountain-marker reading-band-marker">
          <svg viewBox="-12 -12 24 24" width="24" height="24" focusable="false">
            <circle className="mountain-marker-ring" r="10" />
            <circle className="mountain-marker-dot" r="4" />
          </svg>
        </span>
      }
      attributes={{ "data-summit": summit ? "true" : "false" }}
    />
  );
}
