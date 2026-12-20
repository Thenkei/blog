import { hash } from "./primitives";

// The ground of a scene: the page it is printed on. Every theme's ground is
// drawn and CSS shows one of them on `data-theme` (see article-scenes.css), so
// the scene itself never needs to know the theme.
//   light, dark → the plain paper of the notebook
//   mountain    → the buff map sheet: a few contour lines, every fourth an index
//   rocket      → the star chart: a graticule and a scatter of faint stars
// All of it is still: what moves in a scene is its subject, never its ground.
export function Backdrop({ width, height }: { width: number; height: number }) {
  return <g aria-hidden="true">
    <rect width={width} height={height} style={{ fill: "var(--scene-bg)" }} />
    <g className="scene-bd scene-bd-mountain"><Contours width={width} height={height} /></g>
    <g className="scene-bd scene-bd-rocket"><Chart width={width} height={height} /></g>
  </g>;
}

function Contours({ width, height }: { width: number; height: number }) {
  const lines = 9;
  return <>
    {Array.from({ length: lines }, (_, line) => {
      const base = (line + .5) * height / lines;
      const points = Array.from({ length: Math.ceil(width / 24) + 1 }, (_, step) => {
        const x = step * 24;
        const y = base
          + 16 * Math.sin(x / 150 + line * .9)
          + 9 * Math.sin(x / 61 - line * .5)
          + 22 * Math.exp(-(((x - width * .62) / 170) ** 2)) * Math.sin(line * .7);
        return `${step === 0 ? "M" : "L"}${x.toFixed(1)} ${y.toFixed(1)}`;
      });
      const index = line % 4 === 1;
      return <path key={line} d={points.join("")} fill="none" style={{ stroke: index ? "var(--scene-contour-index)" : "var(--scene-contour)" }} strokeWidth={index ? 1 : .7} />;
    })}
  </>;
}

function Chart({ width, height }: { width: number; height: number }) {
  // Parallels bow gently, meridians lean toward a pole above the frame.
  const pole: [number, number] = [width * .5, -height * 1.6];
  const parallels = [.22, .5, .78].map((share) => {
    const y = height * share;
    return `M0 ${y.toFixed(1)}Q${(width / 2).toFixed(1)} ${(y - 26).toFixed(1)} ${width} ${y.toFixed(1)}`;
  });
  const meridians = [-.1, .14, .38, .62, .86, 1.1].map((share) => {
    const x = width * share;
    const t = height / (height - pole[1]);
    return `M${x.toFixed(1)} ${height}L${(x + (pole[0] - x) * t).toFixed(1)} 0`;
  });
  return <>
    {[...parallels, ...meridians].map((d) => <path key={d} d={d} fill="none" style={{ stroke: "var(--scene-contour)" }} strokeWidth={.8} />)}
    {Array.from({ length: 56 }, (_, star) => <circle
      key={star}
      cx={(hash(star) * width).toFixed(1)}
      cy={(hash(star + 101) * height).toFixed(1)}
      r={(.55 + hash(star + 203) * (hash(star + 307) > .9 ? 1.1 : .5)).toFixed(2)}
      style={{ fill: "var(--scene-star)" }}
    />)}
  </>;
}
