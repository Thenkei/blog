type RocketShipArtworkProps = {
  className?: string;
};

/**
 * The ship of the Space theme, engraved like Chart II: a paper hull outlined
 * in ink, two fins, the nozzle in solid ink, a band and a port in gold. It
 * points right (heading 0 degrees, its nose at x = 21), so a caller turns it
 * with the course: `rotate(<heading>deg)` about its centre of gravity, the
 * drawing's origin, which `SHIP_ORIGIN` places within the box.
 *
 * The box is 42 by 26 drawing units; the home plate draws it at 1.25 pixels
 * per unit. Inks: `.rocket-ship-*` in scene-space.css (valid wherever the
 * ship is drawn, the reading device included).
 */
export const SHIP_VIEW_BOX = { x: -19, y: -13, width: 42, height: 26 } as const;

/** Where the drawing's origin sits in the box, as fractions of its size (for transform-origin). */
export const SHIP_ORIGIN = {
  x: -SHIP_VIEW_BOX.x / SHIP_VIEW_BOX.width,
  y: -SHIP_VIEW_BOX.y / SHIP_VIEW_BOX.height,
} as const;

export function RocketShipArtwork({ className = "" }: RocketShipArtworkProps) {
  const { x, y, width, height } = SHIP_VIEW_BOX;
  return (
    <span
      aria-hidden="true"
      className={`rocket-ship-artwork ${className}`.trim()}
      data-artwork-source="rocket-camera-ship"
    >
      <svg
        className="rocket-ship-drawing"
        viewBox={`${x} ${y} ${width} ${height}`}
        focusable="false"
      >
        <path className="rocket-ship-fin" d="M-7 -4.2L-17 -11.5L-13.5 -4Z" />
        <path className="rocket-ship-fin" d="M-7 4.2L-17 11.5L-13.5 4Z" />
        <path className="rocket-ship-nozzle" d="M-12 -2.8L-16.5 -4.2V4.2L-12 2.8Z" />
        <path className="rocket-ship-hull" d="M21 0C14 -4.9 1 -5.5 -12 -4.4V4.4C1 5.5 14 4.9 21 0Z" />
        <path className="rocket-ship-band" d="M-3 -5.1V5.1M0 -5.2V5.2" />
        <circle className="rocket-ship-port" cx="8" cy="0" r="1.7" />
      </svg>
    </span>
  );
}
