import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  SHIP_VIEW_BOX,
  computeCueOpacity,
  computeFlightFraction,
  computeFlightFrame,
  computeLegLight,
  computeRocketProgress,
  computeShipTransform,
  computeSpaceFraming,
  computeWaypointLight,
  courseFractionAtX,
  sampleSpaceCourse,
  type SpaceFraming,
  type SpaceFramingInput,
  type StageBox,
} from "../../src/shared/components/parallax/useRocketCamera";
import { SPACE_COURSE } from "../../src/shared/components/parallax/spaceCourse";
import { SHIP_EXTENT } from "../../src/shared/components/rocket/RocketShipArtwork";

const { course: COURSE, planet: PLANET, extent: EXTENT } = SPACE_COURSE;
const [FIRST, SECOND, LAST] = COURSE.waypoints;

function boxes(list: readonly (readonly [number, number, number, number])[]): StageBox[] {
  return list.map(([left, top, right, bottom]) => ({ left, top, right, bottom }));
}

// The stages of the supported windows, measured in the browser: the stage
// under the header, the page's column line, the lines of the copy (label,
// name, introduction, signal) and of the caption, in stage pixels.
const STAGES: Record<string, SpaceFramingInput> = {
  "1920x1080": {
    width: 1920,
    height: 1016,
    compact: false,
    inset: 360,
    copy: boxes([[340, 52, 462, 68], [462, 52, 549, 68], [549, 52, 653, 68], [356, 82, 904, 186], [360, 209, 782, 239], [360, 241, 728, 271], [360, 273, 730, 303], [360, 331, 690, 352]]),
    plate: boxes([[360, 974, 423, 990], [437, 970, 723, 991], [723, 970, 726, 991], [726, 970, 820, 991]]),
  },
  "1440x900": {
    width: 1440,
    height: 836,
    compact: false,
    inset: 120,
    copy: boxes([[100, 52, 222, 68], [222, 52, 309, 68], [309, 52, 413, 68], [116, 82, 664, 186], [120, 209, 542, 239], [120, 241, 488, 271], [120, 273, 490, 303], [120, 331, 450, 352]]),
    plate: boxes([[120, 794, 183, 810], [197, 790, 483, 811], [483, 790, 486, 811], [486, 790, 580, 811]]),
  },
  "1024x768": {
    width: 1024,
    height: 704,
    compact: false,
    inset: 85,
    copy: boxes([[65, 44, 187, 60], [187, 44, 275, 60], [275, 44, 379, 60], [82, 74, 492, 151], [85, 173, 440, 198], [85, 200, 395, 225], [85, 226, 396, 251], [85, 279, 415, 300]]),
    plate: boxes([[85, 662, 148, 678], [162, 658, 448, 679], [448, 658, 452, 679], [452, 658, 545, 679]]),
  },
  "768x1024": {
    width: 768,
    height: 930,
    compact: true,
    inset: 64,
    copy: boxes([[42, 32, 171, 50], [171, 32, 264, 50], [264, 32, 374, 50], [62, 60, 371, 118], [64, 133, 486, 163], [64, 166, 432, 196], [64, 199, 434, 229], [64, 257, 402, 279]]),
    plate: boxes([[64, 872, 130, 890], [64, 892, 358, 914], [358, 892, 362, 914], [362, 892, 457, 914]]),
  },
  "390x844": {
    width: 390,
    height: 750,
    compact: true,
    inset: 32,
    copy: boxes([[11, 30, 139, 48], [139, 30, 233, 48], [233, 30, 343, 48], [31, 58, 340, 116], [32, 131, 229, 156], [32, 158, 317, 183], [32, 185, 281, 210], [32, 212, 274, 237], [32, 254, 262, 276], [32, 277, 159, 299]]),
    plate: boxes([[32, 669, 98, 686], [32, 688, 238, 710], [32, 712, 118, 734], [118, 712, 121, 734], [121, 712, 217, 734]]),
  },
  "360x640": {
    width: 360,
    height: 546,
    compact: true,
    inset: 30,
    copy: boxes([[8, 22, 137, 39], [137, 22, 230, 39], [8, 39, 118, 57], [28, 67, 315, 120], [30, 135, 226, 160], [30, 162, 315, 187], [30, 189, 278, 214], [30, 216, 271, 241], [30, 258, 260, 280], [30, 281, 157, 303]]),
    plate: boxes([[30, 465, 96, 482], [30, 484, 235, 506], [30, 508, 115, 530], [115, 508, 119, 530], [119, 508, 215, 530]]),
  },
  "844x390": {
    width: 844,
    height: 334,
    compact: true,
    inset: 70,
    copy: boxes([[48, 16, 177, 34], [177, 16, 271, 34], [271, 16, 381, 34], [69, 44, 377, 102], [70, 117, 493, 147], [70, 150, 439, 180], [70, 183, 440, 213], [70, 241, 408, 263]]),
    plate: boxes([[70, 276, 136, 294], [70, 296, 364, 318], [364, 296, 368, 318], [368, 296, 464, 318]]),
  },
};
const WIDE = ["1920x1080", "1440x900", "1024x768"];
const COMPACT_PORTRAIT = ["768x1024", "390x844", "360x640"];

type Point = { x: number; y: number };

function toStage(framing: SpaceFraming, point: Point): Point {
  return {
    x: (point.x - framing.left) * framing.scale,
    y: (point.y - framing.top) * framing.scale,
  };
}

function circleMeetsBox(center: Point, radius: number, box: StageBox): boolean {
  const dx = center.x - Math.min(Math.max(center.x, box.left), box.right);
  const dy = center.y - Math.min(Math.max(center.y, box.top), box.bottom);
  return dx * dx + dy * dy < radius * radius;
}

function grow(box: StageBox, margin: number): StageBox {
  return {
    left: box.left - margin,
    top: box.top - margin,
    right: box.right + margin,
    bottom: box.bottom + margin,
  };
}

/** The corners of the ship's box (plume included) on the stage, at a share
 * of the course, as the camera draws it: translate, rotate, scale. */
function shipCorners(framing: SpaceFraming, flight: number): Point[] {
  const ship = sampleSpaceCourse(flight);
  const angle = (ship.angle * Math.PI) / 180;
  const corners: Point[] = [];
  for (const x of [SHIP_EXTENT.plume, SHIP_EXTENT.nose]) {
    for (const y of [-SHIP_EXTENT.halfSpan, SHIP_EXTENT.halfSpan]) {
      corners.push(
        toStage(framing, {
          x: ship.x + (x * Math.cos(angle) - y * Math.sin(angle)) * framing.mark,
          y: ship.y + (x * Math.sin(angle) + y * Math.cos(angle)) * framing.mark,
        }),
      );
    }
  }
  return corners;
}

function frameFor(name: string): { input: SpaceFramingInput; framing: SpaceFraming } {
  const input = STAGES[name]!;
  return { input, framing: computeSpaceFraming(input) };
}

describe("rocket cinematic camera math", () => {
  it("normalizes and clamps progress from the available scrub range", () => {
    expect(computeRocketProgress(80, 140, 900)).toBe(0);
    expect(computeRocketProgress(590, 140, 900)).toBeCloseTo(0.5, 5);
    expect(computeRocketProgress(1200, 140, 900)).toBe(1);
  });

  it("plots one course that only moves forward: to the right and up", () => {
    let previous = sampleSpaceCourse(0);
    for (let step = 1; step <= 400; step++) {
      const point = sampleSpaceCourse(step / 400);
      expect(point.x).toBeGreaterThan(previous.x);
      expect(point.y).toBeLessThanOrEqual(previous.y);
      // Heading right and up (the screen's y points down), and turning
      // gently: the ship never spins between two frames.
      expect(point.angle).toBeLessThan(0);
      expect(point.angle).toBeGreaterThan(-90);
      expect(Math.abs(point.angle - previous.angle)).toBeLessThan(5);
      previous = point;
    }
    // The course begins and ends beyond the drawn sky, so no frame shows
    // where the line starts or stops.
    expect(sampleSpaceCourse(0).x).toBeLessThan(EXTENT.left);
    expect(sampleSpaceCourse(1).x).toBeGreaterThan(EXTENT.right);
  });

  it("finds where the course crosses a vertical line of the scene", () => {
    for (const x of [-900, 0, 506, 1145, 1552, 1837.7, 2000]) {
      expect(sampleSpaceCourse(courseFractionAtX(x)).x).toBeCloseTo(x, 0);
    }
    expect(courseFractionAtX(-5000)).toBe(0);
    expect(courseFractionAtX(5000)).toBe(1);
  });

  it("keeps the comp's three waypoints and its closest approach on the course", () => {
    expect(COURSE.waypoints.map(({ x, y }) => [x, y])).toEqual([
      [506, 863],
      [1145.1, 823.5],
      [1837.6, 259],
    ]);
    expect(FIRST.at).toBeLessThan(SECOND.at);
    expect(SECOND.at).toBeLessThan(COURSE.periapsis.at);
    expect(COURSE.periapsis.at).toBeLessThan(LAST.at);
    for (const waypoint of [...COURSE.waypoints, COURSE.periapsis]) {
      const point = sampleSpaceCourse(waypoint.at);
      expect(Math.hypot(point.x - waypoint.x, point.y - waypoint.y)).toBeLessThan(2);
    }
  });

  it("frames every supported window with the subject clear of the copy and the caption", () => {
    for (const name of Object.keys(STAGES)) {
      const { input, framing } = frameFor(name);
      const where = `${name}: ${JSON.stringify(framing)}`;

      expect(framing.subject, where).toBe(true);
      // Inside the drawn sky.
      expect(framing.left, where).toBeGreaterThanOrEqual(EXTENT.left);
      expect(framing.top, where).toBeGreaterThanOrEqual(EXTENT.top);
      expect(framing.left + input.width / framing.scale, where).toBeLessThanOrEqual(EXTENT.right);
      expect(framing.top + input.height / framing.scale, where).toBeLessThanOrEqual(EXTENT.bottom);
      // Marks are enlarged in small frames, never shrunk.
      expect(framing.mark, where).toBeGreaterThanOrEqual(1);
      expect(framing.mark, where).toBeLessThanOrEqual(1.8);

      // The planet whole in the frame, clear of every line of the copy and
      // of the caption it keeps: by more than the course, so that it never
      // reads as touching the words (28px from the copy's lines, 22px from
      // the caption's).
      const planet = toStage(framing, PLANET);
      const radius = PLANET.r * framing.scale;
      expect(planet.x - radius, where).toBeGreaterThan(0);
      expect(planet.x + radius, where).toBeLessThan(input.width);
      expect(planet.y - radius, where).toBeGreaterThan(0);
      expect(planet.y + radius, where).toBeLessThan(input.height);
      const words = [...input.copy!, ...(framing.plate ? input.plate! : [])];
      for (const box of input.copy!) {
        expect(circleMeetsBox(planet, radius, grow(box, 28)), where).toBe(false);
      }
      for (const box of framing.plate ? input.plate! : []) {
        expect(circleMeetsBox(planet, radius, grow(box, 22)), where).toBe(false);
      }
      for (const box of words) {
        for (const waypoint of COURSE.waypoints) {
          const ring = 8.5 * framing.mark * framing.scale;
          expect(circleMeetsBox(toStage(framing, waypoint), ring, grow(box, 12)), where).toBe(false);
        }
      }
      // The course passes clear of them too, wherever it is in the frame.
      for (let step = 0; step <= 400; step++) {
        const point = toStage(framing, sampleSpaceCourse(step / 400));
        for (const box of words) {
          const inside =
            point.x > box.left - 12 &&
            point.x < box.right + 12 &&
            point.y > box.top - 12 &&
            point.y < box.bottom + 12;
          expect(inside, `${where} at ${step / 400}`).toBe(false);
        }
      }
    }
  });

  it("keeps the comp's framing of the 1440 x 900 window", () => {
    const { framing } = frameFor("1440x900");

    expect(framing.scale).toBeCloseTo((900 - 64) / 1080, 3);
    expect(framing.mark).toBe(1);
    expect(framing.plate).toBe(true);
    // The planet right of centre, where the comp sets it.
    expect(toStage(framing, PLANET).x).toBeGreaterThan(1440 * 0.65);
    expect(toStage(framing, PLANET).x).toBeLessThan(1440 * 0.78);
  });

  it("starts the ship on the column line with the waypoints ahead of it", () => {
    for (const name of WIDE) {
      const { input, framing } = frameFor(name);
      const start = toStage(framing, sampleSpaceCourse(framing.entry));
      expect(start.x, name).toBeCloseTo(input.inset, 0);
      // The three transmissions are ahead, in the frame.
      for (const waypoint of COURSE.waypoints) {
        expect(waypoint.at, name).toBeGreaterThan(framing.entry);
      }
    }
    for (const name of COMPACT_PORTRAIT) {
      const { input, framing } = frameFor(name);
      const start = toStage(framing, sampleSpaceCourse(framing.entry));
      expect(start.x, name).toBeCloseTo(input.inset + 14, 0);
      expect(SECOND.at, name).toBeGreaterThan(framing.entry);
      expect(LAST.at, name).toBeGreaterThan(framing.entry);
    }
  });

  it("starts the ship beside the copy where the course cannot pass under it", () => {
    const { input, framing } = frameFor("844x390");
    const copyRight = Math.max(...input.copy!.map((box) => box.right));
    const start = toStage(framing, sampleSpaceCourse(framing.entry));

    expect(start.x).toBeGreaterThan(copyRight + 20);
    expect(SECOND.at).toBeGreaterThan(framing.entry);
    expect(LAST.at).toBeGreaterThan(framing.entry);
    // The caption gives its room to the drawing.
    expect(framing.plate).toBe(false);
  });

  it("keeps the caption wherever the stage has room for it", () => {
    for (const name of [...WIDE, "768x1024", "390x844"]) {
      expect(frameFor(name).framing.plate, name).toBe(true);
    }
  });

  it("flies the ship forward through the frame and out of it as the scroll ends", () => {
    for (const name of Object.keys(STAGES)) {
      const { input, framing } = frameFor(name);
      const inFrame = (point: Point) =>
        point.x >= 0 && point.x <= input.width && point.y >= 0 && point.y <= input.height;

      expect(framing.exit, name).toBeGreaterThan(LAST.at);
      expect(framing.exit, name).toBeLessThanOrEqual(1);
      let previous = -1;
      for (let step = 0; step <= 100; step++) {
        const flight = computeFlightFraction(step / 100, framing);
        expect(flight, name).toBeGreaterThan(previous);
        previous = flight;
        // Until it has passed the last waypoint the ship is in the frame.
        if (flight <= LAST.at) {
          expect(inFrame(toStage(framing, sampleSpaceCourse(flight))), `${name} at ${step}%`).toBe(true);
        }
      }
      // No dead scroll: a part of the ship is still in the frame at 97%,
      // and the whole of it, plume included, has left at the end.
      expect(
        shipCorners(framing, computeFlightFraction(0.97, framing)).some(inFrame),
        name,
      ).toBe(true);
      const last = shipCorners(framing, computeFlightFraction(1, framing));
      expect(
        last.every((corner) => corner.x > input.width) || last.every((corner) => corner.y < 0),
        name,
      ).toBe(true);
    }
  });

  it("lights each waypoint as the ship reaches it, and keeps it lit", () => {
    for (const waypoint of COURSE.waypoints) {
      expect(computeWaypointLight(waypoint.at - 0.01, waypoint.at)).toBe(0);
      expect(computeWaypointLight(waypoint.at + 0.003, waypoint.at)).toBe(1);
      expect(computeWaypointLight(1, waypoint.at)).toBe(1);
      let previous = 0;
      for (let step = 0; step <= 200; step++) {
        const light = computeWaypointLight(waypoint.at - 0.008 + step * 0.00005, waypoint.at);
        expect(light).toBeGreaterThanOrEqual(previous);
        expect(light - previous).toBeLessThan(0.05);
        previous = light;
      }
    }
  });

  it("lets the invitation to scroll go once the flight has started", () => {
    expect(computeCueOpacity(0)).toBe(1);
    expect(computeCueOpacity(0.08)).toBe(0);
    expect(computeCueOpacity(1)).toBe(0);
    let previous = 1;
    for (let step = 0; step <= 100; step++) {
      const opacity = computeCueOpacity(step / 1000);
      expect(opacity).toBeLessThanOrEqual(previous);
      previous = opacity;
    }
  });

  it("holds one composed still under reduced motion, with the course and the arrival", () => {
    for (const name of Object.keys(STAGES)) {
      const { input, framing } = frameFor(name);
      for (const progress of [0, 0.5, 1]) {
        expect(computeFlightFraction(progress, framing, true), name).toBe(framing.poster);
        expect(computeFlightFrame(progress, framing, true), name).toEqual(
          computeFlightFrame(0, framing, true),
        );
      }
      // Past the closest approach, climbing to the last transmission: the
      // first two lit, the third still ahead, the ship whole in the frame.
      expect(framing.poster, name).toBeGreaterThan(COURSE.periapsis.at);
      expect(framing.poster, name).toBeLessThan(LAST.at);
      const still = computeFlightFrame(0, framing, true);
      expect(still.flight, name).toBe(framing.poster);
      expect(still.waypoints, name).toEqual([1, 1, 0]);
      expect(still.cue, name).toBe(1);
      for (const corner of shipCorners(framing, framing.poster)) {
        expect(corner.x, name).toBeGreaterThan(0);
        expect(corner.x, name).toBeLessThan(input.width);
        expect(corner.y, name).toBeGreaterThan(0);
        expect(corner.y, name).toBeLessThan(input.height);
      }
    }
  });

  it("keeps the chart alone when no frame can hold the subject clear of the copy", () => {
    const framing = computeSpaceFraming({
      width: 320,
      height: 260,
      compact: true,
      inset: 20,
      copy: boxes([[20, 16, 300, 60], [20, 70, 300, 200], [20, 210, 300, 240]]),
      plate: [],
    });

    expect(framing.subject).toBe(false);
    // The chart still covers the stage.
    expect(framing.scale).toBeGreaterThanOrEqual(Math.max(320 / 1920, 260 / 1080));
  });

  it("lights the flown leg behind the ship, one segment at a time", () => {
    const legs = COURSE.segments;
    for (let step = 0; step <= 1000; step++) {
      const flight = step / 1000;
      const lights = Array.from({ length: legs }, (_, index) => computeLegLight(flight, index));
      // Lit behind, dark ahead, and only the segment the ship has just left
      // between the two: a frame changes the opacity of one or two of them.
      const lit = lights.filter((light) => light === 1).length;
      expect(lights.slice(0, lit).every((light) => light === 1), `${flight}`).toBe(true);
      expect(lights.slice(lit + 1).every((light) => light === 0), `${flight}`).toBe(true);
      // Never ahead of the nose: a segment lights once the ship has passed
      // its end.
      lights.forEach((light, index) => {
        if (light > 0) {
          expect(flight, `${flight} ${index}`).toBeGreaterThan((index + 1) / legs);
        }
      });
    }
    expect(computeLegLight(1, legs - 2)).toBeCloseTo(1, 9);
  });

  it("flies the ship's own layer by one transform, its origin on the course", () => {
    const { framing } = frameFor("1440x900");
    const [left, top, width, height] = SHIP_VIEW_BOX.split(" ").map(Number);
    // The layer's box holds the whole ship, plume included.
    expect(left).toBeLessThan(SHIP_EXTENT.plume);
    expect(left! + width!).toBeGreaterThan(SHIP_EXTENT.nose);
    expect(top).toBeLessThan(-SHIP_EXTENT.halfSpan);
    expect(top! + height!).toBeGreaterThan(SHIP_EXTENT.halfSpan);
    for (const flight of [0.1, 0.4, 0.8]) {
      const transform = computeShipTransform(framing, flight);
      const match = /^translate3d\((-?[\d.]+)px, (-?[\d.]+)px, 0\) rotate\((-?[\d.]+)deg\)$/.exec(
        transform,
      );
      expect(match, transform).not.toBeNull();
      const [, x, y, angle] = match!.map(Number);
      // The layer's corner, moved back by the ship's origin in the box at
      // this frame's size, lands on the course.
      const size = framing.mark * framing.scale;
      const at = sampleSpaceCourse(flight);
      const point = toStage(framing, at);
      expect(x! - left! * size).toBeCloseTo(point.x, 1);
      expect(y! - top! * size).toBeCloseTo(point.y, 1);
      expect(angle).toBeCloseTo(at.angle, 1);
    }
  });

  it("writes on scroll only transforms and opacities, and no value a drawing inherits", () => {
    const { framing } = frameFor("1440x900");
    const frame = computeFlightFrame(0.4, framing, false);

    expect(Object.keys(frame).sort()).toEqual(["cue", "flight", "waypoints"]);
    expect(computeFlightFrame(0.4, null, false)).toEqual({
      cue: computeCueOpacity(0.4),
      flight: null,
      waypoints: [],
    });

    const css = readFileSync(
      join(__dirname, "../../src/styles/scene-space.css"),
      "utf8",
    ).replace(/\/\*[\s\S]*?\*\//g, "");
    const rules = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map(([, selector, body]) => ({
      selector: selector!.trim(),
      declarations: [...body!.matchAll(/([a-z-]+)\s*:\s*([^;]*)/g)].map(([, property, value]) => ({
        property: property!,
        value: value!,
      })),
    }));
    const declarations = rules.flatMap((rule) => rule.declarations);
    // The one custom property the scroll writes (on the caption) is read in
    // an opacity; the flight's old inherited values are read nowhere.
    const readers = declarations.filter(({ value }) => value.includes("var(--hero-hint-opacity"));
    expect(readers.map(({ property }) => property)).toEqual(["opacity"]);
    for (const name of ["--space-flight", "--space-ship-", "--space-waypoint-", "--space-segment"]) {
      expect(css, name).not.toContain(name);
    }
    // The legs and the waypoints' cores rest dark: the camera writes their
    // opacity. The ship's layer is moved by its transform on a layer of its
    // own.
    const rule = (selector: string) => rules.find((candidate) => candidate.selector === selector);
    for (const selector of [".space-course-flown", ".space-waypoint-lit"]) {
      expect(
        rule(selector)?.declarations.find(({ property }) => property === "opacity")?.value,
        selector,
      ).toBe("0");
    }
    const ship = rule(".rocket-ship-layer")?.declarations ?? [];
    expect(ship.find(({ property }) => property === "will-change")?.value).toBe("transform");
    expect(ship.find(({ property }) => property === "position")?.value).toBe("absolute");
  });

  it("animates nothing but opacity and transform of its own accord", () => {
    const css = readFileSync(
      join(__dirname, "../../src/styles/scene-space.css"),
      "utf8",
    ).replace(/\/\*[\s\S]*?\*\//g, "");
    const keyframes = [
      ...css.matchAll(/@keyframes\s+([\w-]+)\s*\{((?:[^{}]*\{[^{}]*\})*)[^{}]*\}/g),
    ];

    // The drawing that lands late fades in.
    expect(keyframes.map(([, name]) => name)).toContain("space-plane-arrive");
    for (const [, name, body] of keyframes) {
      const animated = [...body!.matchAll(/([a-z-]+)\s*:/g)].map(([, property]) => property);
      expect(animated.length, name).toBeGreaterThan(0);
      for (const property of animated) {
        expect(["opacity", "transform"], name).toContain(property);
      }
    }
  });
});
