import { useLayoutEffect, type CSSProperties } from "react";
import { MOUNTAIN_SCENE_GEOMETRY as SCENE } from "./mountainSceneGeometry";
import { TrailRunnerFigure } from "./TrailRunnerFigure";
import { MOUNTAIN_VIEW_BOXES, type MountainFraming } from "./mountainFraming";

/**
 * Trail home hero artwork: a mountain at first light. Seven tonal layers
 * without outlines, a hairline trail that catches the light, two open-ring
 * checkpoints, a flag at the pass, and a small runner.
 *
 * The three depth planes share one coordinate system (a 1920 × 1080 scene
 * anchored bottom-right, see `scripts/generate-mountain-scene.mjs`), so the
 * trail, the runner and the slope they sit on can never drift apart. The
 * foreground is filled with the page colour and the foot of the scene fades
 * into it, so the picture dissolves into the page.
 *
 * Everything that changes with the scroll is either a plane (moved by
 * transform), the stars (one opacity), the sun (a small SVG of its own,
 * moved by transform), the dawn on the summits (a small SVG of its own in
 * the far plane, one opacity), or a small element inside the near plane:
 * each step of the walked trace and each checkpoint (opacity), the runner
 * (transform). No filter, mask or clip anywhere.
 *
 * `framing` only changes what part of the scene the frame shows.
 */

type MountainSceneProps = {
  framing: MountainFraming;
  /** Called once the planes are in the DOM, and again when the framing changes. */
  onReady?: (() => void) | undefined;
};

/** Everything left of the frame and above it is still painted (overflow). */
const SKY = {
  x: SCENE.bounds.left,
  y: -800,
  width: SCENE.bounds.right - SCENE.bounds.left,
  height: 1900,
};
/** The dawn glow fades out 1120 units from its centre: its square, cut at the right edge. */
const GLOW = {
  x: 742,
  y: -572,
  width: SCENE.bounds.right - 742,
  height: 1700,
};
const GROUND_WIDTH = SCENE.bounds.right - SCENE.bounds.left;

/**
 * The box of the massif's three lit faces, in scene units, with a margin for
 * their antialiased edges: the viewBox of the sunrise light's own SVG. The
 * faces are polygons (M, L and Z only).
 */
function boxOfFaces(faces: readonly string[], margin: number) {
  const xs: number[] = [];
  const ys: number[] = [];
  for (const face of faces) {
    for (const [, x, y] of face.matchAll(/[ML](-?[\d.]+) (-?[\d.]+)/g)) {
      xs.push(Number(x));
      ys.push(Number(y));
    }
  }
  const left = Math.floor(Math.min(...xs)) - margin;
  const top = Math.floor(Math.min(...ys)) - margin;

  return {
    left,
    top,
    width: Math.ceil(Math.max(...xs)) + margin - left,
    height: Math.ceil(Math.max(...ys)) + margin - top,
  };
}

const LIT_FACES = boxOfFaces(SCENE.massifLit, 4);

/** Where the runner stands before the camera has measured the trail. */
const RUNNER_DEFAULT = "translate(470 1014) scale(1.45)";

/** Each checkpoint is an open ring: its inside is the colour of the slope behind it. */
const CHECKPOINT_RINGS = [
  { r: 6.5, ground: "#1b353c", width: 1.6 },
  { r: 6, ground: "#254349", width: 1.5 },
] as const;

export function MountainScene({ framing, onReady }: MountainSceneProps) {
  useLayoutEffect(() => {
    onReady?.();
  }, [framing, onReady]);

  const viewBox = MOUNTAIN_VIEW_BOXES[framing];

  return (
    <>
      <MountainSkyLayer viewBox={viewBox} framing={framing} />
      <MountainFarLayer viewBox={viewBox} />
      <MountainNearLayer viewBox={viewBox} />
    </>
  );
}

type LayerProps = {
  viewBox: string;
};

function MountainSkyLayer({ viewBox, framing }: LayerProps & { framing: MountainFraming }) {
  const { sun } = SCENE;
  const [brightStars, stars, faintStars] = SCENE.stars[framing];

  return (
    <div className="mountain-layer mountain-layer-sky" aria-hidden="true">
      <svg className="mountain-sky" viewBox={viewBox} focusable="false">
        <defs>
          <linearGradient
            id="trail-sky"
            gradientUnits="userSpaceOnUse"
            x1="0"
            y1="-800"
            x2="0"
            y2="640"
          >
            <stop offset="0" stopColor="#081820" />
            <stop offset="0.5" stopColor="#0f2731" />
            <stop offset="0.7" stopColor="#173540" />
            <stop offset="0.82" stopColor="#284753" />
            <stop offset="0.895" stopColor="#465c6b" />
            <stop offset="0.945" stopColor="#7c7887" />
            <stop offset="0.98" stopColor="#ad8a8d" />
            <stop offset="1" stopColor="#cd9c91" />
          </linearGradient>
          <radialGradient
            id="trail-glow"
            gradientUnits="userSpaceOnUse"
            cx="1862"
            cy="548"
            r="1120"
          >
            <stop offset="0" stopColor="#ffe9c2" />
            <stop offset="0.06" stopColor="#ffd3a4" stopOpacity="0.92" />
            <stop offset="0.15" stopColor="#f7b190" stopOpacity="0.72" />
            <stop offset="0.28" stopColor="#e2908d" stopOpacity="0.46" />
            <stop offset="0.45" stopColor="#b47a9b" stopOpacity="0.25" />
            <stop offset="0.66" stopColor="#7a6ea0" stopOpacity="0.1" />
            <stop offset="1" stopColor="#5f6aa0" stopOpacity="0" />
          </radialGradient>
        </defs>
        <rect {...SKY} fill="url(#trail-sky)" />
        {/* The dawn glow stays behind the pass: the sun rises out of it. */}
        <rect {...GLOW} fill="url(#trail-glow)" />
      </svg>

      {/* Three magnitudes of stars, faded by the dawn. Each framing has its
          own field, clear of its hero text; the wrapper starts under the
          header, so no star is ever drawn behind the header's text, and ends
          under the lowest star, so its layer is no larger than the field. */}
      <div
        className="mountain-stars"
        style={{ "--stars-bottom": SCENE.starsBottom[framing] } as CSSProperties}
      >
        <svg viewBox={viewBox} focusable="false">
          <g fill="#f3efe6">
            <path d={brightStars} opacity="0.8" />
            <path d={stars} opacity="0.5" />
            <path d={faintStars} opacity="0.3" />
          </g>
        </svg>
      </div>

      {/* The sun has an SVG of its own, just its size, placed on the scene
          by scene-trail.css: rising, it moves a small layer, not a whole
          plane. */}
      <svg
        className="mountain-sunrise"
        viewBox={`${sun.x - sun.r} ${sun.y - sun.r} ${sun.r * 2} ${sun.r * 2}`}
        focusable="false"
        style={
          {
            "--sun-left": sun.x - sun.r,
            "--sun-top": sun.y - sun.r,
            "--sun-size": sun.r * 2,
          } as CSSProperties
        }
      >
        <defs>
          <linearGradient id="trail-sun" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#fff8e6" />
            <stop offset="1" stopColor="#ffdca6" />
          </linearGradient>
        </defs>
        <circle cx={sun.x} cy={sun.y} r={sun.r} fill="url(#trail-sun)" />
      </svg>
    </div>
  );
}

function MountainFarLayer({ viewBox }: LayerProps) {
  return (
    <div className="mountain-layer mountain-layer-far" aria-hidden="true">
      <svg viewBox={viewBox} focusable="false">
        <defs>
          <linearGradient
            id="trail-far-a"
            gradientUnits="userSpaceOnUse"
            x1="0"
            y1="580"
            x2="0"
            y2="700"
          >
            <stop offset="0" stopColor="#8b8a9c" />
            <stop offset="1" stopColor="#a8979f" />
          </linearGradient>
          <linearGradient
            id="trail-far-b"
            gradientUnits="userSpaceOnUse"
            x1="0"
            y1="630"
            x2="0"
            y2="770"
          >
            <stop offset="0" stopColor="#6c7c90" />
            <stop offset="1" stopColor="#8d92a2" />
          </linearGradient>
          <linearGradient
            id="trail-massif"
            gradientUnits="userSpaceOnUse"
            x1="0"
            y1="230"
            x2="0"
            y2="760"
          >
            <stop offset="0" stopColor="#5d6f86" />
            <stop offset="0.55" stopColor="#63778b" />
            <stop offset="1" stopColor="#8590a0" />
          </linearGradient>
          <linearGradient
            id="trail-blush"
            gradientUnits="userSpaceOnUse"
            x1="0"
            y1="225"
            x2="0"
            y2="500"
          >
            <stop offset="0" stopColor="#f0a48c" stopOpacity="0.56" />
            <stop offset="1" stopColor="#f3a98f" stopOpacity="0" />
          </linearGradient>
          <linearGradient
            id="trail-alpenglow"
            gradientUnits="userSpaceOnUse"
            x1="0"
            y1="225"
            x2="0"
            y2="590"
          >
            <stop offset="0" stopColor="#ffc7a2" />
            <stop offset="0.3" stopColor="#f5a98d" stopOpacity="0.86" />
            <stop offset="0.7" stopColor="#d48e8a" stopOpacity="0.38" />
            <stop offset="1" stopColor="#b07f8c" stopOpacity="0" />
          </linearGradient>
          <linearGradient
            id="trail-mid-c"
            gradientUnits="userSpaceOnUse"
            x1="0"
            y1="650"
            x2="0"
            y2="860"
          >
            <stop offset="0" stopColor="#486274" />
            <stop offset="1" stopColor="#6b8090" />
          </linearGradient>
        </defs>

        <path d={SCENE.farA} fill="url(#trail-far-a)" />
        <path d={SCENE.farB} fill="url(#trail-far-b)" />
        <path d={SCENE.massif} fill="url(#trail-massif)" />
        {/* The first light on the massif: a blush on its upper half, then
            the three sunlit faces. Every face lies inside the silhouette. */}
        <path d={SCENE.massif} fill="url(#trail-blush)" />
        <g fill="url(#trail-alpenglow)">
          {SCENE.massifLit.map((face) => (
            <path key={face} d={face} />
          ))}
        </g>
        <path d={SCENE.midC} fill="url(#trail-mid-c)" />
      </svg>

      {/* Sunrise: the same faces warm up as the sun clears the pass. They
          have an SVG of their own, just their box, placed on the plane by
          scene-trail.css: their fade is one opacity on a small layer, and
          the plane is never painted again. They end at y 548, above the
          crest of the mid range (y 647 and lower under them), so drawing
          them after it changes nothing. */}
      <svg
        className="mountain-alpenglow"
        viewBox={`${LIT_FACES.left} ${LIT_FACES.top} ${LIT_FACES.width} ${LIT_FACES.height}`}
        focusable="false"
        fill="url(#trail-sunrise)"
        style={
          {
            "--lit-left": LIT_FACES.left,
            "--lit-top": LIT_FACES.top,
            "--lit-width": LIT_FACES.width,
            "--lit-height": LIT_FACES.height,
          } as CSSProperties
        }
      >
        <defs>
          <linearGradient
            id="trail-sunrise"
            gradientUnits="userSpaceOnUse"
            x1="0"
            y1="225"
            x2="0"
            y2="560"
          >
            <stop offset="0" stopColor="#ffe6c4" />
            <stop offset="0.4" stopColor="#ffcfa6" stopOpacity="0.7" />
            <stop offset="1" stopColor="#f5b08f" stopOpacity="0" />
          </linearGradient>
        </defs>
        {SCENE.massifLit.map((face) => (
          <path key={face} d={face} />
        ))}
      </svg>
    </div>
  );
}

function MountainNearLayer({ viewBox }: LayerProps) {
  const { pass } = SCENE;

  return (
    <div className="mountain-layer mountain-layer-near" aria-hidden="true">
      <svg viewBox={viewBox} focusable="false">
        <defs>
          <linearGradient
            id="trail-mid-d"
            gradientUnits="userSpaceOnUse"
            x1="0"
            y1="770"
            x2="0"
            y2="1000"
          >
            <stop offset="0" stopColor="#304c5a" />
            <stop offset="1" stopColor="#47626f" />
          </linearGradient>
          <linearGradient
            id="trail-slope"
            gradientUnits="userSpaceOnUse"
            x1="1860"
            y1="470"
            x2="900"
            y2="1120"
          >
            <stop offset="0" stopColor="#3a5a5e" />
            <stop offset="0.22" stopColor="#27474e" />
            <stop offset="0.6" stopColor="#193239" />
            <stop offset="1" stopColor="#11262c" />
          </linearGradient>
          <linearGradient
            id="trail-rim"
            gradientUnits="userSpaceOnUse"
            x1="1180"
            y1="0"
            x2="1960"
            y2="0"
          >
            <stop offset="0" stopColor="#ffd9b0" stopOpacity="0" />
            <stop offset="0.55" stopColor="#ffd9b0" stopOpacity="0.42" />
            <stop offset="1" stopColor="#fff0d6" stopOpacity="0.95" />
          </linearGradient>
          <linearGradient
            id="trail-route"
            gradientUnits="userSpaceOnUse"
            x1="200"
            y1="1040"
            x2={pass.x}
            y2={pass.y}
          >
            <stop offset="0" stopColor="#e9c9ab" stopOpacity="0.46" />
            <stop offset="0.6" stopColor="#f3cfae" stopOpacity="0.6" />
            <stop offset="1" stopColor="#ffe6c6" stopOpacity="0.95" />
          </linearGradient>
          <linearGradient
            id="trail-foot"
            gradientUnits="userSpaceOnUse"
            x1="0"
            y1="940"
            x2="0"
            y2="1080"
          >
            <stop offset="0" className="mountain-page-stop" stopOpacity="0" />
            <stop offset="1" className="mountain-page-stop" stopOpacity="0.92" />
          </linearGradient>
        </defs>

        <path d={SCENE.midD} fill="url(#trail-mid-d)" />
        <path d={SCENE.hillTrees} fill="#2b4654" />
        <path d={SCENE.slope} fill="url(#trail-slope)" />
        <path
          d={SCENE.slopeRim}
          fill="none"
          stroke="url(#trail-rim)"
          strokeWidth="1.6"
          strokeLinejoin="round"
        />

        <g className="mountain-trail-journey">
          {/* The whole route, a warm hairline; measured by the camera. */}
          <path
            className="mountain-route-line"
            d={SCENE.trail}
            stroke="url(#trail-route)"
          />
          {/* The walked trace: one step lights up as the runner passes it. */}
          <g
            className="mountain-route-lit"
            style={{ "--step-share": SCENE.stepShare } as CSSProperties}
          >
            {SCENE.trailSteps.map((step) => (
              <path
                key={step.at}
                d={step.d}
                style={{ "--step-at": step.at } as CSSProperties}
              />
            ))}
          </g>

          {SCENE.checkpoints.map((checkpoint, index) => {
            const ring = CHECKPOINT_RINGS[index] ?? CHECKPOINT_RINGS[0];
            return (
              <g
                key={checkpoint.at}
                className="mountain-checkpoint"
                style={{ "--checkpoint-at": checkpoint.at } as CSSProperties}
                transform={`translate(${checkpoint.x} ${checkpoint.y})`}
              >
                <circle
                  className="mountain-checkpoint-ring"
                  r={ring.r}
                  fill={ring.ground}
                  strokeWidth={ring.width}
                />
                <circle
                  className="mountain-checkpoint-core"
                  r={ring.r - ring.width / 2}
                />
              </g>
            );
          })}

          <g className="mountain-pass" transform={`translate(${pass.x} ${pass.y})`}>
            <path className="mountain-pass-pole" d="M0 2V-46" />
            <path className="mountain-pass-flag" d="M0.8 -46L24 -39.5L0.8 -32Z" />
          </g>

          <g
            className="mountain-cinematic-runner"
            data-stride="a"
            transform={RUNNER_DEFAULT}
          >
            <TrailRunnerFigure />
          </g>
        </g>

        {/* The foreground and its stand of conifers are the page itself. */}
        <path className="mountain-page-fill" d={SCENE.foreground} />
        <path className="mountain-page-fill" d={SCENE.foregroundTrees} />
        <rect
          x={SCENE.bounds.left}
          y="940"
          width={GROUND_WIDTH}
          height="160"
          fill="url(#trail-foot)"
        />
      </svg>
    </div>
  );
}
