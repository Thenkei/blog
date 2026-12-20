import { memo } from "react";
import { hash } from "./primitives";

// One atmosphere per theme, all drawn and toggled by CSS on `data-theme`
// (see article-scenes.css): the scene itself never needs to know the theme.
// The ground is the page; nothing moves, so a frame redraws none of it.
//   light, dark → a clean sheet
//   mountain    → faint contour lines, as on the Trail plate
//   rocket      → a still star field and one dotted orbit, as on the Space plate
export const Backdrop = memo(function Backdrop({ width, height }: { frame?: number; width: number; height: number }) {
  return <g aria-hidden="true">
    <rect width={width} height={height} style={{ fill: "var(--scene-bg-b)" }} />
    <g className="scene-bd scene-bd-mountain"><Contours width={width} height={height} /></g>
    <g className="scene-bd scene-bd-rocket"><Stars width={width} height={height} /></g>
  </g>;
}, (previous, next) => previous.width === next.width && previous.height === next.height);

function Contours({ width, height }: { width: number; height: number }) {
  const lines = 11;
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
      // Every fourth line is an index contour, a little stronger.
      return <path key={line} d={points.join("")} fill="none" style={{ stroke: "var(--scene-dot)" }} strokeWidth={1} opacity={line % 4 === 0 ? .7 : .4} />;
    })}
  </>;
}

function Stars({ width, height }: { width: number; height: number }) {
  return <>
    {Array.from({ length: 70 }, (_, star) => <circle
      key={star}
      cx={hash(star) * width}
      cy={hash(star + 101) * height}
      r={hash(star + 307) > .93 ? 1.1 : .7}
      style={{ fill: "var(--scene-ink)" }}
      opacity={.14 + .22 * hash(star + 401)}
    />)}
    <ellipse cx={width * .78} cy={height * 1.02} rx={width * .52} ry={height * .34} fill="none" style={{ stroke: "var(--scene-dot)" }} strokeWidth={1} strokeDasharray="1 5" />
  </>;
}
