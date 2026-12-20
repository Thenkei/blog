import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  POSTER_COURSE,
  POSTER_PROGRESS,
  RUNNER_VIEW_BOX,
  computeArrival,
  computeCameraProgress,
  computeCourseFraction,
  computeLegLight,
  computeMarkLight,
  computeMultiplaneVars,
  computeRunnerTransform,
  computeSceneFraming,
  computeTrailEntry,
  placePassLabel,
  planRunKeyframes,
  sampleCourse,
  type Course,
  type RunRamp,
  type FramingInput,
  type SceneFraming,
} from "../../src/shared/components/parallax/useMultiplaneCamera";
import { computeRunnerPlacement } from "../../src/shared/components/parallax/runnerPlacement";
import { MOUNTAIN_SCENE_GEOMETRY } from "../../src/shared/components/parallax/mountainSceneGeometry";
import { TRAIL_RUNNER_HEIGHT } from "../../src/shared/components/parallax/TrailRunnerFigure";
import { MOUNTAIN_COURSE as SCENE } from "../../src/shared/components/parallax/mountainCourse";

const { course, extent, skyline } = SCENE;
const [firstCheckpoint, secondCheckpoint] = course.checkpoints;

/** The plate's own frame, in scene units: 1920 by 1080, anchored bottom right. */
const SCENE_RIGHT = 1920;
const SCENE_BOTTOM = 1080;

describe("mountain camera: what the scroll moves", () => {
  it("normalizes and clamps progress from the available scrub range", () => {
    expect(computeCameraProgress(100, 200, 1000)).toBe(0);
    expect(computeCameraProgress(700, 200, 1000)).toBeCloseTo(0.5, 5);
    expect(computeCameraProgress(1300, 200, 1000)).toBe(1);
  });

  it("holds the planes still: the scroll drives the light and the run, nothing else", () => {
    // The plate is a print: no plane travels or zooms. Every value the
    // scroll sets is an opacity, a rise or a place on the course.
    expect(Object.keys(computeMultiplaneVars(0.5)).sort()).toEqual([
      "beam",
      "dawn",
      "hint",
      "progress",
      "route",
      "stars",
      "sun",
    ]);
  });

  it("carries the runner from his start to the pass, never backwards", () => {
    const steps = Array.from({ length: 101 }, (_, index) =>
      computeMultiplaneVars(index / 100),
    );

    expect(steps[0]?.route).toBe(0);
    // He moves from the first pixel of scroll...
    expect(computeMultiplaneVars(0.01).route).toBeGreaterThan(0);
    // ...reaches the pass before the end of the scroll, and stays there.
    expect(computeMultiplaneVars(0.94).route).toBeCloseTo(1, 5);
    expect(steps[100]?.route).toBe(1);
    steps.slice(1).forEach((step, index) => {
      expect(step.route).toBeGreaterThanOrEqual(steps[index]?.route ?? 0);
    });
  });

  it("runs the course from where the runner starts to the pass", () => {
    for (const entry of [0, 0.07, 0.5]) {
      expect(computeCourseFraction(0, entry)).toBeCloseTo(entry, 6);
      expect(computeCourseFraction(1, entry)).toBeCloseTo(1, 6);
      let previous = -1;
      for (let index = 0; index <= 100; index += 1) {
        const fraction = computeCourseFraction(index / 100, entry);
        expect(fraction).toBeGreaterThanOrEqual(previous);
        previous = fraction;
      }
    }
    // Out-of-range routes are held at the ends of the course.
    expect(computeCourseFraction(-1, 0.2)).toBeCloseTo(0.2, 6);
    expect(computeCourseFraction(2, 0.2)).toBe(1);
  });

  it("brings first light, the sun and the day over the scroll", () => {
    const start = computeMultiplaneVars(0);
    const end = computeMultiplaneVars(1);

    // The night already holds a first glow; the day fills it.
    expect(start.dawn).toBeCloseTo(0.58, 5);
    expect(end.dawn).toBeCloseTo(1, 5);
    expect(start.sun).toBe(0);
    expect(computeMultiplaneVars(0.12).sun).toBe(0);
    expect(end.sun).toBe(1);
    expect(start.stars).toBe(1);
    expect(end.stars).toBeCloseTo(0.18, 5);
    expect(start.beam).toBe(1);
    expect(end.beam).toBeCloseTo(0.2, 5);

    for (let index = 1; index <= 100; index += 1) {
      const before = computeMultiplaneVars((index - 1) / 100);
      const after = computeMultiplaneVars(index / 100);
      expect(after.dawn).toBeGreaterThanOrEqual(before.dawn);
      expect(after.sun).toBeGreaterThanOrEqual(before.sun);
      expect(after.stars).toBeLessThanOrEqual(before.stars);
      expect(after.beam).toBeLessThanOrEqual(before.beam);
    }
  });

  it("shows the invitation to scroll only before the run starts", () => {
    expect(computeMultiplaneVars(0).hint).toBe(1);
    expect(computeMultiplaneVars(0.04).hint).toBeGreaterThan(0);
    expect(computeMultiplaneVars(0.04).hint).toBeLessThan(1);
    expect(computeMultiplaneVars(0.07).hint).toBe(0);
    expect(computeMultiplaneVars(0.2).hint).toBe(0);
  });

  it("stays continuous: no value jumps between two adjacent frames", () => {
    for (let index = 0; index < 500; index += 1) {
      const before = computeMultiplaneVars(index / 500);
      const after = computeMultiplaneVars((index + 1) / 500);

      expect(Math.abs(after.route - before.route)).toBeLessThan(0.01);
      expect(Math.abs(after.dawn - before.dawn)).toBeLessThan(0.01);
      expect(Math.abs(after.sun - before.sun)).toBeLessThan(0.01);
      expect(Math.abs(after.stars - before.stars)).toBeLessThan(0.01);
      expect(Math.abs(after.beam - before.beam)).toBeLessThan(0.01);
      // The invitation leaves over the first few percent of the scroll.
      expect(Math.abs(after.hint - before.hint)).toBeLessThan(0.06);
      expect(
        Math.abs(
          computeCourseFraction(after.route, 0.07) -
            computeCourseFraction(before.route, 0.07),
        ),
      ).toBeLessThan(0.01);
    }
  });

  it("lights each mark over a short stretch of the course as the runner reaches it", () => {
    const at = secondCheckpoint?.at ?? 0.62;

    expect(computeMarkLight(0, at)).toBe(0);
    expect(computeMarkLight(at - 0.05, at)).toBe(0);
    expect(computeMarkLight(at - 0.006, at)).toBeCloseTo(0.5, 5);
    expect(computeMarkLight(at, at)).toBe(1);
    expect(computeMarkLight(1, at)).toBe(1);
    let previous = 0;
    for (let index = 0; index <= 1000; index += 1) {
      const light = computeMarkLight(index / 1000, at);
      expect(light).toBeGreaterThanOrEqual(previous);
      previous = light;
    }
  });
});

describe("mountain camera: the run, lit by transform and opacity only", () => {
  const LEGS = MOUNTAIN_SCENE_GEOMETRY.run.legs.length;

  it("cuts the run into legs of a kilometre, end to end along the course", () => {
    expect(LEGS).toBe(100);
    // Each checkpoint stands at the end of a leg, so it lights as a leg ends.
    expect(SCENE.course.checkpoints.length).toBeGreaterThan(0);
    for (const checkpoint of SCENE.course.checkpoints) {
      expect(checkpoint.at * LEGS, `CP at ${checkpoint.km} km`).toBeCloseTo(
        Math.round(checkpoint.at * LEGS),
        9,
      );
    }
    const start = (d: string) => d.match(/^M(-?[\d.]+) (-?[\d.]+)/)!.slice(1).map(Number);
    MOUNTAIN_SCENE_GEOMETRY.run.legs.forEach((d, index) => {
      const [x, y] = start(d);
      const at = sampleCourse(index / LEGS);
      expect(Math.hypot(x! - at.x, y! - at.y), `leg ${index}`).toBeLessThan(0.2);
    });
  });

  it("lights the legs behind the runner and none ahead of him", () => {
    for (const litFrom of [0, 0.07, 0.3333]) {
      for (let step = 0; step <= 500; step += 1) {
        const run = step / 500;
        const lights = Array.from({ length: LEGS }, (_, index) =>
          computeLegLight(run, index, LEGS, litFrom),
        );
        lights.forEach((light, index) => {
          const from = index / LEGS;
          const to = (index + 1) / LEGS;
          if (to <= litFrom || run <= Math.max(from, litFrom)) {
            // Before the lit part of the course, or ahead of the runner.
            expect(light, `${run} ${index}`).toBe(0);
          } else if (run >= to) {
            expect(light, `${run} ${index}`).toBe(1);
          } else {
            // The leg he is on, lit up to his feet's share of it.
            expect(light, `${run} ${index}`).toBeGreaterThan(0);
            expect(light, `${run} ${index}`).toBeLessThan(1);
          }
        });
        // A frame changes the opacity of the leg he is on, and of the one
        // he has just left.
        expect(lights.filter((light) => light > 0 && light < 1).length).toBeLessThanOrEqual(1);
      }
    }
  });

  it("stops the runner beside the pass, the ring and the flag's pole on his right", () => {
    const { pass } = course;
    for (const mark of [1, 1.5, 2.2]) {
      const arrival = computeArrival(mark);
      expect(arrival, `${mark}`).toBeGreaterThan(0.95);
      expect(arrival, `${mark}`).toBeLessThan(1);
      const feet = sampleCourse(arrival);
      const figure = (35 / TRAIL_RUNNER_HEIGHT) * mark;
      // His hand and front foot reach 20.7 figure units ahead of his feet;
      // the ring's radius is 10.5 at the plate's size.
      const front = feet.x + 20.7 * figure;
      expect(front, `${mark}`).toBeLessThan(pass.x - 10.5 * mark);
      // Still on the last climb, close to the pass.
      expect(pass.x - feet.x, `${mark}`).toBeLessThan(40 * mark);
    }
    // The bigger the marks, the further back he stops.
    expect(computeArrival(2.2)).toBeLessThan(computeArrival(1));
  });

  it("moves the runner's own layer by one transform, his feet on the course", () => {
    const [left, top] = RUNNER_VIEW_BOX.split(" ").map(Number);
    const course = { scale: 0.774, left: -100, top: 120, figure: (35 / TRAIL_RUNNER_HEIGHT) * 0.774 };
    for (const fraction of [0.1, 0.4, 0.55, 0.9]) {
      const transform = computeRunnerTransform(course, fraction);
      const match =
        /^translate3d\((-?[\d.]+)px, (-?[\d.]+)px, 0\) rotate\((-?[\d.]+)deg\)( scaleX\(-1\))?$/.exec(
          transform,
        );
      expect(match, transform).not.toBeNull();
      const placement = computeRunnerPlacement(sampleCourse(fraction));
      expect(Number(match![1]) - left! * course.figure).toBeCloseTo(
        (placement.x - course.left) * course.scale,
        1,
      );
      expect(Number(match![2]) - top! * course.figure).toBeCloseTo(
        (placement.y - course.top) * course.scale,
        1,
      );
      expect(Number(match![3])).toBeCloseTo(placement.rotate, 1);
      // Mirrored on a switchback going left.
      expect(Boolean(match![4]), transform).toBe(placement.facing === -1);
    }
  });

  it("reads no scroll value but the caption's opacity in its stylesheet", () => {
    const css = readFileSync(join(__dirname, "../../src/styles/scene-trail.css"), "utf8").replace(
      /\/\*[\s\S]*?\*\//g,
      "",
    );
    const declarations = [...css.matchAll(/([a-z-]+)\s*:\s*([^;{}]*)/g)].map(
      ([, property, value]) => ({ property: property!, value: value! }),
    );
    // The one value the scroll writes as a custom property (the caption's
    // cue), and where the stylesheet reads it: an opacity.
    const readers = declarations.filter(({ value }) => value.includes("var(--hero-hint-opacity"));
    expect(readers.map(({ property }) => property)).toEqual(["opacity"]);
    // The light and the headlamp are written as the opacity or the transform
    // they change: the stylesheet reads no custom property for them.
    for (const name of ["--mtn-stars", "--mtn-dawn", "--mtn-sun", "--mtn-beam"]) {
      expect(css, name).not.toContain(name);
    }
    // No dash is drawn by the scroll any more.
    for (const name of ["stroke-dasharray: var(", "stroke-dashoffset", "--route-lit", "--route-from", "--route-fraction", "--camera-progress"]) {
      expect(css, name).not.toContain(name);
    }
  });
});

describe("mountain camera: reduced-motion poster", () => {
  it("holds one composed frame, whatever the scroll", () => {
    const poster = computeMultiplaneVars(0, true);

    expect(computeMultiplaneVars(0.9, true)).toEqual(poster);
    expect(computeMultiplaneVars(1, true)).toEqual(poster);
    expect(poster.progress).toBe(POSTER_PROGRESS);
    // The light of the scroll's last quarter: dawn well up, the sun above
    // the shoulder, most stars gone, the headlamp paling.
    expect(poster.dawn).toBeGreaterThan(0.9);
    expect(poster.sun).toBeGreaterThan(0.6);
    expect(poster.sun).toBeLessThan(1);
    expect(poster.stars).toBeLessThan(0.5);
    expect(poster.beam).toBeLessThan(0.7);
    // Nothing invites a scroll that does nothing.
    expect(poster.hint).toBe(0);
  });

  it("stands the runner past both checkpoints, on the last climb to the pass", () => {
    expect(POSTER_COURSE).toBeGreaterThan(secondCheckpoint?.at ?? 1);
    expect(POSTER_COURSE).toBeLessThan(1);
    for (const route of [0, 0.5, 1]) {
      expect(computeCourseFraction(route, 0.07, true)).toBe(POSTER_COURSE);
    }
    // A runner who starts further on is never sent back.
    expect(computeCourseFraction(0, 0.9, true)).toBe(0.9);
    // The checkpoints he has passed are lit, the pass is still ahead.
    expect(computeMarkLight(POSTER_COURSE, firstCheckpoint?.at ?? 0.3)).toBe(1);
    expect(computeMarkLight(POSTER_COURSE, secondCheckpoint?.at ?? 0.62)).toBe(1);
    expect(computeMarkLight(POSTER_COURSE, 1)).toBe(0);
  });
});

describe("mountain trail geometry", () => {
  const samples = [
    { x: 60, fraction: 0 },
    { x: 400, fraction: 0.2 },
    { x: 900, fraction: 0.5 },
    // A switchback: the trail comes back left before climbing again.
    { x: 700, fraction: 0.65 },
    { x: 1300, fraction: 1 },
  ];

  it("starts at the trailhead when it is inside the frame", () => {
    expect(computeTrailEntry(samples, 0)).toBe(0);
    expect(computeTrailEntry(samples, 60)).toBe(0);
  });

  it("starts where the trail first reaches the column line of a narrower frame", () => {
    expect(computeTrailEntry(samples, 380)).toBe(0.2);
    expect(computeTrailEntry(samples, 650)).toBe(0.5);
  });

  it("falls back to the trailhead when the trail never reaches the line", () => {
    expect(computeTrailEntry(samples, 5000)).toBe(0);
    expect(computeTrailEntry([], 100)).toBe(0);
  });

  it("faces the direction of travel and leans only partly with the slope", () => {
    const climbingRight = computeRunnerPlacement({ x: 10, y: 20, dx: 4, dy: -4 });
    const climbingLeft = computeRunnerPlacement({ x: 10, y: 20, dx: -4, dy: -4 });
    const flat = computeRunnerPlacement({ x: 10, y: 20, dx: 4, dy: 0 });

    expect(climbingRight.facing).toBe(1);
    expect(climbingLeft.facing).toBe(-1);
    expect(climbingRight.rotate).toBeLessThan(0);
    expect(climbingRight.rotate).toBeGreaterThan(-45);
    // Mirrored figure, mirrored lean: both stay tilted into their own slope.
    expect(climbingLeft.rotate).toBeCloseTo(-climbingRight.rotate, 5);
    expect(flat.rotate).toBeCloseTo(0, 5);
    expect(flat).toMatchObject({ x: 10, y: 20 });
  });

  it("caps the lean on very steep sections", () => {
    const wall = computeRunnerPlacement({ x: 0, y: 0, dx: 0.1, dy: -9 });

    expect(Math.abs(wall.rotate)).toBeLessThanOrEqual(14);
  });

  it("follows the generator's course from the trailhead to the pass", () => {
    expect(sampleCourse(0)).toMatchObject(course.start);
    expect(sampleCourse(1)).toMatchObject({ x: course.pass.x, y: course.pass.y });
    for (const checkpoint of course.checkpoints) {
      const at = sampleCourse(checkpoint.at);
      expect(Math.hypot(at.x - checkpoint.x, at.y - checkpoint.y)).toBeLessThan(1);
    }
    // Out-of-range fractions are held at the ends.
    expect(sampleCourse(-0.5)).toMatchObject(course.start);
    expect(sampleCourse(1.5)).toMatchObject({ x: course.pass.x, y: course.pass.y });
    // It sets off to the right and climbs.
    expect(sampleCourse(0).dx).toBeGreaterThan(0);
    expect(course.pass.y).toBeLessThan(course.start.y);
  });

  it("moves the runner smoothly: no jump between two adjacent frames", () => {
    // One thousandth of the course is 2.3 scene units; a frame never moves
    // him much further than that.
    const step = course.length / 1000;
    for (let index = 1; index <= 1000; index += 1) {
      const before = sampleCourse((index - 1) / 1000);
      const after = sampleCourse(index / 1000);
      expect(Math.hypot(after.x - before.x, after.y - before.y)).toBeLessThan(
        step * 2,
      );
    }
  });
});

/*
 * Stages measured in the browser (pixels from the stage's top left): the
 * copy's words from its column line, and the caption's words, as the camera
 * reads them.
 */
const STAGES: Record<string, FramingInput> = {
  "1440x900": {
    width: 1440,
    height: 836,
    compact: false,
    copy: { left: 120, right: 664.2, top: 51.8, bottom: 303.1 },
    plate: { left: 120, right: 605.7, top: 790.4, bottom: 813 },
  },
  "1920x1080": {
    width: 1920,
    height: 1016,
    compact: false,
    copy: { left: 360, right: 904.2, top: 52, bottom: 303.3 },
    plate: { left: 360, right: 845.7, top: 970.4, bottom: 993 },
  },
  "1280x720": {
    width: 1280,
    height: 656,
    compact: false,
    copy: { left: 106.7, right: 525.9, top: 40.7, bottom: 250.9 },
    plate: { left: 106.7, right: 592.3, top: 610.4, bottom: 633 },
  },
  "1024x768": {
    width: 1024,
    height: 704,
    compact: false,
    copy: { left: 85.3, right: 538.6, top: 43.6, bottom: 266.4 },
    plate: { left: 85.3, right: 571, top: 658.4, bottom: 681 },
  },
  "768x1024": {
    width: 768,
    height: 930,
    compact: true,
    copy: { left: 64, right: 486.4, top: 32, bottom: 228.5 },
    plate: { left: 64, right: 490.8, top: 872.1, bottom: 915 },
  },
  "390x844": {
    width: 390,
    height: 750,
    compact: true,
    copy: { left: 32.5, right: 342.8, top: 30, bottom: 236.5 },
    plate: { left: 32.5, right: 357.5, top: 668.8, bottom: 735 },
  },
  "360x640": {
    width: 360,
    height: 546,
    compact: true,
    copy: { left: 30, right: 314.7, top: 21.8, bottom: 240.9 },
    plate: { left: 30, right: 330, top: 464.8, bottom: 531 },
  },
  // In French the caption takes a line more.
  "360x640 fr": {
    width: 360,
    height: 546,
    compact: true,
    copy: { left: 30, right: 321.2, top: 21.8, bottom: 253.8 },
    plate: { left: 30, right: 330, top: 441.4, bottom: 531 },
  },
  "844x390": {
    width: 844,
    height: 334,
    compact: true,
    copy: { left: 70.3, right: 492.8, top: 16, bottom: 212.5 },
    plate: { left: 70.3, right: 497.1, top: 276.1, bottom: 319 },
  },
  "844x390 fr": {
    width: 844,
    height: 334,
    compact: true,
    copy: { left: 70.3, right: 515.3, top: 16, bottom: 212.5 },
    plate: { left: 70.3, right: 650.8, top: 276.1, bottom: 319 },
  },
};

const FRAMINGS = Object.entries(STAGES).map(
  ([name, input]) => [name, input, computeSceneFraming(input)] as const,
);

/** Where a point of the scene stands in the stage, in pixels. */
function toStage(point: { x: number; y: number }, framing: SceneFraming) {
  return {
    x: (point.x - framing.left) * framing.scale,
    y: (point.y - framing.top) * framing.scale,
  };
}

/**
 * The highest land (smallest y) between two scene x, from the generator's
 * skyline, taking in the samples on either side of the span.
 */
function highestLand(fromX: number, toX: number): number {
  let highest = Infinity;
  skyline.y.forEach((y, index) => {
    const x = skyline.from + index * skyline.step;
    if (x > fromX - skyline.step && x < toX + skyline.step) {
      highest = Math.min(highest, y);
    }
  });
  return highest;
}

function behindCaption(
  at: { x: number; y: number },
  plate: NonNullable<FramingInput["plate"]>,
) {
  return (
    at.x > plate.left - 10 && at.x < plate.right + 10 && at.y > plate.top - 10 + 1e-6
  );
}

describe("mountain camera: framing", () => {
  it("covers a desktop stage the comp's way, anchored at its bottom right", () => {
    const framing = computeSceneFraming({ width: 1440, height: 836, compact: false });
    const scale = 836 / 1080;

    expect(framing.scale).toBeCloseTo(scale, 6);
    expect(framing.planeHeight).toBeCloseTo(836, 6);
    expect(framing.lift).toBe(0);
    expect(framing.left).toBeCloseTo(SCENE_RIGHT - 1440 / scale, 4);
    expect(framing.top).toBeCloseTo(0, 6);
    expect(framing.mark).toBe(1);
    expect(framing.entry).toBe(0);
    expect(framing.litFrom).toBe(0);
  });

  it("frames a phone with the compact view box and enlarges the marks", () => {
    const framing = computeSceneFraming({ width: 390, height: 750, compact: true });
    const scale = Math.max(390 / 880, 750 / 1520);

    expect(framing.scale).toBeCloseTo(scale, 6);
    expect(framing.planeHeight).toBeCloseTo(1520 * scale, 4);
    expect(framing.mark).toBeCloseTo((836 / 1080 / scale) ** 0.6, 4);
    expect(framing.mark).toBeGreaterThan(1);
  });

  it.each(FRAMINGS)("never shows an edge of the drawing (%s)", (_, input, framing) => {
    // Left and top edges, the right edge at the anchor...
    expect(framing.left).toBeGreaterThanOrEqual(extent.left - 1e-6);
    expect(framing.top).toBeGreaterThanOrEqual(extent.top - 1e-6);
    expect(framing.left + input.width / framing.scale).toBeCloseTo(SCENE_RIGHT, 4);
    expect(SCENE_RIGHT).toBeLessThanOrEqual(extent.right);
    // ...and the foot: a lift only shows ground the drawing carries below.
    expect(framing.lift).toBeGreaterThanOrEqual(0);
    expect(SCENE_BOTTOM + framing.lift / framing.scale).toBeLessThanOrEqual(
      extent.floor + 1e-6,
    );
    expect(framing.top + input.height / framing.scale).toBeCloseTo(
      SCENE_BOTTOM + framing.lift / framing.scale,
      4,
    );
    expect(framing.planeHeight).toBeCloseTo(
      (input.compact ? 1520 : 1080) * framing.scale,
      4,
    );
  });

  it.each(FRAMINGS)("keeps the land clear of the copy (%s)", (name, input, framing) => {
    const copy = input.copy;
    if (!copy) {
      throw new Error("every measured stage has its copy");
    }
    const land = highestLand(
      framing.left + copy.left / framing.scale,
      framing.left + copy.right / framing.scale,
    );
    // A landscape phone leaves the land a thin band under the copy: the
    // scene is drawn as small as it can be, and its ridges come closer to
    // the words, still below them.
    const clearance = name.startsWith("844x390") ? 12 : 24;

    expect(toStage({ x: 0, y: land }, framing).y).toBeGreaterThanOrEqual(
      copy.bottom + clearance - 0.5,
    );
  });

  it.each(FRAMINGS)(
    "starts the run clear of the caption, and lights only what follows it (%s)",
    (name, input, framing) => {
      const plate = input.plate;
      if (!plate) {
        throw new Error("every measured stage has its caption");
      }
      const feet = toStage(sampleCourse(framing.entry), framing);
      const figure = 35 * framing.mark * framing.scale;

      // The runner, his headlamp's cone ahead and his back behind, stays
      // out of the caption's words.
      const clear =
        feet.y <= plate.top - 10 + 1e-6 ||
        feet.x >= plate.right + 10 + 0.5 * figure ||
        feet.x <= plate.left - 10 - 1.6 * figure;
      expect(clear).toBe(true);
      // He starts before the second checkpoint and the switchbacks, except
      // on a landscape phone, where the copy leaves the land a thin band.
      if (!name.startsWith("844x390")) {
        expect(framing.entry).toBeLessThanOrEqual(0.5);
      }
      expect(framing.entry).toBeLessThan(secondCheckpoint?.at ?? 0.62);

      expect(framing.litFrom).toBeGreaterThanOrEqual(0);
      expect(framing.litFrom).toBeLessThanOrEqual(framing.entry);
      for (let index = 0; index <= 200; index += 1) {
        const fraction = index / 200;
        if (fraction >= framing.litFrom && fraction <= framing.entry) {
          expect(behindCaption(toStage(sampleCourse(fraction), framing), plate)).toBe(
            false,
          );
        }
      }
    },
  );

  it("starts at the copy's column line when nothing is in the way", () => {
    const input = STAGES["1440x900"];
    if (!input?.copy) {
      throw new Error("missing stage");
    }
    const framing = computeSceneFraming(input);
    const samples = Array.from({ length: course.samples.length / 2 }, (_, index) => ({
      x: course.samples[index * 2] ?? 0,
      fraction: index / (course.samples.length / 2 - 1),
    }));

    expect(framing.lift).toBe(0);
    expect(framing.litFrom).toBe(0);
    expect(framing.entry).toBeGreaterThan(0);
    expect(framing.entry).toBe(
      computeTrailEntry(samples, framing.left + input.copy.left / framing.scale),
    );
  });

  it("lifts the scene on a short phone rather than start the run late", () => {
    for (const name of ["360x640", "360x640 fr"]) {
      const framing = FRAMINGS.find(([candidate]) => candidate === name)?.[2];
      expect(framing?.lift).toBeGreaterThan(0);
      expect(framing?.entry).toBeLessThanOrEqual(0.5);
      // The first part of the course runs behind the caption: it is not lit.
      expect(framing?.litFrom).toBeGreaterThan(0);
    }
  });

  it("enlarges the marks as the scene gets smaller, up to a limit", () => {
    const marks = FRAMINGS.map(([, , framing]) => framing)
      .sort((a, b) => b.scale - a.scale)
      .map((framing) => framing.mark);

    marks.slice(1).forEach((mark, index) => {
      expect(mark).toBeGreaterThanOrEqual(marks[index] ?? 0);
    });
    expect(Math.min(...marks)).toBe(1);
    expect(Math.max(...marks)).toBeLessThanOrEqual(2.2);
    // The landscape phone's thin band reaches the limit.
    expect(FRAMINGS.find(([name]) => name === "844x390")?.[2].mark).toBe(2.2);
    expect(FRAMINGS.find(([name]) => name === "1440x900")?.[2].mark).toBe(1);
  });
});

describe("mountain camera: the name of the pass", () => {
  // The rim of the slope above the last climb, and the climb itself.
  const rim = Array.from({ length: course.rim.length / 2 }, (_, index) => ({
    x: course.rim[index * 2] ?? 0,
    y: course.rim[index * 2 + 1] ?? 0,
  }));
  const climb: { x: number; y: number }[] = [];
  for (let index = 160; index <= course.samples.length / 2 - 1; index += 1) {
    const point = { x: course.samples[index * 2] ?? 0, y: course.samples[index * 2 + 1] ?? 0 };
    if (point.x > (climb[climb.length - 1]?.x ?? -Infinity)) {
      climb.push(point);
    }
  }
  const yAt = (points: { x: number; y: number }[], x: number) => {
    for (let index = 1; index < points.length; index += 1) {
      const a = points[index - 1];
      const b = points[index];
      if (a && b && x <= b.x) {
        return a.y + ((b.y - a.y) * (x - a.x)) / (b.x - a.x || 1);
      }
    }
    return points[points.length - 1]?.y ?? 0;
  };
  // The label as it renders: 104 pixels wide, letters 15 pixels high.
  const size = { width: 104, ink: 15 };

  // The label's ink box, in scene units, from where the camera sets it.
  const inkBox = (place: { x: number; baseline: number }, scale: number) => ({
    left: place.x - size.width / scale,
    right: place.x,
    top: place.baseline - (size.ink * 0.75) / scale,
    bottom: place.baseline + (size.ink * 0.25) / scale,
  });
  // The marks' scale at a framing's scale, as the camera computes it.
  const markAt = (scale: number) =>
    Math.min(Math.max(((836 / 1080) / scale) ** 0.6, 1), 2.2);
  // The runner's figure on the plate (35 units tall times the marks): his
  // strokes run from 14 units behind his feet to 11 ahead, from his head
  // down to a unit under his feet; he leans with the slope about his feet.
  const runnerBox = (fraction: number, mark: number) => {
    const placement = computeRunnerPlacement(sampleCourse(fraction));
    const angle = (placement.rotate * Math.PI) / 180;
    const corners = [
      [-14, -35],
      [11, -35],
      [-14, 1],
      [11, 1],
    ].map(([x = 0, y = 0]) => {
      const fx = x * placement.facing * mark;
      const fy = y * mark;
      return {
        x: placement.x + fx * Math.cos(angle) - fy * Math.sin(angle),
        y: placement.y + fx * Math.sin(angle) + fy * Math.cos(angle),
      };
    });
    return {
      left: Math.min(...corners.map((corner) => corner.x)),
      right: Math.max(...corners.map((corner) => corner.x)),
      top: Math.min(...corners.map((corner) => corner.y)),
      bottom: Math.max(...corners.map((corner) => corner.y)),
    };
  };
  // The framings of the brief: 1920, 1440, 1280 and 1024 wide, and the
  // compact ones of 768 by 1024 and 390 by 844.
  const SCALES = [1016 / 1080, 836 / 1080, 656 / 1080, 704 / 1080, 1024 / 1520, Math.max(390 / 880, 750 / 1520)];

  it("sets it under the ring of the pass, centred on it, below the last climb and the skyline", () => {
    for (const scale of SCALES) {
      const place = placePassLabel(scale, size);
      const box = inkBox(place, scale);
      const mark = markAt(scale);
      // Centred on the pass, under its ring.
      expect((box.left + box.right) / 2, `${scale}`).toBeCloseTo(course.pass.x, 5);
      expect(box.top, `${scale}`).toBeGreaterThan(course.pass.y + 10.5 * mark);
      // Below the skyline and the climb over its whole width.
      for (let x = box.left; x <= box.right; x += 2) {
        expect(box.top, `${scale} ${x}`).toBeGreaterThan(yAt(rim, x));
        if (x <= course.pass.x) {
          expect(box.top, `${scale} ${x}`).toBeGreaterThan(yAt(climb, x));
        }
      }
      // Near its ring: no further below it than the name is wide.
      expect(box.top - course.pass.y, `${scale}`).toBeLessThan(size.width / scale);
    }
  });

  it("never lets the runner cross it, on the last climb or at the pass", () => {
    for (const scale of SCALES) {
      const mark = markAt(scale);
      const box = inkBox(placePassLabel(scale, size), scale);
      const arrival = computeArrival(mark);
      for (let fraction = 0.6; fraction <= arrival; fraction += 0.001) {
        const runner = runnerBox(fraction, mark);
        const apart =
          runner.right < box.left ||
          runner.left > box.right ||
          runner.bottom < box.top ||
          runner.top > box.bottom;
        expect(apart, `${scale} at ${fraction.toFixed(3)}`).toBe(true);
      }
    }
  });

  it("moves it left where the frame's right edge would cut it, still clear of the climb", () => {
    const scale = Math.max(390 / 880, 750 / 1520);
    const frameRight = course.pass.x + 60;
    const place = placePassLabel(scale, size, frameRight);
    const box = inkBox(place, scale);
    expect(box.right).toBeCloseTo(frameRight - 8 / scale, 5);
    expect(box.top).toBeGreaterThan(yAt(climb, box.left));
    expect(box.top).toBeGreaterThan(course.pass.y + 10.5 * markAt(scale));
  });
});

describe("mountain camera: the run on the compositor", () => {
  // A framing as the camera computes it at 1440 by 900.
  const scale = 836 / 1080;
  const run: Course = {
    entry: 0.07,
    litFrom: 0.04,
    arrival: computeArrival(1),
    scale,
    left: 1920 - 1440 / scale,
    top: -40,
    figure: (35 / TRAIL_RUNNER_HEIGHT) * scale,
    stride: 14 / course.length,
    sunRise: -64 * scale,
  };
  const plan = planRunKeyframes(run, 100);
  const reachedAt = (progress: number) =>
    computeCourseFraction(computeMultiplaneVars(progress).route, run.entry);
  const runAt = (progress: number) => Math.min(reachedAt(progress), run.arrival);
  const PROGRESS = Array.from({ length: 199 }, (_, index) => (index + 0.5) / 199);

  /** The value a list of keyframes gives at a progress, as the browser
   * interpolates it (the last of two keyframes at one offset wins after it). */
  const sampleFrames = (frames: Keyframe[], progress: number, read: (frame: Keyframe) => number[]) => {
    let before = frames[0]!;
    let after = frames[frames.length - 1]!;
    for (const frame of frames) {
      if ((frame.offset ?? 0) <= progress) {
        before = frame;
      }
    }
    for (const frame of [...frames].reverse()) {
      if ((frame.offset ?? 1) > progress) {
        after = frame;
      }
    }
    const from = before.offset ?? 0;
    const to = after.offset ?? 1;
    const t = to > from ? (progress - from) / (to - from) : 0;
    const a = read(before);
    const b = read(after);
    return a.map((value, index) => value + ((b[index] ?? value) - value) * t);
  };
  const opacityOf = (frame: Keyframe) => [Number(frame.opacity)];
  // A ramp's opacity at a progress: its keyframes evenly over its stretch,
  // held before and after it.
  const rampAt = (ramp: RunRamp, progress: number) =>
    sampleFrames(
      ramp.opacity.map((opacity, step) => ({
        offset: ramp.from + ((ramp.to - ramp.from) * step) / (ramp.opacity.length - 1),
        opacity,
      })),
      progress,
      opacityOf,
    )[0]!;
  const translateOf = (frame: Keyframe) => {
    const match = /translate3d\((-?[\d.]+)px, (-?[\d.]+)px/.exec(String(frame.transform));
    return [Number(match?.[1]), Number(match?.[2])];
  };

  it("lays the light and the sun on the scroll as the frames would write them", () => {
    for (const progress of PROGRESS) {
      const vars = computeMultiplaneVars(progress);
      expect(sampleFrames(plan.stars, progress, opacityOf)[0], `${progress}`).toBeCloseTo(vars.stars, 2);
      expect(sampleFrames(plan.dawn, progress, opacityOf)[0], `${progress}`).toBeCloseTo(vars.dawn, 2);
      expect(sampleFrames(plan.beam, progress, opacityOf)[0], `${progress}`).toBeCloseTo(0.13 * vars.beam, 2);
      expect(sampleFrames(plan.cue, progress, opacityOf)[0], `${progress}`).toBeCloseTo(vars.hint, 1);
      expect(
        sampleFrames(plan.sun, progress, (frame) => [
          Number(/translate3d\(0, (-?[\d.]+)px/.exec(String(frame.transform))?.[1]),
        ])[0],
        `${progress}`,
      ).toBeCloseTo(vars.sun * run.sunRise, 0);
    }
    // Only opacities and transforms.
    for (const frames of [plan.stars, plan.dawn, plan.sun, plan.beam, plan.cue, plan.runner, ...plan.strides]) {
      for (const frame of frames) {
        expect(Object.keys(frame).filter((key) => key !== "offset")).toHaveLength(1);
        expect(["opacity", "transform"]).toContain(Object.keys(frame).find((key) => key !== "offset"));
      }
    }
  });

  it("keeps the runner on his course, in his stride, and turns him round at once", () => {
    for (const progress of PROGRESS) {
      const expected = translateOf({ transform: computeRunnerTransform(run, runAt(progress)) });
      const [x, y] = sampleFrames(plan.runner, progress, translateOf);
      // Within a pixel of where the frame would set him.
      expect(Math.hypot(x! - expected[0]!, y! - expected[1]!), `${progress}`).toBeLessThan(1);
      const stride = Math.floor(runAt(progress) / run.stride) % 2;
      const [a] = sampleFrames(plan.strides[0], progress, opacityOf);
      const [b] = sampleFrames(plan.strides[1], progress, opacityOf);
      expect([a, b], `${progress}`).toEqual(stride === 0 ? [1, 0] : [0, 1]);
    }
    // On a switchback he turns round between two keyframes at one offset,
    // never squashed through a half-turn.
    const turns = plan.runner.filter(
      (frame, index) =>
        index > 0 &&
        frame.offset === plan.runner[index - 1]!.offset &&
        String(frame.transform).includes("scaleX(-1)") !==
          String(plan.runner[index - 1]!.transform).includes("scaleX(-1)"),
    );
    expect(turns.length).toBeGreaterThan(0);
    for (let index = 1; index < plan.runner.length; index += 1) {
      const a = plan.runner[index - 1]!;
      const b = plan.runner[index]!;
      if (a.offset !== b.offset) {
        expect(String(a.transform).includes("scaleX(-1)"), `${a.offset}`).toBe(
          String(b.transform).includes("scaleX(-1)"),
        );
      }
    }
  });

  it("lights each leg and mark over its own stretch of the scroll only", () => {
    expect(plan.legs).toHaveLength(100);
    let animated = 0;
    plan.legs.forEach((leg, index) => {
      for (const progress of PROGRESS) {
        const expected = computeLegLight(runAt(progress), index, 100, run.litFrom);
        const shown = typeof leg === "number" ? leg : rampAt(leg, progress);
        // Exact outside its stretch; within it, the front of the light
        // stays within a twentieth of a leg of the runner's feet.
        expect(Math.abs(shown - expected), `leg ${index} at ${progress}`).toBeLessThan(0.05);
        if (expected === 0 || expected === 1) {
          expect(shown, `leg ${index} at ${progress}`).toBeCloseTo(expected, 6);
        }
      }
      if (typeof leg !== "number") {
        animated += 1;
        expect(leg.to).toBeGreaterThan(leg.from);
        // A kilometre of a run of a little over ninety: a short stretch.
        expect(leg.to - leg.from, `leg ${index}`).toBeLessThan(0.05);
      }
    });
    // The legs behind the start of the run are lit from the start, those
    // the caption hides stay dark, and those past where he stops stay dark:
    // they are constants, not animations.
    expect(animated).toBeGreaterThan(80);
    expect(animated).toBeLessThan(100);
    const ats = [...course.checkpoints.map((checkpoint) => checkpoint.at), 1];
    plan.marks.forEach((mark, index) => {
      for (const progress of PROGRESS) {
        const expected = computeMarkLight(reachedAt(progress), ats[index]!);
        if (typeof mark === "number") {
          expect(mark).toBe(expected);
        } else {
          expect(Math.abs(rampAt(mark, progress) - expected), `mark ${index}`).toBeLessThan(0.05);
        }
      }
    });
  });
});
