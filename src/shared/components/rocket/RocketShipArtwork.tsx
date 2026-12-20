/**
 * The ship of the Space theme: a dart of light with a warm flare at its
 * tail, the comp's "point of light on a dotted trajectory". One drawing for
 * every place the ship flies: the home scene (SpaceScene.tsx) and the
 * reading progress.
 *
 * `SpaceShipMark` is the bare SVG group, for an SVG of your own: it points
 * along +x, its origin is where it sits on a course, its hull is 24 units
 * long and 5.2 wide, 27 long with the flare (scale it with a transform: the
 * home scene draws it at 1.15 to 1.8, SHIP_SCALE). Turn it with the course's
 * heading (`locateShip` in parallax/useRocketCamera.ts).
 */
export function SpaceShipMark() {
  return (
    <>
      <path className="rocket-ship-hull" d="M-13 0L-3 -2.6L11 0L-3 2.6Z" fill="#fff6e6" />
      <circle
        className="rocket-ship-flare rocket-ship-exhaust rocket-ship-exhaust-main"
        cx="-13.5"
        cy="0"
        r="2.5"
        fill="#f6ddb2"
      />
    </>
  );
}

type RocketShipArtworkProps = {
  className?: string;
};

/** The same ship as a standalone picture, nose up, for HTML layouts. */
export function RocketShipArtwork({ className = "" }: RocketShipArtworkProps) {
  return (
    <span
      aria-hidden="true"
      className={`rocket-ship-artwork ${className}`.trim()}
      data-artwork-source="rocket-camera-ship"
    >
      <svg className="rocket-ship-vector" viewBox="-16 -16 32 32" focusable="false">
        <g transform="rotate(-90)">
          <SpaceShipMark />
        </g>
      </svg>
    </span>
  );
}
