import { describe, expect, it } from "vitest";
import {
  ROUTE_START,
  computeCameraProgress,
  computeMultiplaneVars,
  computeRunnerPlacement,
  computeSceneDrop,
  computeTrailEntry,
  formatTrailTransforms,
  locateRunner,
  sampleTrail,
  type MultiplaneCameraVars,
} from "../../src/shared/components/parallax/useMultiplaneCamera";
import {
  MOUNTAIN_LOW_QUERY,
  MOUNTAIN_PORTRAIT_QUERY,
  MOUNTAIN_SUMMIT,
  MOUNTAIN_VIEW_BOXES,
  MOUNTAIN_VIEW_HEIGHTS,
  MOUNTAIN_VIEW_TOPS,
  selectMountainFraming,
  type MountainFraming,
} from "../../src/shared/components/parallax/mountainFraming";
import { MOUNTAIN_SCENE_GEOMETRY } from "../../src/shared/components/parallax/mountainSceneGeometry";

const FRAMINGS: MountainFraming[] = ["wide", "portrait", "low"];

/** A share of the stage height, back in scene units. */
function unitsUp(share: number, framing: MountainFraming): number {
  return (share / 100) * MOUNTAIN_VIEW_HEIGHTS[framing];
}

function journey(framing: MountainFraming, steps = 100): MultiplaneCameraVars[] {
  return Array.from({ length: steps + 1 }, (_, index) =>
    computeMultiplaneVars(index / steps, framing),
  );
}

describe("mountain cinematic camera math", () => {
  it("normalizes and clamps progress from the available scrub range", () => {
    expect(computeCameraProgress(100, 200, 1000)).toBe(0);
    expect(computeCameraProgress(700, 200, 1000)).toBeCloseTo(0.5, 5);
    expect(computeCameraProgress(1300, 200, 1000)).toBe(1);
  });

  it("starts on the comp's frame: camera at rest, runner at 7.5%, first light", () => {
    const start = computeMultiplaneVars(0, "wide");

    expect(start).toMatchObject({
      progress: 0,
      routeProgress: ROUTE_START,
      dawn: 0,
      starlight: 1,
      alpenglow: 0,
    });
    expect(Math.abs(start.farShift)).toBe(0);
    expect(Math.abs(start.nearShift)).toBe(0);
    expect(Math.abs(start.sunShift)).toBe(0);
    expect(Math.abs(start.sunDrift)).toBe(0);
    expect(ROUTE_START).toBe(0.075);
  });

  it("uses restrained, depth-ordered camera travel: the near plane twice the far one", () => {
    const vars = computeMultiplaneVars(0.5, "wide");

    // Shares of the stage height: 13.5 and 27 scene units of a 1080 frame.
    expect(vars.farShift).toBeCloseTo(-1.25, 3);
    expect(vars.nearShift).toBeCloseTo(-2.5, 3);
    expect(vars.nearShift).toBeLessThan(vars.farShift);
    expect(vars.farShift).toBeLessThan(0);
  });

  it("moves the planes by the same distance in scene units in every framing", () => {
    for (const framing of FRAMINGS) {
      const end = computeMultiplaneVars(1, framing);

      expect(unitsUp(end.farShift, framing)).toBeCloseTo(-27, 6);
      expect(unitsUp(end.nearShift, framing)).toBeCloseTo(-54, 6);
      // The sun's offsets are scene units already: it rises 160 and drifts
      // 28 to the left, clear of the frame edge, the ridge and the flag.
      expect(end.sunShift).toBeCloseTo(-160, 6);
      expect(end.sunDrift).toBeCloseTo(-28, 6);
    }
  });

  it("carries the runner from 7.5% of the route to the pass, never backwards", () => {
    for (const framing of FRAMINGS) {
      const steps = journey(framing);

      expect(steps[0]?.routeProgress).toBe(ROUTE_START);
      expect(steps[100]?.routeProgress).toBe(1);
      steps.slice(1).forEach((step, index) => {
        const before = steps[index]!;
        expect(step.routeProgress).toBeGreaterThan(before.routeProgress);
        // The runner shrinks as the trail recedes towards the pass.
        expect(step.runnerScale).toBeLessThan(before.runnerScale);
      });
    }
  });

  it("turns first light into sunrise: stars out, sun up, summits warm", () => {
    const steps = journey("wide");
    const end = steps[100]!;

    steps.slice(1).forEach((step, index) => {
      const before = steps[index]!;
      expect(step.dawn).toBeGreaterThanOrEqual(before.dawn);
      expect(step.starlight).toBeLessThanOrEqual(before.starlight);
      expect(step.alpenglow).toBeGreaterThanOrEqual(before.alpenglow);
      expect(step.sunShift).toBeLessThanOrEqual(before.sunShift);
      expect(step.sunDrift).toBeLessThanOrEqual(before.sunDrift);
    });
    expect(end).toMatchObject({ dawn: 1, starlight: 0, alpenglow: 1 });
    // The stars have gone well before the end, and fade over a long stretch.
    expect(computeMultiplaneVars(0.7, "wide").starlight).toBe(0);
    expect(computeMultiplaneVars(0.3, "wide").starlight).toBeGreaterThan(0.5);
    expect(computeMultiplaneVars(0.5, "wide").starlight).toBeGreaterThan(0);
    expect(computeMultiplaneVars(0.5, "wide").alpenglow).toBeGreaterThan(0);
  });

  it("leaves no dead scroll: the camera and the runner still move at the very end", () => {
    for (const framing of FRAMINGS) {
      const late = computeMultiplaneVars(0.95, framing);
      const end = computeMultiplaneVars(1, framing);

      expect(end.farShift).toBeLessThan(late.farShift);
      expect(end.nearShift).toBeLessThan(late.nearShift);
      expect(end.routeProgress - late.routeProgress).toBeGreaterThan(0.03);
    }
  });

  it("stays continuous: no value jumps between two adjacent frames", () => {
    for (const framing of FRAMINGS) {
      for (let index = 0; index < 500; index += 1) {
        const before = computeMultiplaneVars(index / 500, framing);
        const after = computeMultiplaneVars((index + 1) / 500, framing);

        expect(Math.abs(after.routeProgress - before.routeProgress)).toBeLessThan(0.01);
        expect(Math.abs(after.dawn - before.dawn)).toBeLessThan(0.01);
        expect(Math.abs(after.starlight - before.starlight)).toBeLessThan(0.01);
        expect(Math.abs(after.alpenglow - before.alpenglow)).toBeLessThan(0.01);
        expect(Math.abs(after.sunShift - before.sunShift)).toBeLessThan(1);
        expect(Math.abs(after.sunDrift - before.sunDrift)).toBeLessThan(0.2);
        expect(Math.abs(unitsUp(after.nearShift - before.nearShift, framing))).toBeLessThan(0.2);
        expect(Math.abs(after.runnerScale - before.runnerScale)).toBeLessThan(0.01);
      }
    }
  });

  it("clamps scroll outside the pinned range to its ends", () => {
    expect(computeMultiplaneVars(-0.4, "wide")).toEqual(computeMultiplaneVars(0, "wide"));
    expect(computeMultiplaneVars(1.6, "portrait")).toEqual(
      computeMultiplaneVars(1, "portrait"),
    );
  });

  it("draws the runner larger where the crop shows the scene smaller", () => {
    const wide = computeMultiplaneVars(0.5, "wide");
    const portrait = computeMultiplaneVars(0.5, "portrait");
    const low = computeMultiplaneVars(0.5, "low");

    expect(portrait.runnerScale).toBeGreaterThan(wide.runnerScale);
    expect(low.runnerScale).toBeGreaterThan(portrait.runnerScale);
    // On screen at the start of the climb (the figure is about 33 units
    // tall): never a speck, even on a landscape phone (844 x 390).
    const onScreen = (framing: MountainFraming, stageHeight: number) =>
      computeMultiplaneVars(0, framing).runnerScale * 33 *
      (stageHeight / MOUNTAIN_VIEW_HEIGHTS[framing]);
    expect(onScreen("wide", 900)).toBeGreaterThan(38);
    expect(onScreen("portrait", 844)).toBeGreaterThan(32);
    expect(onScreen("low", 390)).toBeGreaterThanOrEqual(24);
    // Same journey and same dawn in every crop.
    expect(portrait.routeProgress).toBe(wide.routeProgress);
    expect(low.dawn).toBe(wide.dawn);
    expect(low.starlight).toBe(wide.starlight);
  });

  it("returns a complete, composed reduced-motion poster, whatever the scroll", () => {
    for (const framing of FRAMINGS) {
      const poster = computeMultiplaneVars(0, framing, true);

      // Camera at rest.
      expect(poster.progress).toBe(0);
      expect(Math.abs(poster.farShift)).toBe(0);
      expect(Math.abs(poster.nearShift)).toBe(0);
      // The runner between the two checkpoints, with the trail lit behind it.
      expect(poster.routeProgress).toBe(0.5);
      // The last stars, the summits in alpenglow, the sun still half hidden
      // behind the pass, where the comp draws it.
      expect(poster.starlight).toBeGreaterThan(0.1);
      expect(poster.starlight).toBeLessThan(0.5);
      expect(poster.alpenglow).toBeGreaterThan(0.2);
      expect(poster.alpenglow).toBeLessThan(0.6);
      expect(Math.abs(poster.sunShift)).toBe(0);
      expect(Math.abs(poster.sunDrift)).toBe(0);

      expect(computeMultiplaneVars(0.5, framing, true)).toEqual(poster);
      expect(computeMultiplaneVars(1, framing, true)).toEqual(poster);
    }
  });
});

describe("mountain camera transforms", () => {
  const PLANE = /^translate3d\(0, -?\d+\.\d{2}px, 0\)$/;
  const SUN = /^translate3d\(-?\d+\.\d{2}px, -?\d+\.\d{2}px, 0\)$/;

  it("carries the depth by translation alone: no scale, resolved in px", () => {
    // A scale changed on a plane every frame had the browser draw the whole
    // plane again at each step; a translation moves what was drawn once.
    for (const framing of FRAMINGS) {
      for (const height of [320, 844, 1080]) {
        for (let index = 0; index <= 40; index += 1) {
          const transforms = formatTrailTransforms(
            computeMultiplaneVars(index / 40, framing),
            { framing, height, drop: framing === "portrait" ? 12 : 0 },
          );

          expect(transforms.far).toMatch(PLANE);
          expect(transforms.near).toMatch(PLANE);
          expect(transforms.sun).toMatch(SUN);
        }
      }
    }
  });

  it("turns shares of the stage and scene units into px, on top of the drop", () => {
    // The wide crop at 1080px: one scene unit is one pixel.
    expect(
      formatTrailTransforms(computeMultiplaneVars(1, "wide"), {
        framing: "wide",
        height: 1080,
        drop: 0,
      }),
    ).toEqual({
      far: "translate3d(0, -27.00px, 0)",
      near: "translate3d(0, -54.00px, 0)",
      sun: "translate3d(-28.00px, -160.00px, 0)",
    });
    // The portrait crop at 760px (half a unit per pixel), 30px lower.
    expect(
      formatTrailTransforms(computeMultiplaneVars(1, "portrait"), {
        framing: "portrait",
        height: 760,
        drop: 30,
      }),
    ).toEqual({
      far: "translate3d(0, 16.50px, 0)",
      near: "translate3d(0, 3.00px, 0)",
      sun: "translate3d(-14.00px, -50.00px, 0)",
    });
    // At rest, only the drop.
    expect(
      formatTrailTransforms(computeMultiplaneVars(0, "portrait"), {
        framing: "portrait",
        height: 760,
        drop: 30,
      }),
    ).toEqual({
      far: "translate3d(0, 30.00px, 0)",
      near: "translate3d(0, 30.00px, 0)",
      sun: "translate3d(0.00px, 30.00px, 0)",
    });
  });
});

describe("mountain scene drop (portrait copy clearance)", () => {
  const summitAtEnd = (stageHeight: number) =>
    ((MOUNTAIN_SUMMIT.y - MOUNTAIN_VIEW_TOPS.portrait - 27) * stageHeight) /
    MOUNTAIN_VIEW_HEIGHTS.portrait;

  it("leaves the wide and low crops where they are", () => {
    expect(computeSceneDrop("wide", 900, 800)).toBe(0);
    expect(computeSceneDrop("low", 390, 300)).toBe(0);
  });

  it("does not move the portrait scene when the copy is well above the summit", () => {
    // 390 × 844: the tagline ends at 235px, the summit is at 359px.
    expect(computeSceneDrop("portrait", 844, 235)).toBe(0);
    expect(computeSceneDrop("portrait", 0, 235)).toBe(0);
  });

  it("lowers the scene just enough to keep 24px between the copy and the summit", () => {
    // 320 × 568: three-row header, tagline down to 254px.
    const drop = computeSceneDrop("portrait", 568, 254);

    expect(drop).toBeCloseTo(254 + 24 - summitAtEnd(568), 6);
    expect(drop).toBeGreaterThan(30);
    expect(drop).toBeLessThan(40);
    // One more pixel of copy, one more pixel of drop.
    expect(computeSceneDrop("portrait", 568, 255) - drop).toBeCloseTo(1, 6);
  });
});

describe("mountain framing", () => {
  const matching = (...queries: string[]) => (query: string) => queries.includes(query);

  it("picks the portrait crop first, then the low crop, else the comp's frame", () => {
    expect(selectMountainFraming(matching())).toBe("wide");
    expect(selectMountainFraming(matching(MOUNTAIN_LOW_QUERY))).toBe("low");
    expect(selectMountainFraming(matching(MOUNTAIN_PORTRAIT_QUERY))).toBe("portrait");
    expect(
      selectMountainFraming(matching(MOUNTAIN_PORTRAIT_QUERY, MOUNTAIN_LOW_QUERY)),
    ).toBe("portrait");
  });

  it("keeps every crop anchored on the right edge and the foot of the scene", () => {
    for (const framing of FRAMINGS) {
      const [x, y, width, height] = MOUNTAIN_VIEW_BOXES[framing].split(" ").map(Number);

      expect(height).toBe(MOUNTAIN_VIEW_HEIGHTS[framing]);
      expect(y).toBe(MOUNTAIN_VIEW_TOPS[framing]);
      // scene-trail.css places the sun from this right edge.
      expect((x ?? 0) + (width ?? 0)).toBe(1920);
      expect((y ?? 0) + (height ?? 0)).toBe(1080);
    }
    expect(MOUNTAIN_VIEW_BOXES.wide).toBe("0 0 1920 1080");
    expect(MOUNTAIN_VIEW_BOXES.portrait).toBe("1040 -440 880 1520");
    expect(MOUNTAIN_VIEW_BOXES.low).toBe("0 -400 1920 1480");
  });

  it("knows where the generated summit is", () => {
    expect(MOUNTAIN_SUMMIT).toEqual(MOUNTAIN_SCENE_GEOMETRY.summit);
  });
});

describe("mountain route for the reading device", () => {
  const { trailProfile, trailLength, checkpoints, pass } = MOUNTAIN_SCENE_GEOMETRY;
  const interval = trailLength / 48;

  it("samples the route at equal distances, from the trailhead to the pass", () => {
    expect(trailProfile).toHaveLength(49);
    expect(trailProfile[0]).toEqual({ at: 0, x: -80, y: 1060 });
    expect(trailProfile[48]).toEqual({ at: 1, ...pass });
    // The climb: the pass is 534 scene units above the trailhead.
    expect(trailProfile[0].y - pass.y).toBe(534);

    trailProfile.slice(1).forEach((point, index) => {
      const before = trailProfile[index]!;
      expect(point.at).toBeCloseTo(before.at + 1 / 48, 4);
      // A chord is never longer than the stretch of trail it spans; it is
      // shorter only where the trail turns (the switchback's hairpin).
      const chord = Math.hypot(point.x - before.x, point.y - before.y);
      expect(chord).toBeLessThanOrEqual(interval + 0.1);
      expect(chord).toBeGreaterThan(interval * 0.65);
    });
  });

  it("puts each checkpoint on the route the profile draws", () => {
    for (const checkpoint of checkpoints) {
      const index = Math.floor(checkpoint.at * 48);
      const a = trailProfile[index]!;
      const b = trailProfile[index + 1]!;
      const t = checkpoint.at * 48 - index;
      const x = a.x + (b.x - a.x) * t;
      const y = a.y + (b.y - a.y) * t;

      expect(Math.hypot(checkpoint.x - x, checkpoint.y - y)).toBeLessThan(2);
    }
  });
});

describe("mountain trail geometry", () => {
  const samples = [
    { x: 60, length: 0 },
    { x: 400, length: 350 },
    { x: 900, length: 860 },
    // A switchback: the trail comes back left before climbing again.
    { x: 700, length: 1080 },
    { x: 1300, length: 1700 },
  ];

  it("starts at the trailhead when it is inside the frame", () => {
    expect(computeTrailEntry(samples, 0)).toBe(0);
    expect(computeTrailEntry(samples, 60)).toBe(0);
  });

  it("starts where the trail first enters a narrower frame", () => {
    expect(computeTrailEntry(samples, 380)).toBe(350);
    expect(computeTrailEntry(samples, 650)).toBe(860);
  });

  it("falls back to the trailhead when the trail never enters the frame", () => {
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
});

describe("mountain runner on the sampled trail", () => {
  // A trail of three straight legs: east, back west up a switchback, east to
  // the pass. Lengths 400, 302.65 and 404.47 units.
  const corners = [
    { x: 0, y: 100 },
    { x: 400, y: 100 },
    { x: 100, y: 60 },
    { x: 500, y: 0 },
  ];
  const legs = corners.slice(1).map((corner, index) => {
    const from = corners[index]!;
    return { from, to: corner, length: Math.hypot(corner.x - from.x, corner.y - from.y) };
  });
  const total = legs.reduce((sum, leg) => sum + leg.length, 0);
  const pointAt = (length: number) => {
    let rest = Math.min(Math.max(length, 0), total);
    for (const leg of legs) {
      if (rest <= leg.length) {
        const t = rest / leg.length;
        return {
          x: leg.from.x + (leg.to.x - leg.from.x) * t,
          y: leg.from.y + (leg.to.y - leg.from.y) * t,
        };
      }
      rest -= leg.length;
    }
    return corners[corners.length - 1]!;
  };
  /** The share of the route that puts the runner at a given length. */
  const at = (length: number, entry = 0) => (length - entry) / (total - 18 - entry);

  it("samples the trail every 4 units, once, from the trailhead to the pass", () => {
    const table = sampleTrail(total, pointAt, -100);

    expect(table.total).toBe(total);
    expect(table.entry).toBe(0);
    expect(table.xs).toHaveLength(Math.ceil(total / 4) + 1);
    expect(table.xs[0]).toBe(0);
    expect(table.ys[0]).toBe(100);
    expect(table.xs[table.xs.length - 1]).toBeCloseTo(500, 6);
    expect(table.ys[table.ys.length - 1]).toBeCloseTo(0, 6);
  });

  it("starts the run where the trail enters a frame that cuts off the trailhead", () => {
    const table = sampleTrail(total, pointAt, 200);

    expect(table.entry).toBe(200);
    const first = locateRunner(table, 0);
    expect(first.placement.x).toBeCloseTo(200, 6);
    expect(first.routeFraction).toBeCloseTo(200 / total, 6);
  });

  it("shows the comp's pose where the climb starts, then alternates every 24 units", () => {
    const table = sampleTrail(total, pointAt, -100);
    const start = ROUTE_START * (total - 18);
    const strideAt = (length: number) => locateRunner(table, at(length)).stride;

    expect(locateRunner(table, ROUTE_START).stride).toBe("a");
    expect(strideAt(start + 12)).toBe("a");
    expect(strideAt(start + 25)).toBe("b");
    expect(strideAt(start + 49)).toBe("a");
    expect(strideAt(start + 73)).toBe("b");
  });

  it("follows the trail, faces back on the switchback, and stops beside the flag", () => {
    const table = sampleTrail(total, pointAt, -100);

    const outbound = locateRunner(table, at(200));
    expect(outbound.placement).toMatchObject({ facing: 1 });
    expect(outbound.placement.x).toBeCloseTo(200, 6);
    expect(outbound.placement.y).toBeCloseTo(100, 6);

    const switchback = locateRunner(table, at(550));
    expect(switchback.placement.facing).toBe(-1);
    const expected = pointAt(550);
    expect(switchback.placement.x).toBeCloseTo(expected.x, 1);
    expect(switchback.placement.y).toBeCloseTo(expected.y, 1);

    const summit = locateRunner(table, 1);
    expect(summit.placement.facing).toBe(1);
    expect(summit.routeFraction).toBeCloseTo((total - 18) / total, 6);
    expect(summit.placement.x).toBeCloseTo(pointAt(total - 18).x, 1);
    // Past the end of the route, the runner still waits beside the flag.
    expect(locateRunner(table, 1.4)).toEqual(summit);
  });

  it("lights the trail behind the runner without ever going back", () => {
    const table = sampleTrail(total, pointAt, 200);
    let previous = -1;

    for (let index = 0; index <= 200; index += 1) {
      const { routeFraction } = locateRunner(table, index / 200);
      expect(routeFraction).toBeGreaterThan(previous);
      previous = routeFraction;
    }
    expect(previous).toBeLessThan(1);
  });
});
