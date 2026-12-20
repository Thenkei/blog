// The ground of every scene: the page's own paper, flat, in each theme. The
// drawing sits on it as the figures of the article do; no grid, glow or
// moving atmosphere competes with the mechanism being shown. A scene that wants
// a flourish for one theme adds it itself (`scene-only-*`, article-scenes.css).
export function Backdrop({ width, height }: { frame?: number; width: number; height: number }) {
  return <rect aria-hidden="true" width={width} height={height} style={{ fill: "var(--scene-bg)" }} />;
}
