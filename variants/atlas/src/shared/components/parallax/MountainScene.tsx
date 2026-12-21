import { useRef, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { MOUNTAIN_COURSE } from "./mountainCourse";
import { MOUNTAIN_SCENE_GEOMETRY as SCENE } from "./mountainSceneGeometry";
import { TrailRunnerFigure } from "./TrailRunnerFigure";
import { RUNNER_VIEW_BOX, useMultiplaneCamera } from "./useMultiplaneCamera";

/**
 * The Trail theme's home plate: a lithograph of one 100 km course climbing
 * to a pass at first light, in three planes (sky, far, near).
 *
 * The planes share one coordinate system (a 1920 x 1080 scene anchored
 * bottom-right, see `scripts/generate-mountain-scene.mjs`), so the course,
 * the runner and the land can never drift apart. The planes hold still, as a
 * print does; what the reader's scroll moves is kept in separate drawings
 * laid over them (the stars, first light, the sun, the journey, and the
 * runner on a layer the size of his figure), so a frame repaints only the
 * leg of the run he is on and composites the rest. The camera
 * (useMultiplaneCamera) is part of this chunk.
 *
 * The planes stand in one element, which a drawing that lands late fades in
 * as one picture: three planes fading on their own would show the far
 * ridges through the near slope.
 *
 * `compact` changes the framing only: phones look at the right-hand part of
 * the same scene under a taller sky, which leaves room for the name.
 */

type MountainSceneProps = {
  compact: boolean;
  /** The drawing landed after the stage was on screen: it settles in. */
  late?: boolean | undefined;
  isReducedMotion: boolean;
};

type LayerProps = {
  viewBox: string;
};

const { sky: SKY, far: FAR, near: NEAR } = SCENE;
const { course: COURSE, extent: EXTENT } = MOUNTAIN_COURSE;

/** The sky's ground, wider and taller than any framing shows. */
const SKY_RECT = {
  x: EXTENT.left - 40,
  y: EXTENT.top - 100,
  width: EXTENT.right - EXTENT.left + 80,
  height: EXTENT.floor - EXTENT.top + 200,
};

function Plane({
  viewBox,
  className,
  children,
}: {
  viewBox: string;
  className: string;
  children: ReactNode;
}) {
  return (
    <svg
      className={`mountain-plane ${className}`}
      viewBox={viewBox}
      preserveAspectRatio="xMaxYMax meet"
      focusable="false"
    >
      {children}
    </svg>
  );
}

export function MountainScene({
  compact,
  late = false,
  isReducedMotion,
}: MountainSceneProps) {
  const sceneRef = useRef<HTMLDivElement | null>(null);
  useMultiplaneCamera({ sceneRef, isReducedMotion, compactLayout: compact });

  const viewBox = compact ? SCENE.viewBox.compact : SCENE.viewBox.wide;

  return (
    <div
      ref={sceneRef}
      className="mountain-scene"
      data-arrival={late ? "late" : undefined}
    >
      <MountainSky viewBox={viewBox} />
      <MountainFar viewBox={viewBox} />
      <MountainNear viewBox={viewBox} />
    </div>
  );
}

function MountainSky({ viewBox }: LayerProps) {
  return (
    <div className="mountain-layer mountain-layer-sky" aria-hidden="true">
      <Plane viewBox={viewBox} className="mountain-sky-ground">
        <defs>
          <linearGradient
            id="mtn-sky"
            gradientUnits="userSpaceOnUse"
            x1="0"
            y1="-800"
            x2="0"
            y2="760"
          >
            <stop offset="0" stopColor="#040b0a" />
            <stop offset=".46" stopColor="#081514" />
            <stop offset=".68" stopColor="#0d2322" />
            <stop offset=".82" stopColor="#173534" />
            <stop offset=".92" stopColor="#234847" />
            <stop offset="1" stopColor="#2f5756" />
          </linearGradient>
        </defs>
        <rect {...SKY_RECT} fill="url(#mtn-sky)" />
      </Plane>
      <Plane viewBox={viewBox} className="mountain-stars">
        {SKY.stars.map((stars) => (
          <path
            key={`${stars.tier}-${stars.r}`}
            className={`mountain-star mountain-star-${stars.tier}`}
            d={stars.d}
            strokeWidth={stars.r * 2}
          />
        ))}
        <path className="mountain-cross-star" d={SKY.crosses} />
        <path className="mountain-cross-star-dot" d={SKY.crossDots} />
        {/* The sky itself, laid over the stars behind the copy of the page,
            so that none reads as a full stop beside a word. The camera sets
            its place for each framing. */}
        <rect
          className="mountain-star-veil"
          fill="url(#mtn-sky)"
          x="0"
          y="0"
          width="0"
          height="0"
        />
      </Plane>
      <Plane viewBox={viewBox} className="mountain-dawn">
        {SKY.dawn.map((band) => (
          <ellipse
            key={band.rx}
            cx={SKY.dawnCenter.x}
            cy={SKY.dawnCenter.y}
            rx={band.rx}
            ry={band.ry}
            fill={band.fill}
            fillOpacity={band.opacity}
            strokeOpacity={band.edge}
          />
        ))}
      </Plane>
      <Plane viewBox={viewBox} className="mountain-sun">
        <circle cx={SKY.sun.x} cy={SKY.sun.y + 26} r="30" />
      </Plane>
    </div>
  );
}

function MountainFar({ viewBox }: LayerProps) {
  return (
    <div className="mountain-layer mountain-layer-far" aria-hidden="true">
      <Plane viewBox={viewBox} className="mountain-far">
        <defs>
          <linearGradient id="mtn-far-a" gradientUnits="userSpaceOnUse" x1="0" y1="520" x2="0" y2="700">
            <stop offset="0" stopColor="#47696a" />
            <stop offset="1" stopColor="#5c7f78" />
          </linearGradient>
          <linearGradient id="mtn-far-b" gradientUnits="userSpaceOnUse" x1="0" y1="580" x2="0" y2="790">
            <stop offset="0" stopColor="#335658" />
            <stop offset="1" stopColor="#466b66" />
          </linearGradient>
          <linearGradient id="mtn-massif" gradientUnits="userSpaceOnUse" x1="0" y1="250" x2="0" y2="800">
            <stop offset="0" stopColor="#203e43" />
            <stop offset=".6" stopColor="#25474b" />
            <stop offset="1" stopColor="#2d5454" />
          </linearGradient>
          <linearGradient id="mtn-tint" gradientUnits="userSpaceOnUse" x1="760" y1="0" x2="1920" y2="0">
            <stop offset="0" stopColor="#e9c79a" stopOpacity="0" />
            <stop offset=".55" stopColor="#e9c79a" stopOpacity=".1" />
            <stop offset="1" stopColor="#f1d2a2" stopOpacity=".34" />
          </linearGradient>
          <linearGradient id="mtn-face" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#3a5f5f" />
            <stop offset=".5" stopColor="#3a5f5f" stopOpacity=".62" />
            <stop offset="1" stopColor="#3a5f5f" stopOpacity="0" />
          </linearGradient>
        </defs>
        <path d={FAR.rangeA} fill="url(#mtn-far-a)" />
        <path d={FAR.rangeA} fill="url(#mtn-tint)" />
        <g className="mountain-hung mountain-hung-a">
          {FAR.hungA.map((d, index) => (
            <path key={index} d={d} />
          ))}
        </g>
        <path d={FAR.rangeB} fill="url(#mtn-far-b)" />
        <path d={FAR.rangeB} fill="url(#mtn-tint)" opacity=".7" />
        <g className="mountain-hung mountain-hung-b">
          {FAR.hungB.map((d, index) => (
            <path key={index} d={d} />
          ))}
        </g>
        <path d={FAR.massif} fill="url(#mtn-massif)" />
        {FAR.lit.map((face) => (
          <path
            key={`face-${face.strength}`}
            d={face.d}
            fill="url(#mtn-face)"
            opacity={(0.45 + face.strength * 0.5).toFixed(2)}
          />
        ))}
        {FAR.lit.map((face) => (
          <path
            key={`tint-${face.strength}`}
            d={face.d}
            fill="url(#mtn-tint)"
            opacity={(face.strength * 0.8).toFixed(2)}
          />
        ))}
        <path className="mountain-hatch" d={FAR.shade} />
        <path className="mountain-hatch-lit" d={FAR.shadeLit} />
        <path className="mountain-arete" d={FAR.aretes} />
        {FAR.alpenglow.map((cap) => (
          <path
            key={cap.opacity}
            className="mountain-alpenglow"
            d={cap.d}
            opacity={cap.opacity}
          />
        ))}
      </Plane>
    </div>
  );
}

function MountainNear({ viewBox }: LayerProps) {
  const { t } = useTranslation();
  const [first, second] = COURSE.checkpoints;

  return (
    <div className="mountain-layer mountain-layer-near" aria-hidden="true">
      <Plane viewBox={viewBox} className="mountain-near">
        <defs>
          <linearGradient id="mtn-rim" gradientUnits="userSpaceOnUse" x1="980" y1="0" x2="1840" y2="0">
            <stop offset="0" stopColor="#f3dfae" stopOpacity="0" />
            <stop offset=".6" stopColor="#f3dfae" stopOpacity=".55" />
            <stop offset="1" stopColor="#fff3d2" />
          </linearGradient>
          <linearGradient id="mtn-slope" gradientUnits="userSpaceOnUse" x1="0" y1="460" x2="0" y2="1080">
            <stop offset="0" stopColor="#17332f" />
            <stop offset=".5" stopColor="#122b28" />
            <stop offset="1" stopColor="#0d211e" />
          </linearGradient>
          {/* Where a short window sets the caption over the first part of
              the course, the camera cuts that part out (the course is
              still; nothing that moves is clipped). */}
          <clipPath id="mtn-course-clip" clipPathUnits="userSpaceOnUse">
            <path className="mountain-course-clip" d="" clipRule="evenodd" />
          </clipPath>
          {/* The valley floor in shadow, from just above the caption down:
              the camera sets where it starts. */}
          <linearGradient id="mtn-foot" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#0d211e" stopOpacity="0" />
            <stop offset="1" stopColor="#0d211e" stopOpacity=".86" />
          </linearGradient>
        </defs>
        {/* Under the near land, so it only darkens the far ridges where a
            short window shows them behind the caption. */}
        <rect className="mountain-foot-shade" fill="url(#mtn-foot)" x="0" y="0" width="0" height="0" />
        <path className="mountain-hill" d={NEAR.hill} />
        <path className="mountain-hill" d={NEAR.fringe} />
        <g className="mountain-hung mountain-hung-hill">
          {NEAR.hillHung.map((d, index) => (
            <path key={index} d={d} />
          ))}
        </g>
        <path d={NEAR.slope} fill="url(#mtn-slope)" />
        <path className="mountain-contour" d={NEAR.contours} />
        <path className="mountain-contour-index" d={NEAR.indexContours} />
        <path className="mountain-rim" d={NEAR.rim} />
        <path className="mountain-firs-back" d={NEAR.firsBack} />
        <path className="mountain-firs-mid" d={NEAR.firsRight.body} />
        <path className="mountain-firs-edge" d={NEAR.firsRight.edge} />
        <g className="mountain-course">
          <path className="mountain-trail-case" d={COURSE.d} />
          <path className="mountain-trail-plan" d={COURSE.d} />
          <path className="mountain-trail-ticks" d={COURSE.ticks} />
        </g>
        <path className="mountain-fore" d={NEAR.fore} />
        <path className="mountain-fore-rim" d={NEAR.foreRim} />
        <path className="mountain-fore" d={NEAR.firsFore.body} />
        <path className="mountain-firs-edge mountain-firs-edge-fore" d={NEAR.firsFore.edge} />
        {/* The legend of the plate, set in page type at a constant size. */}
        <g className="mountain-labels">
          {first ? (
            <text
              className="mountain-label mountain-label-above"
              data-label="checkpoint-1"
              x={first.x}
              y={first.y}
            >
              <tspan className="mountain-label-cap">CP 1</tspan>
              <tspan className="mountain-label-num">{`\u2002${first.km} km`}</tspan>
            </text>
          ) : null}
          {second ? (
            <text
              className="mountain-label mountain-label-below"
              data-label="checkpoint-2"
              x={second.x}
              y={second.y}
            >
              <tspan className="mountain-label-cap">CP 2</tspan>
              <tspan className="mountain-label-num">{`\u2002${second.km} km`}</tspan>
            </text>
          ) : null}
          <text
            className="mountain-label mountain-label-pass"
            data-label="pass"
            x={COURSE.pass.x}
            y={COURSE.pass.y}
          >
            <tspan className="mountain-label-name">{t("hero.pass")}</tspan>
            <tspan className="mountain-label-num">{`\u2002${COURSE.pass.km} km`}</tspan>
          </text>
        </g>
      </Plane>
      <Plane viewBox={viewBox} className="mountain-journey">
        <g className="mountain-trail-journey">
          {/* The course as run, in legs of a kilometre (100, see
              scripts/generate-mountain-scene.mjs): the camera lights each
              by its opacity as the runner covers it. */}
          <g className="mountain-route-line">
            {SCENE.run.legs.map((d, index) => (
              <path key={index} className="mountain-route-leg" d={d} />
            ))}
          </g>
          {COURSE.checkpoints.map((checkpoint, index) => (
            <g
              key={checkpoint.at}
              className="mountain-checkpoint"
              data-at={checkpoint.at}
              transform={`translate(${checkpoint.x} ${checkpoint.y})`}
            >
              <g className="mountain-mark">
                <circle className="mountain-mark-ring" r="8.5" />
                <circle className="mountain-mark-core" r="3" />
                <circle
                  className={`mountain-mark-core-lit mountain-checkpoint-${index + 1}-lit`}
                  r="3"
                />
              </g>
            </g>
          ))}
          <g
            className="mountain-pass"
            data-at={COURSE.pass.at}
            transform={`translate(${COURSE.pass.x} ${COURSE.pass.y})`}
          >
            <g className="mountain-mark">
              <path className="mountain-pass-pole" d="M0 -3V-52" />
              <path className="mountain-pass-flag" d="M0 -52L24 -45L0 -38Z" />
              <circle className="mountain-mark-ring" r="10.5" />
              <circle className="mountain-mark-core" r="3" />
              <circle className="mountain-mark-core-lit mountain-pass-lit" r="3" />
            </g>
          </g>
        </g>
      </Plane>
      {/* The runner, on a layer the size of his figure: the camera moves it
          by a transform, which the compositor applies without painting. */}
      <svg
        className="mountain-runner-layer"
        viewBox={RUNNER_VIEW_BOX}
        focusable="false"
      >
        <g className="mountain-cinematic-runner" data-stride="a">
          <TrailRunnerFigure headlamp />
        </g>
      </svg>
    </div>
  );
}
