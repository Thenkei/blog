import { useEffect, useState } from "react";

/**
 * When the Trail plate is compact (the copy on the page above it, the
 * right-hand part of the sheet, close): on phones and tablets upright, as
 * the other scene; in any window under 6:5, where a wide plate, which shows
 * the whole sheet, would leave a wide margin of paper above and below it;
 * and in a window 520px tall or less, where its legend would cover the
 * runner.
 */
export const TRAIL_COMPACT_LAYOUT_QUERY =
  "(max-width: 900px), (max-aspect-ratio: 6 / 5), (max-height: 520px)";

function matchesTrailCompactLayout(): boolean {
  return typeof window !== "undefined" && typeof window.matchMedia === "function"
    ? window.matchMedia(TRAIL_COMPACT_LAYOUT_QUERY).matches
    : false;
}

/** Whether the Trail plate is compact (see TRAIL_COMPACT_LAYOUT_QUERY), following the window. */
export function useTrailCompactLayout(): boolean {
  const [compact, setCompact] = useState(matchesTrailCompactLayout);
  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
      return;
    }
    const media = window.matchMedia(TRAIL_COMPACT_LAYOUT_QUERY);
    const handleChange = (event: MediaQueryListEvent) => {
      setCompact(event.matches);
    };
    setCompact(media.matches);
    media.addEventListener("change", handleChange);
    return () => {
      media.removeEventListener("change", handleChange);
    };
  }, []);
  return compact;
}
