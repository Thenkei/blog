// The ground of every scene: the figure's plate, one flat tone per theme
// (`--scene-plate`, article-scenes.css). No grid, glow or atmosphere: the
// drawing carries the figure, as on the static plates of the articles.
export function Backdrop({ width, height }: { width: number; height: number }) {
  return <g aria-hidden="true">
    <rect width={width} height={height} style={{ fill: "var(--scene-plate)" }} />
  </g>;
}
