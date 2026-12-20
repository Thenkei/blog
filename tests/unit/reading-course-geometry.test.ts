import { describe, expect, it } from "vitest";
import { MOUNTAIN_COURSE } from "../../src/shared/components/parallax/mountainCourse";
import { SPACE_MOON } from "../../src/features/reading/RocketReadingProgress";
import {
  LINE_END,
  LINE_START,
  LINE_Y,
  TRAIL_FRAME,
  computeCourseStride,
  formatMarkerTransform,
  getCourseGeometry,
  placeCourseMarker,
  sampleReadingCourse,
  trailX,
  trailY,
} from "../../src/features/reading/readingCourseGeometry";

function startOf(d: string) {
  const match = /^M([-\d.]+) ([-\d.]+)/.exec(d);
  return [Number(match?.[1]), Number(match?.[2])];
}

function endOf(d: string) {
  const match = /L([-\d.]+) ([-\d.]+)$/.exec(d);
  return [Number(match?.[1]), Number(match?.[2])];
}

describe("reading course geometry", () => {
  it("rules the line of Light and Dark from end tick to end tick", () => {
    const line = getCourseGeometry("line");

    expect(line).toMatchObject({ kind: "line", width: 220, height: 24 });
    expect(line.length).toBe(LINE_END - LINE_START);
    expect(sampleReadingCourse(line, 0)).toMatchObject({
      x: LINE_START,
      y: LINE_Y,
    });
    expect(sampleReadingCourse(line, 0.5)).toMatchObject({ x: 110, y: LINE_Y });
    expect(sampleReadingCourse(line, 1)).toMatchObject({
      x: LINE_END,
      y: LINE_Y,
    });
    // The line grows by its scale; it has no lit pieces.
    expect(line.litSegments).toEqual([]);
    // Two rings keep 2.7 units of paper between them, strokes included.
    expect(line.markGap).toBeCloseTo(2 * 2.6 + 1.1 + 2.7, 10);
    expect(line.lastMark).toBeCloseTo(1 - line.markGap / line.length, 10);
    expect(getCourseGeometry("line")).toBe(line);
  });

  it("draws the Trail course through every point of the scene's profile", () => {
    const trail = getCourseGeometry("trail");

    expect(trail).toMatchObject({ kind: "trail", width: 220, height: 116 });
    MOUNTAIN_COURSE.course.profile.forEach(([km, height]) => {
      const x = trailX(km);
      const fraction = (() => {
        // The course runs one point per unit across: find the point at x.
        const index = trail.points.findIndex(([px]) => Math.abs(px - x) < 1e-9);
        return (trail.cumulative[index] ?? Number.NaN) / trail.length;
      })();
      expect(sampleReadingCourse(trail, fraction).y).toBeCloseTo(
        trailY(height),
        6,
      );
    });
    expect(trail.points[0]).toEqual([TRAIL_FRAME.left, TRAIL_FRAME.low]);
    expect(trail.points.at(-1)).toEqual([TRAIL_FRAME.right, TRAIL_FRAME.high]);
  });

  it("never dips the Trail course where the profile climbs", () => {
    const trail = getCourseGeometry("trail");

    for (let index = 1; index < trail.points.length; index += 1) {
      const [x0, y0] = trail.points[index - 1] ?? [0, 0];
      const [x1, y1] = trail.points[index] ?? [0, 0];
      expect(x1).toBeGreaterThan(x0);
      expect(y1).toBeLessThanOrEqual(y0 + 1e-9);
    }
  });

  it("cuts a curved course into lit pieces that run end to end", () => {
    for (const kind of ["trail", "space"] as const) {
      const course = getCourseGeometry(kind);
      const pieces = course.litSegments;

      expect(pieces.length).toBe(Math.round(course.length / 4.5));
      expect(startOf(pieces[0] ?? "")).toEqual(startOf(course.d));
      const [lastX, lastY] = endOf(pieces.at(-1) ?? "");
      const [endX, endY] = course.points.at(-1) ?? [0, 0];
      expect(lastX).toBeCloseTo(endX, 1);
      expect(lastY).toBeCloseTo(endY, 1);
      for (let index = 1; index < pieces.length; index += 1) {
        expect(startOf(pieces[index] ?? "")).toEqual(
          endOf(pieces[index - 1] ?? ""),
        );
      }
    }
  });

  it("launches the Space course from the pad and stops it clear of the moon", () => {
    const space = getCourseGeometry("space");

    expect(space.points[0]).toEqual([22, 105]);
    const [x, y] = space.points.at(-1) ?? [0, 0];
    // A ring at the destination (radius 3.1, its stroke) stays off the moon.
    expect(Math.hypot(x - SPACE_MOON.x, y - SPACE_MOON.y)).toBeGreaterThan(
      SPACE_MOON.r + space.markRadius + 1.1,
    );
  });

  it("turns the marker with its course", () => {
    const line = getCourseGeometry("line");
    const trail = getCourseGeometry("trail");
    const space = getCourseGeometry("space");

    expect(placeCourseMarker(line, 0.3)).toEqual({
      x: sampleReadingCourse(line, 0.3).x,
      y: LINE_Y,
      rotate: 0,
    });

    // The ship leaves the pad nose up and comes in level towards the moon.
    expect(placeCourseMarker(space, 0).rotate).toBeLessThan(-80);
    expect(Math.abs(placeCourseMarker(space, 1).rotate)).toBeLessThan(25);

    // The runner stands on the course and leans into the climb.
    const runner = placeCourseMarker(trail, 0.9);
    expect(runner.x).toBeCloseTo(sampleReadingCourse(trail, 0.9).x, 10);
    expect(runner.y).toBeCloseTo(sampleReadingCourse(trail, 0.9).y, 10);
    expect(runner.rotate).toBeLessThan(0);

    expect(formatMarkerTransform({ x: 1.234, y: 5.678, rotate: -12.34 })).toBe(
      "translate(1.23 5.68) rotate(-12.3)",
    );
  });

  it("changes the runner's stride every 2.6 units of the course", () => {
    const trail = getCourseGeometry("trail");
    const at = (units: number) => units / trail.length;

    expect(computeCourseStride(trail, at(0))).toBe("a");
    expect(computeCourseStride(trail, at(2.5))).toBe("a");
    expect(computeCourseStride(trail, at(2.7))).toBe("b");
    expect(computeCourseStride(trail, at(5.3))).toBe("a");
  });
});
