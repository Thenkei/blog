import { useTranslation } from "react-i18next";
import {
  SPACE_CHART_DEEP_SKY,
  SPACE_CHART_FAR,
  SPACE_CHART_LETTERING,
  SPACE_CHART_PLANET,
  type SpaceChartPath,
  type SpaceChartText,
} from "./spaceChartGeometry";
import { CHART_EXTENT } from "./spaceJourney";

/**
 * Chart II, the sky around Taurus and Orion (its own chunk, see
 * loadSpaceScene.ts): the Milky Way, the graticule, the ecliptic, the
 * constellation figures, the stars by magnitude, the lettering and the
 * ringed planet engraved on the ecliptic. The course and the ship are drawn
 * over it by SpacePlate. Geometry from scripts/generate-space-scene.mjs;
 * inks in scene-space.css.
 */

export const SPACE_CHART_VIEW_BOX = `${CHART_EXTENT.x} ${CHART_EXTENT.y} ${CHART_EXTENT.width} ${CHART_EXTENT.height}`;
const ECLIPTIC_ID = "space-chart-ecliptic";

/** Star names with a French form; the others are the same in both languages. */
const NAMED_STARS = ["Aldebaran", "Betelgeuse", "Pleiades", "Saiph"] as const;

function ChartPath({ path }: { path: SpaceChartPath }) {
  return (
    <path
      className={path.cls}
      d={path.d}
      id={path.id ? ECLIPTIC_ID : undefined}
      fillRule={path.evenOdd ? "evenodd" : undefined}
      strokeWidth={path.width}
    />
  );
}

function Lettering({
  items,
  className,
  name = (text) => text,
}: {
  items: readonly SpaceChartText[];
  className: string;
  name?: (text: string) => string;
}) {
  return (
    <>
      {items.map((item) => (
        <text
          key={`${item.text}-${item.x}`}
          className={className}
          x={item.x}
          y={item.y}
          textAnchor={item.anchor}
        >
          {name(item.text)}
        </text>
      ))}
    </>
  );
}

export function SpaceChart() {
  const { t } = useTranslation();
  const starName = (text: string) =>
    (NAMED_STARS as readonly string[]).includes(text) ? t(`space.chart.stars.${text}`) : text;
  const { coords, eclipticDegrees, eclipticOffset, constellations, stars, bayer, deepSky } =
    SPACE_CHART_LETTERING;
  const planet = SPACE_CHART_PLANET;

  return (
    <svg
      className="space-chart"
      viewBox={SPACE_CHART_VIEW_BOX}
      preserveAspectRatio="xMinYMin meet"
      aria-hidden="true"
      focusable="false"
    >
      <g className="s-far">
        {SPACE_CHART_FAR.map((path) => (
          <ChartPath key={`${path.cls}-${path.width ?? 0}`} path={path} />
        ))}
        <g className="s-dso">
          {SPACE_CHART_DEEP_SKY.circles.map((circle) => (
            <circle key={circle.cx} cx={circle.cx} cy={circle.cy} r={circle.r} />
          ))}
          {SPACE_CHART_DEEP_SKY.squares.map((square) => (
            <rect key={square.x} x={square.x} y={square.y} width={square.size} height={square.size} />
          ))}
        </g>
      </g>
      <g className="s-labels">
        <Lettering items={coords} className="s-coord" />
        <Lettering items={eclipticDegrees} className="s-coord ecl" />
        <text className="s-line-name" dy={-6}>
          <textPath href={`#${ECLIPTIC_ID}`} startOffset={eclipticOffset}>
            {t("space.chart.ecliptic")}
          </textPath>
        </text>
        <Lettering items={constellations} className="s-const" />
        <Lettering items={stars} className="s-star-name" name={starName} />
        <Lettering items={bayer} className="s-bayer" />
        <Lettering items={deepSky} className="s-dso-name" />
      </g>
      <g className="s-planet">
        {planet.back.map((path) => (
          <ChartPath key={path.cls} path={path} />
        ))}
        <circle className="s-globe" cx={planet.globe.cx} cy={planet.globe.cy} r={planet.globe.r} />
        {planet.bands.map((path) => (
          <ChartPath key={path.cls} path={path} />
        ))}
        {planet.hatch.map((path) => (
          <ChartPath key={path.cls} path={path} />
        ))}
        <circle className="s-limb" cx={planet.globe.cx} cy={planet.globe.cy} r={planet.globe.r} />
        {/* The near rings, twice: a paper halo over the globe, then the ink. */}
        {planet.front.map((path) => (
          <path key={`${path.cls}-halo`} className={`${path.cls} front-halo`} d={path.d} />
        ))}
        {planet.front.map((path) => (
          <ChartPath key={path.cls} path={path} />
        ))}
      </g>
    </svg>
  );
}
