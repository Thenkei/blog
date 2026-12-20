/**
 * The ship of the Space theme, in the line of the celestial chart: a pale
 * hull with a gold nose, two fins, the bell and a short plume. One drawing,
 * used by the home scene (flying along its course) and by the reading device
 * of the Space theme.
 *
 * Drawn nose to the right (+x), its origin at the middle of the hull; one
 * unit is one pixel at the scene's reference size, where the ship is about
 * 50px from nose to bell. The inks are the scene's own, set as attributes so
 * a stylesheet can override them.
 */

/** How far the drawing reaches from its origin, in its own units. */
export const SHIP_EXTENT = {
  nose: 27,
  bell: -22,
  plume: -78,
  halfSpan: 14.5,
} as const;

const INK = {
  hull: "#f1efe8",
  shade: "#b3b8c4",
  nose: "#ead7a4",
  fin: "#cfd3dc",
  bell: "#7d8697",
  port: "#0a0e18",
  plume: "#ead7a4",
} as const;

/** The exhaust, nose to the right: a flat flame, then a dotted trace. */
const PLUME = "M-23 0L-52 -2.4L-52 2.4Z";
const PLUME_LINE = "M-56 0H-78";

/** The body without its exhaust, nose to the right. */
function ShipBody() {
  return (
    <>
      <path
        className="ship-fin"
        d="M-7 -6.2L-20 -14.5L-21.5 -6.2ZM-7 6.2L-20 14.5L-21.5 6.2Z"
        fill={INK.fin}
      />
      <path className="ship-bell" d="M-15 -4L-22 -5.8V5.8L-15 4Z" fill={INK.bell} />
      <path
        className="ship-hull"
        d="M27 0C21 -4.6 13.5 -6.3 6 -6.3H-15V6.3H6C13.5 6.3 21 4.6 27 0Z"
        fill={INK.hull}
      />
      <path
        className="ship-hull-shade"
        d="M27 0C21 4.6 13.5 6.3 6 6.3H-15V0Z"
        fill={INK.shade}
      />
      <path
        className="ship-nose"
        d="M27 0C24 -2.3 20.6 -3.9 17 -5V5C20.6 3.9 24 2.3 27 0Z"
        fill={INK.nose}
      />
      <path
        className="ship-seam"
        d="M-3 -6.3V6.3M17 -5V5"
        fill="none"
        stroke={INK.bell}
        strokeWidth={0.7}
      />
      <circle
        className="ship-port"
        cx={7}
        cy={-0.4}
        r={2.1}
        fill={INK.port}
        stroke={INK.hull}
        strokeWidth={0.8}
      />
    </>
  );
}

/**
 * The ship as SVG content, nose to the right, for a drawing that places it
 * with a transform of its own (translate, rotate to the course, scale).
 */
export function SpaceShipShape() {
  return (
    <>
      <path className="ship-plume" d={PLUME} fill={INK.plume} opacity={0.6} />
      <path
        className="ship-plume-line"
        d={PLUME_LINE}
        fill="none"
        stroke={INK.plume}
        strokeWidth={1}
        strokeDasharray="3 4"
        opacity={0.5}
      />
      <ShipBody />
    </>
  );
}
