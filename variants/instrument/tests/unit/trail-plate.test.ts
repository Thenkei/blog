import { describe, expect, it } from "vitest";
import {
  TRAIL_PROFILE,
  TRAIL_ROUTE,
  TRAIL_ROUTE_VERTICES,
} from "../../src/shared/components/parallax/mountainRoute";
import {
  PLATE_EXTENT,
  TOPLINES,
} from "../../src/shared/components/parallax/mountainSceneGeometry";
import {
  COMPACT_SUBJECT,
  COPY_CLEARANCE,
  PLATE_HEIGHT,
  PLATE_WIDTH,
  altitudeAt,
  computePlateFraming,
  computeTrailEntry,
  placeLabels,
  routePointAt,
  segmentHitsRect,
  segmentRectDistance,
  segmentReveal,
  toBox,
  viewBoxOf,
  type PlateFraming,
  type Rect,
} from "../../src/shared/components/parallax/trailPlate";

function frame(width: number, height: number, copy: Rect[] = []): PlateFraming {
  return computePlateFraming({
    width,
    height,
    copy,
    toplines: TOPLINES,
    extentLeft: PLATE_EXTENT.left,
  });
}

/** Does any of the plate's topmost lines cross this box rect? */
function toplinesCross(framing: PlateFraming, rect: Rect): boolean {
  return TOPLINES.some((line) => {
    for (let index = 0; index + 3 < line.length; index += 2) {
      const [x0, y0] = toBox(framing, line[index] ?? 0, line[index + 1] ?? 0);
      const [x1, y1] = toBox(framing, line[index + 2] ?? 0, line[index + 3] ?? 0);
      if (segmentHitsRect(x0, y0, x1, y1, rect)) {
        return true;
      }
    }
    return false;
  });
}

/** The drawing covers the whole box: no edge of the page shows. */
function expectCovered(framing: PlateFraming) {
  const [left] = toBox(framing, PLATE_EXTENT.left, 0);
  const [right, bottom] = toBox(framing, PLATE_WIDTH, PLATE_HEIGHT);
  expect(left).toBeLessThanOrEqual(0);
  expect(right).toBeGreaterThanOrEqual(framing.width - 1e-6);
  expect(bottom).toBeGreaterThanOrEqual(framing.height - 1e-6);
}

describe("Trail plate framing", () => {
  it("shows the comp's plate as drawn when the box is the comp's", () => {
    const framing = frame(PLATE_WIDTH, PLATE_HEIGHT);

    expect(framing).toMatchObject({ mode: "wide", scale: 1, offsetX: 0, offsetY: 0 });
    expect(viewBoxOf(framing)).toBe("0 0 1440 726");
  });

  it("anchors wide boxes bottom-right and never uncovers an edge", () => {
    for (const [width, height] of [
      [1920, 906],
      [1440, 726],
      [1280, 546],
      [1024, 594],
      [2560, 1200],
      [844, 450],
    ] as const) {
      const framing = frame(width, height);

      expect(framing.mode).toBe("wide");
      expect(framing.offsetX + PLATE_WIDTH * framing.scale).toBeCloseTo(width, 6);
      expect(framing.offsetY + PLATE_HEIGHT * framing.scale).toBeCloseTo(height, 6);
      expectCovered(framing);
    }
  });

  it("shrinks a wide plate until its ridges clear the hero copy", () => {
    // The title and the sentence of a 1440 x 900 window, as measured.
    const copy: Rect[] = [
      { left: 75, top: 44, right: 952, bottom: 196 },
      { left: 408, top: 218, right: 793, bottom: 256 },
    ];
    const fit = frame(1440, 726);
    expect(fit.mode).toBe("wide");
    // Lower the copy until the fitted plate's skyline would run through it.
    const low: Rect[] = copy.map((rect) => ({ ...rect, top: rect.top + 140, bottom: rect.bottom + 140 }));
    const expanded = low.map((rect) => ({
      left: rect.left - COPY_CLEARANCE,
      top: rect.top - COPY_CLEARANCE,
      right: rect.right + COPY_CLEARANCE,
      bottom: rect.bottom + COPY_CLEARANCE,
    }));
    expect(expanded.some((rect) => toplinesCross(fit, rect))).toBe(true);

    const shrunk = frame(1440, 726, low);
    expect(shrunk.scale).toBeLessThan(fit.scale);
    expect(expanded.some((rect) => toplinesCross(shrunk, rect))).toBe(false);
    expectCovered(shrunk);
  });

  it("does not shrink a wide plate past its floor, even if the copy is in the way", () => {
    const everywhere: Rect[] = [{ left: 0, top: 0, right: 1440, bottom: 700 }];
    const framing = frame(1440, 726, everywhere);

    expect(framing.mode).toBe("wide");
    expect(framing.scale).toBeGreaterThanOrEqual(0.6 - 1e-9);
    expectCovered(framing);
  });

  it("frames portrait boxes on the climb, under the copy, down to the ground", () => {
    for (const [width, height, copyBottom] of [
      [390, 647, 200],
      [360, 443, 190],
      [768, 850, 200],
    ] as const) {
      const copy: Rect[] = [{ left: 20, top: 20, right: width - 20, bottom: copyBottom }];
      const framing = frame(width, height, copy);

      expect(framing.mode).toBe("compact");
      // The pass and the climb to it are in the picture...
      const [subjectLeft, subjectTop] = toBox(framing, COMPACT_SUBJECT.left, COMPACT_SUBJECT.top);
      const [passX, passY] = toBox(framing, TRAIL_ROUTE.pass.x, TRAIL_ROUTE.pass.y);
      expect(subjectLeft).toBeGreaterThanOrEqual(-1e-6);
      expect(passX).toBeGreaterThan(0);
      expect(passX).toBeLessThan(width);
      expect(passY).toBeGreaterThan(copyBottom);
      expect(passY).toBeLessThan(height);
      // ...the peaks start under the copy, and the ground reaches the bottom.
      expect(subjectTop).toBeGreaterThanOrEqual(Math.min(copyBottom + COPY_CLEARANCE, height * 0.6) - 1e-6);
      expectCovered(framing);
    }
  });

  it("switches from wide to compact at the documented aspect ratio", () => {
    expect(frame(1150, 1000).mode).toBe("wide");
    expect(frame(1149, 1000).mode).toBe("compact");
  });
});

describe("the runner's first position", () => {
  const visible = (left: number): Rect => ({ left, top: -1000, right: 10000, bottom: 1000 });
  const samples = [
    { x: 60, y: 500, length: 0 },
    { x: 400, y: 480, length: 350 },
    { x: 900, y: 460, length: 860 },
    // A switchback: the trail comes back left before climbing again.
    { x: 700, y: 440, length: 1080 },
    { x: 1300, y: 300, length: 1700 },
  ];

  it("starts at the trailhead when it is inside the frame", () => {
    expect(computeTrailEntry(samples, visible(0))).toBe(0);
    expect(computeTrailEntry(samples, visible(60))).toBe(0);
  });

  it("starts where the trail enters a narrower frame for good", () => {
    expect(computeTrailEntry(samples, visible(380))).toBe(350);
    // The switchback at x 700 stays in frame: the run starts at x 900.
    expect(computeTrailEntry(samples, visible(650))).toBe(860);
    // With the switchback out of frame, the run starts after it.
    expect(computeTrailEntry(samples, visible(800))).toBe(1700);
  });

  it("starts after the last time the trail leaves the frame", () => {
    const wandering = [
      { x: 60, y: 500, length: 0 },
      { x: 400, y: 480, length: 300 },
      { x: 200, y: 470, length: 500 },
      { x: 600, y: 450, length: 800 },
      { x: 900, y: 300, length: 1200 },
    ];
    expect(computeTrailEntry(wandering, visible(300))).toBe(800);
  });

  it("keeps the runner above the bottom of the frame and below its top", () => {
    const climbing = [
      { x: 100, y: 900, length: 0 },
      { x: 200, y: 700, length: 300 },
      { x: 300, y: 500, length: 600 },
      { x: 400, y: 100, length: 900 },
    ];
    expect(computeTrailEntry(climbing, { left: 0, top: 0, right: 500, bottom: 800 })).toBe(300);
    expect(computeTrailEntry(climbing, { left: 0, top: 0, right: 500, bottom: 600 })).toBe(600);
    // A route that ends above the frame never settles in it: the trailhead.
    expect(computeTrailEntry(climbing, { left: 0, top: 200, right: 500, bottom: 1000 })).toBe(0);
  });

  it("falls back to the trailhead when the trail never ends in the frame", () => {
    expect(computeTrailEntry(samples, visible(5000))).toBe(0);
    expect(computeTrailEntry([], visible(100))).toBe(0);
  });
});

describe("walking the route", () => {
  it("starts at the trailhead, ends at the pass and passes the checkpoints", () => {
    expect(routePointAt(TRAIL_ROUTE_VERTICES, 0)).toEqual({
      x: TRAIL_ROUTE.start.x,
      y: TRAIL_ROUTE.start.y,
    });
    expect(routePointAt(TRAIL_ROUTE_VERTICES, TRAIL_ROUTE.totalKm)).toEqual({
      x: TRAIL_ROUTE.pass.x,
      y: TRAIL_ROUTE.pass.y,
    });
    for (const checkpoint of TRAIL_ROUTE.checkpoints) {
      const point = routePointAt(TRAIL_ROUTE_VERTICES, checkpoint.km);
      // Within a pixel or two of the mark (the route is simplified to vertices).
      expect(Math.hypot(point.x - checkpoint.x, point.y - checkpoint.y)).toBeLessThan(2.5);
    }
    // Out of range: clamped to the ends.
    expect(routePointAt(TRAIL_ROUTE_VERTICES, -1)).toEqual(routePointAt(TRAIL_ROUTE_VERTICES, 0));
    expect(routePointAt(TRAIL_ROUTE_VERTICES, 99)).toEqual(
      routePointAt(TRAIL_ROUTE_VERTICES, TRAIL_ROUTE.totalKm),
    );
  });

  it("moves the runner continuously: no jump between two adjacent frames", () => {
    let previous = routePointAt(TRAIL_ROUTE_VERTICES, 0);
    for (let step = 1; step <= 2000; step += 1) {
      const point = routePointAt(TRAIL_ROUTE_VERTICES, (TRAIL_ROUTE.totalKm * step) / 2000);
      expect(Math.hypot(point.x - previous.x, point.y - previous.y)).toBeLessThan(6);
      previous = point;
    }
  });

  it("lights the route behind the runner, segment by segment, in order", () => {
    const segments = TRAIL_ROUTE_VERTICES.length - 1;
    const km = TRAIL_ROUTE.checkpoints[0]?.km ?? 0;
    const reveal = Array.from({ length: segments }, (_, index) =>
      segmentReveal(TRAIL_ROUTE_VERTICES, index, km),
    );
    const partial = reveal.filter((value) => value > 0 && value < 1);

    expect(partial.length).toBeLessThanOrEqual(1);
    // Every lit segment comes before every unlit one.
    const firstDark = reveal.findIndex((value) => value < 1);
    expect(reveal.slice(firstDark + 1).every((value) => value === 0)).toBe(true);
    expect(reveal.slice(0, firstDark).every((value) => value === 1)).toBe(true);
    // Nothing lit at the start, everything at the pass.
    expect(TRAIL_ROUTE_VERTICES.slice(1).every((_, index) => segmentReveal(TRAIL_ROUTE_VERTICES, index, 0) === 0)).toBe(true);
    expect(
      TRAIL_ROUTE_VERTICES.slice(1).every(
        (_, index) => segmentReveal(TRAIL_ROUTE_VERTICES, index, TRAIL_ROUTE.totalKm) === 1,
      ),
    ).toBe(true);
  });

  it("reads the altitude off the profile, from the trailhead to the pass", () => {
    expect(altitudeAt(TRAIL_PROFILE, 0)).toBeCloseTo(TRAIL_ROUTE.start.altitude, 0);
    expect(altitudeAt(TRAIL_PROFILE, TRAIL_ROUTE.totalKm)).toBeCloseTo(TRAIL_ROUTE.pass.altitude, 0);
    for (const checkpoint of TRAIL_ROUTE.checkpoints) {
      expect(Math.abs(altitudeAt(TRAIL_PROFILE, checkpoint.km) - checkpoint.altitude)).toBeLessThan(5);
    }
    // The totals are whole metres; the profile keeps a decimal.
    const altitudes = TRAIL_PROFILE.map(([, altitude]) => altitude);
    expect(Math.abs(Math.min(...altitudes) - TRAIL_ROUTE.altitudeMin)).toBeLessThan(1);
    expect(Math.abs(Math.max(...altitudes) - TRAIL_ROUTE.altitudeMax)).toBeLessThan(1);
  });
});

describe("plate labels", () => {
  const box = { left: 0, top: 0, right: 1000, bottom: 600 };
  const area = { frame: box, bounds: { left: 8, top: 8, right: 992, bottom: 594 }, avoid: [], drift: 0 };
  const label = (id: string, x: number, y: number) => ({
    id,
    x,
    y,
    width: 100,
    ascent: 10,
    descent: 20,
    placements: [
      { dx: 10, dy: -20, align: "start" as const },
      { dx: -10, dy: -20, align: "end" as const },
      { dx: 10, dy: 30, align: "start" as const },
    ],
  });

  it("takes the first placement that fits", () => {
    const placed = placeLabels([label("a", 500, 300)], area).get("a");

    expect(placed).toMatchObject({ dx: 10, dy: -20, align: "start", x: 510, y: 280 });
    expect(placed?.box).toEqual({ left: 510, right: 610, top: 270, bottom: 300 });
  });

  it("moves to the next placement at the edge of the box", () => {
    expect(placeLabels([label("a", 950, 300)], area).get("a")).toMatchObject({ align: "end" });
    expect(placeLabels([label("a", 500, 15)], area).get("a")).toMatchObject({ dy: 30 });
  });

  it("keeps labels off the hero copy and off each other, in priority order", () => {
    const placed = placeLabels([label("first", 500, 300), label("second", 560, 300)], {
      ...area,
      avoid: [{ left: 0, top: 0, right: 1000, bottom: 250 }],
    });
    const first = placed.get("first");
    const second = placed.get("second");

    expect(first).toMatchObject({ dy: -20, align: "start" });
    // Its first two placements (right and left of its mark) collide with the
    // first label: it takes the third, under the mark.
    expect(second).toMatchObject({ dy: 30 });
    expect(first && second && first.box.bottom <= second.box.top).toBe(true);
  });

  it("keeps labels apart by the gap the area asks for (their halos)", () => {
    const labels = [label("first", 500, 300), label("second", 605, 300)];
    // 5px right of the first label: clear of it, so it stays there...
    expect(placeLabels(labels, area).get("second")).toMatchObject({ dx: 10, dy: -20 });
    // ...unless the labels keep 8px apart: then it goes under its mark.
    const second = placeLabels(labels, { ...area, gap: 8 }).get("second");
    expect(second).toMatchObject({ dx: 10, dy: 30 });
    expect(second?.box.top).toBeGreaterThanOrEqual(300 + 8);
  });

  it("draws no label when nothing fits, and none for a mark out of frame", () => {
    const blocked = placeLabels([label("a", 500, 300)], {
      ...area,
      avoid: [{ left: 0, top: 0, right: 1000, bottom: 600 }],
    });
    expect(blocked.get("a")).toBeNull();

    const outside = placeLabels([label("a", -5, 300), label("b", 500, 640)], area);
    expect(outside.get("a")).toBeNull();
    expect(outside.get("b")).toBeNull();
  });

  it("keeps labels clear of the runner's way by its clearance", () => {
    // The way climbs past the right end of the first place (x 510-610, y
    // 270-300) and turns left above it.
    const way = (x: number) => ({
      points: [
        [x, 400],
        [x, 200],
        [300, 200],
      ] as const,
      clearance: 14.5,
    });
    const distance = (path: ReturnType<typeof way>, box: Rect) =>
      Math.min(
        ...path.points.slice(1).map(([x1, y1], index) => {
          const [x0 = 0, y0 = 0] = path.points[index] ?? [];
          return segmentRectDistance(x0, y0, x1, y1, box);
        }),
      );

    // 10px from the first place: inside the clearance, the label goes left.
    const close = way(620);
    const left = placeLabels([label("a", 500, 300)], { ...area, paths: [close] }).get("a");
    expect(left).toMatchObject({ dx: -10, dy: -20, align: "end" });
    expect(left && distance(close, left.box)).toBeGreaterThanOrEqual(14.5);
    // 15px from it: clear, the first place stands.
    const clear = way(625);
    const first = placeLabels([label("a", 500, 300)], { ...area, paths: [clear] }).get("a");
    expect(first).toMatchObject({ dx: 10, dy: -20, align: "start" });
    expect(first && distance(clear, first.box)).toBe(15);
    // A way that passes 10px from every place leaves the mark unlabelled.
    const across = { points: [[300, 310], [700, 310]] as const, clearance: 14.5 };
    expect(placeLabels([label("a", 500, 300)], { ...area, paths: [across] }).get("a")).toBeNull();
  });

  it("keeps room for the plane's drift at the bottom of the box", () => {
    const low = label("a", 500, 560);
    expect(placeLabels([low], area).get("a")).toMatchObject({ dy: -20 });
    // A label whose box would sink under the bottom while scrolling moves up...
    const sinking = { ...low, placements: [{ dx: 10, dy: 20, align: "start" as const }, ...low.placements] };
    expect(placeLabels([sinking], { ...area, drift: 12 }).get("a")).toMatchObject({ dy: -20 });
    // ...and a mark that would sink out of the frame gets none.
    expect(placeLabels([label("b", 500, 590)], { ...area, drift: 12 }).get("b")).toBeNull();
  });
});
