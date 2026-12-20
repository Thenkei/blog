import type { Ref } from "react";
import { SpaceShipShape } from "../../shared/components/rocket/RocketShipArtwork";
import {
  CourseLit,
  CourseMarks,
  CoursePlan,
  type DrawnMark,
} from "./ReadingCourse";
import type { CourseGeometry } from "./readingCourseGeometry";

/** The ship is about 17.6 units from nose to bell in the drawing. */
export const SPACE_SHIP_SCALE = 0.36;

/** Where the moon stands, at the end of the arc. */
export const SPACE_MOON = { x: 199, y: 38, r: 8.5 } as const;

/** A few stars of the chart, placed by hand in the comp. */
const STARS: ReadonlyArray<readonly [number, number, number]> = [
  [64, 12, 1],
  [96, 50, 0.7],
  [150, 60, 0.7],
  [176, 86, 1],
  [34, 38, 0.7],
  [130, 8, 0.7],
  [208, 72, 1],
  [86, 84, 0.7],
  [12, 16, 0.7],
  [190, 10, 1],
];

/** The planet's limb, with the pad on it, and its hatching. */
const GROUND_EDGE = "M-4 111.2A312 312 0 0 1 126 116";
const GROUND_HATCH =
  "M2 113.5V116M8 113V116M14 112.7V116M20 112.5V116M26 112.4V116M32 112.3V116M38 112.2V116M44 112.2V116M50 112.3V116M56 112.4V116M62 112.6V116M68 112.9V116M74 113.3V116M80 113.7V116M86 114.2V116M92 114.8V116";
/** Two orbits of the chart, dotted. */
const ORBITS =
  "M-4 76.8A346 346 0 0 1 198 116M-4 42.6A380 380 0 0 1 220 104";
const PAD = "M22 108.3V101M19 108.4h6";

type RocketReadingProgressProps = {
  geometry: CourseGeometry;
  marks: readonly DrawnMark[];
  markerRef: Ref<SVGGElement>;
};

/**
 * Space: a launch from a pad on the limb of a planet, an arc over the chart,
 * and a moon at its end (variant sheet, decision 7). The ship is the home
 * scene's (`SpaceShipShape`); its plume follows the boost of the flight.
 */
export function RocketReadingProgress({
  geometry,
  marks,
  markerRef,
}: RocketReadingProgressProps) {
  const { x, y, r } = SPACE_MOON;

  return (
    <>
      <g className="reading-space-stars">
        {STARS.map(([cx, cy, radius]) => (
          <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r={radius} />
        ))}
      </g>
      <path className="reading-space-orbits" d={ORBITS} />
      <path className="reading-space-ground" d={`${GROUND_EDGE}H-4Z`} />
      <path className="reading-course-axis" d={GROUND_EDGE} />
      <path className="reading-space-hatch" d={GROUND_HATCH} />
      <path className="reading-space-pad" d={PAD} />
      <circle className="reading-space-moon" cx={x} cy={y} r={r} />
      <path
        className="reading-space-moon-shade"
        d={`M${x} ${y - r}A${r} ${r} 0 0 1 ${x} ${y + r}A3 ${r} 0 0 0 ${x} ${y - r}Z`}
        transform={`rotate(38 ${x} ${y})`}
      />
      <CoursePlan geometry={geometry} />
      <CourseLit geometry={geometry} />
      <CourseMarks marks={marks} radius={geometry.markRadius} />
      <g ref={markerRef} className="reading-course-marker">
        <g
          className="reading-space-ship"
          transform={`scale(${SPACE_SHIP_SCALE})`}
        >
          <SpaceShipShape />
        </g>
      </g>
    </>
  );
}
