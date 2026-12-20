import { useId } from "react";

// The low horizon of the light and dark mastheads: three ridge ranges that
// fade into the page under a band of warm light. Every tone is a token
// (--ridge-1 to --ridge-3, --horizon-light), so one drawing serves each theme;
// `flip` mirrors it, for a page foot that wants the light on the left.
//
// Geometry: a 1920 by 360 strip from the comp generator (midpoint
// displacement, seeds 301 to 303, Chaikin softening), simplified with
// Douglas-Peucker at 0.3 and whole units (a unit is at most a pixel at 1920px
// wide). Each range closes down to y = 420, below the strip.
const RIDGES = [
  "M-400 196l24-4 43-5 13-2 27-7 35-6 36-2 66 1 30-1 13 1 94 19 8 2 27 8 8 0 30-5 34-3 31-1 34-3 9 0 22 1 30-1 50 1 26 0 8-1 29-5 34-6 38-10 25-5 8-1 29 3 16 3 21 5 28 7 37 8 30 3 35 0 9-1 35-5 21-2 9-1 28-7 37-12 19-5 16-3 12-2 16-1 42-2 16 0 33 2 33-1 8 1 18 3 33 7 37 6 27 2 23 0 41-1 57 7 7-1 24-6 28-9 29-9 21-9 7-2 26-1 18-3 11-1 30 1 22 2 10 1 20-2 19 0 23-2 31-1 34-2 27 0 27-4 23-6 6 0 4 0 46 8 22 6 22 8 6 1 28 1 22 0 22 3 22 2 4 0 7-2 22-6 30-8 25-4 29-5 8-1 26 2 31 3 50-1 15 0 33 5 48 12 15 3 11 2 42 4 23 2 7 0 12-2 19-2 28-2V420H-400Z",
  "M-400 236l35 3 41 2 10 1 52 8 21 5 10-1 39-14 30-10 10-3 67-12 9-1 17 0 42 2 9 0 34-4 27-5 8-1 27 6 27 2 18 2 18 5 45 14 8 1 31-1 23 0 32-1 8 0 23-3 34-7 42-6 42-9 17-2 8 0 25 7 24 8 16 5 33 6 23 6 9 1 33-4 41-3 40-1 44 0 10 1 27 4 9 1 9-1 17 0 18 1 18 1 8-1 26-7 26-4 42-10 9-1 16-2 65-2 14-2 20-5 54-5 21-3 28-6 28-3 6 0 23 2 18 1 23-2 23-3 6 1 44 16 37 10 6 1 25-2 20 0 25 1 32-1 24-3 19-4 31-8 18-6 6-1 17 0 30-2 24 0 18 1 6-1 12-4 18-5 18-5 18-5 23-8 6 0 36 7 5 1 32-1 6 0 5 1 16 5 22 10 15 5 11 3 16 3 32 3 11 2 11 0 12 0 22-1 11 1 44 6 22 1 11 0 11 0 23-3 46-2 23-3 22-4 22-5 40-10V420H-400Z",
  "M-400 268l52 12 35 7 35 3 23 3 57 5 21 2 22 0 22-1 11-1 44-7 33-8 9-1 26-2 9-1 25-4 9-1 26 1 17 0 36-4 18-2 9-1 27-1 8 0 26-3 27-1 34-2 9 0 8 1 26 2 8 2 18 6 18 5 26 5 9 1 18 1 44 3 9 1 26-2 9 0 18 0 17 0 27 1 8 0 26-1 9-1 60-15 9-1 26-2 9 0 106 1 47 3 47 5 42 2 16 3 34 8 9 1 24-1 33 1 8-1 15-2 14-4 15-4 8-2 7-1 23 0 31 0 22-2 22 0 15 0 7-1 23-5 23-4 43-6 14-1 41-3 28-3 48-2 7 0 26-3 21-5 6 0 28 6 21 2 6 2 40 16 6 2 7 1 22-1 27-4 7-1 43-2 65-2 7-1 29-5 21-2 39-3 31-4 16-4 15-2 23-3 9 0 33 3 22 1 43 0 31 1 32-1 10 0 11 1 22 4 43 9 10 0 42-4 20 0 16 0V420H-400Z",
] as const;

// Where each range is at full tone (its ridge line) and where it has faded out.
const FADES = [
  [128, 296],
  [168, 318],
  [238, 336],
] as const;

// Eased ramps: no hard edge where a fade ends.
const FADE_STOPS = [
  [0, 1],
  [0.38, 0.66],
  [0.72, 0.24],
  [1, 0],
] as const;

const LIGHT_STOPS = [
  [0, 1],
  [0.36, 0.62],
  [0.7, 0.2],
  [1, 0],
] as const;

type HorizonRidgesProps = {
  className?: string;
  flip?: boolean;
};

export function HorizonRidges({ className, flip = false }: HorizonRidgesProps) {
  const id = `horizon-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  // Drawn at 58% of their height, so the ridge line stays low.
  const transform = `translate(${flip ? 1920 : 0} 360) scale(${flip ? -1 : 1} 0.58) translate(0 -360)`;

  return (
    <svg
      className={className}
      viewBox="0 0 1920 360"
      preserveAspectRatio="xMidYMax slice"
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        {FADES.map(([y1, y2], index) => (
          <linearGradient
            key={y1}
            id={`${id}-fade-${index + 1}`}
            gradientUnits="userSpaceOnUse"
            x1="0"
            y1={y1}
            x2="0"
            y2={y2}
          >
            {FADE_STOPS.map(([offset, opacity]) => (
              <stop
                key={offset}
                offset={offset}
                style={{
                  stopColor: `var(--ridge-${index + 1})`,
                  stopOpacity: opacity,
                }}
              />
            ))}
          </linearGradient>
        ))}
        <radialGradient
          id={`${id}-light`}
          gradientUnits="userSpaceOnUse"
          cx="1500"
          cy="0"
          r="620"
          gradientTransform="translate(0 168) scale(1 0.112)"
        >
          {LIGHT_STOPS.map(([offset, opacity]) => (
            <stop
              key={offset}
              offset={offset}
              style={{ stopColor: "var(--horizon-light)", stopOpacity: opacity }}
            />
          ))}
        </radialGradient>
      </defs>
      <g transform={transform}>
        <rect x="-400" y="0" width="2720" height="360" fill={`url(#${id}-light)`} />
        {RIDGES.map((path, index) => (
          <path key={index} d={path} fill={`url(#${id}-fade-${index + 1})`} />
        ))}
      </g>
    </svg>
  );
}
