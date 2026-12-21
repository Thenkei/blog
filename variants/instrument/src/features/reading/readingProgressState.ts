import { TRAIL_PROFILE, TRAIL_ROUTE } from "../../shared/components/parallax/mountainRoute";
import { altitudeAt } from "../../shared/components/parallax/trailPlate";

/**
 * The reading instrument's arithmetic, free of the DOM. One progress value,
 * from 0 to 100, follows the reader through the text of an article; each
 * section has a mark on the same scale, placed from its heading. The three
 * dials (the ruler of Light and Dark, the Trail and Space bands) and the
 * contents list all read these numbers, so they cannot disagree.
 */

export type ReadingGeometryInput = {
  /** Document y of the top and the bottom of the text. */
  textTop: number;
  textBottom: number;
  /** Document y of each section heading, in reading order. */
  headingTops: readonly number[];
  viewportHeight: number;
  /**
   * Window y of the line a heading crosses to open its section: under the
   * header and the band, where the contents list marks the current section.
   */
  readingLine: number;
  /** The furthest the page can scroll. */
  maxScroll: number;
};

export type ReadingGeometry = {
  /** Scroll positions at which progress reads 0 and 100. */
  start: number;
  end: number;
  /** Where each section opens, from 0 to 100, in reading order. */
  marks: number[];
};

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

/**
 * Progress starts when the top of the text is a fifth of the window down and
 * ends when its last line is four fifths down, so both ends are reached with
 * the text on screen. Two corrections, both only where they apply:
 *
 * - The last section has to open before the end: when it is short, the end
 *   waits until its heading has crossed the reading line, and a fifth of a
 *   window more (never past the end of the page).
 * - A text shorter than the window still takes a fifth of a window to read
 *   through, instead of jumping from 0 to 100 in one pixel.
 */
export function computeReadingGeometry({
  textTop,
  textBottom,
  headingTops,
  viewportHeight,
  readingLine,
  maxScroll,
}: ReadingGeometryInput): ReadingGeometry {
  const viewport = Math.max(1, viewportHeight);
  const start = textTop - viewport * 0.2;
  let end = textBottom - viewport * 0.8;

  const lastHeading = headingTops.at(-1);
  if (lastHeading !== undefined) {
    const lastOpens = lastHeading - readingLine;
    end = Math.max(end, Math.min(lastOpens + viewport * 0.2, maxScroll));
  }

  const shortest = start + viewport * 0.2;
  if (end < shortest) {
    end = Math.max(Math.min(shortest, maxScroll), start + 1);
  }

  const range = end - start;
  const marks = headingTops.map((top) =>
    clamp(((top - readingLine - start) / range) * 100, 0, 100),
  );

  return { start, end, marks };
}

export function computeReadingProgress(
  geometry: Pick<ReadingGeometry, "start" | "end">,
  scrollY: number,
): number {
  const range = Math.max(1, geometry.end - geometry.start);
  return clamp(((scrollY - geometry.start) / range) * 100, 0, 100);
}

/**
 * The section being read: the last one whose mark the reader has passed, and
 * the first one until then (an introduction belongs to the first section).
 */
export function findCurrentSection(
  marks: readonly number[],
  progress: number,
): number {
  let current = 0;
  marks.forEach((mark, index) => {
    if (progress >= mark - 1e-6) {
      current = index;
    }
  });
  return current;
}

// ---------------------------------------------------------------- Trail

export type TrailReadingState = {
  progress: number;
  /** Distance along the route of the home plate, in km. */
  km: number;
  /** Altitude at that distance, from the plate's elevation profile, in m. */
  altitude: number;
};

/**
 * The reader runs the route of the home plate: the start of the text is the
 * start of the trail (0 km, 1180 m), its end the Col de l'Aube (12.38 km,
 * 2483 m). Distance is linear with reading; altitude is read off the profile.
 */
export function computeTrailReadingState(
  progressPercent: number,
): TrailReadingState {
  const progress = clamp(progressPercent, 0, 100);
  const km = (progress / 100) * TRAIL_ROUTE.totalKm;
  return { progress, km, altitude: altitudeAt(TRAIL_PROFILE, km) };
}

// ---------------------------------------------------------------- Space

export type RocketReadingPhase = "ignition" | "boost" | "approach" | "orbit";

export type RocketReadingState = {
  progress: number;
  /** Share of the flight flown, linear with reading. */
  travelProgress: number;
  phase: RocketReadingPhase;
  orbitActive: boolean;
  /** Mission elapsed time, in seconds after liftoff. */
  missionSeconds: number;
  /** Altitude on the ascent, in km. */
  altitudeKm: number;
};

/** From liftoff to orbit insertion: 8 min 40 s, the time of a real ascent. */
export const ASCENT_SECONDS = 520;
/** The parking orbit the ascent ends on. */
export const ORBIT_ALTITUDE_KM = 200;

const ORBIT_ENTRY_PROGRESS = 0.999;

/**
 * Altitude of the ascent for a share of the flight time: a slow rise off the
 * pad, the steepest climb in the second and third minutes, then a long flat
 * approach to the orbit's altitude, reached with no vertical speed left. Close
 * to a two-stage launch to low orbit: 13 km at T+01:12 (maximum dynamic
 * pressure), 67 km at T+02:30 (first-stage cut-off), 200 km at T+08:40.
 */
export function ascentAltitudeKm(travel: number): number {
  const share = clamp(travel, 0, 1);
  return ORBIT_ALTITUDE_KM * (1 - (1 - share) ** 3.5) ** 3;
}

export function computeRocketReadingState(
  progressPercent: number,
): RocketReadingState {
  const progress = clamp(progressPercent, 0, 100);
  const travelProgress = progress / 100;
  const phase: RocketReadingPhase =
    travelProgress >= ORBIT_ENTRY_PROGRESS
      ? "orbit"
      : travelProgress < 0.12
        ? "ignition"
        : travelProgress < 0.72
          ? "boost"
          : "approach";

  return {
    progress,
    travelProgress,
    phase,
    orbitActive: phase === "orbit",
    missionSeconds: travelProgress * ASCENT_SECONDS,
    altitudeKm: ascentAltitudeKm(travelProgress),
  };
}

/** "T+03:05": mission elapsed time, whole seconds. */
export function formatMissionTime(seconds: number): string {
  const whole = Math.max(0, Math.round(seconds));
  const minutes = String(Math.floor(whole / 60)).padStart(2, "0");
  const rest = String(whole % 60).padStart(2, "0");
  return `T+${minutes}:${rest}`;
}
