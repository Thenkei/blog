import type { Ref } from "react";
import {
  TRAIL_RUNNER_HEIGHT,
  TrailRunnerFigure,
} from "../../shared/components/parallax/TrailRunnerFigure";
import { MOUNTAIN_COURSE } from "../../shared/components/parallax/mountainCourse";
import {
  CourseLit,
  CourseMarks,
  CoursePlan,
  type DrawnMark,
} from "./ReadingCourse";
import {
  TRAIL_FRAME,
  trailHeightAt,
  trailX,
  trailY,
  type CourseGeometry,
} from "./readingCourseGeometry";

/** The runner stands about 15.5 units tall on the profile. */
export const TRAIL_RUNNER_SCALE = 15.5 / TRAIL_RUNNER_HEIGHT;

/** Hatching under the profile, one stroke every 3.4 units, as in the comp. */
const HATCH_STEP = 3.4;

function buildArtwork() {
  const { left, right, base } = TRAIL_FRAME;
  const km = MOUNTAIN_COURSE.course.km;
  const heightAt = (x: number) =>
    trailY(trailHeightAt(((x - left) / (right - left)) * km));

  let hatch = "";
  for (let x = left + 3; x < right - 2; x += HATCH_STEP) {
    hatch += `M${x.toFixed(1)} ${(heightAt(x) + 2.2).toFixed(1)}V${base}`;
  }

  // Contour levels at a third, two thirds and the height of the pass; the
  // last stops short of the flag.
  const levels = [1 / 3, 2 / 3, 1].map((level, index, all) => {
    const y = trailY(level).toFixed(1);
    return `M${left} ${y}H${index === all.length - 1 ? right - 10 : right + 8}`;
  });

  // Every 25 km, longer at 0, 50 and 100.
  const ticks = [0, 25, 50, 75, 100]
    .map((at, index) => {
      const x = trailX(at).toFixed(1);
      return index % 2 === 0
        ? `M${x} ${base - 3}V${base + 3}`
        : `M${x} ${base - 2}V${base + 2}`;
    })
    .join("");

  return {
    hatch,
    levels: levels.join(""),
    axis: `M${left} ${base}H${right}${ticks}`,
  };
}

let artwork: ReturnType<typeof buildArtwork> | null = null;

type MountainReadingProgressProps = {
  geometry: CourseGeometry;
  marks: readonly DrawnMark[];
  markerRef: Ref<SVGGElement>;
};

/**
 * Trail: the elevation profile of the home scene's course, km 0 to the pass
 * at km 100 (`MOUNTAIN_COURSE.course.profile`), hatched like the plate, with
 * a flag at the pass and the scene's runner on the reader's place.
 */
export function MountainReadingProgress({
  geometry,
  marks,
  markerRef,
}: MountainReadingProgressProps) {
  artwork ??= buildArtwork();
  const pass = { x: TRAIL_FRAME.right, y: TRAIL_FRAME.high };

  return (
    <>
      <path className="reading-course-axis reading-course-levels" d={artwork.levels} />
      <path
        className="reading-trail-land"
        d={`${geometry.d}V${TRAIL_FRAME.base}H${TRAIL_FRAME.left}Z`}
      />
      <path className="reading-trail-hatch" d={artwork.hatch} />
      <path className="reading-course-axis" d={artwork.axis} />
      <CoursePlan geometry={geometry} />
      <CourseLit geometry={geometry} />
      <CourseMarks marks={marks} radius={geometry.markRadius} />
      <path
        className="reading-trail-pole"
        d={`M${pass.x} ${pass.y}V${pass.y - 15}`}
      />
      <path
        className="reading-trail-flag"
        d={`M${pass.x} ${pass.y - 15}l8.5 2.6-8.5 2.6Z`}
      />
      <g ref={markerRef} className="reading-course-marker" data-stride="a">
        <g transform={`scale(${TRAIL_RUNNER_SCALE.toFixed(4)})`}>
          <TrailRunnerFigure />
        </g>
      </g>
    </>
  );
}
