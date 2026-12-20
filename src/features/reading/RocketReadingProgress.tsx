import { memo, useId, useMemo, type CSSProperties } from "react";
import { useTranslation } from "react-i18next";
import { SPACE_COURSE } from "../../shared/components/parallax/spaceCourse";
import { SPACE_SCENE_GEOMETRY as SCENE } from "../../shared/components/parallax/spaceSceneGeometry";
import {
  locateShip,
  pointOnCourse,
} from "../../shared/components/parallax/useRocketCamera";
import { SpaceShipMark } from "../../shared/components/rocket/RocketShipArtwork";
import { computeFlightState, spreadMarks } from "./readingProgressState";
import {
  RAIL_VIEW_HEIGHT,
  RAIL_VIEW_WIDTH,
  RING_GAP,
  SectionRings,
  type RailPoint,
  type ReadingRailProps,
} from "./readingRail";

/**
 * The flight: the Space theme's reading rail. The ship flies the home
 * scene's own course, from the ringed planet at the foot of the rail to the
 * moon's orbit at its top, placed by the scene's own helper, linear with
 * reading. Space has no up: the course, the moon and their distances are the
 * scene's, turned so the course climbs the rail. The planet is the scene's
 * planet in miniature, as a map shows a town; its light still comes from the
 * upper left, as on the home page.
 */

const COURSE_POINTS = SPACE_COURSE.points;
const START = { x: COURSE_POINTS[0] ?? 0, y: COURSE_POINTS[1] ?? 0 };
const END = {
  x: COURSE_POINTS[COURSE_POINTS.length - 2] ?? 0,
  y: COURSE_POINTS[COURSE_POINTS.length - 1] ?? 0,
};
/**
 * The turn that makes the course's chord rise up the rail, leaning a little
 * to the right as it does on the home page, in radians.
 */
const LEAN = (10 * Math.PI) / 180;
const TURN = -Math.PI / 2 + LEAN - Math.atan2(END.y - START.y, END.x - START.x);
const TURN_DEGREES = (TURN * 180) / Math.PI;

/** Where the ship leaves the planet, and the room the moon's orbit keeps above. */
const LAUNCH_Y = 388;
const TOP_MARGIN = 8;
const PLANET_RADIUS = 28;
/** The ship leaves from the planet's upper right, just off its limb. */
const LAUNCH_ANGLE = (-52 * Math.PI) / 180;
const SHIP_SCALE = 0.6;
const MOON_EMPHASIS = 1.5;

function turn(x: number, y: number): RailPoint {
  const dx = x - START.x;
  const dy = y - START.y;
  return {
    x: dx * Math.cos(TURN) - dy * Math.sin(TURN),
    y: dx * Math.sin(TURN) + dy * Math.cos(TURN),
  };
}

const TURNED_COURSE: RailPoint[] = [];
for (let index = 0; index + 1 < COURSE_POINTS.length; index += 2) {
  TURNED_COURSE.push(turn(COURSE_POINTS[index] ?? 0, COURSE_POINTS[index + 1] ?? 0));
}
const TURNED_MOON = turn(SCENE.moon.x, SCENE.moon.y);
const COURSE_SCALE =
  (LAUNCH_Y - TOP_MARGIN) /
  -Math.min(...TURNED_COURSE.map((point) => point.y), TURNED_MOON.y - SCENE.moon.orbit);
const COURSE_LEFT = Math.min(
  ...TURNED_COURSE.map((point) => point.x),
  TURNED_MOON.x - SCENE.moon.orbit,
);
const COURSE_RIGHT = Math.max(
  ...TURNED_COURSE.map((point) => point.x),
  TURNED_MOON.x + SCENE.moon.orbit,
);
const PLANET_SCALE = PLANET_RADIUS / SCENE.planet.r;
/** The planet's centre, from the launch point: the ship leaves just off its limb. */
const PLANET_OFFSET = {
  x: -(PLANET_RADIUS + 3) * Math.cos(LAUNCH_ANGLE),
  y: -(PLANET_RADIUS + 3) * Math.sin(LAUNCH_ANGLE),
};

/** The scene's rings, as ellipses around the miniature planet (rail units). */
const RINGS = SCENE.rings.map((ring) => {
  const [rx = 0, ry = 0] = (ring.d.match(/A(-?[\d.]+) (-?[\d.]+)/) ?? [])
    .slice(1)
    .map(Number);
  return {
    rx: Math.round(rx * PLANET_SCALE * 100) / 100,
    ry: Math.round(ry * PLANET_SCALE * 100) / 100,
    opacity: ring.opacity,
  };
});
/** Half the width of the widest ring, tilted as on the home page. */
const RING_REACH = Math.max(
  PLANET_RADIUS,
  ...RINGS.map((ring) => {
    const tilt = (SCENE.tilt * Math.PI) / 180;
    return Math.hypot(ring.rx * Math.cos(tilt), ring.ry * Math.sin(tilt));
  }),
);

/** The planet with its rings, the course and the moon's orbit, centred across the rail. */
const LAUNCH_X = (() => {
  const left = Math.min(COURSE_LEFT * COURSE_SCALE, PLANET_OFFSET.x - RING_REACH);
  const right = Math.max(COURSE_RIGHT * COURSE_SCALE, PLANET_OFFSET.x + RING_REACH);
  return RAIL_VIEW_WIDTH / 2 - (left + right) / 2;
})();

function toRail(x: number, y: number): RailPoint {
  const turned = turn(x, y);
  return {
    x: LAUNCH_X + turned.x * COURSE_SCALE,
    y: LAUNCH_Y + turned.y * COURSE_SCALE,
  };
}

const round = (value: number) => Math.round(value * 100) / 100;

const COURSE_TRANSFORM =
  `translate(${round(LAUNCH_X)} ${LAUNCH_Y}) rotate(${round(TURN_DEGREES)}) ` +
  `scale(${round(COURSE_SCALE * 10000) / 10000}) translate(${-START.x} ${-START.y})`;
/** Rail units, for strokes drawn in the course's (scene) units. */
const inCourse = (value: number) => round(value / COURSE_SCALE);

const MOON = toRail(SCENE.moon.x, SCENE.moon.y);

/**
 * The scene's own stars, turned with the course: those that fall in the
 * rail, clear of the planet and its rings, the moon's orbit and the course.
 */
const STAR_CLEARANCE = 7;
const COURSE_IN_RAIL = TURNED_COURSE.filter((_, index) => index % 3 === 0).map(
  (point) => ({
    x: LAUNCH_X + point.x * COURSE_SCALE,
    y: LAUNCH_Y + point.y * COURSE_SCALE,
  }),
);

function isClearSky(point: RailPoint): boolean {
  const inside =
    point.x > 4 &&
    point.x < RAIL_VIEW_WIDTH - 4 &&
    point.y > 4 &&
    point.y < RAIL_VIEW_HEIGHT - 4;
  const nearPlanet =
    Math.hypot(point.x - (LAUNCH_X + PLANET_OFFSET.x), point.y - (LAUNCH_Y + PLANET_OFFSET.y)) <
    RING_REACH + STAR_CLEARANCE;
  const nearMoon =
    Math.hypot(point.x - MOON.x, point.y - MOON.y) <
    SCENE.moon.orbit * COURSE_SCALE + STAR_CLEARANCE;
  const nearCourse = COURSE_IN_RAIL.some(
    (course) => Math.hypot(point.x - course.x, point.y - course.y) < STAR_CLEARANCE,
  );
  return inside && !nearPlanet && !nearMoon && !nearCourse;
}

function starPath(points: readonly number[]): string {
  let d = "";
  for (let index = 0; index + 1 < points.length; index += 2) {
    const point = toRail(points[index] ?? 0, points[index + 1] ?? 0);
    if (isClearSky(point)) {
      d += `M${round(point.x)} ${round(point.y)}h0`;
    }
  }
  return d;
}

const STARS = [
  ...SCENE.dotSizes.faint.map((size, index) => ({
    radius: round(size * 0.7),
    opacity: 0.55,
    d: starPath(SCENE.stars.faint[index] ?? []),
  })),
  ...SCENE.dotSizes.mid.map((size, index) => ({
    radius: round(size * 0.7),
    opacity: 0.8,
    d: starPath(SCENE.stars.mid[index] ?? []),
  })),
];
const PLANET = {
  x: LAUNCH_X + PLANET_OFFSET.x,
  y: LAUNCH_Y + PLANET_OFFSET.y,
};

/**
 * The wake: the scene's lit pieces of course, behind the ship. The scene's
 * first piece starts a little way out, under the edge of its frame; here
 * the course starts at the planet, so its first stretch is added from the
 * course itself.
 */
const FIRST_PIECE_AT = SCENE.wake[0]?.at ?? 0;
const LAUNCH_STRETCH = (() => {
  const points: string[] = [];
  const steps = Math.ceil((FIRST_PIECE_AT * SPACE_COURSE.length) / SPACE_COURSE.step);
  for (let step = 0; step <= steps; step += 1) {
    const point = pointOnCourse(
      SPACE_COURSE,
      Math.min(step * SPACE_COURSE.step, FIRST_PIECE_AT * SPACE_COURSE.length),
    );
    points.push(`${point.x} ${point.y}`);
  }
  return `M${points.join("L")}`;
})();
const WAKE = [
  { at: 0, share: FIRST_PIECE_AT, d: LAUNCH_STRETCH },
  ...SCENE.wake.map((piece) => ({ at: piece.at, share: SCENE.wakeShare, d: piece.d })),
];

/** Each section's ring on the course, kept a ring's width from the next. */
function placeSectionRings(sections: readonly number[]): RailPoint[] {
  const length = SPACE_COURSE.length * COURSE_SCALE;
  return spreadMarks(
    sections.map((start) => (start / 100) * length),
    RING_GAP,
    length,
  ).map((distance) => {
    const point = pointOnCourse(SPACE_COURSE, distance / COURSE_SCALE);
    return toRail(point.x, point.y);
  });
}

/** Everything that does not move: the planet, the moon and its orbit, the course. */
const FlightScenery = memo(function FlightScenery({ id }: { id: string }) {
  const ref = (name: string) => `url(#${id}-${name})`;
  const { planet, planetGlow, moon, bands, tilt } = SCENE;
  const glow = {
    cx: round(PLANET.x + (planetGlow.cx - planet.cx) * PLANET_SCALE),
    cy: round(PLANET.y + (planetGlow.cy - planet.cy) * PLANET_SCALE),
    r: round(planetGlow.r * PLANET_SCALE),
  };
  const ringTransform = `translate(${round(PLANET.x)} ${round(PLANET.y)}) rotate(${tilt})`;

  return (
    <>
      <defs>
        {/* The planet's body is drawn in scene units (scaled down), the
            limb in rail units: each gradient in its own. */}
        <radialGradient
          id={`${id}-planet`}
          gradientUnits="userSpaceOnUse"
          cx={planetGlow.cx}
          cy={planetGlow.cy}
          r={planetGlow.r}
        >
          <stop offset="0" stopColor="#0a0b1d" />
          <stop offset="0.62" stopColor="#0a0b1d" />
          <stop offset="0.74" stopColor="#0f1030" />
          <stop offset="0.82" stopColor="#191a47" />
          <stop offset="0.88" stopColor="#2b2c69" />
          <stop offset="0.925" stopColor="#4b4a92" />
          <stop offset="0.955" stopColor="#7b76b6" />
          <stop offset="0.978" stopColor="#b6a4c8" />
          <stop offset="0.992" stopColor="#e6cfc8" />
          <stop offset="1" stopColor="#f7e7d2" />
        </radialGradient>
        <radialGradient
          id={`${id}-limb`}
          gradientUnits="userSpaceOnUse"
          cx={glow.cx}
          cy={glow.cy}
          r={round((planetGlow.r + 4) * PLANET_SCALE)}
        >
          <stop offset="0.86" stopColor="#fff6e8" stopOpacity="0" />
          <stop offset="0.93" stopColor="#fff6e8" stopOpacity="0.3" />
          <stop offset="1" stopColor="#fff6e8" stopOpacity="0.95" />
        </radialGradient>
        <radialGradient
          id={`${id}-moon`}
          gradientUnits="userSpaceOnUse"
          cx={moon.x + 11}
          cy={moon.y + 13}
          r="42"
        >
          <stop offset="0" stopColor="#15163a" />
          <stop offset="0.5" stopColor="#23245a" />
          <stop offset="0.78" stopColor="#6e6aa8" />
          <stop offset="0.94" stopColor="#d9c6c6" />
          <stop offset="1" stopColor="#f7e7d2" />
        </radialGradient>
      </defs>

      <g className="reading-flight-stars">
        {STARS.map((group) =>
          group.d ? (
            <path
              key={group.radius}
              d={group.d}
              strokeWidth={group.radius * 2}
              strokeOpacity={group.opacity}
            />
          ) : null,
        )}
      </g>

      <g className="reading-flight-planet">
        <g className="reading-flight-rings-back" transform={ringTransform}>
          {RINGS.map((ring) => (
            <path
              key={ring.rx}
              d={`M${-ring.rx} 0A${ring.rx} ${ring.ry} 0 0 1 ${ring.rx} 0`}
              strokeOpacity={ring.opacity * 0.6}
            />
          ))}
        </g>
        <g
          transform={
            `translate(${round(PLANET.x)} ${round(PLANET.y)}) scale(${PLANET_SCALE}) ` +
            `translate(${-planet.cx} ${-planet.cy})`
          }
        >
          <circle cx={planet.cx} cy={planet.cy} r={planet.r} fill={ref("planet")} />
          <g fill="#0a0b1d">
            {bands.map((band) => (
              <path key={band.d} d={band.d} fillOpacity={band.opacity} />
            ))}
          </g>
        </g>
        <circle
          cx={round(PLANET.x)}
          cy={round(PLANET.y)}
          r={PLANET_RADIUS}
          fill="none"
          stroke={ref("limb")}
          strokeWidth="0.9"
        />
        <g className="reading-flight-rings-front" transform={ringTransform}>
          {RINGS.map((ring) => (
            <path
              key={ring.rx}
              d={`M${ring.rx} 0A${ring.rx} ${ring.ry} 0 0 1 ${-ring.rx} 0`}
              strokeOpacity={ring.opacity}
            />
          ))}
        </g>
      </g>

      <g
        className="reading-flight-moon"
        transform={
          `translate(${round(MOON.x)} ${round(MOON.y)}) scale(${round(COURSE_SCALE * 10000) / 10000}) ` +
          `translate(${-moon.x} ${-moon.y})`
        }
      >
        <circle
          className="reading-flight-orbit"
          cx={moon.x}
          cy={moon.y}
          r={moon.orbit}
          strokeWidth={inCourse(1)}
          strokeDasharray={`${inCourse(1.5)} ${inCourse(5)}`}
        />
        <circle
          className="reading-flight-orbit-lit"
          cx={moon.x}
          cy={moon.y}
          r={moon.orbit}
          strokeWidth={inCourse(1.1)}
        />
        {/* At rail size the moon is a few pixels wide: its body is drawn
            half as large again, inside its true orbit. */}
        <g
          transform={
            `translate(${moon.x} ${moon.y}) scale(${MOON_EMPHASIS}) ` +
            `translate(${-moon.x} ${-moon.y})`
          }
        >
          <circle cx={moon.x} cy={moon.y} r={moon.r} fill={ref("moon")} />
        </g>
      </g>

      <g transform={COURSE_TRANSFORM}>
        <path
          className="reading-flight-course"
          d={SCENE.flight}
          strokeWidth={inCourse(1.1)}
          strokeDasharray={`${inCourse(1.5)} ${inCourse(5)}`}
        />
      </g>
    </>
  );
});

/** The wake behind the ship; CSS lights each piece from --flight-route. */
const FlightWake = memo(function FlightWake() {
  return (
    <g
      className="reading-flight-wake"
      transform={COURSE_TRANSFORM}
      strokeWidth={inCourse(1.6)}
    >
      {WAKE.map((piece) => (
        <path
          key={piece.at}
          d={piece.d}
          style={
            { "--piece-at": piece.at, "--piece-share": piece.share } as CSSProperties
          }
        />
      ))}
    </g>
  );
});

export function RocketReadingProgress({
  progress,
  sections,
  label,
}: ReadingRailProps) {
  const { t } = useTranslation();
  const id = `flight${useId().replace(/[^\w-]/g, "")}`;
  const rounded = Math.round(progress);
  const readout = t("ui.readingFlight", { progress: rounded });
  const pose = locateShip(SPACE_COURSE, 0, progress / 100, "wide");
  const ship = toRail(pose.x, pose.y);
  const rings = useMemo(() => placeSectionRings(sections), [sections]);

  return (
    <div
      className="reading-rail reading-flight"
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={rounded}
      aria-label={label}
      aria-valuetext={readout}
      data-flight-state={computeFlightState(progress)}
    >
      <svg
        className="reading-rail-drawing"
        viewBox={`0 0 ${RAIL_VIEW_WIDTH} ${RAIL_VIEW_HEIGHT}`}
        aria-hidden="true"
        focusable="false"
        style={{ "--flight-route": pose.routeFraction.toFixed(4) } as CSSProperties}
      >
        <FlightScenery id={id} />
        <FlightWake />
        <SectionRings marks={rings} sections={sections} progress={progress} />
        <g
          className="reading-flight-ship"
          transform={
            `translate(${ship.x.toFixed(1)} ${ship.y.toFixed(1)}) ` +
            `rotate(${(pose.rotate + TURN_DEGREES).toFixed(1)}) scale(${SHIP_SCALE})`
          }
        >
          <SpaceShipMark />
        </g>
      </svg>
      <p className="reading-rail-value" aria-hidden="true">
        {readout}
      </p>
    </div>
  );
}

export default RocketReadingProgress;
