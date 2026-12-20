import {
  MASTHEAD_SKETCH_PATHS,
  MASTHEAD_SKETCH_VIEWBOX,
} from "./mastheadSketchGeometry";

const CHECKPOINTS = [
  { label: "1", x: 563.3, y: 563.9 },
  { label: "2", x: 903.1, y: 376.1 },
] as const;

/**
 * The route of the Trail map in pencil, beside the light and dark masthead.
 * Loaded on its own: the Trail and Space themes never show it.
 */
export function MastheadSketch({ label }: { label: string }) {
  return (
    <svg
      className="masthead-sketch-drawing"
      viewBox={MASTHEAD_SKETCH_VIEWBOX}
      role="img"
      aria-label={label}
      focusable="false"
    >
      <path className="sk-contours" d={MASTHEAD_SKETCH_PATHS.contours} />
      <path className="sk-water" d={MASTHEAD_SKETCH_PATHS.stream} />
      <path className="sk-water" d={MASTHEAD_SKETCH_PATHS.lake} />
      <path className="sk-route" d={MASTHEAD_SKETCH_PATHS.route} />
      {CHECKPOINTS.map((checkpoint) => (
        <g
          key={checkpoint.label}
          className="sk-checkpoint"
          transform={`translate(${checkpoint.x} ${checkpoint.y})`}
        >
          <circle r="11" />
          <text dy="4.4">{checkpoint.label}</text>
        </g>
      ))}
      <g className="sk-flag" transform="translate(1120 250)">
        <circle r="8" />
        <path className="sk-pole" d="M0 0V-32" />
        <path className="sk-pennant" d="M0.5 -32L18 -26.5L0.5 -20.5Z" />
      </g>
    </svg>
  );
}
