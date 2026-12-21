import { useId } from "react";

type OffCourseFigureProps = {
  /**
   * `lost`: the mark has left the plotted course (an address that matches
   * nothing). `broken`: the course itself is interrupted (a page that could
   * not be downloaded).
   */
  variant: "lost" | "broken";
};

type Point = readonly [number, number];

const VIEW = { width: 480, height: 220 } as const;

const round = (value: number) => Math.round(value * 10) / 10;

/** A smooth path through the points: a Catmull-Rom spline, written as cubics. */
function spline(points: readonly Point[], closed: boolean): string {
  const count = points.length;
  const at = (index: number): Point => {
    const wrapped = closed
      ? (index + count) % count
      : Math.min(Math.max(index, 0), count - 1);
    return points[wrapped] ?? [0, 0];
  };

  const [startX, startY] = at(0);
  let d = `M${round(startX)} ${round(startY)}`;
  for (let index = 0; index < (closed ? count : count - 1); index += 1) {
    const [x0, y0] = at(index - 1);
    const [x1, y1] = at(index);
    const [x2, y2] = at(index + 1);
    const [x3, y3] = at(index + 2);
    d +=
      `C${round(x1 + (x2 - x0) / 6)} ${round(y1 + (y2 - y0) / 6)}` +
      ` ${round(x2 - (x3 - x1) / 6)} ${round(y2 - (y3 - y1) / 6)}` +
      ` ${round(x2)} ${round(y2)}`;
  }
  return closed ? `${d}Z` : d;
}

// The landform: one hill, drawn as on the atlas maps by contour lines that
// tighten towards a summit set off-centre. Each line is an ellipse bent by a
// few harmonics; their weight falls with height and their phase drifts a
// little, so that neighbouring lines run nearly parallel without repeating.
const HILL = {
  centre: [300, 104],
  summit: [326, 92],
  radius: [150, 80],
  tilt: -0.12,
  levels: 6,
  points: 20,
  harmonics: [
    [2, 0.1, 0.6],
    [3, 0.075, 2.1],
    [4, 0.04, 4.0],
    [5, 0.025, 1.2],
  ],
} as const;

function contour(level: number): string {
  const height = level / (HILL.levels - 1);
  const scale = 0.8 ** level * (1 - 0.06 * level);
  const drift = height ** 0.85;
  const centreX = HILL.centre[0] + (HILL.summit[0] - HILL.centre[0]) * drift;
  const centreY = HILL.centre[1] + (HILL.summit[1] - HILL.centre[1]) * drift;
  const cos = Math.cos(HILL.tilt);
  const sin = Math.sin(HILL.tilt);

  const points: Point[] = [];
  for (let index = 0; index < HILL.points; index += 1) {
    const angle = (index / HILL.points) * Math.PI * 2;
    let bend = 1;
    for (const [frequency, weight, phase] of HILL.harmonics) {
      bend +=
        weight * (1 - 0.55 * height) * Math.sin(frequency * angle + phase + 0.25 * level);
    }
    const x = Math.cos(angle) * HILL.radius[0] * scale * bend;
    const y = Math.sin(angle) * HILL.radius[1] * scale * bend;
    points.push([centreX + x * cos - y * sin, centreY + x * sin + y * cos]);
  }
  return spline(points, true);
}

const CONTOURS = Array.from({ length: HILL.levels }, (_, level) => contour(level));

// The plotted course: from its start on the plain, through two checkpoints,
// up to the flag on the summit. The same dashed line and ringed checkpoints
// as the trail of the home page and of the reading device.
const START: Point = [40, 183.6];
const CHECKPOINTS: readonly Point[] = [
  [190, 140],
  [262, 122],
];
const FLAG: Point = HILL.summit;
const COURSE = spline(
  [[46, 183], [92, 178], [140, 163], [190, 140], [218, 136], [262, 122], [296, 103], FLAG],
  false,
);

// `lost`: where the mark went instead, off the first checkpoint, down the
// slope and off the hill.
const STRAY = spline([[190, 140], [198, 160], [220, 182], [250, 198], [268, 205]], false);
const STRAY_END: Point = [276, 207];

// `broken`: the stretch of the course that is missing, the two strokes that
// say so, and the last point reached before it (a knot of the course).
const BREAK = { from: 227, to: 250 } as const;
const BREAK_STROKES = "M230 143l7-17M238 141l7-17";
const BREAK_AT: Point = [218, 136];

/**
 * The small plate of the pages that have nothing to show: a hill, a course
 * across it, and what went wrong on the way. Decoration: the heading and the
 * text beside it say it in words. Inked from the theme tokens (shell.css,
 * `.off-course-*`).
 */
export function OffCourseFigure({ variant }: OffCourseFigureProps) {
  // useId returns characters a `url(#...)` reference is better off without.
  const clipId = `off-course-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const [markX, markY] = variant === "broken" ? BREAK_AT : STRAY_END;

  return (
    <svg
      className="off-course"
      data-variant={variant}
      viewBox={`0 0 ${VIEW.width} ${VIEW.height}`}
      aria-hidden="true"
      focusable="false"
    >
      {variant === "broken" ? (
        <clipPath id={clipId}>
          <rect x="0" y="0" width={BREAK.from} height={VIEW.height} />
          <rect x={BREAK.to} y="0" width={VIEW.width - BREAK.to} height={VIEW.height} />
        </clipPath>
      ) : null}

      <path className="off-course-tint" d={CONTOURS[0]} />
      <g className="off-course-ground">
        {CONTOURS.map((d, level) => (
          // Every third line is an index contour, drawn firmer.
          <path key={d} className={level % 3 === 0 ? "off-course-index" : undefined} d={d} />
        ))}
      </g>

      {/* The lines of a route are cased in paper, as on a map, so they read
          over the contours they cross. */}
      <g clipPath={variant === "broken" ? `url(#${clipId})` : undefined}>
        <path className="off-course-case" d={COURSE} />
        <path className="off-course-plan" d={COURSE} />
      </g>

      {variant === "broken" ? (
        <path className="off-course-break" d={BREAK_STROKES} />
      ) : (
        <>
          <path className="off-course-case" d={STRAY} />
          <path className="off-course-stray" d={STRAY} />
        </>
      )}

      <circle className="off-course-start" cx={START[0]} cy={START[1]} r="4.6" />
      {CHECKPOINTS.map(([x, y]) => (
        <circle key={x} className="off-course-checkpoint" cx={x} cy={y} r="4.6" />
      ))}

      <path className="off-course-pole" d={`M${FLAG[0]} ${FLAG[1]}v-15`} />
      <path className="off-course-flag" d={`M${FLAG[0]} ${FLAG[1] - 15}l9.5 3.4-9.5 3.4z`} />
      <circle className="off-course-checkpoint" cx={FLAG[0]} cy={FLAG[1]} r="4.6" />
      <circle className="off-course-checkpoint-core" cx={FLAG[0]} cy={FLAG[1]} r="1.7" />

      {/* The mark itself, the brand's ring and dot: where the reader is. */}
      <g className="off-course-mark" transform={`translate(${markX} ${markY})`}>
        <circle className="off-course-mark-ring" r="6.3" />
        <circle className="off-course-mark-core" r="2.3" />
      </g>
    </svg>
  );
}
