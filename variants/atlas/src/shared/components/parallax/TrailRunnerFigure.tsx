/**
 * The Trail theme's runner, shared by the home scene and the article's
 * reading device: a figure of a few engraved strokes, a pack, and a headlamp.
 *
 * Drawn facing right with its feet on the origin, 66 units tall (the plate
 * draws it at about half that). The parent `<g>` places it and carries
 * `data-stride="a" | "b"`, which shows one of the two strides; without it
 * the first shows. Styles are in `scene-trail.css`.
 */

/** Height of the figure, from its feet to the top of its head. */
export const TRAIL_RUNNER_HEIGHT = 66;

/** The strokes are drawn at the plate's scale (35 units tall), then scaled. */
const DRAWING_SCALE = TRAIL_RUNNER_HEIGHT / 34.4;

type TrailRunnerFigureProps = {
  /** Draws the cone of the headlamp ahead of the runner. */
  headlamp?: boolean | undefined;
};

/** Mid-flight: the front leg reaching, the back leg kicked up behind. */
const STRIDE_A =
  "M2.2 -27L-1.6 -15.2M-1.6 -15.2L5.4 -10.2L6.6 -1.3l3.3 -.5M-1.6 -15.2L-5.6 -8.4L-12.4 -8.2l-1.3 3.1M2.2 -26.4L7 -22.2L10.8 -25.8M2.2 -26.4L-3.6 -22.6L-6.4 -18.4";
/** Passing: one foot under the body, the other knee coming through. */
const STRIDE_B =
  "M2.2 -27.6L-1.4 -15.8M-1.4 -15.8L3.6 -9.4L1.8 -1.3l3.3 -.3M-1.4 -15.8L-3 -8.8L-8.6 -6.4l-.6 2.6M2.2 -27L5.8 -22.4L9.6 -24.6M2.2 -27L-2.4 -22.2L-4.4 -17.8";

export function TrailRunnerFigure({ headlamp = false }: TrailRunnerFigureProps) {
  return (
    <g
      className="mountain-runner-figure"
      transform={`scale(${DRAWING_SCALE.toFixed(4)})`}
    >
      {headlamp ? (
        <path className="mountain-runner-beam" d="M7.2 -32.2L66 -40L66 -25Z" />
      ) : null}
      <g className="mountain-runner-pose mountain-runner-pose-a">
        <path className="mountain-runner-pack" d="M.2 -26.6L-2.4 -19.6" />
        <path className="mountain-runner-limbs" d={STRIDE_A} />
        <circle className="mountain-runner-head" cx="4.3" cy="-31.3" r="3.1" />
      </g>
      <g className="mountain-runner-pose mountain-runner-pose-b">
        <path className="mountain-runner-pack" d="M.2 -27.2L-2.4 -20.2" />
        <path className="mountain-runner-limbs" d={STRIDE_B} />
        <circle className="mountain-runner-head" cx="4.3" cy="-31.9" r="3.1" />
      </g>
    </g>
  );
}
