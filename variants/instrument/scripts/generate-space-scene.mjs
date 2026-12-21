// Writes the Space plate (the Space home hero, Plate 02: a Saturn flyby) as
// two committed modules:
//
//   src/shared/components/parallax/spaceFlyby.ts          the flight: course,
//     speeds, marks; small, also read by the article's reading device
//   src/shared/components/parallax/spaceSceneGeometry.ts  the drawing: stars,
//     planet and rings, orbits, the course's ticks, the velocity strip
//
// A port of the designer's authoring tool (comp: work/gen/plate_space.py) with
// the same model: a hyperbolic flyby of Saturn in the ring plane, seen 19 deg
// above it, the ring plane tilted 7 deg on the plate; positions timed by
// Kepler's equation, speeds by vis-viva. It runs neither in the build nor in
// the browser; run it again only to change the drawing, and it writes the same
// bytes every time:
//
//   node scripts/generate-space-scene.mjs
//
// Coordinates: the plate is 1440 x 726 scene px (the comp's hero at 1440 x 900
// under a 64px header and over the 110px strip), Saturn's centre at (1004, 420)
// and its equatorial radius 110 px. Stars and the course run well past the
// plate, so a framing that shrinks the drawing never shows their edge.

import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const OUT_DIR = join(ROOT, "src/shared/components/parallax");

// ---------------------------------------------------------------- the model

const PLATE = { width: 1440, height: 726 };
const CX = 1004;
const CY = 420;
/** Saturn's equatorial radius on the plate, px. */
const R = 110;
const R_KM = 60268;
/** Saturn's gravitational parameter, km^3/s^2. */
const GM = 3.7931e7;
/** The ring plane's major axis rises to the right by this much. */
const TILT = 7;
/** The ring plane is seen this far above its edge. */
const OPENING = 19;
const OBLATENESS = 0.913;
const ECCENTRICITY = 1.7;
/** Closest approach, in planet radii from the centre. */
const PERIAPSIS = 2.6;
/** Course drawn from T-16 h (off the plate on the left) to T+4.4 h. */
const SPAN = { start: -16, end: 4.4 };
const STEP = 0.1;
const BURN = { id: "TCM-3", t: -4.5, deltaV: 1.9 };
/** The Logbook's three transmissions, hours from closest approach. */
const TRANSMISSIONS = [-5.4, -2.2, 1.6];
/** Where the comp opens the wide plate (scroll 0 at 1440 x 900). */
const OPENING_TIME = -6.9;
/** The velocity strip's time axis, hours. */
const STRIP_SPAN = { start: -9, end: 3 };

const sinB = Math.sin((OPENING * Math.PI) / 180);
const cosB = Math.cos((OPENING * Math.PI) / 180);
const cosT = Math.cos((TILT * Math.PI) / 180);
const sinT = Math.sin((TILT * Math.PI) / 180);

/** In-plane (X along the major axis, Y away from the viewer), px -> plate. */
function toPlate(X, Y) {
  const yr = -Y * sinB;
  return [CX + X * cosT + yr * sinT, CY - X * sinT + yr * cosT];
}

const a = (PERIAPSIS * R) / (ECCENTRICITY - 1);
const b = a * Math.sqrt(ECCENTRICITY ** 2 - 1);
// The periapsis direction that makes the incoming heading +X.
const theta = -Math.acos(1 / ECCENTRICITY);
const pHat = [Math.cos(theta), Math.sin(theta)];
const qHat = [-Math.sin(theta), Math.cos(theta)];
const aKm = (a / R) * R_KM;
const tauHours = Math.sqrt(aKm ** 3 / GM) / 3600;
const vInfinity = Math.sqrt(((ECCENTRICITY - 1) * GM) / (PERIAPSIS * R_KM));

/** Hyperbolic anomaly at t hours from closest approach (Kepler, Newton). */
function anomalyAt(t) {
  const mean = t / tauHours;
  let F = Math.abs(mean) > 1e-9 ? Math.asinh(mean / ECCENTRICITY) : 0;
  for (let i = 0; i < 60; i += 1) {
    F -=
      (ECCENTRICITY * Math.sinh(F) - F - mean) /
      (ECCENTRICITY * Math.cosh(F) - 1);
  }
  return F;
}

function inPlane(F) {
  const u = a * (ECCENTRICITY - Math.cosh(F));
  const v = b * Math.sinh(F);
  return [u * pHat[0] + v * qHat[0], u * pHat[1] + v * qHat[1]];
}

function radiusKm(F) {
  return aKm * (ECCENTRICITY * Math.cosh(F) - 1);
}

function speedAt(F) {
  return Math.sqrt(vInfinity ** 2 + (2 * GM) / radiusKm(F));
}

/** Position, unit heading and speed on the plate at t hours. */
function stateAt(t) {
  const F = anomalyAt(t);
  const [x, y] = toPlate(...inPlane(F));
  const [x2, y2] = toPlate(...inPlane(F + 1e-5));
  const length = Math.hypot(x2 - x, y2 - y);
  return {
    t,
    x,
    y,
    tx: (x2 - x) / length,
    ty: (y2 - y) / length,
    v: speedAt(F),
    rKm: radiusKm(F),
  };
}

// ---------------------------------------------------------------- formatting

function round(value, digits = 1) {
  const factor = 10 ** digits;
  const rounded = Math.round(value * factor) / factor;
  return Object.is(rounded, -0) ? 0 : rounded;
}

function fmt(value, digits = 1) {
  return String(round(value, digits));
}

function steps(start, end, step) {
  const count = Math.round((end - start) / step);
  return Array.from({ length: count + 1 }, (_, index) => round(start + index * step, 6));
}

// A small seeded generator (mulberry32), so the star field is the same on
// every run.
function random(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------------------------------------------------------------- the flight

const times = steps(SPAN.start, SPAN.end, STEP);
const course = times.map((t) => stateAt(t));
const closest = stateAt(0);
const burn = stateAt(BURN.t);
const opening = stateAt(OPENING_TIME);

// ---------------------------------------------------------------- the rings

// Radius in planet radii and the line's role: the comp's ring set, at Saturn's
// real proportions (C ring faint and dotted, B and A with heavier edges, the
// Cassini division between them, the F ring dashed).
const RINGS = [
  [1.239, "faint"],
  [1.335, "faint"],
  [1.43, "faint"],
  [1.527, "edge"],
  [1.585, "ring"],
  [1.645, "ring"],
  [1.705, "ring"],
  [1.765, "ring"],
  [1.825, "ring"],
  [1.888, "ring"],
  [1.951, "edge"],
  [2.027, "edge"],
  [2.087, "ring"],
  [2.147, "ring"],
  [2.207, "ring"],
  [2.269, "edge"],
  [2.326, "f"],
];

/** Half of every ring of one role, in the ring frame (centre 0 0, tilt applied by the group). */
function ringHalves(role, side) {
  const sweep = side === "back" ? 1 : 0;
  return RINGS.filter(([, kind]) => kind === role)
    .map(([radius]) => {
      const rx = radius * R;
      const ry = radius * R * sinB;
      return `M${fmt(-rx)} 0A${fmt(rx)} ${fmt(ry)} 0 0 ${sweep} ${fmt(rx)} 0`;
    })
    .join("");
}

const ringRoles = ["faint", "ring", "edge", "f"];
const rings = {
  back: ringRoles.map((role) => ({ role, d: ringHalves(role, "back") })),
  front: ringRoles.map((role) => ({ role, d: ringHalves(role, "front") })),
};

// Latitude circles on the lit side, front halves (the 75 deg circle is seen
// whole), and the night side: a 50 deg phase, the Sun low on the left.
const parallels = [];
const equator = [];
for (const latitude of [-60, -45, -30, -15, 0, 15, 30, 45, 60, 75]) {
  const radians = (latitude * Math.PI) / 180;
  const rx = R * Math.cos(radians);
  const ry = R * Math.cos(radians) * sinB;
  const cy = -R * 0.902 * Math.sin(radians) * cosB;
  const d =
    latitude >= 71
      ? `M${fmt(-rx)} ${fmt(cy)}A${fmt(rx)} ${fmt(ry)} 0 1 0 ${fmt(rx)} ${fmt(cy)}A${fmt(rx)} ${fmt(ry)} 0 1 0 ${fmt(-rx)} ${fmt(cy)}`
      : `M${fmt(-rx)} ${fmt(cy)}A${fmt(rx)} ${fmt(ry)} 0 0 0 ${fmt(rx)} ${fmt(cy)}`;
  (latitude === 0 ? equator : parallels).push(d);
}

const phase = Math.cos((50 * Math.PI) / 180);
const night = `M0 ${-R}A${R} ${R} 0 0 1 0 ${R}A${fmt(R * phase)} ${R} 0 0 0 0 ${-R}Z`;

// ---------------------------------------------------------------- moons

// Mean orbital radii in planet radii; where each moon stands on the plate.
const MOONS = [
  { id: "mimas", radius: 3.08, angle: 212 },
  { id: "enceladus", radius: 3.95, angle: 318 },
  { id: "tethys", radius: 4.89, angle: 157 },
];

const moons = MOONS.map((moon) => {
  const angle = (moon.angle * Math.PI) / 180;
  const [x, y] = toPlate(moon.radius * R * Math.cos(angle), moon.radius * R * Math.sin(angle));
  // The orbit is an ellipse round the planet's centre, tilted with the rings.
  return {
    id: moon.id,
    radius: moon.radius,
    rx: round(moon.radius * R),
    ry: round(moon.radius * R * sinB),
    x: round(x),
    y: round(y),
  };
});

// ---------------------------------------------------------------- outlines

// What the framing keeps off the hero copy: the outer edge of the rings and
// the planet's limb, in plate px.
function outline(rx, ry, count, tilted) {
  const points = [];
  for (let index = 0; index < count; index += 1) {
    const radians = (index / count) * Math.PI * 2;
    const x = rx * Math.cos(radians);
    const y = ry * Math.sin(radians);
    const [px, py] = tilted
      ? [CX + x * cosT + y * sinT, CY - x * sinT + y * cosT]
      : [CX + x, CY + y];
    points.push(round(px), round(py));
  }
  return points;
}

const outerRing = RINGS[RINGS.length - 1][0];
const systemOutline = {
  rings: outline(outerRing * R, outerRing * R * sinB, 40, true),
  planet: outline(R, R * OBLATENESS, 28, true),
};

// ---------------------------------------------------------------- course marks

const hourTicks = steps(-15, 4, 1).map((t) => {
  const state = stateAt(t);
  // The normal on the right of the heading (below the course as it climbs).
  return [t, round(state.x), round(state.y), round(-state.ty, 4), round(state.tx, 4)];
});

// The incoming asymptote: the course the ship would fly without Saturn.
const asymptote = [...toPlate(-2400, -b), ...toPlate(900, -b)].map((value) => round(value));

// The frame along the top edge: planet radii from the centre, along the ring
// plane's major axis, every half radius.
const frameTicks = steps(-12, 6, 0.5).map((k) => [k, round(CX + k * R * cosT)]);

// ---------------------------------------------------------------- stars

// A field well past the plate (framings can shrink the drawing), with a
// minimum spacing, none inside the rings or the planet. Four sizes, two
// brightnesses; each class is one path of dots (zero-length round-capped
// segments), so the field is eight nodes, not hundreds.
const STAR_FIELD = { left: -420, right: 1760, top: -520, bottom: 780, spacing: 21, count: 900 };
const rng = random(20260214);
const stars = [];
const ringBlock = outerRing * R + 14;

function starBlocked(x, y) {
  const dx = x - CX;
  const dy = y - CY;
  const xr = dx * cosT - dy * sinT;
  const yr = dx * sinT + dy * cosT;
  if ((xr / ringBlock) ** 2 + (yr / (ringBlock * sinB + 24)) ** 2 < 1) {
    return true;
  }
  return (xr / (R + 10)) ** 2 + (yr / (R * OBLATENESS + 10)) ** 2 < 1;
}

let tries = 0;
const cell = STAR_FIELD.spacing;
const grid = new Map();
const key = (x, y) => `${Math.floor(x / cell)},${Math.floor(y / cell)}`;
while (stars.length < STAR_FIELD.count && tries < 400000) {
  tries += 1;
  const x = STAR_FIELD.left + rng() * (STAR_FIELD.right - STAR_FIELD.left);
  const y = STAR_FIELD.top + rng() * (STAR_FIELD.bottom - STAR_FIELD.top);
  if (starBlocked(x, y)) {
    continue;
  }
  let crowded = false;
  const gx = Math.floor(x / cell);
  const gy = Math.floor(y / cell);
  for (let i = -1; i <= 1 && !crowded; i += 1) {
    for (let j = -1; j <= 1 && !crowded; j += 1) {
      for (const [sx, sy] of grid.get(`${gx + i},${gy + j}`) ?? []) {
        if ((sx - x) ** 2 + (sy - y) ** 2 < cell * cell) {
          crowded = true;
          break;
        }
      }
    }
  }
  if (crowded) {
    continue;
  }
  const size = rng();
  const sizeClass = size < 0.62 ? 0 : size < 0.86 ? 1 : size < 0.96 ? 2 : 3;
  const bright = rng() < 0.45 ? 1 : 0;
  stars.push([Math.round(x), Math.round(y), sizeClass, bright]);
  const cellKey = key(x, y);
  grid.set(cellKey, [...(grid.get(cellKey) ?? []), [x, y]]);
}

stars.sort((p, q) => p[1] - q[1] || p[0] - q[0]);

// [x0, y0, x1, y1, ...] for each class: size 0-3, dim then bright.
const starClasses = [];
for (let size = 0; size < 4; size += 1) {
  for (const bright of [0, 1]) {
    starClasses.push({
      size,
      bright: bright === 1,
      points: stars
        .filter((star) => star[2] === size && star[3] === bright)
        .flatMap(([x, y]) => [x, y]),
    });
  }
}

// The star tracker's reference star, as the comp has it.
const referenceStar = { x: 1262, y: 112 };

// ---------------------------------------------------------------- the strip

// Velocity against time from T-9 h to T+3 h, in a 1000-wide viewBox: the strip
// stretches it across its columns; labels are HTML placed by percentage. The
// points are the course's samples (x from t, y from v), so only the frame of
// the plot is written here.
function strip(height, base, top) {
  const profile = course.filter(
    (state) => state.t >= STRIP_SPAN.start - 1e-6 && state.t <= STRIP_SPAN.end + 1e-6,
  );
  const vlo = Math.min(...profile.map((state) => state.v)) - 0.6;
  const vhi = Math.max(...profile.map((state) => state.v));
  const X = (t) => (1000 * (t - STRIP_SPAN.start)) / (STRIP_SPAN.end - STRIP_SPAN.start);
  const ticks = steps(STRIP_SPAN.start, STRIP_SPAN.end, 1)
    .map((t) => `M${fmt(X(t))} ${base}v${Math.round(t) % 2 === 0 ? 6 : 3}`)
    .join("");
  return {
    viewBox: `0 0 1000 ${height}`,
    height,
    base,
    top,
    vlo: round(vlo, 3),
    vhi: round(vhi, 3),
    axis: `M0 ${base}H1000`,
    ticks,
  };
}

const stripWide = strip(110, 80.5, 24);
const stripCompact = strip(66, 45.5, 13);

// ---------------------------------------------------------------- write

const HEADER = "// Generated by scripts/generate-space-scene.mjs. Do not edit by hand.\n";

function json(value) {
  return JSON.stringify(value);
}

const flyby = `${HEADER}
/**
 * The Space flyby: the course drawn on the home plate (Plate 02) and the data
 * the article's reading device can draw again. Times in hours from closest
 * approach (negative before it), speeds in km/s, plate coordinates in scene px
 * of the 1440 x 726 plate.
 */

/** [t, x, y, v]: the ship every ${STEP} h: hours, plate px, km/s. */
export type SpaceCourseSample = readonly [t: number, x: number, y: number, v: number];

export const SPACE_PLATE_SIZE = { width: ${PLATE.width}, height: ${PLATE.height} } as const;

export const SPACE_FLYBY = {
  /** Saturn on the plate: centre, equatorial radius (px) and the real one (km). */
  planet: { x: ${CX}, y: ${CY}, radius: ${R}, radiusKm: ${R_KM}, tiltDegrees: ${TILT}, openingDegrees: ${OPENING} },
  eccentricity: ${ECCENTRICITY},
  /** Closest approach from the planet's centre, in planet radii and km. */
  periapsisRadii: ${PERIAPSIS},
  periapsisKm: ${Math.round((PERIAPSIS * R_KM) / 100) * 100},
  /** Speed far out and at closest approach, km/s. */
  vInfinity: ${round(vInfinity, 2)},
  vPeriapsis: ${round(closest.v, 2)},
  /** How far Saturn turns the course, degrees. */
  turnDegrees: ${round((2 * Math.asin(1 / ECCENTRICITY) * 180) / Math.PI, 1)},
  /** The drawn course, hours. */
  span: { start: ${SPAN.start}, end: ${SPAN.end} },
  sampleStep: ${STEP},
  /** Where the comp's wide plate opens (scroll 0 at 1440 x 900). */
  opening: { t: ${OPENING_TIME}, x: ${round(opening.x)}, y: ${round(opening.y)}, v: ${round(opening.v, 2)} },
  closestApproach: { t: 0, x: ${round(closest.x)}, y: ${round(closest.y)}, v: ${round(closest.v, 2)} },
  /** The last correction burn: when, where, the speed then, its delta-v in m/s. */
  burn: { id: "${BURN.id}", t: ${BURN.t}, x: ${round(burn.x)}, y: ${round(burn.y)}, v: ${round(burn.v, 2)}, deltaV: ${BURN.deltaV}, tx: ${round(burn.tx, 4)}, ty: ${round(burn.ty, 4)} },
  /** The Logbook's three transmissions, hours. */
  transmissions: ${json(TRANSMISSIONS)},
} as const;

export const SPACE_COURSE: readonly SpaceCourseSample[] = ${json(
  course.map((state) => [round(state.t, 2), round(state.x), round(state.y), round(state.v, 2)]),
)};
`;

const geometry = `${HEADER}
/**
 * The drawing of the Space plate, in scene px of the 1440 x 726 plate. The
 * planet's parts are in its ring frame: centre 0 0, drawn inside
 * \`translate(${CX} ${CY}) rotate(${-TILT})\`.
 */

/** Stars of one size (0-3) and brightness, as [x0, y0, x1, y1, ...]. */
export type StarClass = {
  readonly size: number;
  readonly bright: boolean;
  readonly points: readonly number[];
};

export const STARS: readonly StarClass[] = ${json(starClasses)};

export const REFERENCE_STAR = ${json(referenceStar)} as const;

export const PLANET = { x: ${CX}, y: ${CY}, rx: ${R}, ry: ${round(R * OBLATENESS, 2)}, tilt: ${-TILT}, nightRotate: -8.5, oblateness: ${OBLATENESS} } as const;

/** Halves of the rings by role, in the ring frame: the back ones under the planet, the front ones over it. */
export const RINGS = ${json(rings)} as const;

/** Latitude circles on the lit side (front halves) and the equator. */
export const PARALLELS = { lines: ${json(parallels.join(""))}, equator: ${json(equator.join(""))} } as const;

/** The night side, drawn inside \`scale(1 ${OBLATENESS}) rotate(-8.5)\`. */
export const NIGHT_SIDE = ${json(night)};

/** Ring division used by the Cassini label: mid-gap radius on the right ansa, plate px. */
export const CASSINI_DIVISION = ${json((() => {
  const [x, y] = toPlate(1.99 * R, 0);
  return { x: round(x), y: round(y) };
})())} as const;

/** Moons: where each stands, and its orbit (an ellipse round the planet's centre, tilted with the rings). */
export const MOONS = ${json(moons)} as const;

/** The incoming asymptote, [x0, y0, x1, y1]. */
export const ASYMPTOTE = ${json(asymptote)} as const;

/** [t, x, y, nx, ny]: an hour tick and the course's normal there. */
export const HOUR_TICKS: readonly (readonly [number, number, number, number, number])[] = ${json(hourTicks)};

/** [k, x]: the top frame, k planet radii from the centre along the ring plane. */
export const FRAME_TICKS: readonly (readonly [number, number])[] = ${json(frameTicks)};

/** Outer ring edge and planet limb, [x0, y0, x1, y1, ...]: kept clear of the hero copy. */
export const SYSTEM_OUTLINE = ${json(systemOutline)} as const;

/** The velocity strip's frame, T${STRIP_SPAN.start} h to T+${STRIP_SPAN.end} h, in a 1000-wide viewBox; v from vlo (base) to vhi (top). */
export const STRIP_SPAN = ${json(STRIP_SPAN)} as const;
export const STRIP_WIDE = ${json(stripWide)} as const;
export const STRIP_COMPACT = ${json(stripCompact)} as const;
`;

writeFileSync(join(OUT_DIR, "spaceFlyby.ts"), flyby);
writeFileSync(join(OUT_DIR, "spaceSceneGeometry.ts"), geometry);

console.log(
  [
    `a ${round(a)} px, b ${round(b)} px, tau ${round(tauHours, 3)} h`,
    `v_inf ${round(vInfinity, 2)} km/s, v_p ${round(closest.v, 2)} km/s at ${round(closest.x)} ${round(closest.y)}`,
    `opening T${OPENING_TIME} h at ${round(opening.x)} ${round(opening.y)}, ${round(opening.v, 2)} km/s`,
    `burn ${round(burn.x)} ${round(burn.y)}, ${round(burn.v, 2)} km/s`,
    `course ${course.length} samples, from ${round(course[0].x)} ${round(course[0].y)} to ${round(course.at(-1).x)} ${round(course.at(-1).y)}`,
    `stars ${stars.length} in ${tries} tries`,
  ].join("\n"),
);
