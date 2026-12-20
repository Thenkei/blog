import { memo, useLayoutEffect, useMemo, type CSSProperties } from "react";
import { SpaceShipMark } from "../rocket/RocketShipArtwork";
import { SPACE_SCENE_GEOMETRY as SCENE } from "./spaceSceneGeometry";
import {
  SPACE_VIEW_BOXES,
  type SceneClearing,
  type SpaceFraming,
} from "./spaceFraming";

/**
 * Space home hero artwork: a ringed planet whose lit limb enters the frame
 * from below, a small moon in a dotted orbit, and a ship that is only a point
 * of light flying a dotted course from the lower left to the moon.
 *
 * Three planes share one coordinate system (a 1920 × 1080 scene anchored
 * bottom-right, see `scripts/generate-space-scene.mjs`): the stars, the
 * planet with its rings and moon, and the flight. The flight plane moves with
 * the planet plane, so the course, the ship and the planet they fly over can
 * never drift apart; it is a plane of its own so that the ship's frames
 * repaint a few hairlines, not the planet.
 *
 * Everything that changes with the scroll is either a plane (moved by
 * transform) or a small element of the flight: each piece of the wake and
 * each checkpoint (opacity), the lit orbit (opacity), the ship (transform).
 * No filter, mask or clip anywhere: the planet's bands are cut to its disc by
 * the generator.
 *
 * `framing` only changes what part of the scene the frame shows. `clearings`
 * are the boxes of sky around the hero copy, measured by the camera for the
 * current window: no star is drawn in them, so none ever shows through or
 * beside a letter.
 */

type SpaceSceneProps = {
  framing: SpaceFraming;
  clearings?: readonly SceneClearing[] | undefined;
  /** Called once the planes are in the DOM, and again when the framing changes. */
  onReady?: (() => void) | undefined;
};

const NO_CLEARINGS: readonly SceneClearing[] = [];

/** Spikes of the brightest stars, either side of the star, in scene units. */
const SPIKE = 15;

/** The sky reaches far past every frame: to the left, above and below. */
const SKY = { x: -4000, y: -800, width: 6040, height: 1960 };

/** Where the ship is before the camera has placed it (the wide poster). */
const SHIP_DEFAULT = "translate(970 646) rotate(-28) scale(1.15)";

/**
 * Each checkpoint is an open ring: its inside is the colour of the sky behind
 * it (the comp's values), and it fills once the ship has passed.
 */
const CHECKPOINT_RINGS = [
  { r: 6, ground: "#0a0b1d", width: 1.4 },
  { r: 5.2, ground: "#101133", width: 1.3 },
] as const;

export function SpaceScene({
  framing,
  clearings = NO_CLEARINGS,
  onReady,
}: SpaceSceneProps) {
  useLayoutEffect(() => {
    onReady?.();
  }, [framing, onReady]);

  const viewBox = SPACE_VIEW_BOXES[framing];

  return (
    <>
      <SpaceStarsLayer viewBox={viewBox} clearings={clearings} />
      <SpacePlanetLayer viewBox={viewBox} />
      <SpaceFlightLayer viewBox={viewBox} />
    </>
  );
}

type LayerProps = {
  viewBox: string;
};

function isClear(
  clearings: readonly SceneClearing[],
  x: number,
  y: number,
  reach = 0,
): boolean {
  return !clearings.some(
    ([left, top, right, bottom]) =>
      x + reach > left && x - reach < right && y + reach > top && y - reach < bottom,
  );
}

/** One path of round dots (x, y, x, y...), without those in a clearing. */
function dotPath(points: readonly number[], clearings: readonly SceneClearing[]): string {
  let d = "";
  for (let index = 0; index + 1 < points.length; index += 2) {
    const x = points[index] ?? 0;
    const y = points[index + 1] ?? 0;
    if (isClear(clearings, x, y)) {
      d += `M${x} ${y}h0`;
    }
  }
  return d;
}

function StarDots({
  groups,
  sizes,
  clearings,
}: {
  groups: readonly (readonly number[])[];
  sizes: readonly number[];
  clearings: readonly SceneClearing[];
}) {
  return (
    <>
      {sizes.map((size, index) => {
        const d = dotPath(groups[index] ?? [], clearings);
        return d ? <path key={size} d={d} strokeWidth={size * 2} /> : null;
      })}
    </>
  );
}

const SpaceStarsLayer = memo(function SpaceStarsLayer({
  viewBox,
  clearings,
}: LayerProps & { clearings: readonly SceneClearing[] }) {
  const { faint, mid } = SCENE.stars;
  const bright = useMemo(
    () =>
      SCENE.stars.bright.filter((star) =>
        isClear(clearings, star.x, star.y, star.kind === "spiked" ? SPIKE : star.r),
      ),
    [clearings],
  );

  return (
    <div className="rocket-layer rocket-layer-stars" aria-hidden="true">
      <svg className="rocket-sky" viewBox={viewBox} focusable="false">
        <defs>
          <linearGradient
            id="space-sky"
            gradientUnits="userSpaceOnUse"
            x1="0"
            y1="-800"
            x2="0"
            y2="1080"
          >
            <stop offset="0" stopColor="#04051a" />
            <stop offset="0.55" stopColor="#070821" />
            <stop offset="1" stopColor="#0a0b1d" />
          </linearGradient>
          <radialGradient
            id="space-depth"
            gradientUnits="userSpaceOnUse"
            cx="1080"
            cy="640"
            r="1200"
          >
            <stop offset="0" stopColor="#2b2a78" stopOpacity="0.5" />
            <stop offset="0.35" stopColor="#1f1f5e" stopOpacity="0.3" />
            <stop offset="0.7" stopColor="#15154a" stopOpacity="0.12" />
            <stop offset="1" stopColor="#15154a" stopOpacity="0" />
          </radialGradient>
        </defs>
        <rect {...SKY} fill="url(#space-sky)" />
        <rect {...SKY} fill="url(#space-depth)" />
      </svg>

      {/* Three magnitudes of stars, none in the clearings around the copy;
          the wrapper starts under the header, so no star is ever drawn
          behind the header's text either. */}
      <div className="rocket-stars">
        <svg viewBox={viewBox} focusable="false">
          <g fill="none" stroke="#e9e9f6" strokeLinecap="round">
            <g strokeOpacity="0.55">
              <StarDots groups={faint} sizes={SCENE.dotSizes.faint} clearings={clearings} />
            </g>
            <g strokeOpacity="0.8">
              <StarDots groups={mid} sizes={SCENE.dotSizes.mid} clearings={clearings} />
            </g>
          </g>
          {bright.map((star) => (
            <circle
              key={`${star.x} ${star.y}`}
              cx={star.x}
              cy={star.y}
              r={star.r}
              fill={star.kind === "warm" ? "#f6ddb2" : "#f4f3ff"}
            />
          ))}
          <path
            d={bright
              .filter((star) => star.kind === "spiked")
              .map(
                ({ x, y }) =>
                  `M${x - SPIKE} ${y}H${x + SPIKE}M${x} ${y - SPIKE}V${y + SPIKE}`,
              )
              .join("")}
            fill="none"
            stroke="#f4f3ff"
            strokeWidth="0.8"
            strokeOpacity="0.5"
          />
        </svg>
      </div>
    </div>
  );
});

const SpacePlanetLayer = memo(function SpacePlanetLayer({ viewBox }: LayerProps) {
  const { planet, planetGlow, moon, rings, bands, tilt } = SCENE;

  return (
    <div className="rocket-layer rocket-layer-planet" aria-hidden="true">
      <svg viewBox={viewBox} focusable="false">
        <defs>
          {/* Light from the upper left: one radial gradient whose centre
              sits behind the planet, opposite the light. Its last stop lands
              on the lit limb; the terminator is where it runs out. */}
          <radialGradient
            id="space-planet"
            gradientUnits="userSpaceOnUse"
            cx={planetGlow.cx}
            cy={planetGlow.cy}
            r={planetGlow.r}
          >
            <stop offset="0" stopColor="#0a0b1d" />
            <stop offset="0.62" stopColor="#0a0b1d" />
            <stop offset="0.74" stopColor="#0f1030" />
            <stop offset="0.82" stopColor="#191a47" />
            <stop offset="0.88" stopColor="#2b2c69" />
            <stop offset="0.925" stopColor="#4b4a92" />
            <stop offset="0.955" stopColor="#7b76b6" />
            <stop offset="0.978" stopColor="#b6a4c8" />
            <stop offset="0.992" stopColor="#e6cfc8" />
            <stop offset="1" stopColor="#f7e7d2" />
          </radialGradient>
          <radialGradient
            id="space-limb"
            gradientUnits="userSpaceOnUse"
            cx={planetGlow.cx}
            cy={planetGlow.cy}
            r={planetGlow.r + 4}
          >
            <stop offset="0.86" stopColor="#fff6e8" stopOpacity="0" />
            <stop offset="0.93" stopColor="#fff6e8" stopOpacity="0.3" />
            <stop offset="1" stopColor="#fff6e8" stopOpacity="0.95" />
          </radialGradient>
          {/* Along each ring, from its left end to its right end: it rises
              from nothing at the left end, so a very wide window never sees
              the ring close on itself, and fades out over the planet. */}
          <linearGradient id="space-ring" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#dcdaf6" stopOpacity="0" />
            <stop offset="0.06" stopColor="#dcdaf6" stopOpacity="0.38" />
            <stop offset="0.12" stopColor="#dcdaf6" stopOpacity="0.62" />
            <stop offset="0.25" stopColor="#eceafb" stopOpacity="1" />
            <stop offset="0.33" stopColor="#eceafb" stopOpacity="0.82" />
            <stop offset="0.44" stopColor="#dcdaf6" stopOpacity="0.36" />
            <stop offset="0.56" stopColor="#dcdaf6" stopOpacity="0.12" />
            <stop offset="0.7" stopColor="#dcdaf6" stopOpacity="0" />
          </linearGradient>
          <radialGradient
            id="space-moon"
            gradientUnits="userSpaceOnUse"
            cx={moon.x + 11}
            cy={moon.y + 13}
            r="42"
          >
            <stop offset="0" stopColor="#15163a" />
            <stop offset="0.5" stopColor="#23245a" />
            <stop offset="0.78" stopColor="#6e6aa8" />
            <stop offset="0.94" stopColor="#d9c6c6" />
            <stop offset="1" stopColor="#f7e7d2" />
          </radialGradient>
        </defs>

        <circle cx={planet.cx} cy={planet.cy} r={planet.r} fill="url(#space-planet)" />
        <g fill="#0a0b1d">
          {bands.map((band) => (
            <path key={band.d} d={band.d} fillOpacity={band.opacity} />
          ))}
        </g>
        <circle
          className="rocket-limb"
          cx={planet.cx}
          cy={planet.cy}
          r={planet.r + 1.5}
          fill="none"
          stroke="url(#space-limb)"
          strokeWidth="1.6"
        />
        <g
          transform={`translate(${planet.cx} ${planet.cy}) rotate(${tilt})`}
          fill="none"
          stroke="url(#space-ring)"
        >
          {rings.map((ring) => (
            <path
              key={ring.d}
              d={ring.d}
              strokeOpacity={ring.opacity}
              strokeWidth={ring.width}
            />
          ))}
        </g>

        <circle
          className="rocket-orbit"
          cx={moon.x}
          cy={moon.y}
          r={moon.orbit}
          fill="none"
          stroke="#c9c7ee"
          strokeOpacity="0.4"
          strokeWidth="1"
          strokeDasharray="1.5 6"
          strokeLinecap="round"
        />
        <circle cx={moon.x} cy={moon.y} r={moon.r} fill="url(#space-moon)" />
      </svg>
    </div>
  );
});

const SpaceFlightLayer = memo(function SpaceFlightLayer({ viewBox }: LayerProps) {
  const { moon } = SCENE;

  return (
    <div className="rocket-layer rocket-layer-flight" aria-hidden="true">
      <svg viewBox={viewBox} focusable="false">
        {/* The whole course, a dotted ghost of what lies ahead. */}
        <path
          className="rocket-route-bed"
          d={SCENE.flight}
          fill="none"
          stroke="#f2d4a0"
          strokeOpacity="0.5"
          strokeWidth="1.2"
          strokeDasharray="1.5 8"
          strokeLinecap="round"
        />

        {/* The wake: the pieces just behind the ship are lit, fading out
            over the comp's 250 units (scene-space.css). */}
        <g
          className="rocket-wake"
          fill="none"
          stroke="#f8e2ba"
          strokeWidth="1.8"
          style={{ "--piece-share": SCENE.wakeShare } as CSSProperties}
        >
          {SCENE.wake.map((piece) => (
            <path
              key={piece.at}
              d={piece.d}
              style={{ "--piece-at": piece.at } as CSSProperties}
            />
          ))}
        </g>

        {SCENE.checkpoints.map((checkpoint, index) => {
          const ring = CHECKPOINT_RINGS[index] ?? CHECKPOINT_RINGS[0];
          return (
            <g
              key={checkpoint.at}
              className="rocket-checkpoint"
              style={{ "--checkpoint-at": checkpoint.at } as CSSProperties}
              transform={`translate(${checkpoint.x} ${checkpoint.y})`}
            >
              <circle
                className="rocket-checkpoint-ring"
                r={ring.r}
                fill={ring.ground}
                stroke="#f2d4a0"
                strokeWidth={ring.width}
              />
              <circle
                className="rocket-checkpoint-core"
                r={ring.r - ring.width / 2}
                fill="#f2d4a0"
              />
            </g>
          );
        })}

        {/* The arrival: the moon's orbit, lit once the ship reaches it. */}
        <circle
          className="rocket-arrival"
          cx={moon.x}
          cy={moon.y}
          r={moon.orbit}
          fill="none"
          stroke="#f2d4a0"
          strokeWidth="1.1"
        />

        <g className="rocket-ship" transform={SHIP_DEFAULT}>
          <SpaceShipMark />
        </g>
      </svg>
    </div>
  );
});
