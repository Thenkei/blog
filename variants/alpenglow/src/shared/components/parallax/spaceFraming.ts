import { useEffect, useState } from "react";

/**
 * The three crops of the one Space scene, on the same system as the trail
 * (mountainFraming.ts): every plane is an SVG fitted to the stage height and
 * anchored bottom-right, and its drawing runs on past the left, the top and
 * the bottom of the viewBox. A viewBox only chooses which part of the scene
 * the frame shows, and at what scale.
 *
 * - `wide`: the comp's frame, for landscape screens.
 * - `portrait`: the comp's compact crop (the moon, the end of the course and
 *   the planet's limb), for phones held upright, tablets in portrait and
 *   near-square windows, with the sky above the moon for the title.
 * - `low`: the wide frame with 150 units more sky and 130 fewer at the foot,
 *   for landscape phones and other windows 600px tall or less (laptop
 *   browsers included), where the wide frame would put the moon's orbit under
 *   the header and leave the hero copy no sky clear of the course. The trail
 *   switches at 500px; Space needs the extra sky sooner, because its copy and
 *   its course share the upper left of the frame.
 */
export type SpaceFraming = "wide" | "portrait" | "low";

export const SPACE_VIEW_BOXES = {
  wide: "0 0 1920 1080",
  portrait: "1060 -470 860 1550",
  low: "0 -150 1920 1100",
} as const satisfies Record<SpaceFraming, string>;

/** Height of each crop, in scene units: the stage height maps to it. */
export const SPACE_VIEW_HEIGHTS = {
  wide: 1080,
  portrait: 1550,
  low: 1100,
} as const satisfies Record<SpaceFraming, number>;

/** Top of each crop, in scene units. */
export const SPACE_VIEW_TOPS = {
  wide: 0,
  portrait: -470,
  low: -150,
} as const satisfies Record<SpaceFraming, number>;

/** Right edge of each crop, in scene units: the stage's right edge. */
export const SPACE_VIEW_RIGHT = 1920;

/**
 * The moon and its dotted orbit, in scene units (the generated geometry's
 * `moon`, kept here so the camera does not load the drawing). The orbit is
 * the highest thing the planet plane draws: the camera keeps it clear of the
 * header and of the hero copy.
 */
export const SPACE_MOON = { x: 1760, y: 228, r: 23, orbit: 74 } as const;

/**
 * The planet's disc, in scene units (the generated geometry's `planet`). Its
 * lit limb is the brightest edge of the drawing: the camera keeps it clear of
 * the hero copy in short frames.
 */
export const SPACE_PLANET = { x: 1620, y: 1500, r: 1000 } as const;

/**
 * A box of the scene, in scene units (left, top, right, bottom), where the
 * stars plane draws no star: the sky around one line of hero copy, measured
 * at layout by the camera (useRocketCamera.ts).
 */
export type SceneClearing = readonly [number, number, number, number];

export const SPACE_PORTRAIT_QUERY = "(max-aspect-ratio: 5 / 4)";
export const SPACE_LOW_QUERY = "(max-height: 600px)";

export function selectSpaceFraming(
  matches: (query: string) => boolean,
): SpaceFraming {
  if (matches(SPACE_PORTRAIT_QUERY)) {
    return "portrait";
  }

  return matches(SPACE_LOW_QUERY) ? "low" : "wide";
}

function readSpaceFraming(): SpaceFraming {
  if (typeof window === "undefined" || !window.matchMedia) {
    return "wide";
  }

  return selectSpaceFraming((query) => window.matchMedia(query).matches);
}

/** The crop for the current window; follows rotation and resizing. */
export function useSpaceFraming(enabled: boolean): SpaceFraming {
  const [framing, setFraming] = useState(readSpaceFraming);

  useEffect(() => {
    if (!enabled || typeof window === "undefined" || !window.matchMedia) {
      return;
    }

    const queries = [SPACE_PORTRAIT_QUERY, SPACE_LOW_QUERY].map((query) =>
      window.matchMedia(query),
    );
    const update = () => {
      setFraming(readSpaceFraming());
    };

    update();
    for (const query of queries) {
      query.addEventListener("change", update);
    }

    return () => {
      for (const query of queries) {
        query.removeEventListener("change", update);
      }
    };
  }, [enabled]);

  return framing;
}
