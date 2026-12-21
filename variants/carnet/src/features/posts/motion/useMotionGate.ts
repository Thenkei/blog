import { useCallback, useEffect, useRef, useState } from "react";
import { REDUCED_MOTION_QUERY, useMediaQuery } from "../../reading/useMediaQuery";

/**
 * Animate only once the figure is near the viewport and the reader has not
 * asked for reduced motion. Until then the static poster carries the content.
 * `reduceMotion` is known from the first render, so a figure never starts in
 * the wrong state and changes size a moment later. `reveal` animates at once:
 * the reader has reached the figure another way (its controls took the focus,
 * or one was pressed).
 */
export function useMotionGate(id: string) {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  const reduceMotion = useMediaQuery(REDUCED_MOTION_QUERY);
  const reveal = useCallback(() => setVisible(true), []);

  useEffect(() => {
    if (!ref.current) return;
    if (typeof IntersectionObserver === "undefined") {
      setVisible(true);
      return;
    }
    const observer = new IntersectionObserver(([entry]) => {
      if (entry?.isIntersecting) {
        setVisible(true);
        observer.disconnect();
      }
    }, { rootMargin: "120px", threshold: .15 });
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, [id]);

  return { ref, animate: visible && !reduceMotion, reduceMotion, reveal };
}
