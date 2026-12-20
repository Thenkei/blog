import {
  altitudeAt,
  profileX,
  profileY,
} from "../../shared/components/parallax/trailJourney";
import { TRAIL_LENGTH, TRAIL_PROFILE } from "../../shared/components/parallax/trailRoute";
import {
  SPACE_COURSE_STRIDE,
  SPACE_COURSE_TABLE,
  SPACE_PERIAPSIS,
  SPACE_PLANET,
} from "../../shared/components/parallax/spaceCourse";
import { SHIP_VIEW_BOX } from "../../shared/components/rocket/RocketShipArtwork";
import { clamp, spreadMarks } from "./readingProgressState";

/**
 * The two reading devices, drawn from the hero scenes' own geometry: the
 * Trail device is the real elevation profile of the route (trailRoute.ts),
 * the Space device the plotted course from T+00:00 to periapsis and the
 * planet (spaceCourse.ts), at one scale. The runner or the ship goes along
 * it as the reader reads. Each section of the article is a numbered stop on
 * the line under the drawing (the ground, the chart's base line), right
 * under the point the runner or the ship has reached when that section's
 * heading comes up, so that neither ever covers a number; stops too close
 * to be read apart are spread as little as they need. Units: the devices'
 * drawing units, one per CSS pixel in the 200px aside.
 */

export type DevicePoint = { readonly x: number; readonly y: number };

/** A section's stop: where it is drawn, and how far along the way it sits. */
export type DeviceStop = DevicePoint & { readonly number: number };

/** The stops' rings: radius, the current one's ink circle, and the least distance between two centres. */
export const STOP_RADIUS = 5.6;
export const STOP_HALO = STOP_RADIUS + 2.8;
export const STOP_GAP = 2 * STOP_RADIUS + 1.4;

/** Room the current stop takes on either side of its line: its ink circle and half its stroke. */
const STOP_ROOM = STOP_HALO + 0.5;

function at(values: readonly number[], index: number): number {
  return values[index] ?? 0;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function pathNumber(value: number): string {
  return value.toFixed(1);
}

// ---------------------------------------------------------------- Trail
/**
 * The Trail device: 200 by 84. The profile stands on the ground line, which
 * carries the stops; the trailhead (1391 m, its lowest point) is 15.5 units
 * above that line, so that the runner (radius 5.6 with its stroke) always
 * clears the current stop's ink circle (STOP_ROOM). A flag on the pass.
 */
export const TRAIL_DEVICE = {
  width: 200,
  height: 84,
  ground: 75,
  box: { x0: 9, x1: 189, top: 23, bottom: 62, minAltitude: 1300, maxAltitude: 2700 },
} as const;

const TRAIL_POINTS = TRAIL_PROFILE.length / 2;

function trailPoint(distance: number): DevicePoint {
  return {
    x: profileX(distance, TRAIL_DEVICE.box),
    y: profileY(altitudeAt(distance), TRAIL_DEVICE.box),
  };
}

/** The profile as a line, from the trailhead to the pass. */
export function trailProfilePath(): string {
  const parts: string[] = [];
  for (let i = 0; i < TRAIL_POINTS; i += 1) {
    const x = profileX(at(TRAIL_PROFILE, i * 2), TRAIL_DEVICE.box);
    const y = profileY(at(TRAIL_PROFILE, i * 2 + 1), TRAIL_DEVICE.box);
    parts.push(`${pathNumber(x)} ${pathNumber(y)}`);
  }
  return `M${parts.join("L")}`;
}

/** The hill under the profile, closed on the ground line. */
export function trailAreaPath(): string {
  const { x0, x1 } = TRAIL_DEVICE.box;
  return `${trailProfilePath()}L${x1} ${TRAIL_DEVICE.ground}L${x0} ${TRAIL_DEVICE.ground}Z`;
}

/** The pass, where the flag stands. */
export const TRAIL_DEVICE_PASS: DevicePoint = trailPoint(TRAIL_LENGTH);

/** The runner at a progress (0 to 1): distance walked in map units, and its point. */
export function trailRunnerAt(progress: number): DevicePoint & { readonly distance: number } {
  const distance = clamp(progress, 0, 1) * TRAIL_LENGTH;
  return { ...trailPoint(distance), distance };
}

/**
 * The sections' stops on the ground line, each under the point the runner
 * has reached when its section starts, spread along the line where they crowd.
 */
export function trailStops(marks: readonly number[]): DeviceStop[] {
  const { x0, x1 } = TRAIL_DEVICE.box;
  const xs = spreadMarks(
    marks.map((mark) => trailRunnerAt(mark).x),
    STOP_GAP,
    x0,
    x1,
  );
  return xs.map((x, index) => ({ x, y: TRAIL_DEVICE.ground, number: index + 1 }));
}

// ---------------------------------------------------------------- Space
/**
 * The Space device: the chart's course from T+00:00 (bottom left) to
 * periapsis (right), rising toward the planet above it, at 0.16 pixel per
 * chart unit, the whole globe in view; under it, the base line that carries
 * the stops, low enough for the ship (24 pixels long) to clear the current
 * stop's ink circle where the course runs lowest. 200 by 110.
 */
const SPACE_SCALE = 0.16;
const SPACE_LEFT = 9;
const SPACE_TOP = 2;

/** The ship's box on the device, in pixels: 24 long, at the drawing's proportions. */
export const SPACE_DEVICE_SHIP = {
  width: 24,
  height: (24 * SHIP_VIEW_BOX.height) / SHIP_VIEW_BOX.width,
} as const;

type CourseRow = { x: number; y: number; hours: number; heading: number; arc: number };

function courseRows(): CourseRow[] {
  const rows: CourseRow[] = [];
  const count = SPACE_COURSE_TABLE.length / SPACE_COURSE_STRIDE;
  let arc = 0;
  for (let i = 0; i < count; i += 1) {
    const hours = at(SPACE_COURSE_TABLE, i * SPACE_COURSE_STRIDE + 2);
    if (hours < 0 || hours > SPACE_PERIAPSIS.hours + 1e-6) continue;
    const x = at(SPACE_COURSE_TABLE, i * SPACE_COURSE_STRIDE);
    const y = at(SPACE_COURSE_TABLE, i * SPACE_COURSE_STRIDE + 1);
    const previous = rows[rows.length - 1];
    if (previous) arc += Math.hypot(x - previous.x, y - previous.y);
    rows.push({ x, y, hours, heading: at(SPACE_COURSE_TABLE, i * SPACE_COURSE_STRIDE + 3), arc });
  }
  return rows;
}

const COURSE = courseRows();
const COURSE_START = COURSE[0] ?? { x: 0, y: 0, hours: 0, heading: 0, arc: 0 };
const COURSE_LENGTH = COURSE[COURSE.length - 1]?.arc ?? 1;
const COURSE_LOWEST = COURSE.reduce((lowest, row) => Math.max(lowest, row.y), COURSE_START.y);
const PLANET_TOP = SPACE_PLANET.y - SPACE_PLANET.r;

const SPACE_BASE = Math.ceil(
  SPACE_TOP + (COURSE_LOWEST - PLANET_TOP) * SPACE_SCALE + SPACE_DEVICE_SHIP.height / 2 + 1 + STOP_ROOM,
);

export const SPACE_DEVICE = {
  width: 200,
  height: Math.ceil(SPACE_BASE + STOP_ROOM + 1),
  /** The base line, which carries the stops. */
  base: SPACE_BASE,
  scale: SPACE_SCALE,
} as const;

/** The chart's units into the device's: `translate(x y) scale(k)`. */
export const SPACE_DEVICE_TRANSFORM = {
  x: SPACE_LEFT - COURSE_START.x * SPACE_SCALE,
  y: SPACE_TOP - PLANET_TOP * SPACE_SCALE,
  scale: SPACE_SCALE,
} as const;

export function spaceDevicePoint(x: number, y: number): DevicePoint {
  return {
    x: SPACE_DEVICE_TRANSFORM.x + x * SPACE_SCALE,
    y: SPACE_DEVICE_TRANSFORM.y + y * SPACE_SCALE,
  };
}

/** Where the ship sets off and where it arrives, in the device. */
export const SPACE_DEVICE_START: DevicePoint = spaceDevicePoint(COURSE_START.x, COURSE_START.y);
export const SPACE_DEVICE_PERIAPSIS: DevicePoint = spaceDevicePoint(
  SPACE_PERIAPSIS.x,
  SPACE_PERIAPSIS.y,
);

/** The ship on the course after `arc` chart units: position, clock and heading. */
function courseAt(arc: number): { x: number; y: number; hours: number; heading: number } {
  const target = clamp(arc, 0, COURSE_LENGTH);
  let lo = 0;
  let hi = COURSE.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if ((COURSE[mid]?.arc ?? 0) <= target) lo = mid;
    else hi = mid;
  }
  const a = COURSE[lo] ?? COURSE_START;
  const b = COURSE[hi] ?? a;
  const t = b.arc > a.arc ? (target - a.arc) / (b.arc - a.arc) : 0;
  return {
    x: lerp(a.x, b.x, t),
    y: lerp(a.y, b.y, t),
    hours: lerp(a.hours, b.hours, t),
    heading: lerp(a.heading, b.heading, t),
  };
}

/**
 * The ship at a progress (0 to 1): it covers the course at an even pace
 * (distance along the course is linear with reading), so its clock runs
 * slow on the long straight and fast near the planet, as a flyby does.
 */
export function spaceShipAt(
  progress: number,
): DevicePoint & { readonly hours: number; readonly heading: number } {
  const pose = courseAt(clamp(progress, 0, 1) * COURSE_LENGTH);
  return { ...spaceDevicePoint(pose.x, pose.y), hours: pose.hours, heading: pose.heading };
}

/**
 * The sections' stops on the base line, each under the point the ship has
 * reached when its section starts (the course runs left to right, so the
 * order holds), spread along the line where they crowd.
 */
export function spaceStops(marks: readonly number[]): DeviceStop[] {
  const xs = spreadMarks(
    marks.map((mark) => spaceShipAt(mark).x),
    STOP_GAP,
    spaceShipAt(0).x,
    spaceShipAt(1).x,
  );
  return xs.map((x, index) => ({ x, y: SPACE_DEVICE.base, number: index + 1 }));
}
