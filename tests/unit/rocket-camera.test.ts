import { describe, expect, it } from "vitest";
import { computeRocketProgress } from "../../src/shared/components/parallax/useRocketCamera";
import {
  SPACE_CLOCK,
  SPACE_COURSE_STRIDE,
  SPACE_COURSE_TABLE,
  SPACE_FIXES,
  SPACE_FLOWN_PIECES,
  SPACE_PERIAPSIS,
  SPACE_PLANET,
} from "../../src/shared/components/parallax/spaceCourse";
import {
  CHART_EXTENT,
  COMPACT_START,
  FIX_LABEL,
  FOLLOW_ZOOM,
  PERIAPSIS_LABEL,
  READOUT_REACH,
  READOUT_RISE,
  arrivalAt,
  cameraTransform,
  clampFrame,
  compactFrame,
  compactScale,
  computeSpaceJourney,
  fixesLit,
  formatFlightClock,
  flightEnd,
  formatShipReadout,
  frameScale,
  layerScale,
  namesCutAtRest,
  pieceOpacity,
  planRest,
  projectToWindow,
  radiiFromPlanet,
  readoutBox,
  readoutPlacement,
  readoutRoom,
  readoutShown,
  readoutSlide,
  resetRestPlanning,
  restPlanning,
  shipAt,
  type CameraFrame,
  type ChartBox,
  type PlateSize,
  type RestPlan,
  type WindowBox,
} from "../../src/shared/components/parallax/spaceJourney";

/**
 * Wide plates measured in the browser at the brief's viewports (CSS px): the
 * plate's window, the legend and the title block over it (in the window's
 * pixels), the readout's size in the mono face.
 */
const WIDE: readonly {
  name: string;
  size: PlateSize;
  legend: WindowBox;
  title: WindowBox;
  /** Whether the planet's rings clear the title block at rest (else the block gives way: it leaves with the page). */
  titleClear: boolean;
}[] = [
  {
    name: "1024 x 768",
    size: { width: 934, height: 638 },
    legend: { x0: 629, y0: 536, x1: 908, y1: 612 },
    title: { x0: 26, y0: 26, x1: 532, y1: 310 },
    titleClear: false,
  },
  {
    name: "1280 x 720",
    size: { width: 1190, height: 590 },
    legend: { x0: 442, y0: 477, x1: 1164, y1: 564 },
    title: { x0: 26, y0: 26, x1: 546, y1: 313 },
    titleClear: true,
  },
  {
    name: "1440 x 900",
    size: { width: 1350, height: 770 },
    legend: { x0: 602, y0: 657, x1: 1324, y1: 744 },
    title: { x0: 79, y0: 26, x1: 722, y1: 332 },
    titleClear: false,
  },
  {
    name: "1920 x 1080",
    size: { width: 1830, height: 950 },
    legend: { x0: 1082, y0: 837, x1: 1804, y1: 924 },
    title: { x0: 319, y0: 26, x1: 962, y1: 332 },
    titleClear: true,
  },
];
const READOUT = { width: 120, height: 21 };

/** Compact plates: phones upright, a tablet upright, a phone on its side. */
const COMPACT: readonly { name: string; size: PlateSize }[] = [
  { name: "320 x 568", size: { width: 286, height: 442 } },
  { name: "360 x 640", size: { width: 326, height: 418 } },
  { name: "390 x 844", size: { width: 356, height: 622 } },
  { name: "768 x 1024", size: { width: 694, height: 860 } },
  { name: "844 x 390", size: { width: 496, height: 304 } },
];

/** Progress from 0 to 1 in `steps` equal steps. */
function progressSteps(steps: number): number[] {
  return Array.from({ length: steps + 1 }, (_, i) => i / steps);
}

function inside(box: WindowBox, size: PlateSize, margin = 0): boolean {
  return box.x0 >= margin && box.y0 >= margin && box.x1 <= size.width - margin && box.y1 <= size.height - margin;
}

function overlaps(a: WindowBox, b: WindowBox): boolean {
  return a.x0 < b.x1 && a.x1 > b.x0 && a.y0 < b.y1 && a.y1 > b.y0;
}

function chartToWindow([x0, y0, x1, y1]: ChartBox, frame: CameraFrame, size: PlateSize): WindowBox {
  const a = projectToWindow({ x: x0, y: y0 }, frame, size);
  const b = projectToWindow({ x: x1, y: y1 }, frame, size);
  return { x0: a.x, y0: a.y, x1: b.x, y1: b.y };
}

function restOf(plate: (typeof WIDE)[number], lettering: readonly ChartBox[] = []): RestPlan {
  return planRest(plate.size, { covers: [plate.legend, plate.title], readout: READOUT, lettering });
}

/**
 * Room (px) between the ship's drawing and the periapsis mark in a state of
 * the plate: the drawing as scene-space.css sets it (52.5 by 32.5px about an
 * origin 23.75px from its tail), traced along its outline; the mark's ring
 * (r 4.2 units, stroke 1.2) at the frame's scale. Negative where they meet.
 */
function roomToPeriapsisMark(state: { ship: { x: number; y: number; angle: number }; frame: CameraFrame }, size: PlateSize): number {
  const ship = projectToWindow(state.ship, state.frame, size);
  const mark = projectToWindow(SPACE_PERIAPSIS, state.frame, size);
  const markR = 4.8 * frameScale(state.frame, size);
  const a = (state.ship.angle * Math.PI) / 180;
  const corners = [
    [-23.75, -16.25],
    [28.75, -16.25],
    [28.75, 16.25],
    [-23.75, 16.25],
  ].map(([u = 0, v = 0]) => ({ x: ship.x + u * Math.cos(a) - v * Math.sin(a), y: ship.y + u * Math.sin(a) + v * Math.cos(a) }));
  // The mark's centre inside the drawing's box: they meet.
  const local = {
    u: (mark.x - ship.x) * Math.cos(a) + (mark.y - ship.y) * Math.sin(a),
    v: -(mark.x - ship.x) * Math.sin(a) + (mark.y - ship.y) * Math.cos(a),
  };
  if (local.u > -23.75 && local.u < 28.75 && Math.abs(local.v) < 16.25) {
    return -markR;
  }
  let nearest = Number.POSITIVE_INFINITY;
  corners.forEach((from, index) => {
    const to = corners[(index + 1) % 4]!;
    for (let step = 0; step <= 200; step += 1) {
      const t = step / 200;
      nearest = Math.min(nearest, Math.hypot(from.x + (to.x - from.x) * t - mark.x, from.y + (to.y - from.y) * t - mark.y));
    }
  });
  return nearest - markR;
}

/** The place the readout mostly shows in. */
function shownPlace(weights: { ahead: number; behind: number; below: number }) {
  return (["ahead", "behind", "below"] as const).reduce((best, place) => (weights[place] > weights[best] ? place : best));
}

describe("rocket cinematic camera math", () => {
  it("normalizes and clamps progress from the available scrub range", () => {
    expect(computeRocketProgress(80, 140, 900)).toBe(0);
    expect(computeRocketProgress(590, 140, 900)).toBeCloseTo(0.5, 5);
    expect(computeRocketProgress(1200, 140, 900)).toBe(1);
  });
});

describe("the course", () => {
  it("passes the three fixes and periapsis at their hours", () => {
    for (const fix of SPACE_FIXES) {
      const ship = shipAt(fix.hours);
      expect(ship.x).toBeCloseTo(fix.x, 1);
      expect(ship.y).toBeCloseTo(fix.y, 1);
    }
    const peri = shipAt(SPACE_PERIAPSIS.hours);
    expect(peri.x).toBeCloseTo(SPACE_PERIAPSIS.x, 0);
    expect(peri.y).toBeCloseTo(SPACE_PERIAPSIS.y, 0);
    expect(radiiFromPlanet(peri)).toBeCloseTo(SPACE_PERIAPSIS.radius, 2);
    // The fixes come in their order, before periapsis.
    expect(SPACE_FIXES.map((fix) => fix.n)).toEqual([1, 2, 3]);
    expect(SPACE_FIXES[0].hours).toBeGreaterThan(0);
    expect(SPACE_FIXES[2].hours).toBeLessThan(SPACE_PERIAPSIS.hours);
  });

  it("moves the ship forward and turns it smoothly, from T+00:00 at 6.5 radii to periapsis", () => {
    const rows = SPACE_COURSE_TABLE.length / SPACE_COURSE_STRIDE;
    expect(Number.isInteger(rows)).toBe(true);
    for (let row = 1; row < rows; row += 1) {
      // Hours and x grow along the table.
      expect(SPACE_COURSE_TABLE[row * SPACE_COURSE_STRIDE + 2]).toBeGreaterThan(SPACE_COURSE_TABLE[(row - 1) * SPACE_COURSE_STRIDE + 2]!);
      expect(SPACE_COURSE_TABLE[row * SPACE_COURSE_STRIDE]).toBeGreaterThan(SPACE_COURSE_TABLE[(row - 1) * SPACE_COURSE_STRIDE]!);
    }

    let previous = shipAt(SPACE_CLOCK.first);
    for (let hours = SPACE_CLOCK.first + 0.01; hours <= SPACE_CLOCK.last; hours += 0.01) {
      const ship = shipAt(hours);
      expect(ship.x).toBeGreaterThan(previous.x);
      expect(Math.abs(ship.angle - previous.angle)).toBeLessThan(1);
      expect(Math.hypot(ship.x - previous.x, ship.y - previous.y)).toBeLessThan(2);
      previous = ship;
    }

    const start = shipAt(0);
    expect(start.x).toBeCloseTo(118, 0);
    expect(start.y).toBeCloseTo(628.4, 0);
    expect(start.angle).toBeCloseTo(1.3, 0);
    expect(radiiFromPlanet(start)).toBeCloseTo(6.46, 1);
    // Climbing to periapsis: the nose points up and to the right.
    expect(shipAt(SPACE_PERIAPSIS.hours).angle).toBeLessThan(-30);
  });

  it("keeps the ship on the plotted course outside it", () => {
    expect(shipAt(-100)).toEqual({ ...shipAt(SPACE_CLOCK.first), hours: SPACE_CLOCK.first });
    expect(shipAt(100)).toEqual({ ...shipAt(SPACE_CLOCK.last), hours: SPACE_CLOCK.last });
  });
});

describe("the ship's readout and what lights up", () => {
  it("reads the flight's clock and the distance from the planet, in each locale", () => {
    expect(formatFlightClock(0)).toBe("T+00:00");
    expect(formatFlightClock(1.5)).toBe("T+01:30");
    expect(formatFlightClock(SPACE_PERIAPSIS.hours)).toBe("T+08:10");
    expect(formatFlightClock(-0.2)).toBe("T+00:00");
    expect(formatShipReadout(0, "en")).toBe("T+00:00 \u00b7 6.5\u00a0R");
    expect(formatShipReadout(0, "fr")).toBe("T+00:00 \u00b7 6,5\u00a0R");
    expect(formatShipReadout(SPACE_PERIAPSIS.hours, "en")).toBe("T+08:10 \u00b7 1.6\u00a0R");
    expect(formatShipReadout(SPACE_PERIAPSIS.hours, "fr")).toBe("T+08:10 \u00b7 1,6\u00a0R");
  });

  it("lights the flown line piece by piece, from T+00:00 to periapsis, with no gap", () => {
    expect(SPACE_FLOWN_PIECES.length).toBeGreaterThan(50);
    expect(SPACE_FLOWN_PIECES[0]?.from).toBe(0);
    expect(SPACE_FLOWN_PIECES.at(-1)?.to).toBe(SPACE_PERIAPSIS.hours);
    SPACE_FLOWN_PIECES.forEach((piece, index) => {
      expect(piece.to).toBeGreaterThan(piece.from);
      expect(piece.d).toMatch(/^M-?\d/);
      if (index > 0) {
        expect(piece.from).toBe(SPACE_FLOWN_PIECES[index - 1]?.to);
      }
      expect(pieceOpacity(piece, piece.from)).toBe(0);
      expect(pieceOpacity(piece, (piece.from + piece.to) / 2)).toBeCloseTo(0.5, 5);
      expect(pieceOpacity(piece, piece.to)).toBe(1);
    });
    // At periapsis the whole line is flown; before the start, none of it.
    expect(SPACE_FLOWN_PIECES.every((piece) => pieceOpacity(piece, SPACE_PERIAPSIS.hours) === 1)).toBe(true);
    expect(SPACE_FLOWN_PIECES.every((piece) => pieceOpacity(piece, 0) === 0)).toBe(true);
  });

  it("fills each fix as the ship reaches it, and periapsis on arrival", () => {
    expect(fixesLit(0)).toEqual([0, 0, 0]);
    expect(fixesLit(SPACE_FIXES[0].hours)).toEqual([1, 0, 0]);
    expect(fixesLit(SPACE_FIXES[1].hours)).toEqual([1, 1, 0]);
    expect(fixesLit(SPACE_FIXES[2].hours)).toEqual([1, 1, 1]);
    const filling = fixesLit(SPACE_FIXES[1].hours - 0.1)[1]!;
    expect(filling).toBeGreaterThan(0);
    expect(filling).toBeLessThan(1);
    expect(arrivalAt(SPACE_PERIAPSIS.hours - 0.35)).toBe(0);
    expect(arrivalAt(SPACE_PERIAPSIS.hours)).toBe(1);
    expect(arrivalAt(SPACE_FIXES[2].hours)).toBe(0);
    // Where the ship comes to rest short of the mark, the mark fills by then.
    const end = SPACE_PERIAPSIS.hours - 0.25;
    expect(arrivalAt(end, end)).toBe(1);
    expect(arrivalAt(end - 0.35, end)).toBe(0);
  });

  it("shows the readout through the flight, then hands it over to the periapsis mark as the ship arrives", () => {
    expect(readoutShown(arrivalAt(0))).toBe(1);
    expect(readoutShown(arrivalAt(SPACE_FIXES[2].hours))).toBe(1);
    expect(readoutShown(arrivalAt(SPACE_PERIAPSIS.hours - 0.35))).toBe(1);
    expect(readoutShown(arrivalAt(SPACE_PERIAPSIS.hours - 0.175))).toBeCloseTo(0.5, 5);
    expect(readoutShown(arrivalAt(SPACE_PERIAPSIS.hours))).toBe(0);
    // It fades as the periapsis dot fills, never coming back on the way.
    let previous = 1;
    for (let step = 0; step <= 100; step += 1) {
      const hours = SPACE_PERIAPSIS.hours - 0.35 + (0.35 * step) / 100;
      const shown = readoutShown(arrivalAt(hours));
      expect(shown).toBeLessThanOrEqual(previous);
      expect(shown + arrivalAt(hours)).toBeCloseTo(1, 12);
      previous = shown;
    }
    expect(readoutShown(-1)).toBe(1);
    expect(readoutShown(2)).toBe(0);
  });

  it("hangs the readout where scene-space.css draws it, and slides it along its rule to stay inside", () => {
    const ship = { x: 400, y: 300 };
    expect(readoutBox("ahead", ship, READOUT)).toEqual({
      x0: ship.x + READOUT_REACH,
      y0: ship.y - READOUT_RISE - READOUT.height,
      x1: ship.x + READOUT_REACH + READOUT.width,
      y1: ship.y - READOUT_RISE,
    });
    expect(readoutBox("behind", ship, READOUT).x1).toBe(ship.x - READOUT_REACH);
    expect(readoutBox("below", ship, READOUT).y0).toBe(ship.y + READOUT_RISE);

    const size = { width: 600, height: 500 };
    // Room to spare: no slide.
    expect(readoutSlide("ahead", ship, size, READOUT)).toBe(0);
    expect(readoutSlide("behind", ship, size, READOUT)).toBe(0);
    // Near the right edge the readout slides back toward the ship, just enough.
    const nearRight = { x: 520, y: 300 };
    const slide = readoutSlide("ahead", nearRight, size, READOUT);
    expect(slide).toBeLessThan(0);
    expect(readoutBox("ahead", nearRight, READOUT, slide).x1).toBeCloseTo(size.width - 8, 6);
    // Never so far that the leader would miss its rule.
    const atEdge = { x: 598, y: 300 };
    expect(readoutSlide("ahead", atEdge, size, READOUT)).toBe(-(READOUT.width - 16));
    // Behind, near the left edge, it slides forward.
    const nearLeft = { x: 100, y: 300 };
    const forward = readoutSlide("behind", nearLeft, size, READOUT);
    expect(forward).toBeGreaterThan(0);
    expect(readoutBox("behind", nearLeft, READOUT, forward).x0).toBeCloseTo(8, 6);
  });

  it("measures the room each place leaves, and cross-fades the places so they add up to one", () => {
    const size = { width: 600, height: 500 };
    expect(readoutRoom("ahead", { x: 200, y: 300 }, size, READOUT)).toBeGreaterThan(0);
    expect(readoutRoom("behind", { x: 100, y: 300 }, size, READOUT)).toBeLessThan(0);
    expect(readoutRoom("ahead", { x: 200, y: 40 }, size, READOUT)).toBeLessThan(0);
    expect(readoutRoom("below", { x: 200, y: 460 }, size, READOUT)).toBeLessThan(0);

    for (const side of [0, 0.3, 0.5, 1]) {
      for (const ship of [
        { x: 20, y: 20 },
        { x: 300, y: 250 },
        { x: 580, y: 480 },
        { x: 120, y: 400 },
      ]) {
        const weights = readoutPlacement(side, ship, size, READOUT);
        expect(weights.ahead + weights.behind + weights.below).toBeCloseTo(1, 9);
        for (const value of Object.values(weights)) {
          expect(value).toBeGreaterThanOrEqual(0);
          expect(value).toBeLessThanOrEqual(1);
        }
      }
    }
    // Early in the flight the readout leads the ship (the comp's label), late it trails it.
    expect(readoutPlacement(0, { x: 300, y: 250 }, size, READOUT).ahead).toBe(1);
    expect(readoutPlacement(1, { x: 300, y: 250 }, size, READOUT).behind).toBe(1);
    // Without room ahead it hangs behind; without room above, below.
    expect(readoutPlacement(0, { x: 590, y: 250 }, size, READOUT).behind).toBe(1);
    expect(readoutPlacement(0, { x: 300, y: 30 }, size, READOUT).below).toBe(1);
  });
});

describe("the wide plate at rest", () => {
  it.each(WIDE)("composes $name: the course, its marks, the ship and its readout in the window, clear of the legend and the title block", (plate) => {
    const rest = restOf(plate);
    const { size } = plate;
    const frame = rest.frame;

    expect(frame).toEqual(clampFrame(frame, size));
    // The ship starts before the first fix, so the flight passes all three.
    expect(rest.startHours).toBeGreaterThanOrEqual(0);
    expect(rest.startHours).toBeLessThanOrEqual(SPACE_FIXES[0].hours - 0.4);
    // The sheet is never shown smaller than the drawing with its bleed.
    expect(frameScale(frame, size)).toBeGreaterThanOrEqual(Math.max(size.width / CHART_EXTENT.width, size.height / CHART_EXTENT.height) - 1e-9);

    const kept: ChartBox[] = [
      [...SPACE_PLANET.box] as unknown as ChartBox,
      [SPACE_PERIAPSIS.x - 6, SPACE_PERIAPSIS.y - 6, SPACE_PERIAPSIS.x + PERIAPSIS_LABEL.dx + PERIAPSIS_LABEL.width, SPACE_PERIAPSIS.y + PERIAPSIS_LABEL.dy + 4],
      ...SPACE_FIXES.flatMap((fix): ChartBox[] => [
        [fix.x - 11, fix.y - 11, fix.x + 11, fix.y + 11],
        [fix.x - FIX_LABEL.halfWidth, fix.y + FIX_LABEL.dy - 10, fix.x + FIX_LABEL.halfWidth, fix.y + FIX_LABEL.dy + 4],
      ]),
    ];
    for (const box of kept) {
      const shown = chartToWindow(box, frame, size);
      expect(inside(shown, size, 11.9)).toBe(true);
      expect(overlaps(shown, plate.legend)).toBe(false);
    }
    // The title block stays clear where it can; where it cannot, only the
    // planet's rings pass under it, never the course, its marks or the ship.
    const [planet, ...marks] = kept.map((box) => chartToWindow(box, frame, size));
    expect(overlaps(planet!, plate.title)).toBe(!plate.titleClear);
    for (const mark of marks) {
      expect(overlaps(mark, plate.title)).toBe(false);
    }
    for (let hours = rest.startHours; hours <= SPACE_PERIAPSIS.hours; hours += 0.05) {
      const point = projectToWindow(shipAt(hours), frame, size);
      expect(overlaps({ x0: point.x, y0: point.y, x1: point.x, y1: point.y }, plate.title)).toBe(false);
      expect(overlaps({ x0: point.x, y0: point.y, x1: point.x, y1: point.y }, plate.legend)).toBe(false);
    }

    const ship = projectToWindow(shipAt(rest.startHours), frame, size);
    const chip = readoutBox("ahead", ship, READOUT);
    expect(inside(chip, size, 8)).toBe(true);
    expect(overlaps(chip, plate.legend)).toBe(false);
    expect(overlaps(chip, plate.title)).toBe(false);
    expect(overlaps({ x0: ship.x - 30, y0: ship.y - 24, x1: ship.x + 30, y1: ship.y + 24 }, plate.title)).toBe(false);
  });

  it("starts the ship at T+00:00 where the window has room for the whole course, as the comp", () => {
    for (const plate of WIDE.slice(1)) {
      expect(restOf(plate).startHours).toBe(0);
    }
  });

  it("keeps the readout off the lettering where it can, and lets the lettering give way where it cannot", () => {
    for (const plate of WIDE) {
      const plain = restOf(plate);
      const ship = shipAt(plain.startHours);
      const scale = frameScale(plain.frame, plate.size);
      // A star's name right where the readout hangs on the plain plan.
      const name: ChartBox = [
        ship.x + (READOUT_REACH + 20) / scale,
        ship.y - (READOUT_RISE + 14) / scale,
        ship.x + (READOUT_REACH + 70) / scale,
        ship.y - (READOUT_RISE + 4) / scale,
      ];
      const planned = restOf(plate, [name]);
      const chip = readoutBox("ahead", projectToWindow(shipAt(planned.startHours), planned.frame, plate.size), READOUT);
      expect(overlaps(chip, chartToWindow(name, planned.frame, plate.size))).toBe(false);
      expect(planned.startHours).toBeLessThanOrEqual(SPACE_FIXES[0].hours - 0.4);

      // Lettering everywhere: the plan is the one without it.
      const everywhere: ChartBox = [CHART_EXTENT.x, CHART_EXTENT.y, CHART_EXTENT.x + CHART_EXTENT.width, CHART_EXTENT.y + CHART_EXTENT.height];
      expect(restOf(plate, [everywhere])).toEqual(plain);
    }
  });

  it("lets the title block give way, then the legend, when nothing else fits", () => {
    const size = { width: 934, height: 638 };
    const all = { x0: 0, y0: 0, x1: size.width, y1: size.height };
    expect(planRest(size, { covers: [all, all], readout: READOUT })).toEqual(planRest(size, { readout: READOUT }));
    expect(planRest(size, { covers: [WIDE[0]!.legend, all], readout: READOUT })).toEqual(
      planRest(size, { covers: [WIDE[0]!.legend], readout: READOUT }),
    );
  });

  it("plans a plate at rest in one bounded search, once per plate", () => {
    // The search tries each frame (a scale, a start on the course, a position
    // across and down) at most once for each set of covers: 25 scales, 9
    // starts, 14 x 26 positions (the grid and the preferred one).
    const framesPerCoverSet = 25 * 9 * 14 * 26;
    for (const plate of WIDE) {
      resetRestPlanning();
      const plan = restOf(plate);
      // The brief's plates all find their frame with both covers in place.
      expect(restPlanning.candidates).toBeGreaterThan(0);
      expect(restPlanning.candidates).toBeLessThanOrEqual(framesPerCoverSet);
      // Measured again (a resize to the same size, the chart arriving with
      // the same lettering, a theme change): the same plan, no search.
      const tried = restPlanning.candidates;
      expect(restOf(plate)).toEqual(plan);
      expect(restPlanning.candidates).toBe(tried);

      // Nothing fits until both covers give way: two sets of covers are
      // searched in full (both, then the legend alone), each frame once,
      // although the lettering is let go in between; with none, the first
      // frame tried fits.
      resetRestPlanning();
      const all = { x0: 0, y0: 0, x1: plate.size.width, y1: plate.size.height };
      const blocked = planRest(plate.size, { covers: [all, all], readout: READOUT });
      expect(restPlanning.candidates).toBeLessThanOrEqual(2 * framesPerCoverSet + 1);
      expect(blocked).toEqual(planRest(plate.size, { readout: READOUT }));
    }
  });

  it.each(WIDE)("$name: hides the names the title block cuts at rest, not those under it or clear of it", (plate) => {
    const { size, title } = plate;
    const frame = clampFrame(restOf(plate).frame, size);
    const scale = frameScale(frame, size);
    // A name of 60 x 12 px at a window point, as a box in chart units.
    const nameAt = (x: number, y: number): ChartBox => {
      const left = frame.x + (x - size.width / 2) / scale;
      const top = frame.y + (y - size.height / 2) / scale;
      return [left, top, left + 60 / scale, top + 12 / scale];
    };
    const names = [
      nameAt(title.x0 + 40, title.y0 + 40), // under the block
      nameAt(title.x1 - 20, (title.y0 + title.y1) / 2), // across its right edge
      nameAt(title.x0 + 40, title.y1 - 6), // across its bottom edge
      nameAt(title.x1 + 10, title.y1 + 10), // clear of it
    ];
    expect(namesCutAtRest(names, title, frame, size)).toEqual([false, true, true, false]);
    expect(namesCutAtRest([], title, frame, size)).toEqual([]);
  });

});

describe("the wide flight", () => {
  it.each(WIDE)("$name: closes in on the ship, follows it to periapsis and pulls back to the plate at rest", (plate) => {
    const { size } = plate;
    const rest = restOf(plate);
    const options = { compact: false, reducedMotion: false, rest };
    const layer = layerScale(size, false, rest);

    const start = computeSpaceJourney(0, size, options);
    expect(start.frame.x).toBeCloseTo(rest.frame.x, 6);
    expect(start.frame.y).toBeCloseTo(rest.frame.y, 6);
    expect(start.frame.span).toBeCloseTo(rest.frame.span, 6);
    expect(start.ship.hours).toBe(rest.startHours);
    expect(start.cue).toBe(1);
    expect(start.fixes).toEqual([0, 0, 0]);
    expect(shownPlace(readoutPlacement(start.readoutSide, projectToWindow(start.ship, start.frame, size), size, READOUT))).toBe("ahead");
    expect(readoutShown(start.arrival)).toBe(1);

    const end = computeSpaceJourney(1, size, options);
    expect(end.frame.x).toBeCloseTo(rest.frame.x, 6);
    expect(end.frame.y).toBeCloseTo(rest.frame.y, 6);
    expect(end.frame.span).toBeCloseTo(rest.frame.span, 6);
    // At the mark, a few flight minutes short of it: the mark stays in sight.
    expect(end.ship.hours).toBe(flightEnd(size, false, rest));
    expect(end.ship.hours).toBeLessThan(SPACE_PERIAPSIS.hours);
    expect(end.ship.hours).toBeGreaterThan(SPACE_PERIAPSIS.hours - 0.5);
    expect(roomToPeriapsisMark(end, size)).toBeGreaterThanOrEqual(3);
    expect(end.fixes).toEqual([1, 1, 1]);
    expect(end.arrival).toBe(1);
    expect(end.cue).toBe(0);
    // Back at rest, the periapsis mark stands clear: the readout has handed over.
    expect(readoutShown(end.arrival)).toBe(0);

    // Following: the closest view, the ship where the camera holds it.
    const middle = computeSpaceJourney(0.5, size, options);
    expect(middle.frame.span).toBeCloseTo(rest.frame.span / FOLLOW_ZOOM, 6);
    const held = projectToWindow(middle.ship, middle.frame, size);
    expect(held.x).toBeCloseTo(size.width * 0.42, 0);
    // Lower only where the frame meets the bottom of the drawing (the course
    // runs low on the sheet): the camera never shows past the bleed.
    const bottom = middle.frame.y + (middle.frame.span * size.height) / size.width / 2;
    if (Math.abs(held.y - size.height * 0.52) > 0.5) {
      expect(held.y).toBeGreaterThan(size.height * 0.52);
      expect(bottom).toBeCloseTo(CHART_EXTENT.y + CHART_EXTENT.height, 6);
    }

    let previous = start;
    let previousShip = projectToWindow(start.ship, start.frame, size);
    for (const p of progressSteps(1000)) {
      const state = computeSpaceJourney(p, size, options);
      const ship = projectToWindow(state.ship, state.frame, size);
      // The ship only moves forward, never leaves the window, and never jumps.
      expect(state.ship.hours).toBeGreaterThanOrEqual(previous.ship.hours);
      expect(ship.x).toBeGreaterThanOrEqual(30);
      expect(ship.x).toBeLessThanOrEqual(size.width - 30);
      expect(ship.y).toBeGreaterThanOrEqual(24);
      expect(ship.y).toBeLessThanOrEqual(size.height - 24);
      expect(Math.hypot(ship.x - previousShip.x, ship.y - previousShip.y)).toBeLessThan(12);
      // The camera layer is laid out at its closest zoom and only ever scaled down.
      expect(cameraTransform(state.frame, size, layer).scale).toBeLessThanOrEqual(1 + 1e-9);
      expect(state.frame).toEqual(clampFrame(state.frame, size));
      // The readout: its places add up to one, and the one it shows in lies in the window.
      const weights = readoutPlacement(state.readoutSide, ship, size, READOUT);
      expect(weights.ahead + weights.behind + weights.below).toBeCloseTo(1, 9);
      const place = shownPlace(weights);
      expect(inside(readoutBox(place, ship, READOUT, readoutSlide(place, ship, size, READOUT)), size, 0)).toBe(true);
      previous = state;
      previousShip = ship;
    }
  });

  it("moves the readout behind the ship before the last fix's ring comes under it", () => {
    const plate = WIDE[2]!;
    const rest = restOf(plate);
    const options = { compact: false, reducedMotion: false, rest };
    for (const p of progressSteps(200)) {
      const state = computeSpaceJourney(p, plate.size, options);
      if (state.ship.hours <= SPACE_FIXES[2].hours - 1.3) {
        expect(state.readoutSide).toBe(0);
      }
      if (state.ship.hours >= SPACE_FIXES[2].hours - 1.0) {
        expect(state.readoutSide).toBe(1);
      }
    }
  });

  it.each(WIDE)("$name: keeps the planet's near limb in sight while following the ship, never a corner of rings", (plate) => {
    const { size } = plate;
    const options = { compact: false, reducedMotion: false, rest: restOf(plate) };
    const { x, y, r } = SPACE_PLANET;
    for (const p of progressSteps(100).filter((step) => step >= 0.2 && step <= 0.8)) {
      const state = computeSpaceJourney(p, size, options);
      const globe = chartToWindow([x - r, y - r, x + r, y + r], state.frame, size);
      const across = Math.min(globe.x1, size.width) - Math.max(globe.x0, 0);
      const down = Math.min(globe.y1, size.height) - Math.max(globe.y0, 0);
      // At least 40% of the globe's width (its limb and the rings' near tip)
      // and a band of its lower part; the audit saw 0 from p 0.2 to 0.3.
      expect(across).toBeGreaterThanOrEqual(0.4 * (globe.x1 - globe.x0));
      expect(down).toBeGreaterThanOrEqual(40);
    }
  });

  it("lets the cue go as the flight starts", () => {
    const plate = WIDE[2]!;
    const options = { compact: false, reducedMotion: false, rest: restOf(plate) };
    expect(computeSpaceJourney(0.02, plate.size, options).cue).toBeGreaterThan(0);
    expect(computeSpaceJourney(0.02, plate.size, options).cue).toBeLessThan(1);
    expect(computeSpaceJourney(0.04, plate.size, options).cue).toBe(0);
  });

  it("treats a progress out of range as its nearest end", () => {
    const plate = WIDE[2]!;
    const options = { compact: false, reducedMotion: false, rest: restOf(plate) };
    expect(computeSpaceJourney(-1, plate.size, options)).toEqual(computeSpaceJourney(0, plate.size, options));
    expect(computeSpaceJourney(Number.NaN, plate.size, options)).toEqual(computeSpaceJourney(0, plate.size, options));
    expect(computeSpaceJourney(3, plate.size, options)).toEqual(computeSpaceJourney(1, plate.size, options));
  });
});

describe("the compact flight", () => {
  it.each(COMPACT)("$name: the planet close, the ship crossing the last fix to periapsis", ({ size }) => {
    const rest = planRest(size);
    const options = { compact: true, reducedMotion: false, rest };
    const scale = compactScale(size);
    expect(scale).toBeLessThanOrEqual(1.25);
    // No zoom on a compact plate: the layer is laid out at the plate's scale.
    expect(layerScale(size, true, rest)).toBe(scale);

    const start = computeSpaceJourney(0, size, options);
    expect(start.ship.hours).toBeCloseTo(COMPACT_START, 9);
    expect(start.fixes[2]).toBe(0);
    expect(start.cue).toBe(1);
    // The planet in the middle at the start, as the comp's phone plate; on a
    // narrow phone the frame moves right just enough to show periapsis too.
    const planetX = projectToWindow(SPACE_PLANET, start.frame, size).x;
    expect(planetX).toBeGreaterThanOrEqual(size.width / 2 - 0.5);
    expect(planetX).toBeLessThan((size.width * 2) / 3);
    expect(projectToWindow(SPACE_PERIAPSIS, start.frame, size).x).toBeLessThanOrEqual(size.width - 24);

    const end = computeSpaceJourney(1, size, options);
    expect(end.ship.hours).toBe(flightEnd(size, true, rest));
    expect(end.ship.hours).toBeLessThan(SPACE_PERIAPSIS.hours);
    expect(end.ship.hours).toBeGreaterThan(SPACE_PERIAPSIS.hours - 0.5);
    expect(roomToPeriapsisMark(end, size)).toBeGreaterThanOrEqual(3);
    expect(end.arrival).toBe(1);
    expect(end.fixes).toEqual([1, 1, 1]);
    const periapsis = projectToWindow(SPACE_PERIAPSIS, end.frame, size);
    expect(periapsis.x).toBeLessThanOrEqual(size.width - 24);

    let previous = start.ship.hours;
    for (const p of progressSteps(500)) {
      const state = computeSpaceJourney(p, size, options);
      expect(state.frame.span).toBeCloseTo(size.width / scale, 9);
      expect(cameraTransform(state.frame, size, scale).scale).toBeCloseTo(1, 9);
      expect(state.ship.hours).toBeGreaterThanOrEqual(previous);
      const ship = projectToWindow(state.ship, state.frame, size);
      expect(ship.x).toBeGreaterThanOrEqual(30);
      expect(ship.x).toBeLessThanOrEqual(size.width - 24);
      expect(ship.y).toBeGreaterThanOrEqual(24);
      expect(ship.y).toBeLessThanOrEqual(size.height - 16);
      previous = state.ship.hours;
    }
  });

  it("keeps the planet whole and the last fix's readout in a window tall enough for them", () => {
    for (const { size } of COMPACT.filter(({ name }) => name !== "844 x 390")) {
      const frame = compactFrame(COMPACT_START, size);
      const planet = chartToWindow([...SPACE_PLANET.box] as unknown as ChartBox, frame, size);
      expect(planet.y0).toBeGreaterThanOrEqual(0);
      const label = projectToWindow({ x: SPACE_FIXES[2].x, y: SPACE_FIXES[2].y + FIX_LABEL.dy }, frame, size);
      expect(label.y).toBeLessThanOrEqual(size.height - 4);
    }
  });
});

describe("reduced motion: the poster", () => {
  it.each([
    ...WIDE.map((plate) => ({ name: plate.name, size: plate.size, compact: false, rest: restOf(plate) })),
    ...COMPACT.map(({ name, size }) => ({ name, size, compact: true, rest: planRest(size) })),
  ])("$name: a still with the course flown, the fixes lit and the ship at the periapsis mark", ({ size, compact, rest }) => {
    const options = { compact, reducedMotion: true, rest };
    const poster = computeSpaceJourney(0, size, options);
    const end = flightEnd(size, compact, rest);

    expect(poster.progress).toBe(0);
    expect(poster.cue).toBe(0);
    // Where the flight ends: at the mark, its ring and dot clear of the ship.
    expect(poster.ship.hours).toBe(end);
    expect(computeSpaceJourney(1, size, { ...options, reducedMotion: false }).ship.hours).toBe(end);
    expect(roomToPeriapsisMark(poster, size)).toBeGreaterThanOrEqual(3);
    expect(SPACE_PERIAPSIS.hours - end).toBeLessThan(0.5);
    expect(poster.fixes).toEqual([1, 1, 1]);
    expect(poster.arrival).toBe(1);
    // The periapsis mark, not the readout, labels the arrival.
    expect(readoutShown(poster.arrival)).toBe(0);
    expect(poster.frame).toEqual(compact ? compactFrame(end, size) : clampFrame(rest.frame, size));
    // Whatever the scroll, the same still.
    expect(computeSpaceJourney(0.5, size, options)).toEqual(poster);
    expect(computeSpaceJourney(1, size, options)).toEqual(poster);
    // The arrival is in view.
    const ship = projectToWindow(poster.ship, poster.frame, size);
    expect(ship.x).toBeGreaterThan(0);
    expect(ship.x).toBeLessThan(size.width);
    expect(ship.y).toBeGreaterThan(0);
    expect(ship.y).toBeLessThan(size.height);
  });
});
