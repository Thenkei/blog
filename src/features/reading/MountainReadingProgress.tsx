import { memo, useId, useMemo, type CSSProperties } from "react";
import { useTranslation } from "react-i18next";
import { MOUNTAIN_SCENE_GEOMETRY as SCENE } from "../../shared/components/parallax/mountainSceneGeometry";
import { TrailRunnerFigure } from "../../shared/components/parallax/TrailRunnerFigure";
import {
  locateRunner,
  sampleTrail,
} from "../../shared/components/parallax/useMultiplaneCamera";
import { spreadMarks } from "./readingProgressState";
import {
  RAIL_VIEW_HEIGHT,
  RAIL_VIEW_WIDTH,
  RING_GAP,
  SectionRings,
  type RailPoint,
  type ReadingRailProps,
} from "./readingRail";

/**
 * The climb: the Trail theme's reading rail. It is the home scene seen
 * through a narrow window, drawn from the scene's own geometry: the massif
 * with its alpenglow, the ranges and the slope, the trail up to the flag at
 * the pass, and the runner, placed on the trail by the scene's own helpers.
 *
 * The window runs from the last switchbacks to the pass. Heights are
 * exaggerated (the convention of an elevation profile) so that the climb
 * fills a rail 156 wide and 452 tall: the scene's x and y are scaled apart.
 * The runner, the flag and the rings are drawn at true shape on top.
 */

/** The part of the scene in the window, in scene units. */
const CROP = { left: 1190, right: 1880, top: 150, bottom: 990 };
const SCALE_X = RAIL_VIEW_WIDTH / (CROP.right - CROP.left);
const SCALE_Y = RAIL_VIEW_HEIGHT / (CROP.bottom - CROP.top);
/** The land fades in over this much of each side, in rail units. */
const SIDE_FADE = 18;
const RUNNER_SCALE = 0.6;
const FLAG_SCALE = 0.45;

function toRail(x: number, y: number): RailPoint {
  return { x: (x - CROP.left) * SCALE_X, y: (y - CROP.top) * SCALE_Y };
}

const round = (value: number) => Math.round(value * 10) / 10;

/**
 * The scene's paths use absolute M, L, C and Z commands only (see
 * scripts/generate-mountain-scene.mjs): every number pair is a point.
 */
function toRailPath(d: string): string {
  const out: string[] = [];
  let pending: number[] = [];
  const flush = () => {
    for (let index = 0; index + 1 < pending.length; index += 2) {
      const point = toRail(pending[index] ?? 0, pending[index + 1] ?? 0);
      out.push(`${round(point.x)} ${round(point.y)}`);
    }
    pending = [];
  };

  for (const token of d.match(/[MLCZ]|-?\d*\.?\d+/g) ?? []) {
    if (token === "M" || token === "L" || token === "C" || token === "Z") {
      flush();
      out.push(token);
    } else {
      pending.push(Number(token));
    }
  }
  flush();
  return out.join(" ");
}

/** The trail as a dense polyline, in scene units, from its cubic segments. */
function traceTrail(d: string) {
  const numbers = (d.match(/-?\d*\.?\d+/g) ?? []).map(Number);
  const xs = [numbers[0] ?? 0];
  const ys = [numbers[1] ?? 0];
  const lengths = [0];
  const steps = 48;

  for (let index = 2; index + 5 < numbers.length; index += 6) {
    const x0 = xs[xs.length - 1] ?? 0;
    const y0 = ys[ys.length - 1] ?? 0;
    const [x1 = 0, y1 = 0, x2 = 0, y2 = 0, x3 = 0, y3 = 0] = numbers.slice(
      index,
      index + 6,
    );
    for (let step = 1; step <= steps; step += 1) {
      const t = step / steps;
      const u = 1 - t;
      const x = u * u * u * x0 + 3 * u * u * t * x1 + 3 * u * t * t * x2 + t * t * t * x3;
      const y = u * u * u * y0 + 3 * u * u * t * y1 + 3 * u * t * t * y2 + t * t * t * y3;
      const last = lengths.length - 1;
      lengths.push(
        (lengths[last] ?? 0) +
          Math.hypot(x - (xs[last] ?? 0), y - (ys[last] ?? 0)),
      );
      xs.push(x);
      ys.push(y);
    }
  }

  const pointAt = (length: number) => {
    let low = 0;
    let high = lengths.length - 1;
    while (high - low > 1) {
      const middle = (low + high) >> 1;
      if ((lengths[middle] ?? 0) < length) {
        low = middle;
      } else {
        high = middle;
      }
    }
    const start = lengths[low] ?? 0;
    const span = (lengths[high] ?? start) - start;
    const t = span > 0 ? Math.min(Math.max((length - start) / span, 0), 1) : 0;
    return {
      x: (xs[low] ?? 0) + ((xs[high] ?? 0) - (xs[low] ?? 0)) * t,
      y: (ys[low] ?? 0) + ((ys[high] ?? 0) - (ys[low] ?? 0)) * t,
    };
  };

  return pointAt;
}

/** The trail, as the hero's camera reads it, with the route starting where the window's left fade ends. */
const TRAIL = sampleTrail(
  SCENE.trailLength,
  traceTrail(SCENE.trail),
  CROP.left + SIDE_FADE / SCALE_X,
);
const ENTRY_SHARE = TRAIL.entry / TRAIL.total;

function runnerPoint(routeProgress: number): RailPoint {
  const { placement } = locateRunner(TRAIL, routeProgress);
  return toRail(placement.x, placement.y);
}

/** Distance along the drawn route (rail units) for a share of the climb. */
const ARC_SAMPLES = 240;
const ARC = (() => {
  const arc = [0];
  let previous = runnerPoint(0);
  for (let index = 1; index <= ARC_SAMPLES; index += 1) {
    const point = runnerPoint(index / ARC_SAMPLES);
    arc.push((arc[index - 1] ?? 0) + Math.hypot(point.x - previous.x, point.y - previous.y));
    previous = point;
  }
  return arc;
})();
const ARC_LENGTH = ARC[ARC_SAMPLES] ?? 0;

function arcAt(share: number): number {
  const position = Math.min(Math.max(share, 0), 1) * ARC_SAMPLES;
  const index = Math.min(Math.floor(position), ARC_SAMPLES - 1);
  const start = ARC[index] ?? 0;
  return start + ((ARC[index + 1] ?? start) - start) * (position - index);
}

function shareAt(distance: number): number {
  const index = ARC.findIndex((value) => value >= distance);
  if (index <= 0) {
    return 0;
  }
  const start = ARC[index - 1] ?? 0;
  const span = (ARC[index] ?? start) - start;
  return (index - 1 + (span > 0 ? (distance - start) / span : 0)) / ARC_SAMPLES;
}

/** Each section's ring, on the route, kept a ring's width from the next. */
function placeSectionRings(sections: readonly number[]): RailPoint[] {
  const spread = spreadMarks(
    sections.map((start) => arcAt(start / 100)),
    RING_GAP,
    ARC_LENGTH,
  );
  return spread.map((distance) => runnerPoint(shareAt(distance)));
}

const LAND = {
  farA: toRailPath(SCENE.farA),
  farB: toRailPath(SCENE.farB),
  massif: toRailPath(SCENE.massif),
  massifLit: SCENE.massifLit.map(toRailPath),
  midC: toRailPath(SCENE.midC),
  midD: toRailPath(SCENE.midD),
  slope: toRailPath(SCENE.slope),
  slopeRim: toRailPath(SCENE.slopeRim),
  route: toRailPath(SCENE.trail),
};

/** The lit trace: the scene's own steps, from where the window's route begins. */
const STEPS = SCENE.trailSteps
  .filter((step) => step.at + SCENE.stepShare > ENTRY_SHARE)
  .map((step) => ({ at: step.at, d: toRailPath(step.d) }));

const PASS = toRail(SCENE.pass.x, SCENE.pass.y);

/** A vertical gradient of the scene, between two heights in scene units. */
function heights(from: number, to: number) {
  return {
    gradientUnits: "userSpaceOnUse" as const,
    x1: 0,
    x2: 0,
    y1: round(toRail(0, from).y),
    y2: round(toRail(0, to).y),
  };
}

function between(x1: number, y1: number, x2: number, y2: number) {
  const from = toRail(x1, y1);
  const to = toRail(x2, y2);
  return {
    gradientUnits: "userSpaceOnUse" as const,
    x1: round(from.x),
    y1: round(from.y),
    x2: round(to.x),
    y2: round(to.y),
  };
}

/** Everything that does not move: drawn once, behind one static mask. */
const ClimbScenery = memo(function ClimbScenery({ id }: { id: string }) {
  const ref = (name: string) => `url(#${id}-${name})`;

  return (
    <>
      <defs>
        <linearGradient id={`${id}-far-a`} {...heights(580, 700)}>
          <stop offset="0" stopColor="#8b8a9c" />
          <stop offset="1" stopColor="#a8979f" />
        </linearGradient>
        <linearGradient id={`${id}-far-b`} {...heights(580, 760)}>
          <stop offset="0" stopColor="#6c7c90" />
          <stop offset="1" stopColor="#8d92a2" />
        </linearGradient>
        <linearGradient id={`${id}-massif`} {...heights(230, 760)}>
          <stop offset="0" stopColor="#5d6f86" />
          <stop offset="0.55" stopColor="#63778b" />
          <stop offset="1" stopColor="#8590a0" />
        </linearGradient>
        <linearGradient id={`${id}-blush`} {...heights(225, 500)}>
          <stop offset="0" stopColor="#f0a48c" stopOpacity="0.56" />
          <stop offset="1" stopColor="#f3a98f" stopOpacity="0" />
        </linearGradient>
        <linearGradient id={`${id}-alpenglow`} {...heights(225, 590)}>
          <stop offset="0" stopColor="#ffc7a2" />
          <stop offset="0.3" stopColor="#f5a98d" stopOpacity="0.86" />
          <stop offset="0.7" stopColor="#d48e8a" stopOpacity="0.38" />
          <stop offset="1" stopColor="#b07f8c" stopOpacity="0" />
        </linearGradient>
        <linearGradient id={`${id}-mid-c`} {...heights(650, 860)}>
          <stop offset="0" stopColor="#486274" />
          <stop offset="1" stopColor="#6b8090" />
        </linearGradient>
        <linearGradient id={`${id}-mid-d`} {...heights(770, 1000)}>
          <stop offset="0" stopColor="#304c5a" />
          <stop offset="1" stopColor="#47626f" />
        </linearGradient>
        <linearGradient id={`${id}-slope`} {...between(1860, 470, 900, 1120)}>
          <stop offset="0" stopColor="#3a5a5e" />
          <stop offset="0.22" stopColor="#27474e" />
          <stop offset="0.6" stopColor="#193239" />
          <stop offset="1" stopColor="#11262c" />
        </linearGradient>
        <linearGradient id={`${id}-rim`} {...between(1180, 0, 1960, 0)}>
          <stop offset="0" stopColor="#ffd9b0" stopOpacity="0" />
          <stop offset="0.55" stopColor="#ffd9b0" stopOpacity="0.42" />
          <stop offset="1" stopColor="#fff0d6" stopOpacity="0.95" />
        </linearGradient>
        <linearGradient id={`${id}-sides`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#000" />
          <stop offset={SIDE_FADE / RAIL_VIEW_WIDTH} stopColor="#fff" />
          <stop offset={1 - SIDE_FADE / RAIL_VIEW_WIDTH} stopColor="#fff" />
          <stop offset="1" stopColor="#000" />
        </linearGradient>
        <linearGradient id={`${id}-foot`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0.8" stopColor="#000" stopOpacity="0" />
          <stop offset="1" stopColor="#000" />
        </linearGradient>
        <mask
          id={`${id}-window`}
          maskUnits="userSpaceOnUse"
          x="0"
          y="0"
          width={RAIL_VIEW_WIDTH}
          height={RAIL_VIEW_HEIGHT}
        >
          <rect width={RAIL_VIEW_WIDTH} height={RAIL_VIEW_HEIGHT} fill={ref("sides")} />
          <rect width={RAIL_VIEW_WIDTH} height={RAIL_VIEW_HEIGHT} fill={ref("foot")} />
        </mask>
      </defs>
      <g className="reading-climb-land" mask={ref("window")}>
        <path d={LAND.farA} fill={ref("far-a")} />
        <path d={LAND.farB} fill={ref("far-b")} />
        <path d={LAND.massif} fill={ref("massif")} />
        <path d={LAND.massif} fill={ref("blush")} />
        <g fill={ref("alpenglow")}>
          {LAND.massifLit.map((face) => (
            <path key={face} d={face} />
          ))}
        </g>
        <path d={LAND.midC} fill={ref("mid-c")} />
        <path d={LAND.midD} fill={ref("mid-d")} />
        <path d={LAND.slope} fill={ref("slope")} />
        <path
          d={LAND.slopeRim}
          fill="none"
          stroke={ref("rim")}
          strokeWidth="0.8"
          strokeLinejoin="round"
        />
        <path className="reading-climb-route" d={LAND.route} />
      </g>
      <g
        className="reading-climb-flag"
        transform={`translate(${round(PASS.x)} ${round(PASS.y)}) scale(${FLAG_SCALE})`}
      >
        <path className="mountain-pass-pole" d="M0 2V-46" />
        <path className="mountain-pass-flag" d="M0.8 -46L24 -39.5L0.8 -32Z" />
      </g>
    </>
  );
});

/** The steps of the trail behind the runner; CSS lights them from --climb-route. */
const ClimbTrace = memo(function ClimbTrace() {
  return (
    <g
      className="reading-climb-trace"
      style={{ "--step-share": SCENE.stepShare } as CSSProperties}
    >
      {STEPS.map((step) => (
        <path
          key={step.at}
          d={step.d}
          style={{ "--step-at": step.at } as CSSProperties}
        />
      ))}
    </g>
  );
});

export function MountainReadingProgress({
  progress,
  sections,
  label,
  direction,
  reducedMotion,
}: ReadingRailProps) {
  const { t } = useTranslation();
  const id = `climb${useId().replace(/[^\w-]/g, "")}`;
  const rounded = Math.round(progress);
  const readout = t("ui.readingClimb", { progress: rounded });
  const pose = locateRunner(TRAIL, progress / 100);
  const runner = toRail(pose.placement.x, pose.placement.y);
  // Going back up the article, the runner turns round and walks down.
  const facing = pose.placement.facing * (direction === "up" ? -1 : 1);
  const rings = useMemo(() => placeSectionRings(sections), [sections]);

  return (
    <div
      className="reading-rail reading-climb"
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={rounded}
      aria-label={label}
      aria-valuetext={readout}
      data-direction={direction}
      data-summit={rounded >= 100 ? "true" : "false"}
    >
      <svg
        className="reading-rail-drawing"
        viewBox={`0 0 ${RAIL_VIEW_WIDTH} ${RAIL_VIEW_HEIGHT}`}
        aria-hidden="true"
        focusable="false"
        style={{ "--climb-route": pose.routeFraction.toFixed(4) } as CSSProperties}
      >
        <ClimbScenery id={id} />
        <ClimbTrace />
        <SectionRings marks={rings} sections={sections} progress={progress} />
        <g
          className="reading-climb-runner"
          data-stride={reducedMotion ? "a" : pose.stride}
          transform={
            `translate(${runner.x.toFixed(1)} ${runner.y.toFixed(1)}) ` +
            `rotate(${pose.placement.rotate.toFixed(1)}) ` +
            `scale(${facing * RUNNER_SCALE} ${RUNNER_SCALE})`
          }
        >
          <TrailRunnerFigure />
        </g>
      </svg>
      <p className="reading-rail-value" aria-hidden="true">
        {readout}
      </p>
    </div>
  );
}

export default MountainReadingProgress;
