import { useRef, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { SpaceShipShape } from "../rocket/RocketShipArtwork";
import { SPACE_COURSE } from "./spaceCourse";
import { SPACE_SCENE_GEOMETRY as SCENE } from "./spaceSceneGeometry";
import { SHIP_VIEW_BOX, useRocketCamera } from "./useRocketCamera";

type SpaceSceneProps = {
  compact: boolean;
  /**
   * The drawing arrived after the stage was on screen (its chunk was still
   * loading): it then fades in instead of appearing at once.
   */
  late?: boolean | undefined;
  isReducedMotion: boolean;
};

const STAR_INK = "#eeece4";

/** The labels of the course, by the name the camera places them by. */
const COURSE_LABELS = [
  ...SPACE_COURSE.course.waypoints.map((_, index) => `waypoint-${index + 1}`),
  "periapsis",
];
const VEILS = ["copy", "plate", ...COURSE_LABELS];

/**
 * The home plate of the Space theme: a celestial chart in three planes, and
 * the ship on a small layer of its own.
 *
 * - The chart: the sky, a graticule in a conic projection, stars in five
 *   magnitudes, three asterisms, the chart's labels and its legend.
 * - The planet: flat tonal bands, the night side hatched, a ring system and
 *   two moons on dotted orbits.
 * - The course: the plotted trajectory with its time ticks, the flown leg in
 *   segments, three waypoints (the three Logbook transmissions), the closest
 *   approach.
 * - The ship, which flies the course: a layer the size of the ship, so its
 *   motion composites and repaints nothing.
 *
 * The planes share one coordinate system (a 1920 x 1080 scene) and one view
 * box, which the camera (useRocketCamera, part of this chunk) sets for each
 * window before the first paint; the defaults below are the comp's two
 * frames. The chart and the planet never move. The camera moves the ship and
 * lights the course and the waypoints (transform and opacity only), and
 * places the labels, the legend and the quiet zones behind the page's copy
 * when it frames the scene. Decoration: hidden from assistive technology.
 *
 * The planes stand in one element, which a drawing that lands late fades in
 * as one picture: three planes fading on their own would show the far ones
 * through the near ones.
 */
export function SpaceScene({ compact, late = false, isReducedMotion }: SpaceSceneProps) {
  const sceneRef = useRef<HTMLDivElement | null>(null);
  useRocketCamera({ sceneRef, isReducedMotion, compactLayout: compact });

  const viewBox = compact
    ? SPACE_COURSE.viewBox.compact
    : SPACE_COURSE.viewBox.wide;
  const aspect = compact ? "xMaxYMax slice" : "xMaxYMid slice";

  const plane = (name: string, children: ReactNode) => (
    <svg
      className={`rocket-layer rocket-layer-${name}`}
      viewBox={viewBox}
      preserveAspectRatio={aspect}
      aria-hidden="true"
      focusable="false"
    >
      {children}
    </svg>
  );

  return (
    <div
      ref={sceneRef}
      className="space-scene"
      data-arrival={late ? "late" : undefined}
    >
      {plane("space", <ChartPlane />)}
      {plane("planet", <PlanetPlane />)}
      {plane("course", <CoursePlane />)}
      <svg
        className="rocket-ship-layer"
        viewBox={SHIP_VIEW_BOX}
        aria-hidden="true"
        focusable="false"
      >
        <g className="rocket-ship">
          <SpaceShipShape />
        </g>
      </svg>
    </div>
  );
}

function ChartPlane() {
  const { t } = useTranslation();
  const { sky } = SCENE;

  return (
    <>
      <defs>
        <linearGradient
          id="space-sky"
          gradientUnits="userSpaceOnUse"
          x1={sky.gradient.x1}
          y1={sky.gradient.y1}
          x2={sky.gradient.x2}
          y2={sky.gradient.y2}
        >
          {sky.gradient.stops.map((stop) => (
            <stop
              key={stop.offset}
              offset={stop.offset}
              stopColor={stop.color}
            />
          ))}
        </linearGradient>
      </defs>
      <rect
        className="space-sky"
        x={sky.rect.x}
        y={sky.rect.y}
        width={sky.rect.width}
        height={sky.rect.height}
        fill="url(#space-sky)"
      />
      <g className="space-stars" fill="none" stroke={STAR_INK} strokeLinecap="round">
        {SCENE.stars.map((magnitude, index) => (
          <path
            key={index}
            className={`space-stars-${index + 1}`}
            d={magnitude.d}
            strokeWidth={magnitude.width}
            opacity={magnitude.opacity}
          />
        ))}
      </g>
      {SCENE.asterisms.map((asterism, index) => (
        <g key={index} className="space-asterism" data-asterism={index}>
          <path
            className="space-asterism-lines"
            d={asterism.lines}
            fill="none"
            stroke={STAR_INK}
          />
          {asterism.stars.map(([x, y, r]) => (
            <circle
              key={`${x} ${y}`}
              className="space-asterism-star"
              cx={x}
              cy={y}
              r={r}
              fill={STAR_INK}
            />
          ))}
          {asterism.doubles.map(([x, y]) => (
            <circle
              key={`${x} ${y}`}
              className="space-asterism-double"
              cx={x}
              cy={y}
              r={6}
              fill="none"
              stroke={STAR_INK}
            />
          ))}
        </g>
      ))}
      <path className="space-ticks" d={SCENE.ticks} fill="none" stroke={STAR_INK} />
      {/* The quiet zones: sky laid over the stars behind the page's copy,
          the plate's caption and the labels of the course. The camera sizes
          them for each frame; the graticule runs on over them. */}
      {VEILS.map((veil) => (
        <rect
          key={veil}
          className="space-veil"
          data-veil={veil}
          width={0}
          height={0}
          fill="url(#space-sky)"
        />
      ))}
      <g className="space-graticule" fill="none" stroke={STAR_INK}>
        <path className="space-graticule-minor" d={SCENE.graticule.minor} />
        <path className="space-graticule-index" d={SCENE.graticule.index} />
      </g>
      <g className="space-chart-labels">
        {SPACE_COURSE.chart.declinations.map((line) => (
          <text key={line.r} className="space-chart-label" data-declination={line.r} data-fit="out">
            {line.label}
          </text>
        ))}
        {SPACE_COURSE.chart.rightAscensions.map((line) => (
          <text key={line.angle} className="space-chart-label" data-right-ascension={line.angle} data-fit="out">
            {line.label}
          </text>
        ))}
      </g>
      {/* The legend is set in pixels; the camera places it in the bottom
          right corner of the frame and scales it to the scene. */}
      <g className="space-legend" data-fit="out">
        <text className="space-legend-title" x={0} y={4}>
          {t("hero.spaceMagnitudes")}
        </text>
        {SCENE.legend.map((star, index) => (
          <g key={star.label} transform={`translate(${112 + index * 20} 0)`}>
            <circle r={star.r} fill={STAR_INK} />
            <text className="space-legend-number" y={19}>
              {star.label}
            </text>
          </g>
        ))}
      </g>
    </>
  );
}

function PlanetPlane() {
  const { planet } = SCENE;
  const place = `translate(${planet.center.x} ${planet.center.y})`;

  return (
    <>
      <defs>
        <clipPath id="space-disc">
          <circle r={planet.radius} />
        </clipPath>
      </defs>
      <g transform={`${place} rotate(${planet.tilt})`}>
        <path
          className="space-orbits"
          d={planet.orbitsBack}
          fill="none"
          stroke={STAR_INK}
          strokeWidth={0.8}
          strokeDasharray="2 6"
          opacity={0.42}
        />
        <path d={planet.ringBand} fill="#c9d1de" fillRule="evenodd" opacity={0.1} />
        <g className="space-ring" fill="none" stroke={STAR_INK}>
          {planet.ringBack.map((ring) => (
            <path key={ring.d} d={ring.d} strokeWidth={ring.width} opacity={ring.opacity} />
          ))}
        </g>
        <circle r={planet.radius} fill="#64748f" />
        <g clipPath="url(#space-disc)">
          {planet.bands.map((band) => (
            <path key={band.d} d={band.d} fill={band.fill} />
          ))}
          <path d={planet.edges} fill="none" stroke="#e6ebf3" strokeWidth={0.7} opacity={0.34} />
        </g>
      </g>
      <g transform={`${place} rotate(${planet.light})`}>
        <path d={planet.crescent} fill="#0a0f1c" opacity={0.7} />
        <path d={planet.hatch} fill="none" stroke="#05080f" strokeWidth={1.3} opacity={0.6} />
        <path d={planet.penumbra} fill="none" stroke="#0a0f1c" strokeWidth={1} opacity={0.42} />
      </g>
      <circle
        cx={planet.center.x}
        cy={planet.center.y}
        r={planet.radius}
        fill="none"
        stroke={STAR_INK}
        strokeWidth={1}
        opacity={0.5}
      />
      <g transform={`${place} rotate(${planet.tilt})`}>
        <path d={planet.ringFrontBand} fill="#d5dbe6" opacity={0.16} />
        <g className="space-ring space-ring-front" fill="none" stroke={STAR_INK}>
          {planet.ringFront.map((ring) => (
            <path key={ring.d} d={ring.d} strokeWidth={ring.width} opacity={ring.opacity} />
          ))}
        </g>
        <path
          className="space-orbits"
          d={planet.orbitsFront}
          fill="none"
          stroke={STAR_INK}
          strokeWidth={0.8}
          strokeDasharray="2 6"
          opacity={0.5}
        />
        {planet.moons.map((moon) => (
          <g key={moon.x} className="space-moon" transform={`translate(${moon.x} ${moon.y})`}>
            <circle r={moon.r + 6} fill="none" stroke={STAR_INK} strokeWidth={0.8} opacity={0.5} />
            <circle r={moon.r} fill={moon.tone} />
            <path
              d={moon.shade}
              fill="#0a0f1c"
              opacity={0.6}
              transform={`rotate(${planet.light - planet.tilt})`}
            />
          </g>
        ))}
      </g>
    </>
  );
}

function CoursePlane() {
  const { t } = useTranslation();
  const { course } = SCENE;
  const { waypoints } = SPACE_COURSE.course;

  return (
    <g className="rocket-flight-journey">
      <path className="space-course-plan" d={course.d} fill="none" />
      <path className="space-course-ticks" d={course.ticks} fill="none" />
      {/* The flown leg: the camera lights each segment once the ship has
          passed its end. */}
      <g className="rocket-flight-line" fill="none">
        {course.segments.map((d, index) => (
          <path key={index} className="space-course-flown" d={d} />
        ))}
      </g>
      <path className="space-periapsis" d={course.periapsis} fill="none" />
      {waypoints.map((waypoint, index) => (
        <g
          key={waypoint.label}
          className="space-waypoint"
          data-waypoint={index + 1}
          data-at={waypoint.at}
        >
          <circle className="space-waypoint-ring" cx={waypoint.x} cy={waypoint.y} />
          <circle className="space-waypoint-core" cx={waypoint.x} cy={waypoint.y} />
          <circle className="space-waypoint-lit" cx={waypoint.x} cy={waypoint.y} />
        </g>
      ))}
      <g className="space-labels">
        {waypoints.map((waypoint, index) => (
          <text
            key={waypoint.label}
            className="space-label"
            data-label={`waypoint-${index + 1}`}
            data-fit="out"
          >
            <tspan className="space-label-cap">TX</tspan>
            <tspan className="space-label-number" dx="0.45em">
              {waypoint.label}
            </tspan>
          </text>
        ))}
        <text className="space-label space-label-note" data-label="periapsis" data-fit="out">
          {t("hero.spaceClosestApproach")}
        </text>
      </g>
    </g>
  );
}
