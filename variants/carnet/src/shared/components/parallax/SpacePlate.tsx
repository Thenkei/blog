import { useMemo, type ComponentType } from "react";
import { useTranslation } from "react-i18next";
import { getThemeExclusivePostSummaries } from "../../../features/posts/content";
import { formatLogNumber } from "../../../features/posts/postIndex";
import { normalizeLocale } from "../../routing";
import { RocketShipArtwork } from "../rocket/RocketShipArtwork";
import {
  SPACE_COURSE_PATH,
  SPACE_COURSE_TICKS,
  SPACE_FIXES,
  SPACE_FLOWN_BEFORE,
  SPACE_FLOWN_PIECES,
  SPACE_PERIAPSIS,
} from "./spaceCourse";
import {
  CHART_EXTENT,
  FIX_LABEL,
  PERIAPSIS_LABEL,
  formatShipReadout,
} from "./spaceJourney";

/**
 * The Space plate: Chart II printed inside a ticked neatline, the sky moving
 * under a camera inside it, the ship over it at reading size, and (on a wide
 * stage) the caption and the legend set on the sheet. The sky is a lazy
 * chunk (`Chart`): until it arrives the plate shows the course, its fixes and
 * the ship on the indigo paper.
 *
 * Layers inside the window, bottom to top: the chart, then the course (both
 * inside `.rocket-camera`, moved as one), then the ship and its readout.
 * Everything in the window is decoration (`aria-hidden`): the fixes stand
 * for the Logbook's three posts, which the page lists below; the hero's
 * signal link is the only control.
 */

const VIEW_BOX = `${CHART_EXTENT.x} ${CHART_EXTENT.y} ${CHART_EXTENT.width} ${CHART_EXTENT.height}`;

export type LogbookFix = {
  /** The fix's number on the course (1 to 3), the post's place in the log. */
  readonly n: number;
  readonly x: number;
  readonly y: number;
  readonly title: string;
};

/**
 * The fixes of the course that stand for a post of the Logbook, with the
 * post's title: the posts are numbered by their place in the log, and a fix
 * without a post is not drawn.
 */
function useLogbookFixes(): LogbookFix[] {
  const { i18n } = useTranslation();
  const locale = normalizeLocale(i18n.language);
  return useMemo(() => {
    const posts = getThemeExclusivePostSummaries(locale, "rocket");
    return SPACE_FIXES.flatMap((fix) => {
      const post = posts.find(
        (candidate, index) => (candidate.seriesOrder ?? index + 1) === fix.n,
      );
      return post ? [{ n: fix.n, x: fix.x, y: fix.y, title: post.title }] : [];
    });
  }, [locale]);
}

function useRadius() {
  const { i18n } = useTranslation();
  return new Intl.NumberFormat(i18n.language, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(SPACE_PERIAPSIS.radius);
}

/** The course, its hour ticks, the fixes and the periapsis: drawn over the chart. */
function SpaceCourseLayer({ fixes }: { fixes: readonly LogbookFix[] }) {
  const { t } = useTranslation();
  const radius = useRadius();
  const periapsis = SPACE_PERIAPSIS;
  return (
    <svg
      className="rocket-course"
      viewBox={VIEW_BOX}
      preserveAspectRatio="xMinYMin meet"
      focusable="false"
    >
      <path className="s-course-halo" d={SPACE_COURSE_PATH} />
      <path className="s-course-plan" d={SPACE_COURSE_PATH} />
      <path className="s-course-ticks" d={SPACE_COURSE_TICKS} />
      <path className="s-course-done" d={SPACE_FLOWN_BEFORE} />
      <g className="rocket-course-flown">
        {SPACE_FLOWN_PIECES.map((piece) => (
          <path key={piece.from} className="s-course-done rocket-flown-piece" d={piece.d} />
        ))}
      </g>
      <g className="rocket-periapsis">
        <path className="s-peri" d={periapsis.line} />
        <circle className="s-peri-ring" cx={periapsis.x} cy={periapsis.y} r="4.2" />
        <circle className="s-peri-dot rocket-periapsis-lit" cx={periapsis.x} cy={periapsis.y} r="4.2" />
        <text
          className="s-readout rocket-periapsis-label"
          x={periapsis.x + PERIAPSIS_LABEL.dx}
          y={periapsis.y + PERIAPSIS_LABEL.dy}
        >
          {t("space.periapsis", { radius })}
        </text>
      </g>
      {fixes.map((fix) => (
        <g
          key={fix.n}
          className="rocket-fix"
          data-fix={fix.n}
          transform={`translate(${fix.x} ${fix.y})`}
        >
          <circle className="rocket-fix-ring" r="9.2" />
          <text className="rocket-fix-number" dy="3.7">
            {fix.n}
          </text>
          <g className="rocket-fix-lit">
            <circle r="9.2" />
            <text dy="3.7">{fix.n}</text>
          </g>
          <text className="s-readout fix" y={FIX_LABEL.dy}>
            {t("home.logNumber", { number: formatLogNumber(fix.n) })}
          </text>
        </g>
      ))}
    </svg>
  );
}

/** "CHART II  The flyby: ...": what the plate shows, in words. */
export function SpaceCaption({ className = "" }: { className?: string }) {
  const { t } = useTranslation();
  const radius = useRadius();
  return (
    <p className={`rocket-caption ${className}`.trim()}>
      {/* The count picks "radius" or "radii": 1.6 is plural in English, singular in French. */}
      <b>{t("space.plate")}</b>{" "}
      {t("space.caption", { radius, count: SPACE_PERIAPSIS.radius })}
    </p>
  );
}

/** The leader of each place of the readout, from the ship's side of its box. */
const SHIP_LABELS = [
  { side: "ahead", leader: "M0 26L18 0" },
  { side: "behind", leader: "M18 26L0 0" },
  { side: "below", leader: "M0 0L18 26" },
] as const;

/** Radii of the magnitude key's dots, brightest first (as the stars are drawn). */
const MAGNITUDES = [3.9, 3.1, 2.4, 1.8, 1.3, 0.9] as const;

/** The legend's first cell: the flight plan, the stars' magnitudes, the course's two lines. */
function SpaceKeyCell() {
  const { t } = useTranslation();
  const radius = useRadius();
  return (
    <div className="rocket-legend-cell rocket-legend-key">
      <p className="rocket-legend-head">
        <span className="label">{t("space.flightPlan")}</span>
        <span className="readout">{t("space.flyby", { radius })}</span>
      </p>
      <div className="rocket-legend-foot">
        <svg
          className="rocket-legend-magnitudes"
          viewBox="0 0 150 28"
          role="img"
          aria-label={t("space.magnitudesLabel")}
        >
          {MAGNITUDES.map((r, magnitude) => (
            <g key={magnitude}>
              <circle className="k-star" cx={8 + magnitude * 22} cy="9" r={r} />
              <text className="k-axis" x={8 + magnitude * 22} y="26" textAnchor="middle">
                {magnitude}
              </text>
            </g>
          ))}
          <text className="k-axis" x="126" y="26">
            {t("space.magnitude")}
          </text>
        </svg>
        <ul className="rocket-legend-lines">
          <li>
            <svg className="rocket-legend-line" viewBox="0 0 28 8" aria-hidden="true" focusable="false">
              <path className="k-flown" d="M1.4 4h25.2" />
            </svg>
            <span className="k-name">{t("space.flown")}</span>
          </li>
          <li>
            <svg className="rocket-legend-line" viewBox="0 0 28 8" aria-hidden="true" focusable="false">
              <path className="k-plotted" d="M0 4h28" />
            </svg>
            <span className="k-name">{t("space.plotted")}</span>
          </li>
        </ul>
      </div>
    </div>
  );
}

/**
 * The legend's second cell: the fixes and the posts they stand for. A ring
 * fills as the ship passes its fix. Decoration: the Logbook below lists the
 * same posts, with their links.
 */
function SpaceFixesCell({ fixes }: { fixes: readonly LogbookFix[] }) {
  return (
    <div className="rocket-legend-cell rocket-legend-fixes" aria-hidden="true">
      <ol className="rocket-legend-list">
        {fixes.map((fix) => (
          <li key={fix.n} data-fix={fix.n}>
            <span className="ring rocket-legend-ring">
              {fix.n}
              <span className="rocket-legend-ring-lit">{fix.n}</span>
            </span>
            <span className="rocket-legend-name">{fix.title}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}

/**
 * The legend of the chart: the flight plan with the stars' magnitudes and
 * the course's key, then the fixes with the posts they stand for. A compact
 * stage sets the key alone after the scene (`cells="key"`): the Logbook
 * follows it at once.
 */
export function SpaceLegend({
  className = "",
  cells = "both",
}: {
  className?: string;
  cells?: "both" | "key";
}) {
  const { t } = useTranslation();
  const fixes = useLogbookFixes();
  return (
    <div
      className={`rocket-legend ${className}`.trim()}
      role="group"
      aria-label={t("space.legend")}
    >
      <SpaceKeyCell />
      {cells === "both" && fixes.length > 0 ? <SpaceFixesCell fixes={fixes} /> : null}
    </div>
  );
}

/**
 * The plate. `Chart` is the lazy sky (null until its chunk arrives); when it
 * arrives after the plate was first shown, `fadeInChart` lets it fade in
 * rather than appear at once. The caption comes first in reading order and
 * is set under the plate. Wide, the legend lies on the sheet; compact,
 * ParallaxHero sets its key after the scene, and a phone on its side shows
 * it beside the plate instead.
 */
export function SpacePlate({
  compact,
  Chart,
  fadeInChart,
}: {
  compact: boolean;
  Chart: ComponentType | null;
  fadeInChart: boolean;
}) {
  const { i18n } = useTranslation();
  const fixes = useLogbookFixes();
  const readout = formatShipReadout(0, i18n.language);
  return (
    <>
      <SpaceCaption />
      <div className="rocket-plate">
        <div className="rocket-plate-window">
          <div
            className="rocket-camera"
            aria-hidden="true"
            data-chart-arrival={fadeInChart ? "late" : undefined}
          >
            {Chart ? <Chart /> : null}
            <SpaceCourseLayer fixes={fixes} />
          </div>
          <div className="rocket-ship" aria-hidden="true">
            <RocketShipArtwork className="rocket-ship-on-chart" />
            {/* The readout, in its three places (ahead of the ship, behind
                it, below it): useRocketCamera cross-fades them so that it
                stays clear of the course and inside the window. A compact
                plate has none, as the comp's phone plate. */}
            {compact
              ? null
              : SHIP_LABELS.map(({ side, leader }) => (
                  <span key={side} className="rocket-ship-label" data-side={side}>
                    <svg className="rocket-ship-leader" viewBox="0 0 18 26" focusable="false">
                      <path d={leader} />
                    </svg>
                    <span className="rocket-ship-readout">{readout}</span>
                  </span>
                ))}
          </div>
        </div>
        {compact ? null : <SpaceLegend />}
      </div>
      {/* A phone on its side sets the key beside the plate, under the
          caption (scene-space.css shows it only there). */}
      {compact ? <SpaceLegend className="rocket-legend-pinned" cells="key" /> : null}
    </>
  );
}
