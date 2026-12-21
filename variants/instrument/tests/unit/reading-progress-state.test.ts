import { describe, expect, it } from "vitest";
import {
  ascentAltitudeKm,
  ASCENT_SECONDS,
  computeReadingGeometry,
  computeReadingProgress,
  computeRocketReadingState,
  computeTrailReadingState,
  findCurrentSection,
  formatMissionTime,
  ORBIT_ALTITUDE_KM,
} from "../../src/features/reading/readingProgressState";
import { placeMarkLabels } from "../../src/features/reading/markLabels";
import { getSectionNumber } from "../../src/features/reading/sectionHeadings";
import { TRAIL_PROFILE, TRAIL_ROUTE } from "../../src/shared/components/parallax/mountainRoute";
import { altitudeAt } from "../../src/shared/components/parallax/trailPlate";

describe("reading progress state", () => {
  // A text from 500 to 2900 in a 1000px window, without section headings:
  // the geometry the engine measures for an article that has none.
  const unsectioned = computeReadingGeometry({
    textTop: 500,
    textBottom: 2900,
    headingTops: [],
    viewportHeight: 1000,
    readingLine: 72,
    maxScroll: 3400,
  });

  it.each([
    [300, 0],
    [750, 25],
    [1200, 50],
    [1650, 75],
    [2100, 100],
  ])("maps scroll position %d to %d percent linearly", (scrollY, expected) => {
    expect(computeReadingProgress(unsectioned, scrollY)).toBe(expected);
  });

  it("clamps progress outside the article range", () => {
    expect(computeReadingProgress(unsectioned, -400)).toBe(0);
    expect(computeReadingProgress(unsectioned, 4000)).toBe(100);
  });

  it("keeps ship travel linear while the altitude follows the ascent", () => {
    const ignition = computeRocketReadingState(0);
    const midFlight = computeRocketReadingState(50);
    const approach = computeRocketReadingState(98);

    expect(ignition.travelProgress).toBe(0);
    expect(midFlight.travelProgress).toBe(0.5);
    expect(approach.travelProgress).toBe(0.98);
    // Mission time is linear with reading: liftoff to orbit in 8 min 40 s.
    expect(ignition.missionSeconds).toBe(0);
    expect(midFlight.missionSeconds).toBe(ASCENT_SECONDS / 2);
    expect(approach.missionSeconds).toBeCloseTo(509.6, 6);
    // The altitude is not: it climbs on a curve of its own, always upwards.
    expect(ignition.altitudeKm).toBe(0);
    expect(midFlight.altitudeKm).toBe(ascentAltitudeKm(0.5));
    expect(midFlight.altitudeKm).toBeGreaterThan(ORBIT_ALTITUDE_KM / 2);
    expect(computeRocketReadingState(100).altitudeKm).toBe(ORBIT_ALTITUDE_KM);
    for (let percent = 1; percent <= 100; percent += 1) {
      expect(computeRocketReadingState(percent).altitudeKm).toBeGreaterThan(
        computeRocketReadingState(percent - 1).altitudeKm,
      );
    }
  });

  it("draws an ascent close to a real launch to low orbit", () => {
    // Maximum dynamic pressure near T+01:12 at about 13 km, first-stage
    // cut-off near T+02:30 at about 67 km, orbit at 200 km.
    expect(ascentAltitudeKm(72 / ASCENT_SECONDS)).toBeCloseTo(13.43, 2);
    expect(ascentAltitudeKm(150 / ASCENT_SECONDS)).toBeCloseTo(67.47, 2);
    // Slow off the pad and flat into orbit: no vertical speed at either end.
    expect(ascentAltitudeKm(0.01)).toBeLessThan(0.01);
    expect(ORBIT_ALTITUDE_KM - ascentAltitudeKm(0.99)).toBeLessThan(0.01);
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

  it("clamps Rocket visual state to valid progress, time and altitude ranges", () => {
    const before = computeRocketReadingState(-20);
    const after = computeRocketReadingState(140);

    expect(before.progress).toBe(0);
    expect(before.missionSeconds).toBe(0);
    expect(before.altitudeKm).toBe(0);
    expect(after.progress).toBe(100);
    expect(after.missionSeconds).toBe(ASCENT_SECONDS);
    expect(after.altitudeKm).toBe(ORBIT_ALTITUDE_KM);
  });

  it("prints mission time as T+mm:ss", () => {
    expect(formatMissionTime(0)).toBe("T+00:00");
    expect(formatMissionTime(86.6)).toBe("T+01:27");
    expect(formatMissionTime(ASCENT_SECONDS)).toBe("T+08:40");
  });

  it("runs the Trail route from its start to the pass, on the drawn profile", () => {
    expect(computeTrailReadingState(0)).toEqual({
      progress: 0,
      km: 0,
      altitude: TRAIL_ROUTE.start.altitude,
    });
    const halfway = computeTrailReadingState(50);
    expect(halfway.km).toBe(TRAIL_ROUTE.totalKm / 2);
    expect(halfway.altitude).toBe(altitudeAt(TRAIL_PROFILE, TRAIL_ROUTE.totalKm / 2));
    const atThePass = computeTrailReadingState(120);
    expect(atThePass.progress).toBe(100);
    expect(atThePass.km).toBe(TRAIL_ROUTE.totalKm);
    expect(Math.round(atThePass.altitude)).toBe(TRAIL_ROUTE.pass.altitude);
  });
});

describe("reading geometry", () => {
  // Text from 500 to 2900 in a 1000px window; sections open when their
  // heading crosses 100px.
  const base = {
    textTop: 500,
    textBottom: 2900,
    viewportHeight: 1000,
    readingLine: 100,
    maxScroll: 3000,
  };

  it("keeps the article's range and places each mark where its section opens", () => {
    const geometry = computeReadingGeometry({ ...base, headingTops: [520, 1100, 1900] });

    expect(geometry.start).toBe(300);
    expect(geometry.end).toBe(2100);
    // A heading at 1100 crosses the line at scroll 1000: 700 / 1800.
    expect(geometry.marks).toEqual([
      ((420 - 300) / 1800) * 100,
      ((1000 - 300) / 1800) * 100,
      ((1800 - 300) / 1800) * 100,
    ]);
    expect(computeReadingProgress(geometry, 1000)).toBe(geometry.marks[1]);
  });

  it("waits for a short last section to open before reaching the end", () => {
    const geometry = computeReadingGeometry({ ...base, headingTops: [520, 2700] });

    // The last heading crosses the line at 2600; the end waits until 2800.
    expect(geometry.end).toBe(2800);
    expect(geometry.marks[1]).toBe(((2600 - 300) / 2500) * 100);
    expect(geometry.marks[1]).toBeLessThan(100);
  });

  it("never waits past the end of the page", () => {
    const geometry = computeReadingGeometry({
      ...base,
      headingTops: [520, 2850],
      maxScroll: 2400,
    });

    expect(geometry.end).toBe(2400);
    // A heading the page cannot scroll to the line opens at the very end.
    expect(geometry.marks[1]).toBe(100);
    expect(findCurrentSection(geometry.marks, computeReadingProgress(geometry, 2400))).toBe(1);
  });

  it("gives a text shorter than the window a fifth of a window to read", () => {
    const geometry = computeReadingGeometry({
      ...base,
      textTop: 400,
      textBottom: 800,
      headingTops: [],
    });

    expect(geometry.start).toBe(200);
    expect(geometry.end).toBe(400);
    expect(computeReadingProgress(geometry, 300)).toBe(50);
  });

  it("reads the first section until another one opens", () => {
    const marks = [10, 40, 70];

    expect(findCurrentSection(marks, 0)).toBe(0);
    expect(findCurrentSection(marks, 39.9)).toBe(0);
    expect(findCurrentSection(marks, 40)).toBe(1);
    expect(findCurrentSection(marks, 100)).toBe(2);
    // Two sections opening at the same place: the later one.
    expect(findCurrentSection([10, 50, 50], 50)).toBe(2);
  });
});

describe("section marks", () => {
  function heading(text: string) {
    const element = document.createElement("h2");
    element.textContent = text;
    return element;
  }

  it("numbers sections in order, or with the author's own numbers", () => {
    expect(getSectionNumber(heading("Polling"), 0, false)).toBe("01");
    expect(getSectionNumber(heading("Streams"), 11, false)).toBe("12");
    expect(getSectionNumber(heading("0. Setup"), 0, true)).toBe("00");
    expect(getSectionNumber(heading("4) Gateway"), 1, true)).toBe("04");
    // Where the author numbers the headings, one they left without a number
    // has none, as in the contents list: counting it by its place would print
    // "01" twice in "Introduction, 1., 2., 3., Conclusion" and skip "04".
    expect(getSectionNumber(heading("Introduction"), 0, true)).toBe("");
    expect(getSectionNumber(heading("1. The Gateway"), 1, true)).toBe("01");
    expect(getSectionNumber(heading("Conclusion"), 4, true)).toBe("");
    // A number inside the words is not the author's numbering.
    expect(getSectionNumber(heading("50 Lambdas"), 3, true)).toBe("");
  });

  it("keeps labels inside the track and apart, by priority", () => {
    const placements = placeMarkLabels(
      [
        { left: -6, width: 14, priority: 1 },
        { left: 10, width: 14, priority: 1 },
        { left: 60, width: 14, priority: 3 },
        { left: 66, width: 14, priority: 1 },
        { left: 120, width: 60, priority: 2 },
      ],
      150,
      8,
    );

    expect(placements).toEqual([
      // Pulled inside the start of the track.
      { left: 0, visible: true },
      // Closer than 8px to the first one, placed before it.
      { left: 10, visible: false },
      // The section being read is placed first.
      { left: 60, visible: true },
      { left: 66, visible: false },
      // Pulled inside the end of the track.
      { left: 90, visible: true },
    ]);
  });
});
