import type { ComponentType } from "react";
import { useTranslation } from "react-i18next";
import {
  TRAIL_CHECKPOINTS,
  TRAIL_CLIMB,
  TRAIL_KM_TICKS_PATH,
  TRAIL_LENGTH,
  TRAIL_ROUTE_PATH,
  TRAIL_SHEET,
  TRAIL_SUNRISE,
} from "./trailRoute";
import {
  MAP_EXTENT,
  PROFILE_BOX,
  PROFILE_SEGMENTS,
  ROUTE_SEGMENTS,
  RUNNER_START,
  formatReadout,
  profilePath,
  profileX,
  profileY,
  routePointAt,
} from "./trailJourney";

/**
 * The Trail plate: a printed sheet with a ticked neatline, the map moving
 * under a camera inside it, the runner, and (on a wide stage) the caption and
 * the legend set on the sheet. The map itself is a lazy chunk (`Map`): until
 * it arrives the plate shows the route, its marks and the runner on paper.
 *
 * Layers inside the window, bottom to top: the map and its three lifting
 * sunrise bands and the walked route (all inside `.mountain-camera`, moved
 * as one), then the runner and its readout, kept at reading size.
 */

const VIEW_BOX = `${MAP_EXTENT.x} ${MAP_EXTENT.y} ${MAP_EXTENT.width} ${MAP_EXTENT.height}`;

const START = TRAIL_CHECKPOINTS[0];
const PASS = TRAIL_CHECKPOINTS[TRAIL_CHECKPOINTS.length - 1];
const NUMBERED = TRAIL_CHECKPOINTS.filter(
  (c) => c.id === "cp1" || c.id === "cp2",
);
const START_ANGLE = routePointAt(10).angle;

/** The route, its kilometre ticks, the checkpoints and the flag: drawn above the map. */
function TrailJourneyLayer() {
  return (
    <svg
      className="mountain-trail-journey"
      viewBox={VIEW_BOX}
      preserveAspectRatio="none"
      focusable="false"
    >
      <path className="m-route-halo" d={TRAIL_ROUTE_PATH} />
      <path className="m-route-plan" d={TRAIL_ROUTE_PATH} />
      <path className="m-km" d={TRAIL_KM_TICKS_PATH} />
      <g className="mountain-route-line">
        {ROUTE_SEGMENTS.map((segment) => (
          <path
            key={segment.from}
            className="mountain-route-segment"
            d={segment.d}
          />
        ))}
      </g>
      {START ? (
        <path
          className="m-start"
          transform={`translate(${START.x} ${START.y}) rotate(${START_ANGLE.toFixed(1)})`}
          d="M7.5 0L-5 6.6V-6.6Z"
        />
      ) : null}
      {NUMBERED.map((checkpoint, index) => (
        <g
          key={checkpoint.id}
          className="mountain-checkpoint"
          data-checkpoint={index + 1}
          transform={`translate(${checkpoint.x} ${checkpoint.y})`}
        >
          <circle className="mountain-checkpoint-ring" r="9.2" />
          <text className="mountain-checkpoint-number" dy="3.7">
            {index + 1}
          </text>
          <g className="mountain-checkpoint-lit">
            <circle r="9.2" />
            <text dy="3.7">{index + 1}</text>
          </g>
        </g>
      ))}
      {PASS ? (
        <g
          className="mountain-pass"
          transform={`translate(${PASS.x} ${PASS.y})`}
        >
          <circle className="mountain-pass-lit" r="4.2" />
          <circle className="m-finish" r="4.2" />
          <circle className="m-finish" r="7.6" />
          <path className="m-pole" d="M0 0V-27" />
          <path className="m-pennant" d="M0.4 -27L15 -22.4L0.4 -17.4Z" />
        </g>
      ) : null}
    </svg>
  );
}

/** "km 2.5 · 1705 m" for a legend row. */
function checkpointReadout(
  distance: number,
  altitude: number,
  locale: string,
): string {
  const km = new Intl.NumberFormat(locale, {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  }).format(distance / TRAIL_SHEET.unitsPerKm);
  return `km\u00a0${km} \u00b7 ${Math.round(altitude)}\u00a0m`;
}

function useTrailNumbers() {
  const { t, i18n } = useTranslation();
  const locale = i18n.language;
  const km = new Intl.NumberFormat(locale, {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  }).format(TRAIL_LENGTH / TRAIL_SHEET.unitsPerKm);
  const climb = new Intl.NumberFormat(locale).format(TRAIL_CLIMB);
  return { t, locale, km, climb };
}

function clockParts(minutes: number) {
  const h = Math.floor(minutes / 60);
  const mm = String(minutes % 60).padStart(2, "0");
  return { h: String(h), hh: String(h).padStart(2, "0"), mm };
}

/** "PLATE I  The way up: ...": what the plate shows, in words. */
export function TrailCaption({ className = "" }: { className?: string }) {
  const { t, km, climb } = useTrailNumbers();
  const first = TRAIL_SUNRISE[0];
  const last = TRAIL_SUNRISE[TRAIL_SUNRISE.length - 1];
  return (
    <p className={`mountain-caption ${className}`.trim()}>
      <b>{t("trail.plate")}</b>{" "}
      {t("trail.caption", {
        km,
        climb,
        first: t("trail.time", clockParts(first?.minutes ?? 0)),
        last: t("trail.time", clockParts(last?.minutes ?? 0)),
      })}
    </p>
  );
}

/** The legend's first cell: the true elevation profile, the runner on it. */
function TrailProfileCell() {
  const { t, locale, km, climb } = useTrailNumbers();
  const line = profilePath();
  const box = PROFILE_BOX;
  const start = TRAIL_CHECKPOINTS[0];
  const startX = profileX(0).toFixed(1);
  const startY = profileY(start?.altitude ?? box.minAltitude).toFixed(1);
  const formatAxis = new Intl.NumberFormat(locale, { useGrouping: false });

  return (
    <div className="mountain-legend-cell mountain-legend-graph">
      <p className="mountain-legend-head">
        <span className="label">{t("trail.profile")}</span>
        <span className="readout">
          {t("trail.profileSummary", { km, climb })}
        </span>
      </p>
      <svg
        className="mountain-legend-profile"
        viewBox="0 0 296 68"
        role="img"
        aria-label={t("trail.profileLabel", { km, climb })}
      >
        <path
          className="pf-area"
          d={`${line}L${box.x1} ${box.bottom}L${box.x0} ${box.bottom}Z`}
        />
        {[1400, 2600].map((altitude) => (
          <g key={altitude}>
            <path
              className="pf-drop"
              d={`M${box.x0} ${profileY(altitude).toFixed(1)}H${box.x1}`}
            />
            <text
              className="pf-axis"
              x={box.x0 - 5}
              y={(profileY(altitude) + 3).toFixed(1)}
              textAnchor="end"
            >
              {formatAxis.format(altitude)}
            </text>
          </g>
        ))}
        <path className="pf-ground" d={`M${box.x0} ${box.bottom}H${box.x1}`} />
        {[0, 2, 4, 6].map((kilometre) => {
          const x = profileX(kilometre * TRAIL_SHEET.unitsPerKm).toFixed(1);
          return (
            <g key={kilometre}>
              <path className="pf-ground" d={`M${x} ${box.bottom}v3`} />
              <text
                className="pf-axis"
                x={x}
                y={box.bottom + 12}
                textAnchor="middle"
              >
                {kilometre}
              </text>
            </g>
          );
        })}
        <text
          className="pf-axis"
          x={box.x1}
          y={box.bottom + 12}
          textAnchor="end"
        >
          {`${km} km`}
        </text>
        <path className="pf-line" d={line} />
        <g className="mountain-legend-walked">
          {PROFILE_SEGMENTS.map((segment) => (
            <path key={segment.from} className="pf-done" d={segment.d} />
          ))}
        </g>
        {/* The runner passes under the numbered rings and the flag: their
            numerals tie the profile to the list and stay legible. */}
        <g
          className="mountain-legend-runner"
          transform={`translate(${startX} ${startY})`}
        >
          <circle className="pf-halo" r="4.6" />
          <circle className="pf-dot" r="2.2" />
        </g>
        {NUMBERED.map((checkpoint, index) => {
          const x = profileX(checkpoint.distance);
          const y = profileY(checkpoint.altitude);
          return (
            <g key={checkpoint.id}>
              <path
                className="pf-drop"
                d={`M${x.toFixed(1)} ${(y + 6).toFixed(1)}V${box.bottom}`}
              />
              <circle
                className="pf-ring"
                cx={x.toFixed(1)}
                cy={y.toFixed(1)}
                r="6"
              />
              <text className="pf-num" x={x.toFixed(1)} y={(y + 3).toFixed(1)}>
                {index + 1}
              </text>
            </g>
          );
        })}
        {PASS ? (
          <g>
            <path
              className="pf-pole"
              d={`M${profileX(PASS.distance).toFixed(1)} ${profileY(PASS.altitude).toFixed(1)}v-12`}
            />
            <path
              className="pf-flag"
              d={`M${(profileX(PASS.distance) + 0.3).toFixed(1)} ${(profileY(PASS.altitude) - 12).toFixed(1)}l-8 2.6 8 2.6z`}
            />
          </g>
        ) : null}
      </svg>
    </div>
  );
}

/** The legend's second cell: the checkpoints, the scale and the contour interval. */
function TrailKeyCell() {
  const { t, locale } = useTrailNumbers();
  return (
    <div className="mountain-legend-cell mountain-legend-key">
      <ol className="mountain-legend-list">
        {TRAIL_CHECKPOINTS.map((checkpoint) => {
          const number =
            checkpoint.id === "cp1" ? 1 : checkpoint.id === "cp2" ? 2 : null;
          return (
            <li key={checkpoint.id}>
              {number ? (
                <span className="ring" aria-hidden="true">
                  {number}
                </span>
              ) : (
                <svg
                  className="mountain-legend-glyph"
                  viewBox="0 0 18 18"
                  aria-hidden="true"
                  focusable="false"
                >
                  {checkpoint.id === "start" ? (
                    <path d="M14.5 9L5 14V4z" />
                  ) : (
                    <path
                      className="mountain-legend-flag"
                      d="M5 16V2.5l9 3-9 3"
                    />
                  )}
                </svg>
              )}
              <span className="mountain-legend-name">{checkpoint.name}</span>
              <span className="readout">
                {checkpointReadout(
                  checkpoint.distance,
                  checkpoint.altitude,
                  locale,
                )}
              </span>
            </li>
          );
        })}
      </ol>
      <div className="mountain-legend-foot">
        <svg
          className="mountain-scalebar"
          viewBox="0 0 112 16"
          aria-hidden="true"
          focusable="false"
        >
          <g className="mountain-scalebar-bar">
            <path className="pf-ground" d="M2 5.5h100M2 2v7M52 2v7M102 2v7" />
            <path className="mountain-scalebar-fill" d="M2 4h50v3H2z" />
          </g>
          <text className="pf-axis" x="2" y="15.5">
            0
          </text>
          <text
            className="pf-axis mountain-scalebar-end"
            x="102"
            y="15.5"
            textAnchor="end"
          >
            {"500\u00a0m"}
          </text>
        </svg>
        <span className="readout">{t("trail.contours")}</span>
      </div>
    </div>
  );
}

/**
 * The legend of the sheet: the true elevation profile with the runner on it,
 * the checkpoints with their distance and altitude, the scale and the contour
 * interval. The scale bar and the profile's runner move with the camera. A
 * compact stage keeps the profile under the plate (`cells="profile"`) and
 * sets the rest after the scene (`cells="key"`).
 */
export function TrailLegend({
  className = "",
  cells = "both",
}: {
  className?: string;
  cells?: "both" | "profile" | "key";
}) {
  const { t } = useTranslation();
  return (
    <div
      className={`mountain-legend ${className}`.trim()}
      role="group"
      aria-label={t("trail.legend")}
    >
      {cells === "key" ? null : <TrailProfileCell />}
      {cells === "profile" ? null : <TrailKeyCell />}
    </div>
  );
}

/**
 * The plate. `Map` is the lazy map (null until its chunk arrives); when it
 * arrives after the plate was first shown, `fadeInMap` lets it fade in rather
 * than appear at once. The caption comes first in reading order and is set
 * under the plate. Wide, the legend lies on the sheet; compact, the profile
 * is set under the caption and ParallaxHero sets the rest of the legend
 * after the scene.
 */
export function TrailPlate({
  compact,
  Map,
  fadeInMap,
}: {
  compact: boolean;
  Map: ComponentType | null;
  fadeInMap: boolean;
}) {
  const { i18n } = useTranslation();
  const start =
    (compact ? RUNNER_START.compact : RUNNER_START.wide) * TRAIL_LENGTH;
  return (
    <>
      <TrailCaption />
      <div className="mountain-plate">
        <div className="mountain-plate-window">
          <div
            className="mountain-camera"
            aria-hidden="true"
            data-map-arrival={fadeInMap ? "late" : undefined}
          >
            {Map ? <Map /> : null}
            <TrailJourneyLayer />
          </div>
          <div className="mountain-cinematic-runner" aria-hidden="true">
            <svg
              className="mountain-runner-mark"
              viewBox="-12 -12 24 24"
              focusable="false"
            >
              <circle className="mountain-runner-ring" r="8.5" />
              <circle className="mountain-runner-dot" r="4" />
            </svg>
            <span className="mountain-runner-leader" />
            <span className="mountain-runner-readout">
              {formatReadout(start, i18n.language)}
            </span>
          </div>
        </div>
        {compact ? null : <TrailLegend />}
      </div>
      {compact ? (
        <TrailLegend className="mountain-legend-pinned" cells="profile" />
      ) : null}
    </>
  );
}
