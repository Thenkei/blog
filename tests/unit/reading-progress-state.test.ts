import { describe, expect, it } from "vitest";
import {
  READING_LINE_OFFSET,
  computeReadingTrack,
  readingLine,
  readingPercent,
  readingProgressAt,
  readingStage,
  restingProgress,
  sectionsReached,
  spreadMarks,
} from "../../src/features/reading/readingProgressState";
import {
  SPACE_DEVICE,
  SPACE_DEVICE_PERIAPSIS,
  SPACE_DEVICE_SHIP,
  SPACE_DEVICE_START,
  STOP_GAP,
  STOP_HALO,
  TRAIL_DEVICE,
  TRAIL_DEVICE_PASS,
  spaceShipAt,
  spaceStops,
  trailRunnerAt,
  trailStops,
} from "../../src/features/reading/readingDeviceGeometry";
import { SPACE_PERIAPSIS } from "../../src/shared/components/parallax/spaceCourse";
import { TRAIL_LENGTH } from "../../src/shared/components/parallax/trailRoute";

// A text from 500 to 2900 under a 64px header (reading line at 96px), on a
// page that scrolls to 4200.
const geometry = {
  textTop: 500,
  textBottom: 2900,
  headingTops: [740, 1220, 1940, 2660],
  headerHeight: 64,
  maxScroll: 4200,
};

describe("reading progress state", () => {
  it("puts the reading line 32px under the header", () => {
    expect(READING_LINE_OFFSET).toBe(32);
    expect(readingLine(64)).toBe(96);
    expect(readingLine(96)).toBe(128);
    // Under 360px the header scrolls away and publishes 0px.
    expect(readingLine(0)).toBe(32);
    expect(readingLine(63.6)).toBe(96);
  });

  it("runs from the text's first line on the reading line to its last line on it", () => {
    const track = computeReadingTrack(geometry);

    expect(track).toMatchObject({ start: 404, end: 2804, line: 96 });
    expect(track.sectionStarts).toEqual([644, 1124, 1844, 2564]);
    expect(track.marks).toEqual([0.1, 0.3, 0.6, 0.9]);
  });

  it.each([
    [404, 0],
    [1004, 0.25],
    [1604, 0.5],
    [2204, 0.75],
    [2804, 1],
  ])("maps scroll position %d to progress %d linearly", (scrollY, expected) => {
    expect(readingProgressAt(computeReadingTrack(geometry), scrollY)).toBe(expected);
  });

  it("clamps progress outside the text", () => {
    const track = computeReadingTrack(geometry);
    expect(readingProgressAt(track, -400)).toBe(0);
    expect(readingProgressAt(track, 0)).toBe(0);
    expect(readingProgressAt(track, 4200)).toBe(1);
  });

  it("ends at the page's last scroll position when the page stops before the text's end reaches the line", () => {
    const track = computeReadingTrack({ ...geometry, maxScroll: 2404 });

    expect(track.end).toBe(2404);
    expect(readingProgressAt(track, 2404)).toBe(1);
    // A section that cannot reach the line has its mark at the end.
    expect(track.marks).toEqual([0.12, 0.36, 0.72, 1]);
  });

  it("never has an empty range", () => {
    const track = computeReadingTrack({ ...geometry, maxScroll: 0 });
    expect(track.end).toBeGreaterThan(track.start);
    expect(readingProgressAt(track, 0)).toBe(0);
  });

  it("shows whole percentages, and 100 only at the very end", () => {
    expect(readingPercent(0)).toBe(0);
    expect(readingPercent(0.004)).toBe(0);
    expect(readingPercent(0.256)).toBe(25);
    expect(readingPercent(0.999)).toBe(99);
    expect(readingPercent(1)).toBe(100);
    expect(readingPercent(-1)).toBe(0);
  });

  it("reaches a section when its heading is on the reading line, as the contents list does", () => {
    const track = computeReadingTrack(geometry);

    expect(sectionsReached(track, 0)).toBe(0);
    expect(sectionsReached(track, 642)).toBe(0);
    // Within a pixel, as the contents list (`top <= line + 1`).
    expect(sectionsReached(track, 643)).toBe(1);
    expect(sectionsReached(track, 644)).toBe(1);
    expect(sectionsReached(track, 1124)).toBe(2);
    expect(sectionsReached(track, 2564)).toBe(4);
    expect(sectionsReached(track, 9000)).toBe(4);
  });

  it("rests a device at the start of the section being read, for reduced motion", () => {
    const track = computeReadingTrack(geometry);

    // Before the text and before the first section: the start.
    expect(restingProgress(track, 0)).toBe(0);
    expect(restingProgress(track, 642)).toBe(0);
    // In a section, wherever the reader is in it: that section's mark.
    expect(restingProgress(track, 644)).toBe(0.1);
    expect(restingProgress(track, 1000)).toBe(0.1);
    expect(restingProgress(track, 1124)).toBe(0.3);
    expect(restingProgress(track, 2600)).toBe(0.9);
    // Once the text is read: the end.
    expect(restingProgress(track, 2804)).toBe(1);
    expect(restingProgress(track, 9000)).toBe(1);
  });

  it("tells the start, the way and the arrival apart", () => {
    expect(readingStage(0)).toBe("start");
    expect(readingStage(0.001)).toBe("under-way");
    expect(readingStage(0.999)).toBe("under-way");
    expect(readingStage(1)).toBe("arrived");
  });

  describe("spreading crowded marks", () => {
    it("leaves marks that are far enough apart where they are", () => {
      expect(spreadMarks([10, 40, 90], 12, 0, 100)).toEqual([10, 40, 90]);
    });

    it("moves two crowded marks apart symmetrically, as little as they need", () => {
      const spread = spreadMarks([50, 52], 12, 0, 100);
      expect(spread[0]).toBeCloseTo(45);
      expect(spread[1]).toBeCloseTo(57);
    });

    it("keeps the order and the gap in a crowd, within the bounds", () => {
      const spread = spreadMarks([0, 1, 2, 3, 98, 99], 12, 0, 100);
      expect(spread[0]).toBeGreaterThanOrEqual(0);
      expect(spread[5]).toBeLessThanOrEqual(100);
      for (let i = 1; i < spread.length; i += 1) {
        expect((spread[i] ?? 0) - (spread[i - 1] ?? 0)).toBeGreaterThanOrEqual(12 - 1e-9);
      }
      expect(spread.slice(0, 4)).toEqual([0, 12, 24, 36]);
      expect(spread.slice(4)).toEqual([88, 100]);
    });

    it("shrinks the gap to what fits when there are too many marks", () => {
      const spread = spreadMarks([50, 50, 50, 50, 50, 50, 50, 50, 50, 50, 50], 12, 0, 100);
      expect(spread[0]).toBeCloseTo(0);
      expect(spread[10]).toBeCloseTo(100);
      expect((spread[1] ?? 0) - (spread[0] ?? 0)).toBeCloseTo(10);
    });

    it("handles no mark and one mark", () => {
      expect(spreadMarks([], 12, 0, 100)).toEqual([]);
      expect(spreadMarks([140], 12, 0, 100)).toEqual([100]);
    });
  });
});

describe("reading devices' geometry", () => {
  it("walks the Trail runner from the trailhead to the pass, distance linear with reading", () => {
    const start = trailRunnerAt(0);
    const end = trailRunnerAt(1);

    expect(start.distance).toBe(0);
    expect(start.x).toBe(TRAIL_DEVICE.box.x0);
    expect(end.distance).toBe(TRAIL_LENGTH);
    expect(end).toMatchObject({ x: TRAIL_DEVICE_PASS.x, y: TRAIL_DEVICE_PASS.y });
    expect(trailRunnerAt(0.5).distance).toBeCloseTo(TRAIL_LENGTH / 2);
    expect(trailRunnerAt(0.5).x).toBeCloseTo((TRAIL_DEVICE.box.x0 + TRAIL_DEVICE.box.x1) / 2);
    // The pass is the highest point drawn, and stays inside the drawing.
    expect(TRAIL_DEVICE_PASS.y).toBeGreaterThan(14);
    expect(start.y).toBeLessThan(TRAIL_DEVICE.ground);
  });

  it("flies the Space ship from T+00:00 to periapsis at an even pace along the course", () => {
    expect(spaceShipAt(0)).toMatchObject({ ...SPACE_DEVICE_START, hours: 0 });
    expect(spaceShipAt(1)).toMatchObject({ hours: SPACE_PERIAPSIS.hours });
    expect(spaceShipAt(1).x).toBeCloseTo(SPACE_DEVICE_PERIAPSIS.x, 1);
    expect(spaceShipAt(1).y).toBeCloseTo(SPACE_DEVICE_PERIAPSIS.y, 1);

    // Equal steps of reading cover equal lengths of the course.
    const lengthTo = (progress: number) => {
      let length = 0;
      let previous = spaceShipAt(0);
      for (let i = 1; i <= 400; i += 1) {
        const next = spaceShipAt((progress * i) / 400);
        length += Math.hypot(next.x - previous.x, next.y - previous.y);
        previous = next;
      }
      return length;
    };
    const whole = lengthTo(1);
    expect(lengthTo(0.25) / whole).toBeCloseTo(0.25, 2);
    expect(lengthTo(0.5) / whole).toBeCloseTo(0.5, 2);
    expect(lengthTo(0.75) / whole).toBeCloseTo(0.75, 2);
    // The clock is the hero's: slow on the long straight, fast near the planet.
    expect(spaceShipAt(0.5).hours).toBeGreaterThan(SPACE_PERIAPSIS.hours / 2);
    // Everything stays inside the drawing.
    for (const progress of [0, 0.5, 1]) {
      const pose = spaceShipAt(progress);
      expect(pose.x).toBeGreaterThan(0);
      expect(pose.x).toBeLessThan(SPACE_DEVICE.width);
      expect(pose.y).toBeLessThan(SPACE_DEVICE.height);
    }
  });

  it("numbers the stops in order and keeps crowded ones a ring apart", () => {
    const crowded = [0.1, 0.11, 0.12, 0.5, 0.505, 0.97, 0.98, 0.99];
    for (const stops of [trailStops(crowded), spaceStops(crowded)]) {
      expect(stops.map((stop) => stop.number)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
      for (let i = 1; i < stops.length; i += 1) {
        const a = stops[i - 1]!;
        const b = stops[i]!;
        expect(Math.hypot(b.x - a.x, b.y - a.y)).toBeGreaterThanOrEqual(STOP_GAP - 0.5);
        expect(b.x).toBeGreaterThan(a.x);
      }
    }
  });

  it("puts stops that are far apart on the line, right under their sections' points", () => {
    const marks = [0.1, 0.4, 0.8];
    trailStops(marks).forEach((stop, index) => {
      const runner = trailRunnerAt(marks[index] ?? 0);
      expect(stop.x).toBeCloseTo(runner.x, 6);
      expect(stop.y).toBe(TRAIL_DEVICE.ground);
    });
    spaceStops(marks).forEach((stop, index) => {
      const ship = spaceShipAt(marks[index] ?? 0);
      expect(stop.x).toBeCloseTo(ship.x, 6);
      expect(stop.y).toBe(SPACE_DEVICE.base);
    });
  });

  it("never lets the runner or the ship cover a stop, even the circled one", () => {
    // Radius of the runner mark with half its stroke; the stops' line is
    // cleared by the current stop's ink circle and half its stroke.
    const runnerReach = 5 + 0.6;
    const shipReach = SPACE_DEVICE_SHIP.height / 2;
    for (let i = 0; i <= 200; i += 1) {
      const progress = i / 200;
      expect(trailRunnerAt(progress).y + runnerReach).toBeLessThanOrEqual(
        TRAIL_DEVICE.ground - STOP_HALO - 0.5,
      );
      expect(spaceShipAt(progress).y + shipReach).toBeLessThanOrEqual(
        SPACE_DEVICE.base - STOP_HALO - 0.5,
      );
    }
    // And the circled stop fits in the drawing at both ends of its line.
    expect(trailStops([0])[0]!.x - STOP_HALO).toBeGreaterThanOrEqual(0);
    expect(spaceStops([0])[0]!.x - STOP_HALO).toBeGreaterThanOrEqual(0);
    expect(TRAIL_DEVICE.ground + STOP_HALO).toBeLessThanOrEqual(TRAIL_DEVICE.height);
    expect(SPACE_DEVICE.base + STOP_HALO).toBeLessThanOrEqual(SPACE_DEVICE.height);
  });
});
