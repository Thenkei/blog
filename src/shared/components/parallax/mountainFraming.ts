import { useEffect, useState } from "react";

/**
 * The three crops of the one trail scene. Every plane is an SVG fitted to the
 * stage height and anchored bottom-right, and its drawing runs on past the
 * left and the bottom of the viewBox: a viewBox only chooses which part of
 * the scene the frame shows, and at what scale.
 *
 * - `wide`: the comp's frame, for landscape screens.
 * - `portrait`: the comp's portrait crop (massif, switchback, flag and sun),
 *   for phones held upright, tablets in portrait and near-square windows,
 *   with the sky above the massif for the title.
 * - `low`: the wide frame with 400 units more sky, for landscape phones and
 *   other short windows, where the wide frame would put the summit and its
 *   light right under the header and the copy over the rose band.
 */
export type MountainFraming = "wide" | "portrait" | "low";

export const MOUNTAIN_VIEW_BOXES = {
  wide: "0 0 1920 1080",
  portrait: "1040 -440 880 1520",
  low: "0 -400 1920 1480",
} as const satisfies Record<MountainFraming, string>;

/** Height of each crop, in scene units: the stage height maps to it. */
export const MOUNTAIN_VIEW_HEIGHTS = {
  wide: 1080,
  portrait: 1520,
  low: 1480,
} as const satisfies Record<MountainFraming, number>;

/** Top of each crop, in scene units. */
export const MOUNTAIN_VIEW_TOPS = {
  wide: 0,
  portrait: -440,
  low: -400,
} as const satisfies Record<MountainFraming, number>;

/**
 * The summit of the massif, in scene units (the generated geometry's
 * `summit`, kept here so the camera does not load the drawing): in portrait
 * the hero copy keeps clear of it.
 */
export const MOUNTAIN_SUMMIT = { x: 1484, y: 234 } as const;

export const MOUNTAIN_PORTRAIT_QUERY = "(max-aspect-ratio: 5 / 4)";
export const MOUNTAIN_LOW_QUERY = "(max-height: 500px)";

export function selectMountainFraming(
  matches: (query: string) => boolean,
): MountainFraming {
  if (matches(MOUNTAIN_PORTRAIT_QUERY)) {
    return "portrait";
  }

  return matches(MOUNTAIN_LOW_QUERY) ? "low" : "wide";
}

function readMountainFraming(): MountainFraming {
  if (typeof window === "undefined" || !window.matchMedia) {
    return "wide";
  }

  return selectMountainFraming((query) => window.matchMedia(query).matches);
}

/** The crop for the current window; follows rotation and resizing. */
export function useMountainFraming(enabled: boolean): MountainFraming {
  const [framing, setFraming] = useState(readMountainFraming);

  useEffect(() => {
    if (!enabled || typeof window === "undefined" || !window.matchMedia) {
      return;
    }

    const queries = [MOUNTAIN_PORTRAIT_QUERY, MOUNTAIN_LOW_QUERY].map((query) =>
      window.matchMedia(query),
    );
    const update = () => {
      setFraming(readMountainFraming());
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
