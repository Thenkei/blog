import { useEffect, useState } from "react";

/** The compact composition (540 x 520) is drawn at 650px and below. */
export const COMPACT_STAGE_QUERY = "(max-width: 650px)";

const matches = () => typeof window !== "undefined" && window.matchMedia?.(COMPACT_STAGE_QUERY).matches === true;

// Read on the first render (the app renders in the browser only), so a phone
// never draws the wide stage first and then swaps it for the compact one.
export function useCompactStage() {
  const [compact, setCompact] = useState(matches);

  useEffect(() => {
    const query = window.matchMedia?.(COMPACT_STAGE_QUERY);
    if (!query) return;
    const update = () => setCompact(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);

  return compact;
}
