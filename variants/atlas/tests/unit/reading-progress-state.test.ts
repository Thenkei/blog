import { describe, expect, it } from "vitest";
import {
  READING_END_LINE,
  computeArticleReadingProgress,
  computeMinutesLeft,
  computeRocketReadingState,
  computeSectionReach,
  mapReadingToCourse,
  placeCourseMarks,
  spreadMarks,
} from "../../src/features/reading/readingProgressState";

describe("reading progress state", () => {
  it.each([
    [300, 0],
    [750, 25],
    [1200, 50],
    [1650, 75],
    [2100, 100],
  ])("maps scroll position %d to %d percent linearly", (scrollY, expected) => {
    expect(
      computeArticleReadingProgress({
        articleTop: 500,
        articleBottom: 2900,
        scrollY,
        viewportHeight: 1000,
      }),
    ).toBe(expected);
  });

  it("clamps progress outside the article range", () => {
    expect(
      computeArticleReadingProgress({
        articleTop: 500,
        articleBottom: 2900,
        scrollY: -400,
        viewportHeight: 1000,
      }),
    ).toBe(0);
    expect(
      computeArticleReadingProgress({
        articleTop: 500,
        articleBottom: 2900,
        scrollY: 4000,
        viewportHeight: 1000,
      }),
    ).toBe(100);
  });

  it("keeps ship travel linear while boost follows a separate envelope", () => {
    const ignition = computeRocketReadingState(0);
    const midFlight = computeRocketReadingState(50);
    const peakBoost = computeRocketReadingState(72);
    const approach = computeRocketReadingState(98);

    expect(ignition.travelProgress).toBe(0);
    expect(midFlight.travelProgress).toBe(0.5);
    expect(approach.travelProgress).toBe(0.98);
    expect(midFlight.boostPower).toBeGreaterThan(ignition.boostPower);
    expect(peakBoost.boostPower).toBeGreaterThan(midFlight.boostPower);
    expect(peakBoost.boostPower).toBe(1);
    expect(midFlight.boostPower).toBeGreaterThan(approach.boostPower);
  });

  it("enters orbit only at complete progress and reverses cleanly", () => {
    const almostComplete = computeRocketReadingState(99.8);

    expect(almostComplete).toMatchObject({
      phase: "approach",
      orbitActive: false,
    });
    expect(almostComplete.travelProgress).toBeCloseTo(0.998);
    const completed = computeRocketReadingState(99.9);

    expect(completed).toMatchObject({
      phase: "orbit",
      orbitActive: true,
    });
    expect(completed.travelProgress).toBeCloseTo(0.999);
    expect(computeRocketReadingState(75)).toMatchObject({
      phase: "approach",
      orbitActive: false,
      travelProgress: 0.75,
    });
  });

  it("clamps Rocket visual state to valid progress and boost ranges", () => {
    const before = computeRocketReadingState(-20);
    const after = computeRocketReadingState(140);

    expect(before.progress).toBe(0);
    expect(before.boostPower).toBeGreaterThanOrEqual(0);
    expect(after.progress).toBe(100);
    expect(after.boostPower).toBeLessThanOrEqual(1);
  });

  it("ends the reading when the end of the block rises to 80% of the window", () => {
    expect(READING_END_LINE).toBe(0.8);
    // The block ends at 2900; 80% down a 1000px window is 800px.
    expect(
      computeArticleReadingProgress({
        articleTop: 500,
        articleBottom: 2900,
        scrollY: 2900 - 1000 * READING_END_LINE,
        viewportHeight: 1000,
      }),
    ).toBe(100);
  });
});

describe("the sections on the reading course", () => {
  const spacing = { gap: 0.05, min: 0.02, max: 0.96 };

  it("reaches a heading one pixel before its top meets the reading line", () => {
    // A heading at 1233 in the page, a reading line 32px under the top of
    // the window: reached from scrollY 1200 (its top 33px down, then 32).
    expect(computeSectionReach(1233, 32)).toBe(1200);
    expect(computeSectionReach(400, 96)).toBe(303);
  });

  it("leaves marks with room where they are", () => {
    expect(spreadMarks([0.1, 0.4, 0.8], spacing)).toEqual([0.1, 0.4, 0.8]);
    expect(spreadMarks([], spacing)).toEqual([]);
    expect(spreadMarks([0.5], spacing)).toEqual([0.5]);
  });

  it("pushes crowded marks apart by the least shift, keeping their order", () => {
    const spread = spreadMarks([0.3, 0.31, 0.32, 0.8], spacing);

    // The three crowded marks keep their mean (0.31) and stand a gap apart;
    // the mark with room does not move.
    expect(spread[0]).toBeCloseTo(0.26, 10);
    expect(spread[1]).toBeCloseTo(0.31, 10);
    expect(spread[2]).toBeCloseTo(0.36, 10);
    expect(spread[3]).toBe(0.8);
  });

  it("keeps marks within the course, pushing a crowd away from its ends", () => {
    const atStart = spreadMarks([0, 0.01, 0.02], spacing);
    expect(atStart[0]).toBeCloseTo(0.02, 10);
    expect(atStart[1]).toBeCloseTo(0.07, 10);
    expect(atStart[2]).toBeCloseTo(0.12, 10);

    const atEnd = spreadMarks([0.95, 0.96, 0.97], spacing);
    expect(atEnd[2]).toBeCloseTo(0.96, 10);
    expect(atEnd[1]).toBeCloseTo(0.91, 10);
    expect(atEnd[0]).toBeCloseTo(0.86, 10);
  });

  it("closes the gap when there are more marks than room", () => {
    const many = Array.from({ length: 41 }, () => 0.5);
    const spread = spreadMarks(many, spacing);

    expect(spread[0]).toBeCloseTo(0.02, 10);
    expect(spread.at(-1)).toBeCloseTo(0.96, 10);
    for (let index = 1; index < spread.length; index += 1) {
      expect((spread[index] ?? 0) - (spread[index - 1] ?? 0)).toBeCloseTo(
        0.94 / 40,
        10,
      );
    }
  });

  it("puts the marks of sections reached only at the end at the destination", () => {
    expect(placeCourseMarks([0.2, 0.6, 1, 1.4], spacing)).toEqual([
      { at: 0.2, drawn: 0.2 },
      { at: 0.6, drawn: 0.6 },
      { at: 1, drawn: 1 },
      { at: 1, drawn: 1 },
    ]);
    // A section reached above the article's start is reached at once.
    expect(placeCourseMarks([-0.1, 0.5], spacing)).toEqual([
      { at: 0, drawn: 0.02 },
      { at: 0.5, drawn: 0.5 },
    ]);
  });

  it("follows the reading exactly when no mark had to move", () => {
    const marks = placeCourseMarks([0.25, 0.5, 0.75], spacing);

    [0, 0.1, 0.25, 0.4, 0.5, 0.9, 1].forEach((read) => {
      expect(mapReadingToCourse(read, marks)).toBeCloseTo(read, 12);
    });
    expect(mapReadingToCourse(0.37, [])).toBe(0.37);
  });

  it("reaches each moved mark the moment its section is reached", () => {
    const marks = placeCourseMarks([0.5, 0.501, 0.502], spacing);

    marks.forEach((mark) => {
      expect(mapReadingToCourse(mark.at, marks)).toBeCloseTo(mark.drawn, 12);
    });
    // Between marks, and to the start and the end, the marker runs forward.
    let previous = -1;
    for (let read = 0; read <= 1; read += 0.0005) {
      const course = mapReadingToCourse(read, marks);
      expect(course).toBeGreaterThanOrEqual(previous);
      previous = course;
    }
    expect(mapReadingToCourse(0, marks)).toBe(0);
    expect(mapReadingToCourse(1, marks)).toBe(1);
    expect(mapReadingToCourse(1.3, marks)).toBe(1);
    expect(mapReadingToCourse(-0.2, marks)).toBe(0);
  });

  it("counts whole minutes left, rounded up, and none without a reading time", () => {
    expect(computeMinutesLeft(8, 0)).toBe(8);
    expect(computeMinutesLeft(8, 0.5)).toBe(4);
    expect(computeMinutesLeft(8, 0.51)).toBe(4);
    expect(computeMinutesLeft(8, 0.49)).toBe(5);
    expect(computeMinutesLeft(8, 0.999)).toBe(1);
    expect(computeMinutesLeft(8, 1)).toBe(0);
    expect(computeMinutesLeft(8, 1.5)).toBe(0);
    expect(computeMinutesLeft(undefined, 0.5)).toBeNull();
    expect(computeMinutesLeft(0, 0.5)).toBeNull();
    expect(computeMinutesLeft(Number.NaN, 0.5)).toBeNull();
  });
});
