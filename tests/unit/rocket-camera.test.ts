import { describe, expect, it } from "vitest";
import {
  FLIGHT_START,
  POSTER_ROUTE,
  SHIP_SCALE,
  SPACE_SINK,
  computeCourseEntry,
  computeRocketProgress,
  computeRocketVars,
  computeSceneDrop,
  computeStarClearings,
  formatPlaneTransform,
  formatShipTransform,
  frameScale,
  locateShip,
  pointOnCourse,
  toScenePoint,
  toStagePoint,
  type CopyBox,
  type CourseTable,
  type RocketCameraVars,
  type StageFrame,
} from "../../src/shared/components/parallax/useRocketCamera";
import {
  SPACE_LOW_QUERY,
  SPACE_MOON,
  SPACE_PLANET,
  SPACE_PORTRAIT_QUERY,
  SPACE_VIEW_BOXES,
  SPACE_VIEW_HEIGHTS,
  SPACE_VIEW_RIGHT,
  SPACE_VIEW_TOPS,
  selectSpaceFraming,
  type SpaceFraming,
} from "../../src/shared/components/parallax/spaceFraming";
import { SPACE_COURSE } from "../../src/shared/components/parallax/spaceCourse";
import { SPACE_SCENE_GEOMETRY } from "../../src/shared/components/parallax/spaceSceneGeometry";

const FRAMINGS: SpaceFraming[] = ["wide", "portrait", "low"];

/** A share of the stage height, back in scene units. */
function unitsDown(share: number, framing: SpaceFraming): number {
  return (share / 100) * SPACE_VIEW_HEIGHTS[framing];
}

function journey(framing: SpaceFraming, steps = 100): RocketCameraVars[] {
  return Array.from({ length: steps + 1 }, (_, index) =>
    computeRocketVars(index / steps, framing),
  );
}

/** The framing spaceFraming.ts picks for a window, from its two queries. */
function framingFor(width: number, height: number): SpaceFraming {
  return selectSpaceFraming((query) => {
    if (query === SPACE_PORTRAIT_QUERY) {
      return width / height <= 5 / 4;
    }
    return query === SPACE_LOW_QUERY ? height <= 600 : false;
  });
}

/** The shell's header heights (tokens.css): one, two or three rows. */
function headerFor(width: number): number {
  if (width >= 768) {
    return 76;
  }
  return width >= 360 ? 100 : 144;
}

describe("rocket cinematic camera math", () => {
  it("normalizes and clamps progress from the available scrub range", () => {
    expect(computeRocketProgress(80, 140, 900)).toBe(0);
    expect(computeRocketProgress(590, 140, 900)).toBeCloseTo(0.5, 5);
    expect(computeRocketProgress(1200, 140, 900)).toBe(1);
  });

  it("starts on the comp's frame: planes at rest, ship a fifth along, orbit unlit", () => {
    for (const framing of FRAMINGS) {
      expect(computeRocketVars(0, framing)).toEqual({
        progress: 0,
        routeProgress: FLIGHT_START,
        sink: 0,
        arrival: 0,
      });
    }
    expect(FLIGHT_START).toBe(0.2);
  });

  it("sinks the planet and the flight together, by 40 scene units in every framing", () => {
    for (const framing of FRAMINGS) {
      const middle = computeRocketVars(0.5, framing);
      const end = computeRocketVars(1, framing);

      // One offset for both planes: the course cannot drift off the planet.
      expect(unitsDown(end.sink, framing)).toBeCloseTo(SPACE_SINK, 6);
      expect(unitsDown(middle.sink, framing)).toBeCloseTo(SPACE_SINK / 2, 6);
      expect(end.sink).toBeGreaterThan(0);
    }
    expect(SPACE_SINK).toBe(40);
    // A share of the stage: 3.7% of a 1080-unit frame.
    expect(computeRocketVars(1, "wide").sink).toBeCloseTo(3.7037, 3);
  });

  it("moves both planes by one transform: the sink in screen px, on top of the drop", () => {
    const frames: StageFrame[] = [
      { framing: "wide", width: 1440, height: 900, drop: 0 },
      { framing: "portrait", width: 390, height: 844, drop: 0 },
      { framing: "portrait", width: 360, height: 640, drop: 59.9 },
      { framing: "low", width: 568, height: 320, drop: 50.7 },
    ];

    for (const frame of frames) {
      const rest = computeRocketVars(0, frame.framing);
      const end = computeRocketVars(1, frame.framing);
      const middle = computeRocketVars(0.5, frame.framing);
      const units = (scrolled: number) =>
        `translate3d(0, ${(scrolled * frameScale(frame) + frame.drop).toFixed(2)}px, 0)`;

      // At rest the planes sit at the drop alone; then 40 scene units lower,
      // at the screen scale of the framing.
      expect(formatPlaneTransform(rest.sink, frame)).toBe(units(0));
      expect(formatPlaneTransform(middle.sink, frame)).toBe(units(SPACE_SINK / 2));
      expect(formatPlaneTransform(end.sink, frame)).toBe(units(SPACE_SINK));
    }
    // 40 units of a 1080-unit frame on a 900px stage: 33.33px.
    expect(
      formatPlaneTransform(computeRocketVars(1, "wide").sink, {
        framing: "wide",
        width: 1440,
        height: 900,
        drop: 0,
      }),
    ).toBe("translate3d(0, 33.33px, 0)");
    // A stage that has not been laid out yet does not move.
    expect(
      formatPlaneTransform(computeRocketVars(1, "wide").sink, {
        framing: "wide",
        width: 0,
        height: 0,
        drop: 0,
      }),
    ).toBe("translate3d(0, 0.00px, 0)");
  });

  it("flies the whole visible course, never backwards, and lights the orbit at the end", () => {
    for (const framing of FRAMINGS) {
      const steps = journey(framing);

      expect(steps[0]?.routeProgress).toBe(FLIGHT_START);
      expect(steps[100]?.routeProgress).toBe(1);
      expect(steps[100]?.arrival).toBe(1);
      steps.slice(1).forEach((step, index) => {
        const before = steps[index]!;
        expect(step.routeProgress).toBeGreaterThan(before.routeProgress);
        expect(step.sink).toBeGreaterThan(before.sink);
        expect(step.arrival).toBeGreaterThanOrEqual(before.arrival);
      });
      // The orbit stays dark until the ship is close to it.
      expect(computeRocketVars(0.84, framing).arrival).toBe(0);
      expect(computeRocketVars(0.92, framing).arrival).toBeCloseTo(0.5, 6);
    }
  });

  it("leaves no dead scroll: the planes and the ship still move at the very end", () => {
    for (const framing of FRAMINGS) {
      const late = computeRocketVars(0.95, framing);
      const end = computeRocketVars(1, framing);

      expect(end.sink).toBeGreaterThan(late.sink);
      expect(end.routeProgress - late.routeProgress).toBeGreaterThan(0.02);
      expect(end.arrival).toBeGreaterThan(late.arrival);
    }
  });

  it("stays continuous: no value jumps between two adjacent frames", () => {
    for (const framing of FRAMINGS) {
      for (let index = 0; index < 500; index += 1) {
        const before = computeRocketVars(index / 500, framing);
        const after = computeRocketVars((index + 1) / 500, framing);

        expect(Math.abs(after.routeProgress - before.routeProgress)).toBeLessThan(0.01);
        expect(Math.abs(after.arrival - before.arrival)).toBeLessThan(0.02);
        expect(Math.abs(unitsDown(after.sink - before.sink, framing))).toBeLessThan(0.1);
      }
    }
  });

  it("clamps scroll outside the pinned range to its ends", () => {
    expect(computeRocketVars(-0.4, "wide")).toEqual(computeRocketVars(0, "wide"));
    expect(computeRocketVars(1.6, "portrait")).toEqual(computeRocketVars(1, "portrait"));
  });

  it("returns a complete, composed reduced-motion poster, whatever the scroll", () => {
    for (const framing of FRAMINGS) {
      const poster = computeRocketVars(0, framing, true);

      // Camera at rest, the orbit unlit, the ship past halfway along its
      // course with its wake behind it and the moon ahead.
      expect(poster).toEqual({
        progress: 0,
        routeProgress: POSTER_ROUTE,
        sink: 0,
        arrival: 0,
      });
      expect(computeRocketVars(0.5, framing, true)).toEqual(poster);
      expect(computeRocketVars(1, framing, true)).toEqual(poster);
    }
    expect(POSTER_ROUTE).toBe(0.55);
  });
});

describe("Space course table", () => {
  const { points, step, length } = SPACE_COURSE;
  const count = points.length / 2;
  const point = (index: number) => ({ x: points[index * 2]!, y: points[index * 2 + 1]! });

  it("samples the comp's course every 8 units, from the lower left to the moon", () => {
    expect(step).toBe(8);
    expect(length).toBeCloseTo(1775.3, 1);
    expect(count).toBe(Math.ceil(length / step) + 1);
    expect(point(0)).toEqual({ x: 150, y: 1084 });
    expect(point(count - 1)).toEqual({ x: 1724, y: 296 });

    for (let index = 1; index < count - 1; index += 1) {
      const chord = Math.hypot(point(index).x - point(index - 1).x, point(index).y - point(index - 1).y);
      // Equal distances along the curve; a chord is never longer than its
      // stretch (plus the table's rounding to a tenth of a unit).
      expect(chord).toBeLessThanOrEqual(step + 0.15);
      expect(chord).toBeGreaterThan(step * 0.95);
    }
    // The last stretch is what is left of the course.
    const last = Math.hypot(
      point(count - 1).x - point(count - 2).x,
      point(count - 1).y - point(count - 2).y,
    );
    expect(last).toBeCloseTo(length - (count - 2) * step, 0);
  });

  it("is the course the drawing shows, ending on the moon's orbit", () => {
    expect(SPACE_SCENE_GEOMETRY.flight.startsWith("M150 1084")).toBe(true);
    expect(SPACE_SCENE_GEOMETRY.flight.endsWith("1724 296")).toBe(true);
    const end = point(count - 1);
    const toMoon = Math.hypot(end.x - SPACE_MOON.x, end.y - SPACE_MOON.y);
    expect(Math.abs(toMoon - SPACE_MOON.orbit)).toBeLessThan(4);
  });

  it("puts each checkpoint on the course, at its share of the length", () => {
    expect(SPACE_SCENE_GEOMETRY.checkpoints.map((checkpoint) => checkpoint.at)).toEqual([
      0.5, 0.8,
    ]);
    for (const checkpoint of SPACE_SCENE_GEOMETRY.checkpoints) {
      const onCourse = pointOnCourse(SPACE_COURSE, checkpoint.at * length);
      expect(Math.hypot(onCourse.x - checkpoint.x, onCourse.y - checkpoint.y)).toBeLessThan(0.5);
    }
  });

  it("cuts the wake into equal pieces along the course", () => {
    const { wake, wakeShare } = SPACE_SCENE_GEOMETRY;

    expect(wakeShare * length).toBeCloseTo(12, 1);
    wake.slice(1).forEach((piece, index) => {
      expect(piece.at - wake[index]!.at).toBeCloseTo(wakeShare, 4);
    });
    expect(wake[wake.length - 1]!.at + wakeShare).toBeGreaterThan(0.99);
  });

  it("knows where the generated moon and planet are", () => {
    const { moon, planet } = SPACE_SCENE_GEOMETRY;

    expect(SPACE_MOON).toEqual(moon);
    expect(SPACE_PLANET).toEqual({ x: planet.cx, y: planet.cy, r: planet.r });
  });

  it("interpolates between samples and clamps to the course's ends", () => {
    const halfway = pointOnCourse(SPACE_COURSE, step / 2);

    expect(halfway.x).toBeCloseTo((point(0).x + point(1).x) / 2, 6);
    expect(halfway.y).toBeCloseTo((point(0).y + point(1).y) / 2, 6);
    expect(pointOnCourse(SPACE_COURSE, 0)).toEqual(point(0));
    expect(pointOnCourse(SPACE_COURSE, -50)).toEqual(point(0));
    expect(pointOnCourse(SPACE_COURSE, length)).toEqual(point(count - 1));
    expect(pointOnCourse(SPACE_COURSE, length + 50)).toEqual(point(count - 1));
  });
});

describe("the ship on its course", () => {
  const { length } = SPACE_COURSE;

  it("flies from where the course enters the frame to its end at the moon", () => {
    const entry = 600;
    const start = locateShip(SPACE_COURSE, entry, 0, "wide");
    const end = locateShip(SPACE_COURSE, entry, 1, "wide");

    expect(start).toMatchObject(pointOnCourse(SPACE_COURSE, entry));
    expect(start.routeFraction).toBeCloseTo(entry / length, 6);
    expect(end).toMatchObject({ x: 1724, y: 296, routeFraction: 1 });
    // Past either end, the ship waits there.
    expect(locateShip(SPACE_COURSE, entry, 1.4, "wide")).toEqual(end);
    expect(locateShip(SPACE_COURSE, entry, -0.2, "wide")).toEqual(start);
  });

  it("lights the course behind the ship without ever going back", () => {
    let previous = -1;

    for (let index = 0; index <= 200; index += 1) {
      const { routeFraction } = locateShip(SPACE_COURSE, 300, index / 200, "portrait");
      expect(routeFraction).toBeGreaterThan(previous);
      previous = routeFraction;
    }
    expect(previous).toBe(1);
  });

  it("points along the course: climbing to the right, then up to the orbit", () => {
    const early = locateShip(SPACE_COURSE, 0, 0.2, "wide");
    const end = locateShip(SPACE_COURSE, 0, 1, "wide");

    // Screen degrees, clockwise: a climb to the upper right is negative.
    expect(early.rotate).toBeLessThan(-20);
    expect(early.rotate).toBeGreaterThan(-35);
    expect(end.rotate).toBeLessThan(-55);
    expect(end.rotate).toBeGreaterThan(-80);

    // The heading follows the table's own tangent.
    const here = pointOnCourse(SPACE_COURSE, 900);
    const ahead = pointOnCourse(SPACE_COURSE, 901);
    const tangent = (Math.atan2(ahead.y - here.y, ahead.x - here.x) * 180) / Math.PI;
    expect(locateShip(SPACE_COURSE, 900, 0, "wide").rotate).toBeCloseTo(tangent, 0);
  });

  it("draws the ship larger where the crop shows the scene smaller", () => {
    expect(SHIP_SCALE).toEqual({ wide: 1.15, portrait: 1.44, low: 1.8 });
    for (const framing of FRAMINGS) {
      expect(locateShip(SPACE_COURSE, 0, 0.5, framing).scale).toBe(SHIP_SCALE[framing]);
    }
  });

  it("writes the pose as one SVG transform", () => {
    expect(
      formatShipTransform({ x: 970, y: 646, rotate: -28, scale: 1.15, routeFraction: 0.5 }),
    ).toBe("translate(970.0 646.0) rotate(-28.0) scale(1.150)");
  });
});

describe("Space framing", () => {
  const matching = (...queries: string[]) => (query: string) => queries.includes(query);

  it("picks the portrait crop first, then the low crop, else the comp's frame", () => {
    expect(selectSpaceFraming(matching())).toBe("wide");
    expect(selectSpaceFraming(matching(SPACE_LOW_QUERY))).toBe("low");
    expect(selectSpaceFraming(matching(SPACE_PORTRAIT_QUERY))).toBe("portrait");
    expect(selectSpaceFraming(matching(SPACE_PORTRAIT_QUERY, SPACE_LOW_QUERY))).toBe(
      "portrait",
    );
    expect(SPACE_PORTRAIT_QUERY).toBe("(max-aspect-ratio: 5 / 4)");
    expect(SPACE_LOW_QUERY).toBe("(max-height: 600px)");
  });

  it("keeps every crop anchored on the scene's right edge", () => {
    for (const framing of FRAMINGS) {
      const [x, y, width, height] = SPACE_VIEW_BOXES[framing].split(" ").map(Number);

      expect(height).toBe(SPACE_VIEW_HEIGHTS[framing]);
      expect(y).toBe(SPACE_VIEW_TOPS[framing]);
      expect((x ?? 0) + (width ?? 0)).toBe(SPACE_VIEW_RIGHT);
    }
    expect(SPACE_VIEW_BOXES).toEqual({
      wide: "0 0 1920 1080",
      portrait: "1060 -470 860 1550",
      low: "0 -150 1920 1100",
    });
  });

  it("maps scene units to the stage and back", () => {
    const frames: StageFrame[] = [
      { framing: "wide", width: 1440, height: 900, drop: 0 },
      { framing: "portrait", width: 390, height: 844, drop: 12 },
      { framing: "low", width: 844, height: 390, drop: 30 },
    ];
    for (const frame of frames) {
      for (const scenePoint of [
        { x: 1920, y: SPACE_VIEW_TOPS[frame.framing] },
        { x: 932.5, y: 665.7 },
        { x: -300, y: 1080 },
      ]) {
        const onStage = toStagePoint(frame, scenePoint);
        const back = toScenePoint(frame, onStage);
        expect(back.x).toBeCloseTo(scenePoint.x, 6);
        expect(back.y).toBeCloseTo(scenePoint.y, 6);
      }
    }
    // The comp's frame: one unit is 0.75px at 1440 x 810, the right edges meet.
    const comp = { framing: "wide" as const, width: 1440, height: 810, drop: 0 };
    expect(frameScale(comp)).toBe(0.75);
    expect(toStagePoint(comp, { x: 1920, y: 0 })).toEqual({ x: 1440, y: 0 });
  });
});

describe("Space course in every supported window", () => {
  // The step's viewports, then smaller and larger ones.
  const WINDOWS: [number, number][] = [
    [390, 844],
    [360, 640],
    [768, 1024],
    [844, 390],
    [1024, 768],
    [1280, 720],
    [1440, 900],
    [1920, 1080],
    [320, 568],
    [375, 667],
    [430, 932],
    [568, 320],
    [640, 360],
    [820, 1180],
    [1180, 820],
    [1280, 600],
    [1366, 768],
    [2560, 1080],
    [3440, 1440],
  ];

  it("starts each flight inside the frame and keeps the ship inside it to the moon", () => {
    for (const [width, height] of WINDOWS) {
      const framing = framingFor(width, height);
      const header = headerFor(width);
      const size = { framing, width, height };
      const frame = { ...size, drop: computeSceneDrop(size, header, []) };
      const entry = computeCourseEntry(SPACE_COURSE, frame);

      for (let index = 0; index <= 50; index += 1) {
        const vars = computeRocketVars(index / 50, framing);
        const pose = locateShip(SPACE_COURSE, entry, vars.routeProgress, framing);
        const ship = toStagePoint(frame, pose);
        const y = ship.y + (vars.sink / 100) * height;

        expect(ship.x, `${width}x${height} x`).toBeGreaterThan(24);
        expect(ship.x, `${width}x${height} x`).toBeLessThan(width - 24);
        expect(y, `${width}x${height} y`).toBeGreaterThan(header + 16);
        expect(y, `${width}x${height} y`).toBeLessThan(height - 24);
      }
    }
  });

  it("keeps the moon's orbit under the header and inside the frame all the way", () => {
    for (const [width, height] of WINDOWS) {
      const framing = framingFor(width, height);
      const header = headerFor(width);
      const size = { framing, width, height };
      const frame = { ...size, drop: computeSceneDrop(size, header, []) };
      const scale = frameScale(frame);
      const orbitTop = toStagePoint(frame, {
        x: SPACE_MOON.x,
        y: SPACE_MOON.y - SPACE_MOON.orbit,
      });
      const orbitRight = toStagePoint(frame, {
        x: SPACE_MOON.x + SPACE_MOON.orbit,
        y: SPACE_MOON.y,
      });

      // The planes only sink as the scroll goes on: the start is the closest.
      expect(orbitTop.y, `${width}x${height}`).toBeGreaterThanOrEqual(header + 16 - 1e-9);
      expect(orbitRight.x, `${width}x${height}`).toBeLessThan(width);
      // At the end, the orbit is still well inside the frame.
      const sunk = orbitTop.y + SPACE_SINK * scale;
      expect(sunk + 2 * SPACE_MOON.orbit * scale).toBeLessThan(height * 0.75);
    }
  });

  it("shows a passed checkpoint and the ship ahead of it in the poster", () => {
    for (const [width, height] of WINDOWS) {
      const framing = framingFor(width, height);
      const size = { framing, width, height };
      const frame = { ...size, drop: computeSceneDrop(size, headerFor(width), []) };
      const entry = computeCourseEntry(SPACE_COURSE, frame);
      const poster = computeRocketVars(0, framing, true);
      const { routeFraction } = locateShip(SPACE_COURSE, entry, poster.routeProgress, framing);
      const passed = SPACE_SCENE_GEOMETRY.checkpoints.filter(
        (checkpoint) =>
          checkpoint.at * SPACE_COURSE.length >= entry && checkpoint.at < routeFraction,
      );

      expect(passed.length, `${width}x${height}`).toBeGreaterThan(0);
      expect(routeFraction).toBeLessThan(1);
    }
  });

  it("starts the flight where the course enters a frame that cuts off its start", () => {
    // A straight course from (0, 1000) to (1900, 50), sampled every 100 units.
    const steps = 21;
    const course: CourseTable = {
      length: 2000,
      step: 100,
      points: Array.from({ length: steps }, (_, index) => [
        index * 95,
        1000 - index * 47.5,
      ]).flat(),
    };
    const wide = { framing: "wide" as const, width: 1920, height: 1080, drop: 0 };

    // Its start is on the frame's left edge: the flight begins at the first
    // point 36px inside it.
    expect(computeCourseEntry(course, wide)).toBe(100);
    // A narrower frame shows the course from further along.
    expect(computeCourseEntry(course, { ...wide, width: 960 })).toBe(1100);
    // A lower scene hides more of it under the foot of the frame: the first
    // point 36px above the foot is 844 units down, the fifth one.
    expect(computeCourseEntry(course, { ...wide, drop: 200 })).toBe(400);
    // Never inside: the ship waits at the end.
    expect(computeCourseEntry(course, { ...wide, width: 10 })).toBe(2000);
    expect(computeCourseEntry(course, { ...wide, height: 0 })).toBe(0);
  });
});

describe("Space scene drop", () => {
  /** A course with no point: the rules for the orbit and the limb alone. */
  const NO_COURSE: CourseTable = { length: 0, step: 8, points: [] };

  it("leaves the comp's frames as drawn", () => {
    // 1440 x 900: title, tagline and link where the stylesheet puts them.
    const copy: CopyBox[] = [
      { left: 120, top: 222, right: 732, bottom: 372 },
      { left: 120, top: 390, right: 460, bottom: 420 },
      { left: 120, top: 425, right: 466, bottom: 447 },
    ];
    expect(computeSceneDrop({ framing: "wide", width: 1440, height: 900 }, 76, copy)).toBe(0);
    expect(computeSceneDrop({ framing: "wide", width: 1920, height: 1080 }, 76, [])).toBe(0);
    expect(computeSceneDrop({ framing: "portrait", width: 390, height: 844 }, 100, [])).toBe(0);
  });

  it("lowers the planes just enough to keep the moon's orbit 16px under a tall header", () => {
    const size = { framing: "low" as const, width: 640, height: 360 };
    const scale = 360 / 1100;
    const orbitTop = (SPACE_MOON.y - SPACE_MOON.orbit + 150) * scale;
    const drop = computeSceneDrop(size, 100, []);

    expect(drop).toBeCloseTo(100 + 16 - orbitTop, 6);
    expect(drop).toBeGreaterThan(15);
    expect(drop).toBeLessThan(18);
    // One more pixel of header, one more pixel of drop.
    expect(computeSceneDrop(size, 101, []) - drop).toBeCloseTo(1, 6);
  });

  it("keeps the orbit 24px under a line of copy that reaches over it or close to it", () => {
    const size = { framing: "portrait" as const, width: 320, height: 568 };
    const scale = 568 / 1550;
    const orbitTop = (SPACE_MOON.y - SPACE_MOON.orbit + 470) * scale;
    const orbitLeft = 320 - (SPACE_VIEW_RIGHT - SPACE_MOON.x + SPACE_MOON.orbit) * scale;
    const tagline = { left: 20, top: 190, right: orbitLeft + 10, bottom: 214 };

    expect(computeSceneDrop(size, 144, [tagline])).toBeCloseTo(214 + 24 - orbitTop, 6);
    // A line that ends less than 48px short of the orbit is as good as over
    // it: the moon does not sit beside its last word.
    expect(computeSceneDrop(size, 144, [{ ...tagline, right: orbitLeft - 30 }])).toBeCloseTo(
      214 + 24 - orbitTop,
      6,
    );
    // Further away, the orbit stays where it is.
    expect(computeSceneDrop(size, 144, [{ ...tagline, right: orbitLeft - 60 }])).toBe(0);
  });

  it("keeps the planet's limb 16px clear of the copy's lower right corner", () => {
    const size = { framing: "low" as const, width: 568, height: 320 };
    const scale = 320 / 1100;
    const link = { left: 28, top: 212, right: 392, bottom: 236 };
    // The limb alone: no course to keep clear (the next test has it).
    const drop = computeSceneDrop(size, 100, [link], NO_COURSE);
    const centre = toStagePoint({ ...size, drop }, { x: SPACE_PLANET.x, y: SPACE_PLANET.y });

    expect(Math.hypot(centre.x - link.right, centre.y - link.bottom)).toBeCloseTo(
      SPACE_PLANET.r * scale + 16,
      6,
    );
    // More than the header alone would ask for.
    expect(drop).toBeGreaterThan(computeSceneDrop(size, 100, [], NO_COURSE) + 10);
  });

  it("keeps the course, and the ship on it, 24px under the copy of a landscape phone", () => {
    // 568 x 320, as measured: title, tagline, and the link with its arrow.
    const size = { framing: "low" as const, width: 568, height: 320 };
    const copy: CopyBox[] = [
      { left: 28, top: 110, right: 291, bottom: 165 },
      { left: 28, top: 172, right: 266, bottom: 195 },
      { left: 28, top: 214, right: 392, bottom: 237 },
    ];
    const drop = computeSceneDrop(size, 100, copy);
    const count = SPACE_COURSE.points.length / 2;
    let closest = Infinity;

    for (let index = 0; index < count; index += 1) {
      const point = toStagePoint(
        { ...size, drop },
        { x: SPACE_COURSE.points[index * 2]!, y: SPACE_COURSE.points[index * 2 + 1]! },
      );
      if (point.x < 0 || point.x > size.width) {
        continue;
      }
      for (const box of copy) {
        const dx = Math.max(0, box.left - point.x, point.x - box.right);
        const dy = Math.max(0, box.top - point.y, point.y - box.bottom);
        closest = Math.min(closest, Math.hypot(dx, dy));
      }
    }

    // The course alone asks for more than the header and the limb do, and
    // gets just what it asks: one point of it sits exactly 24px away.
    expect(drop).toBeGreaterThan(computeSceneDrop(size, 100, copy, NO_COURSE) + 5);
    expect(closest).toBeCloseTo(24, 3);
    // Lines above the course and far from it ask for nothing.
    expect(computeSceneDrop(size, 100, copy.slice(0, 2))).toBe(
      computeSceneDrop(size, 100, copy.slice(0, 2), NO_COURSE),
    );
  });

  it("never raises the planes", () => {
    expect(computeSceneDrop({ framing: "wide", width: 1920, height: 1080 }, 0, [])).toBe(0);
    expect(computeSceneDrop({ framing: "wide", width: 0, height: 0 }, 76, [])).toBe(0);
  });
});

describe("Space star clearings", () => {
  const comp = { framing: "wide" as const, width: 1920, height: 1080 };

  it("keeps 24px of sky clear around a line of text, in scene units", () => {
    // One unit is one pixel in a 1920 x 1080 window.
    const link = { left: 360, top: 453, right: 706, bottom: 497 };

    expect(computeStarClearings(comp, [link])).toEqual([[336, 429, 730, 521]]);
  });

  it("keeps half its height clear around a larger line, so no star reads as a full stop", () => {
    const title = { left: 360, top: 217, right: 1000, bottom: 403 };

    expect(computeStarClearings(comp, [title])).toEqual([[267, 124, 1093, 496]]);
  });

  it("follows the crop: the same box in a portrait frame, back in its units", () => {
    const frame = { framing: "portrait" as const, width: 390, height: 844 };
    const tagline = { left: 20, top: 200, right: 300, bottom: 230 };
    const [clearing] = computeStarClearings(frame, [tagline]);
    const corner = toScenePoint({ ...frame, drop: 0 }, { x: 20 - 24, y: 200 - 24 });
    const far = toScenePoint({ ...frame, drop: 0 }, { x: 300 + 24, y: 230 + 24 });

    expect(clearing).toEqual([
      Math.floor(corner.x),
      Math.floor(corner.y),
      Math.ceil(far.x),
      Math.ceil(far.y),
    ]);
  });

  it("clears nothing without a layout", () => {
    expect(computeStarClearings({ framing: "wide", width: 0, height: 0 }, [])).toEqual([]);
    expect(
      computeStarClearings({ framing: "wide", width: 0, height: 0 }, [
        { left: 0, top: 0, right: 10, bottom: 10 },
      ]),
    ).toEqual([]);
  });
});
