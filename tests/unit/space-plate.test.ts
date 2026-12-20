import { describe, expect, it } from "vitest";
import {
  COMPACT_CORE,
  COMPACT_SUBJECT,
  COPY_CLEARANCE,
  DRAWN_TEXT,
  END_TIME,
  FRAME_LABEL_BOTTOM,
  LABEL_GAP,
  MOONS,
  OPENING_TIME,
  POSTER_TIME,
  SHIP_MARGIN,
  SHIP_TAG,
  SPACE_COURSE,
  SPACE_FLYBY,
  SPACE_PLATE_SIZE,
  STARS,
  START_INSET,
  STRIP_COMPACT,
  STRIP_MARKS,
  STRIP_SPAN,
  STRIP_WIDE,
  computeFlightWindow,
  computeSpaceFraming,
  computeSpaceLayout,
  courseAt,
  orbitPath,
  placeSpaceLabels,
  polygonHitsRect,
  rectsOverlap,
  sameSpaceLayout,
  segmentShare,
  starPath,
  stripShare,
  stripY,
  systemOutlines,
  toBox,
  viewBoxOf,
  type SpaceLabelTexts,
  type StripFrame,
} from "../../src/shared/components/parallax/spacePlate";
import type { PlateFraming, Rect } from "../../src/shared/components/parallax/trailPlate";

/**
 * The plate's box and the hero copy over it (title, tagline, sentence and, up
 * to 1100px, the link's 44px target), measured in Chromium on the dev server,
 * in px from the plate's top left. The plate is the stage under the header,
 * less the strip.
 */
type Fixture = { name: string; width: number; height: number; copy: Rect[] };

function r(left: number, top: number, right: number, bottom: number): Rect {
  return { left, top, right, bottom };
}

const WIDE: Fixture[] = [
  { name: "1440x900 en", width: 1440, height: 726, copy: [r(64, 44, 945, 207), r(72, 219, 327, 238), r(402, 219, 787, 260)] },
  { name: "1440x900 fr", width: 1440, height: 726, copy: [r(65, 44, 994, 176), r(72, 193, 352, 212), r(402, 193, 812, 234)] },
  { name: "1280x720 en", width: 1280, height: 546, copy: [r(66, 44, 729, 167), r(72, 184, 327, 203), r(362, 184, 747, 225)] },
  { name: "1280x720 fr", width: 1280, height: 546, copy: [r(66, 44, 879, 160), r(72, 179, 352, 198), r(376, 179, 786, 220)] },
  { name: "1366x768 en", width: 1366, height: 594, copy: [r(65, 44, 787, 177), r(72, 194, 327, 213), r(384, 194, 768, 235)] },
  { name: "1100x700 fr", width: 1100, height: 526, copy: [r(35, 44, 765, 148), r(40, 168, 320, 187), r(340, 168, 750, 209), r(40, 219, 380, 263)] },
  { name: "1024x768 en", width: 1024, height: 594, copy: [r(34, 44, 662, 160), r(40, 179, 295, 198), r(315, 179, 699, 220), r(40, 230, 360, 274)] },
  { name: "1920x1080 en", width: 1920, height: 906, copy: [r(303, 44, 1237, 217), r(312, 228, 567, 247), r(642, 228, 1027, 269)] },
  { name: "2560x1300 en", width: 2560, height: 1126, copy: [r(623, 44, 1557, 217), r(632, 228, 887, 247), r(962, 228, 1347, 269)] },
  { name: "844x390 fr", width: 844, height: 450, copy: [r(36, 44, 582, 122), r(40, 146, 320, 165), r(340, 146, 750, 187), r(40, 197, 380, 241)] },
];

const COMPACT: Fixture[] = [
  { name: "768x1024 en", width: 768, height: 850, copy: [r(36, 44, 506, 131), r(40, 154, 295, 173), r(315, 154, 699, 195), r(40, 205, 360, 249)] },
  { name: "390x844 en", width: 390, height: 647, copy: [r(13, 28, 354, 92), r(16, 109, 287, 129), r(16, 141, 231, 209), r(16, 219, 355, 263)] },
  { name: "390x844 fr", width: 390, height: 647, copy: [r(13, 28, 353, 77), r(16, 96, 314, 116), r(16, 128, 252, 196), r(16, 206, 374, 274)] },
  { name: "360x640 en", width: 360, height: 443, copy: [r(13, 28, 326, 87), r(16, 104, 287, 124), r(16, 136, 231, 204), r(16, 214, 344, 282)] },
  { name: "360x640 fr", width: 360, height: 443, copy: [r(14, 28, 325, 73), r(16, 93, 314, 113), r(16, 125, 252, 193), r(16, 203, 344, 271)] },
  { name: "320x568 fr", width: 320, height: 371, copy: [r(14, 28, 287, 67), r(16, 88, 215, 132), r(16, 144, 252, 212), r(16, 222, 304, 290)] },
];

const ALL = [...WIDE, ...COMPACT];

function grow(rect: Rect, by: number): Rect {
  return {
    left: rect.left - by,
    top: rect.top - by,
    right: rect.right + by,
    bottom: rect.bottom + by,
  };
}

function frame(fixture: Fixture): PlateFraming {
  return computeSpaceFraming(fixture);
}

const TEXTS: SpaceLabelTexts = {
  saturn: { name: "Saturn", value: "R 60 268 km" },
  closest: { name: "Closest approach", value: "2.60 R · 25.57 km/s" },
  burn: { name: "TCM-3", value: "burn 1.9 m/s" },
  moons: { mimas: "Mimas", enceladus: "Enceladus", tethys: "Tethys" },
  cassini: "Cassini division",
  sun: "To Sun · Earth",
  reference: { name: "Canopus", value: "star tracker ref." },
  ship: (t, v) =>
    `${Math.round(t * 10) === 0 ? "CA" : `T${t < 0 ? "−" : "+"}${Math.abs(t).toFixed(1)} h`} · ${v.toFixed(2)} km/s`,
  hour: (t) => `T${t < 0 ? "−" : "+"}${Math.abs(t)} h`,
  frame: (k) => (k === 0 ? "0 R" : `${k < 0 ? "−" : "+"}${Math.abs(k)}`),
};

describe("the Space course", () => {
  it("passes through its samples and clamps outside the drawn span", () => {
    for (const sample of [SPACE_COURSE[0], SPACE_COURSE[37], SPACE_COURSE[160]]) {
      if (!sample) {
        throw new Error("missing sample");
      }
      const point = courseAt(SPACE_COURSE, sample[0]);
      expect(point.x).toBeCloseTo(sample[1], 6);
      expect(point.y).toBeCloseTo(sample[2], 6);
      expect(point.v).toBeCloseTo(sample[3], 6);
    }
    const first = SPACE_COURSE[0];
    const last = SPACE_COURSE.at(-1);
    expect(courseAt(SPACE_COURSE, -100)).toMatchObject({ x: first?.[1], y: first?.[2] });
    expect(courseAt(SPACE_COURSE, 100)).toMatchObject({ x: last?.[1], y: last?.[2] });
    // One sample every 0.1 h over the drawn span.
    expect(SPACE_COURSE).toHaveLength(
      Math.round((SPACE_FLYBY.span.end - SPACE_FLYBY.span.start) / SPACE_FLYBY.sampleStep) + 1,
    );
  });

  it("is a flyby: fastest at closest approach, the same speed out as in", () => {
    const closest = courseAt(SPACE_COURSE, 0);
    expect(closest.x).toBeCloseTo(SPACE_FLYBY.closestApproach.x, 1);
    expect(closest.y).toBeCloseTo(SPACE_FLYBY.closestApproach.y, 1);
    expect(closest.v).toBeCloseTo(SPACE_FLYBY.vPeriapsis, 2);
    for (let t = 0.1; t <= SPACE_FLYBY.span.end; t += 0.1) {
      const outbound = courseAt(SPACE_COURSE, t).v;
      expect(outbound).toBeLessThan(closest.v);
      expect(outbound).toBeCloseTo(courseAt(SPACE_COURSE, -t).v, 3);
    }
    // Far out, the speed falls towards v-infinity, never below it.
    expect(courseAt(SPACE_COURSE, SPACE_FLYBY.span.start).v).toBeGreaterThan(
      SPACE_FLYBY.vInfinity,
    );
    // The comp's opening and the burn sit on the course.
    const opening = courseAt(SPACE_COURSE, OPENING_TIME);
    expect(opening.x).toBeCloseTo(SPACE_FLYBY.opening.x, 0);
    expect(opening.y).toBeCloseTo(SPACE_FLYBY.opening.y, 0);
    const burn = courseAt(SPACE_COURSE, SPACE_FLYBY.burn.t);
    expect(burn.x).toBeCloseTo(SPACE_FLYBY.burn.x, 0);
    expect(burn.y).toBeCloseTo(SPACE_FLYBY.burn.y, 0);
  });

  it("moves the ship forward smoothly: no stop, no jump, no snap of its heading", () => {
    let previous = courseAt(SPACE_COURSE, SPACE_FLYBY.span.start);
    for (let t = SPACE_FLYBY.span.start + 0.01; t <= SPACE_FLYBY.span.end; t += 0.01) {
      const point = courseAt(SPACE_COURSE, t);
      const step = Math.hypot(point.x - previous.x, point.y - previous.y);
      expect(step).toBeGreaterThan(0.5);
      expect(step).toBeLessThan(3);
      expect(Math.abs(point.heading - previous.heading)).toBeLessThan(0.2);
      previous = point;
    }
    // Saturn bends the course: it leaves turned from where it came in.
    const inbound = courseAt(SPACE_COURSE, SPACE_FLYBY.span.start).heading;
    const outbound = courseAt(SPACE_COURSE, SPACE_FLYBY.span.end).heading;
    expect(Math.abs(outbound - inbound)).toBeGreaterThan(20);
  });

  it("lights a segment by the share of it flown", () => {
    const [a, b] = [SPACE_COURSE[10], SPACE_COURSE[11]];
    if (!a || !b) {
      throw new Error("missing sample");
    }
    expect(segmentShare(SPACE_COURSE, 10, a[0] - 0.05)).toBe(0);
    expect(segmentShare(SPACE_COURSE, 10, a[0])).toBe(0);
    expect(segmentShare(SPACE_COURSE, 10, (a[0] + b[0]) / 2)).toBeCloseTo(0.5, 6);
    expect(segmentShare(SPACE_COURSE, 10, b[0])).toBe(1);
    expect(segmentShare(SPACE_COURSE, 10, b[0] + 3)).toBe(1);
    // A segment past the last sample does not exist.
    expect(segmentShare(SPACE_COURSE, SPACE_COURSE.length - 1, 0)).toBe(0);
  });
});

describe("the velocity strip", () => {
  /**
   * Widths of the strip's plot, px: the wide strip from a 768px tablet to
   * the 1440px container (812 to 1100px included), the compact one from a
   * 320px phone to a 760px one.
   */
  const PLOTS: { frame: StripFrame; variant: "wide" | "compact"; widths: number[] }[] = [
    { frame: STRIP_WIDE, variant: "wide", widths: [434, 520, 605, 612, 655, 731, 838] },
    { frame: STRIP_COMPACT, variant: "compact", widths: [288, 318, 346, 500, 728] },
  ];

  /** The label texts, at their type: names 0.79em a character, values 0.6em. */
  const BURN_NAME = { chars: "TCM-3".length, em: 0.79 };
  const BURN_VALUE = { chars: "19.68 km/s".length, em: 0.6 };
  const CLOSEST_VALUE = { chars: "25.57 km/s · 156 700 km".length, em: 0.6 };

  function separation(a: Rect, b: Rect): number {
    return Math.max(b.left - a.right, a.left - b.right, b.top - a.bottom, a.top - b.bottom);
  }

  /** The glyphs of each line of a label, px in the plot. */
  function labelLines(
    variant: "wide" | "compact",
    markX: number,
    placement: { dx: number; top: number },
    texts: { chars: number; em: number }[],
  ): Rect[] {
    const size = variant === "wide" ? 11 : 13;
    const glyphs = STRIP_MARKS[variant].text;
    return texts.map((text, index) => {
      const width = text.chars * text.em * size;
      const left = placement.dx < 0 ? markX + placement.dx - width : markX + placement.dx;
      const top = placement.top + index * STRIP_MARKS.line;
      return { left, right: left + width, top: top + glyphs.top, bottom: top + glyphs.bottom };
    });
  }

  it("draws time along its axis and speed up its height", () => {
    expect(stripShare(STRIP_SPAN.start)).toBe(0);
    expect(stripShare(STRIP_SPAN.end)).toBe(1);
    expect(stripShare(0)).toBeCloseTo(0.75, 6);
    for (const frame of [STRIP_WIDE, STRIP_COMPACT]) {
      expect(stripY(frame, frame.vlo)).toBeCloseTo(frame.base, 6);
      expect(stripY(frame, frame.vhi)).toBeCloseTo(frame.top, 6);
    }
    // The fastest point of the flight is the highest of the trace.
    expect(stripY(STRIP_WIDE, SPACE_FLYBY.vPeriapsis)).toBeLessThan(
      stripY(STRIP_WIDE, courseAt(SPACE_COURSE, -1).v),
    );
  });

  it("keeps its labels clear of the marker's ring all through the flight, and of the squares", () => {
    for (const { frame, variant, widths } of PLOTS) {
      const marks = STRIP_MARKS[variant];
      for (const width of widths) {
        const x = (t: number) => stripShare(t) * width;
        const lines = [
          ...labelLines(
            variant,
            x(SPACE_FLYBY.burn.t),
            marks.burn,
            variant === "wide" ? [BURN_NAME, BURN_VALUE] : [BURN_NAME],
          ),
          // Closest approach's value: the wide strip only.
          ...("closest" in marks ? labelLines(variant, x(0), marks.closest, [CLOSEST_VALUE]) : []),
        ];

        // The ring follows the trace from the comp's opening to the end of
        // the flight: every window of every framing lies inside.
        let closestToRing = Number.POSITIVE_INFINITY;
        for (let step = 0; OPENING_TIME + step * 0.01 <= END_TIME + 1e-9; step += 1) {
          const t = OPENING_TIME + step * 0.01;
          const cx = x(t);
          const cy = stripY(frame, courseAt(SPACE_COURSE, t).v);
          const ring = {
            left: cx - STRIP_MARKS.ring,
            right: cx + STRIP_MARKS.ring,
            top: cy - STRIP_MARKS.ring,
            bottom: cy + STRIP_MARKS.ring,
          };
          for (const line of lines) {
            closestToRing = Math.min(closestToRing, separation(ring, line));
          }
        }
        expect(closestToRing, `${variant} strip, ${width}px`).toBeGreaterThanOrEqual(
          STRIP_MARKS.ringGap,
        );

        for (const time of SPACE_FLYBY.transmissions) {
          const square = {
            left: x(time) - STRIP_MARKS.squareSize / 2,
            right: x(time) + STRIP_MARKS.squareSize / 2,
            top: marks.squareTop,
            bottom: marks.squareTop + STRIP_MARKS.squareSize,
          };
          for (const line of lines) {
            expect(separation(square, line), `${variant} strip, ${width}px, T${time}`).toBeGreaterThanOrEqual(
              STRIP_MARKS.squareGap,
            );
          }
        }
      }
    }
  });

  it("measures as Chromium does: the label the audit found overlapped the ring and a square", () => {
    // The former label, the name over the value from 48px, measured in the
    // browser at 1440px: the ring 3.5px into the name at T+2.0 h, the value
    // 2px into the third square. This arithmetic finds the same.
    const x = (t: number) => stripShare(t) * 838;
    const [name, value] = labelLines("wide", x(0), { dx: 9, top: 48 }, [
      { chars: "Closest approach".length, em: 0.79 },
      CLOSEST_VALUE,
    ]);
    if (!name || !value) {
      throw new Error("missing line");
    }
    const cy = stripY(STRIP_WIDE, courseAt(SPACE_COURSE, END_TIME).v);
    const ring = { left: x(END_TIME) - 12, right: x(END_TIME) + 12, top: cy - 12, bottom: cy + 12 };
    const third = SPACE_FLYBY.transmissions[2] ?? 0;
    const square = { left: x(third) - 3.5, right: x(third) + 3.5, top: 77, bottom: 84 };

    expect(separation(ring, name)).toBeCloseTo(-3.46, 1);
    expect(separation(square, value)).toBeCloseTo(-2, 6);
  });
});

describe("Space plate framing", () => {
  it("shows the comp's plate as drawn in the comp's box", () => {
    const framing = frame(WIDE[0] as Fixture);

    expect(framing).toMatchObject({ mode: "wide", scale: 1, offsetX: 0, offsetY: 0 });
    expect(viewBoxOf(framing)).toBe("0 0 1440 726");
  });

  it("anchors wide boxes bottom-right and never shows an edge of the drawing", () => {
    for (const fixture of WIDE) {
      const framing = frame(fixture);

      expect(framing.mode, fixture.name).toBe("wide");
      expect(framing.offsetX + SPACE_PLATE_SIZE.width * framing.scale).toBeCloseTo(fixture.width, 6);
      expect(framing.offsetY + SPACE_PLATE_SIZE.height * framing.scale).toBeCloseTo(fixture.height, 6);
      // The stars and the course run 420 scene px left of the plate and 520
      // above it.
      expect(framing.offsetX - 420 * framing.scale, fixture.name).toBeLessThanOrEqual(1e-6);
      expect(framing.offsetY - 520 * framing.scale, fixture.name).toBeLessThanOrEqual(1e-6);
    }
  });

  it("keeps the planet and its rings clear of the copy, in both languages", () => {
    for (const fixture of ALL) {
      const outlines = systemOutlines(frame(fixture));
      for (const rect of fixture.copy) {
        for (const outline of outlines) {
          expect(polygonHitsRect(outline, grow(rect, COPY_CLEARANCE)), fixture.name).toBe(false);
        }
      }
    }
  });

  it("looks at Saturn and the flyby in portrait boxes, centred under the copy", () => {
    for (const fixture of COMPACT) {
      const framing = frame(fixture);
      const copyBottom = Math.max(...fixture.copy.map((rect) => rect.bottom));

      expect(framing.mode, fixture.name).toBe("compact");
      // Never larger than the comp.
      expect(framing.scale).toBeLessThanOrEqual(1);
      // Centred across.
      const [left] = toBox(framing, COMPACT_SUBJECT.left, 0);
      const [right] = toBox(framing, COMPACT_SUBJECT.right, 0);
      expect(left + right).toBeCloseTo(fixture.width, 6);
      expect(right - left).toBeLessThanOrEqual(fixture.width + 1e-6);
      // Under the copy, inside the box.
      const [, top] = toBox(framing, 0, COMPACT_CORE.top);
      const [, bottom] = toBox(framing, 0, COMPACT_CORE.bottom);
      expect(top, fixture.name).toBeGreaterThanOrEqual(copyBottom + COPY_CLEARANCE - 1e-6);
      expect(bottom, fixture.name).toBeLessThanOrEqual(fixture.height);
    }
  });

  it("gives up the room for labels before it gives up scale on short phones", () => {
    const short = COMPACT.find((fixture) => fixture.name === "360x640 en") as Fixture;
    const tall = COMPACT.find((fixture) => fixture.name === "390x844 en") as Fixture;
    const subjectWidth = COMPACT_SUBJECT.right - COMPACT_SUBJECT.left;

    // Both keep the width's scale...
    expect(frame(short).scale).toBeCloseTo(short.width / subjectWidth, 6);
    expect(frame(tall).scale).toBeCloseTo(tall.width / subjectWidth, 6);
    // ...the tall one with the room for labels above and below the system,
    // the short one with the system alone.
    const [, tallTop] = toBox(frame(tall), 0, COMPACT_SUBJECT.top);
    const [, tallBottom] = toBox(frame(tall), 0, COMPACT_SUBJECT.bottom);
    expect(tallTop).toBeGreaterThanOrEqual(282);
    expect(tallBottom).toBeLessThanOrEqual(tall.height);
    const [, shortBottom] = toBox(frame(short), 0, COMPACT_SUBJECT.bottom);
    expect(shortBottom).toBeGreaterThan(short.height);
  });
});

describe("the flight window", () => {
  it("flies the comp's plate from the opening to past the third transmission", () => {
    const fixture = WIDE[0] as Fixture;

    expect(computeFlightWindow(frame(fixture), fixture.copy)).toEqual({
      start: OPENING_TIME,
      end: END_TIME,
      poster: POSTER_TIME,
    });
    expect(OPENING_TIME).toBe(-6.9);
    expect(POSTER_TIME).toBeGreaterThan(SPACE_FLYBY.transmissions[2]);
    expect(POSTER_TIME).toBeLessThan(END_TIME);
  });

  it("keeps the whole ship in frame and off the copy, at every viewport", () => {
    for (const fixture of ALL) {
      const framing = frame(fixture);
      const flight = computeFlightWindow(framing, fixture.copy);

      expect(flight.start, fixture.name).toBeGreaterThanOrEqual(OPENING_TIME);
      expect(flight.end, fixture.name).toBeLessThanOrEqual(END_TIME);
      expect(flight.end - flight.start, fixture.name).toBeGreaterThan(1.5);
      expect(flight.poster).toBeGreaterThanOrEqual(flight.start);
      expect(flight.poster).toBeLessThanOrEqual(flight.end);
      // The ship passes closest approach and the third transmission in
      // every window: the strip's three squares can all fill.
      expect(flight.start, fixture.name).toBeLessThan(0);
      expect(flight.end, fixture.name).toBeGreaterThanOrEqual(SPACE_FLYBY.transmissions[2]);
      // At rest it sits clear of the left edge, a piece of its course behind it.
      const rest = courseAt(SPACE_COURSE, flight.start);
      expect(toBox(framing, rest.x, rest.y)[0], fixture.name).toBeGreaterThanOrEqual(START_INSET);

      for (let t = flight.start; t <= flight.end + 1e-9; t += 0.01) {
        const point = courseAt(SPACE_COURSE, t);
        const [x, y] = toBox(framing, point.x, point.y);
        const ship = grow(r(x, y, x, y), SHIP_MARGIN);
        expect(ship.left, `${fixture.name} at ${t.toFixed(2)} h`).toBeGreaterThanOrEqual(0);
        expect(ship.top).toBeGreaterThanOrEqual(0);
        expect(ship.right).toBeLessThanOrEqual(fixture.width);
        expect(ship.bottom).toBeLessThanOrEqual(fixture.height);
        expect(
          fixture.copy.some((rect) => rectsOverlap(rect, ship)),
          `${fixture.name} at ${t.toFixed(2)} h`,
        ).toBe(false);
      }
    }
  });

  it("opens every desktop plate at the comp's moment", () => {
    for (const fixture of WIDE) {
      expect(computeFlightWindow(frame(fixture), fixture.copy).start, fixture.name).toBe(
        OPENING_TIME,
      );
    }
  });

  it("holds the ship at closest approach in a box too small to show it", () => {
    const framing = computeSpaceFraming({ width: 30, height: 30, copy: [] });

    expect(computeFlightWindow(framing, [])).toEqual({ start: 0, end: 0, poster: 0 });
  });
});

describe("the drawing round the copy", () => {
  const fixture = WIDE[0] as Fixture;
  const framing = frame(fixture);

  it("draws a moon's whole orbit when nothing covers it, and leaves a gap under the copy", () => {
    const tethys = MOONS.find((moon) => moon.id === "tethys");
    if (!tethys) {
      throw new Error("missing moon");
    }
    const whole = orbitPath(framing, tethys, []);
    expect(whole.match(/A/g)).toHaveLength(2);
    expect(whole.match(/M/g)).toHaveLength(1);

    // A block over the orbit's left end cuts it into an arc that avoids it.
    const [cx, cy] = toBox(framing, SPACE_FLYBY.planet.x, SPACE_FLYBY.planet.y);
    const block = r(cx - tethys.rx - 40, cy - 60, cx - tethys.rx + 60, cy + 60);
    const cut = orbitPath(framing, tethys, [block]);
    expect(cut).not.toBe("");
    expect(cut).not.toBe(whole);
    for (const match of cut.matchAll(/(?:M|1 1 |0 1 )(-?[\d.]+) (-?[\d.]+)/g)) {
      const x = Number(match[1]);
      const y = Number(match[2]);
      const inside =
        x > block.left && x < block.right && y > block.top && y < block.bottom;
      expect(inside).toBe(false);
    }
    // Under a block that covers the whole plate, nothing is drawn.
    expect(orbitPath(framing, tethys, [r(-10, -10, 2000, 2000)])).toBe("");
  });

  it("leaves out the stars behind the copy and those far outside the box", () => {
    const stars = STARS.flatMap((starClass) => {
      const points: [number, number][] = [];
      for (let index = 0; index + 1 < starClass.points.length; index += 2) {
        points.push([starClass.points[index] ?? 0, starClass.points[index + 1] ?? 0]);
      }
      return points;
    });
    const drawn = STARS.map((starClass) =>
      starPath(framing, starClass.points, fixture.copy, 10),
    ).join("");
    const kept = Array.from(drawn.matchAll(/M(-?[\d.]+) (-?[\d.]+)h0/g)).map(
      (match) => [Number(match[1]), Number(match[2])] as const,
    );

    expect(kept.length).toBeGreaterThan(200);
    expect(kept.length).toBeLessThan(stars.length);
    for (const [x, y] of kept) {
      const [bx, by] = toBox(framing, x, y);
      expect(bx).toBeGreaterThanOrEqual(-14);
      expect(bx).toBeLessThanOrEqual(fixture.width + 14);
      expect(fixture.copy.some((rect) => {
        const around = grow(rect, 16);
        return bx >= around.left && bx <= around.right && by >= around.top && by <= around.bottom;
      })).toBe(false);
    }
  });
});

describe("Space plate labels", () => {
  it("places a label on its first free candidate, and skips one with none", () => {
    const placed = placeSpaceLabels(
      [
        {
          id: "a",
          mark: [50, 50],
          width: 40,
          ascent: 8,
          descent: 4,
          candidates: [{ x: 60, y: 50, align: "start" }],
        },
        {
          id: "b",
          mark: [50, 50],
          width: 40,
          ascent: 8,
          descent: 4,
          // The first spot is taken by "a"; the second is free.
          candidates: [
            { x: 70, y: 52, align: "start" },
            { x: 40, y: 50, align: "end" },
          ],
        },
        {
          id: "c",
          mark: [50, 50],
          width: 40,
          ascent: 8,
          descent: 4,
          // Outside the bounds.
          candidates: [{ x: 190, y: 50, align: "start" }],
        },
        {
          id: "d",
          // A mark out of the bounds is not named.
          mark: [500, 50],
          width: 10,
          ascent: 8,
          descent: 4,
          candidates: [{ x: 60, y: 80, align: "start" }],
        },
      ],
      { bounds: r(0, 0, 200, 100), blocked: () => false },
    );

    expect(placed.get("a")?.box).toEqual(r(60, 42, 100, 54));
    expect(placed.get("b")?.box).toEqual(r(0, 42, 40, 54));
    expect(placed.get("c")).toBeNull();
    expect(placed.get("d")).toBeNull();
  });

  it("names every mark of the comp's plate without one label on another or on the copy", () => {
    for (const fixture of [WIDE[0], WIDE[2], WIDE[6], COMPACT[0], COMPACT[1]] as Fixture[]) {
      const phone = fixture.width <= 760 && fixture.name !== "768x1024 en";
      const layout = computeSpaceLayout({ ...fixture, phone, texts: TEXTS, starDrift: 10 });
      const boxes = Array.from(layout.labels.values()).flatMap((label) =>
        label ? [label.box] : [],
      );

      boxes.forEach((box, index) => {
        expect(box.left, fixture.name).toBeGreaterThanOrEqual(8);
        expect(box.top).toBeGreaterThanOrEqual(8);
        expect(box.right).toBeLessThanOrEqual(fixture.width - 8);
        expect(box.bottom).toBeLessThanOrEqual(fixture.height - 8);
        expect(
          fixture.copy.some((rect) => rectsOverlap(grow(rect, LABEL_GAP), box)),
          fixture.name,
        ).toBe(false);
        boxes.slice(index + 1).forEach((other) => {
          expect(rectsOverlap(box, other), fixture.name).toBe(false);
        });
      });
      // Closest approach and the planet are always named where they fit.
      expect(layout.labels.get("closest"), fixture.name).toBeTruthy();
      expect(layout.labels.get("saturn"), fixture.name).toBeTruthy();
    }

    // Wherever labels are drawn, none comes within 12px of the copy, nor
    // into the wide plate's frame numbers along the top.
    expect(LABEL_GAP).toBe(12);
    for (const fixture of ALL) {
      const phone = fixture.width <= 760;
      const layout = computeSpaceLayout({ ...fixture, phone, texts: TEXTS, starDrift: 10 });
      for (const label of layout.labels.values()) {
        if (label) {
          expect(
            fixture.copy.some((rect) => rectsOverlap(grow(rect, 12), label.box)),
            fixture.name,
          ).toBe(false);
          if (layout.framing.mode === "wide") {
            expect(label.box.top, fixture.name).toBeGreaterThanOrEqual(FRAME_LABEL_BOTTOM + 8);
          }
        }
      }
    }

    const comp = computeSpaceLayout({ ...(WIDE[0] as Fixture), phone: false, texts: TEXTS, starDrift: 10 });
    expect(
      Array.from(comp.labels.entries())
        .filter(([, label]) => label === null)
        .map(([id]) => id),
    ).toEqual([]);
    for (const id of ["closest", "saturn", "burn", "cassini", "reference", "sun", "moon-mimas", "moon-enceladus", "moon-tethys"]) {
      expect(comp.labels.has(id), id).toBe(true);
    }
  });

  it("reads the ship's time and speed beside it only where the plate has room", () => {
    for (const fixture of WIDE) {
      const layout = computeSpaceLayout({ ...fixture, phone: false, texts: TEXTS, starDrift: 10 });
      const { steps, first } = layout.shipTag;
      const start = Math.round((layout.window.start - SPACE_FLYBY.span.start) / SPACE_FLYBY.sampleStep);
      const end = Math.round((layout.window.end - SPACE_FLYBY.span.start) / SPACE_FLYBY.sampleStep);
      // One step per sample of the window.
      expect(first, fixture.name).toBe(start);
      expect(steps, fixture.name).toHaveLength(end - start + 1);

      const labels = Array.from(layout.labels.values()).filter(
        (label): label is NonNullable<typeof label> => label !== null,
      );
      steps.forEach((step, index) => {
        const t = SPACE_COURSE[first + index]?.[0] ?? 0;
        expect(SHIP_TAG.places[step.place], `${fixture.name} T${t}`).toBeDefined();
        if (!step.shown) {
          return;
        }
        // Where it shows: inside the plate, off the copy and the labels.
        const room = grow(step.box, 4);
        expect(room.left, `${fixture.name} T${t}`).toBeGreaterThanOrEqual(8);
        expect(room.right, `${fixture.name} T${t}`).toBeLessThanOrEqual(fixture.width - 8);
        expect(room.top, `${fixture.name} T${t}`).toBeGreaterThanOrEqual(FRAME_LABEL_BOTTOM + 8);
        expect(room.bottom, `${fixture.name} T${t}`).toBeLessThanOrEqual(fixture.height - 8);
        for (const rect of fixture.copy) {
          expect(rectsOverlap(room, grow(rect, LABEL_GAP)), `${fixture.name} T${t}`).toBe(false);
        }
        // Further from the labels, hour numbers and moons' names included:
        // never a third line of theirs. Measured between the boxes Chromium
        // draws for the lines, which hold the glyphs' boxes.
        expect(step.drawn.top).toBeLessThan(step.box.top);
        expect(step.drawn.bottom).toBeGreaterThan(step.box.bottom);
        for (const label of labels) {
          expect(label.drawn.top).toBeLessThanOrEqual(label.box.top);
          expect(label.drawn.bottom).toBeGreaterThanOrEqual(label.box.bottom);
          expect(rectsOverlap(grow(step.drawn, 8), label.drawn), `${fixture.name} T${t}`).toBe(false);
        }
      });
      // Never for a moment: at least half an hour in a place, and a few
      // moves at most over the whole flight.
      let run = 0;
      let moves = 0;
      steps.forEach((step, index) => {
        const previous = steps[index - 1];
        const same = previous?.shown === true && step.shown && previous.place === step.place;
        if (step.shown && previous?.shown && previous.place !== step.place) {
          moves += 1;
        }
        if (same) {
          run += 1;
          return;
        }
        if (run > 0) {
          expect(run, `${fixture.name} step ${index}`).toBeGreaterThanOrEqual(5);
        }
        run = step.shown ? 1 : 0;
      });
      if (run > 0 && steps.at(-1)?.shown) {
        expect(run, fixture.name).toBeGreaterThanOrEqual(5);
      }
      expect(moves, fixture.name).toBeLessThanOrEqual(3);
      // It moves to the side with room rather than hide: it reads the ship
      // for at least half the flight on every wide plate.
      expect(steps.filter((step) => step.shown).length, fixture.name).toBeGreaterThanOrEqual(
        steps.length / 2,
      );
    }

    // The comp's plate opens with it, over the course, ending at the ship;
    // it stays there until the burn's label takes that place, then reads
    // under the course, without a gap, until the rings: T−6.9 to T−1.6 h.
    const comp = computeSpaceLayout({ ...(WIDE[0] as Fixture), phone: false, texts: TEXTS, starDrift: 10 });
    const opening = comp.shipTag.steps[0];
    expect(opening?.shown).toBe(true);
    expect(SHIP_TAG.places[opening?.place ?? -1]?.id).toBe("above");
    const [shipX, shipY] = toBox(comp.framing, SPACE_FLYBY.opening.x, SPACE_FLYBY.opening.y);
    expect(opening?.box.right).toBeCloseTo(shipX + 4, 6);
    expect(opening?.box.bottom).toBeLessThan(shipY - 10);
    const sides = comp.shipTag.steps
      .map((step, index) => ({ ...step, t: SPACE_COURSE[comp.shipTag.first + index]?.[0] ?? 0 }))
      .filter(({ t }) => t <= -1.6 + 1e-9);
    expect(sides.every((step) => step.shown)).toBe(true);
    expect(new Set(sides.map((step) => SHIP_TAG.places[step.place]?.id))).toEqual(
      new Set(["above", "below"]),
    );
    const burn = comp.labels.get("burn");
    const moved = sides.find((step) => SHIP_TAG.places[step.place]?.id === "below");
    expect(burn && moved && moved.box.left < burn.box.right).toBe(true);

    // On a large plate the outbound leg has room: it reads there too, under
    // the course (Saturn is on the other side of the turn).
    const large = computeSpaceLayout({
      ...(WIDE.find((fixture) => fixture.name === "2560x1300 en") as Fixture),
      phone: false,
      texts: TEXTS,
      starDrift: 10,
    });
    const outbound = large.shipTag.steps.filter(
      (step, index) => step.shown && (SPACE_COURSE[large.shipTag.first + index]?.[0] ?? 0) > 0,
    );
    expect(outbound.length).toBeGreaterThanOrEqual(5);
    for (const step of outbound) {
      expect(SHIP_TAG.places[step.place]?.dy).toBeGreaterThan(0);
    }

    // Every place keeps the text off the ship's ring (10px, a 1px line).
    for (const place of SHIP_TAG.places) {
      const width = 150;
      const share = place.align === "start" ? 0 : place.align === "end" ? 1 : 0.5;
      const text = {
        left: place.dx - width * share,
        right: place.dx - width * share + width,
        top: place.dy - 12 * 0.78,
        bottom: place.dy + 12 * 0.26,
      };
      const nearest = Math.hypot(
        Math.max(text.left, 0, -text.right),
        Math.max(text.top, 0, -text.bottom),
      );
      expect(nearest, place.id).toBeGreaterThanOrEqual(10.5 + 4);
    }

    // Phones have none: the strip reads the ship there.
    for (const fixture of COMPACT) {
      const layout = computeSpaceLayout({ ...fixture, phone: fixture.width < 761, texts: TEXTS, starDrift: 10 });
      expect(layout.shipTag.steps, fixture.name).toEqual([]);
    }
  });

  it("measures the reading's gap on the boxes Chromium draws for the text", () => {
    // Chromium's box for a line of the plate's text, measured on the dev
    // server: Geist Mono at 12px reaches 12px over its baseline and 4px under
    // it, Inter at 11px 11px and 3px. DRAWN_TEXT holds them.
    expect(DRAWN_TEXT.value.ascent * 12).toBeGreaterThanOrEqual(12);
    expect(DRAWN_TEXT.value.descent * 12).toBeGreaterThanOrEqual(4);
    expect(DRAWN_TEXT.name.ascent * 11).toBeGreaterThanOrEqual(11);
    expect(DRAWN_TEXT.name.descent * 11).toBeGreaterThanOrEqual(3);

    // The audit's case at 1440px: the reading under the course passed 8px
    // from the glyphs of "T−4 h", 5.4px from the box the browser draws. On
    // those boxes it now keeps its 8px from the hour numbers all the way.
    const comp = computeSpaceLayout({ ...(WIDE[0] as Fixture), phone: false, texts: TEXTS, starDrift: 10 });
    const hour = comp.labels.get("hour--4");
    expect(hour).toBeTruthy();
    const near = comp.shipTag.steps.filter(
      (step) => step.shown && hour && Math.abs(step.drawn.left - hour.drawn.left) < 160,
    );
    expect(near.length).toBeGreaterThan(0);
    for (const step of near) {
      if (hour) {
        expect(rectsOverlap(grow(step.drawn, SHIP_TAG.gap), hour.drawn)).toBe(false);
      }
    }
  });

  it("lights exactly the segments of the window, after the course already flown", () => {
    const fixture = COMPACT[1] as Fixture;
    const layout = computeSpaceLayout({ ...fixture, phone: true, texts: TEXTS, starDrift: 5 });
    const first = Math.round((layout.window.start - SPACE_FLYBY.span.start) / SPACE_FLYBY.sampleStep);
    const last = Math.round((layout.window.end - SPACE_FLYBY.span.start) / SPACE_FLYBY.sampleStep);

    expect(layout.segments[0]).toBe(first);
    expect(layout.segments.at(-1)).toBe(last - 1);
    expect(layout.segments).toHaveLength(last - first);
    // The flown course ends where the lit one starts.
    const start = SPACE_COURSE[first];
    expect(layout.flown.endsWith(`L${start?.[1]} ${start?.[2]}`)).toBe(true);
    // Phones show no moons and no frame.
    expect(layout.moons).toEqual([]);
    expect(layout.frame).toEqual([]);
  });

  it("keeps the old layout when a measure changes nothing it draws", () => {
    const fixture = WIDE[0] as Fixture;
    const input = { ...fixture, phone: false, texts: TEXTS, starDrift: 10 };
    const a = computeSpaceLayout(input);

    // The same measure again (a font load, an observer firing for the copy):
    // the scene keeps what it drew.
    expect(sameSpaceLayout(a, computeSpaceLayout(input))).toBe(true);
    expect(
      sameSpaceLayout(a, computeSpaceLayout({ ...input, copy: fixture.copy.map((rect) => ({ ...rect })) })),
    ).toBe(true);
    expect(sameSpaceLayout(a, computeSpaceLayout({ ...input, width: 1400 }))).toBe(false);
    expect(sameSpaceLayout(a, computeSpaceLayout({ ...input, height: 700 }))).toBe(false);
    expect(sameSpaceLayout(a, computeSpaceLayout({ ...input, phone: true }))).toBe(false);
  });
});
