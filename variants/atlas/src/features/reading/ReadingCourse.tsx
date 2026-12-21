import type { CSSProperties, Ref } from "react";
import {
  LINE_END,
  LINE_START,
  LINE_Y,
  type CourseGeometry,
} from "./readingCourseGeometry";

/**
 * Pieces shared by the three drawings of the reading course (reading.css):
 * the planned course, the lit course, the marks of the sections. Each
 * drawing places them in its own artwork; the reading controller sets
 * `--course` (where the marker stands, 0 to 1) on the device and moves the
 * marker, so a scroll frame changes a transform and a few opacities.
 */

/** A section's mark, where the drawing places it. */
export type DrawnMark = {
  key: string;
  /** Its place on the course, 0 to 1: it is lit once the marker gets there. */
  drawn: number;
  x: number;
  y: number;
};

/** The course still to run: a dashed line in the accent. */
export function CoursePlan({ geometry }: { geometry: CourseGeometry }) {
  return <path className="reading-course-plan" d={geometry.d} />;
}

/**
 * The course already run. A curved course is cut into pieces that light one
 * after the other (opacity); the straight line grows from its start (scale).
 */
export function CourseLit({ geometry }: { geometry: CourseGeometry }) {
  if (geometry.litSegments.length === 0) {
    return (
      <line
        className="reading-course-lit reading-course-lit-line"
        x1={LINE_START}
        y1={LINE_Y}
        x2={LINE_END}
        y2={LINE_Y}
      />
    );
  }

  return (
    <g
      className="reading-course-lit"
      style={{ "--segments": geometry.litSegments.length } as CSSProperties}
    >
      {geometry.litSegments.map((d, index) => (
        <path
          key={index}
          className="reading-course-lit-piece"
          d={d}
          style={{ "--piece": index } as CSSProperties}
        />
      ))}
    </g>
  );
}

/**
 * One ring per section of the article: hollow ahead of the marker, full once
 * its section is reached (the full disc is a second circle shown by
 * opacity, from the count of sections reached, `--reached`, against the
 * ring's `--index`). `--at` is where the ring stands on the course.
 */
export function CourseMarks({
  marks,
  radius,
}: {
  marks: readonly DrawnMark[];
  radius: number;
}) {
  return (
    <g className="reading-course-marks">
      {marks.map((mark, index) => (
        <g
          key={mark.key}
          className="reading-course-mark"
          transform={`translate(${mark.x.toFixed(2)} ${mark.y.toFixed(2)})`}
          style={{ "--at": mark.drawn.toFixed(5), "--index": index } as CSSProperties}
        >
          <circle className="reading-course-ring" r={radius} />
          <circle className="reading-course-ring-lit" r={radius} />
        </g>
      ))}
    </g>
  );
}

type LineCourseDrawingProps = {
  geometry: CourseGeometry;
  marks: readonly DrawnMark[];
  markerRef: Ref<SVGGElement>;
};

/**
 * Light and Dark: a ruled line between two end ticks, one ring per section,
 * and the reader's place as the ring and dot of the site's ornament.
 */
export function LineCourseDrawing({
  geometry,
  marks,
  markerRef,
}: LineCourseDrawingProps) {
  return (
    <>
      <path
        className="reading-course-axis"
        d={`M${LINE_START} ${LINE_Y}H${LINE_END}M${LINE_START} ${LINE_Y - 5}V${LINE_Y + 5}M${LINE_END} ${LINE_Y - 5}V${LINE_Y + 5}`}
      />
      <CourseLit geometry={geometry} />
      <CourseMarks marks={marks} radius={geometry.markRadius} />
      <g ref={markerRef} className="reading-course-marker">
        <circle className="reading-course-dot" r={4.6} />
        <circle className="reading-course-dot-core" r={1.9} />
      </g>
    </>
  );
}
