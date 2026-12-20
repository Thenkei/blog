import { MASTHEAD_MAP_GEOMETRY as MAP } from "./mastheadMapGeometry";

type MastheadMapArtworkProps = {
  /** What the drawing shows, for assistive technology. */
  label: string;
  /** The name printed beside the flag ("The pass"). */
  passLabel: string;
};

const RING_RADIUS = 5.2;
const CORE_RADIUS = 1.7;

/**
 * The contour map of the Light and Dark masthead: the course of the Trail
 * scene in plan view, from the valley to the pass between two summits.
 *
 * The geometry is generated (scripts/generate-masthead-map.mjs) and this
 * component is its own chunk, fetched only by the themes that show it. Every
 * ink comes from the theme through home.css (`.masthead-map-*`).
 */
export function MastheadMapArtwork({ label, passLabel }: MastheadMapArtworkProps) {
  const [firstCheckpoint, secondCheckpoint] = MAP.checkpoints;
  const scaleEnd = MAP.scale.length;

  return (
    <svg
      className="masthead-map-art"
      viewBox={MAP.viewBox}
      preserveAspectRatio="xMinYMid slice"
      role="img"
      aria-label={label}
      focusable="false"
    >
      <path className="masthead-map-tint" d={MAP.tint} />
      <path className="masthead-map-contour" d={MAP.contours} />
      <path
        className="masthead-map-contour masthead-map-contour-index"
        d={MAP.indexContours}
      />
      <path className="masthead-map-summit" d={MAP.summits} />

      <path className="masthead-map-trail-case" d={MAP.trail} />
      <path className="masthead-map-trail" d={MAP.trail} />
      <path className="masthead-map-ticks" d={MAP.ticks} />

      <circle
        className="masthead-map-ring masthead-map-ring-start"
        cx={MAP.start.x}
        cy={MAP.start.y}
        r={RING_RADIUS}
      />
      {MAP.checkpoints.map((checkpoint) => (
        <g key={checkpoint.km}>
          <circle
            className="masthead-map-ring"
            cx={checkpoint.x}
            cy={checkpoint.y}
            r={RING_RADIUS}
          />
          <circle
            className="masthead-map-core"
            cx={checkpoint.x}
            cy={checkpoint.y}
            r={CORE_RADIUS}
          />
        </g>
      ))}
      <g transform={`translate(${MAP.pass.x} ${MAP.pass.y})`}>
        <circle className="masthead-map-ring" r={RING_RADIUS} />
        <circle className="masthead-map-core" r={CORE_RADIUS} />
        <path className="masthead-map-pole" d="M0 -5.2V-25" />
        <path className="masthead-map-flag" d="M0 -25L14 -20.6L0 -16.2Z" />
      </g>

      {/* Lettering of the map. "CP" and the distances are part of the
          drawing, like the figures of the Trail scene. */}
      <g className="masthead-map-labels">
        <text
          x={firstCheckpoint.x}
          y={firstCheckpoint.y + 24}
          textAnchor="middle"
        >
          <tspan className="masthead-map-cap">CP 1</tspan>
          <tspan className="masthead-map-figure" dx="7">
            {firstCheckpoint.km} km
          </tspan>
        </text>
        <text
          x={secondCheckpoint.x + 18}
          y={secondCheckpoint.y + 27}
          textAnchor="middle"
        >
          <tspan className="masthead-map-cap">CP 2</tspan>
          <tspan className="masthead-map-figure" dx="7">
            {secondCheckpoint.km} km
          </tspan>
        </text>
        <text x={MAP.pass.x + 22} y={MAP.pass.y - 14}>
          <tspan className="masthead-map-name">{passLabel}</tspan>
          <tspan className="masthead-map-figure" dx="8">
            {MAP.pass.km} km
          </tspan>
        </text>
      </g>

      <g
        className="masthead-map-scale"
        transform={`translate(${MAP.scale.x} ${MAP.scale.y})`}
      >
        <path
          d={`M0 0H${scaleEnd}M0 -4V4M${scaleEnd / 2} -2.5V2.5M${scaleEnd} -4V4`}
        />
        <text className="masthead-map-figure" x="-8" y="3.6" textAnchor="end">
          0
        </text>
        <text className="masthead-map-figure" x={scaleEnd + 8} y="3.6">
          {MAP.scale.km} km
        </text>
      </g>
    </svg>
  );
}
