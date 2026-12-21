type ShipMarkerProps = {
  className?: string | undefined;
};

/**
 * The ship of the Space plate: a dot in a ring, with a tick along its heading,
 * drawn heading right (0 deg) round the point (0, 0) of its box. Whoever moves
 * it sets `transform-origin: 0 0` on the wrapper it moves and rotates that
 * wrapper to the course's heading (`courseAt` in parallax/spacePlate.ts gives
 * x, y and heading for a time). Inks: `.space-ship-*` in scene-space.css.
 *
 * Decorative: the plate it sits on carries the description.
 */
export function ShipMarker({ className }: ShipMarkerProps) {
  return (
    <span
      className={className ? `space-ship-marker ${className}` : "space-ship-marker"}
      aria-hidden="true"
    >
      <svg viewBox="-12 -12 44 24" width="44" height="24" focusable="false">
        <path className="space-ship-heading" d="M12 0H30" />
        <circle className="space-ship-ring" r="10" />
        <circle className="space-ship-dot" r="4" />
      </svg>
    </span>
  );
}
