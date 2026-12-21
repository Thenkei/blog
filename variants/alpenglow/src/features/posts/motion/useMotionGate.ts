import { useEffect, useRef, useState } from "react";

const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";

/**
 * Animate only once the figure is near the viewport and the reader has not
 * asked for reduced motion. Until then the static poster carries the content.
 * `reduceMotion` is known from the first render, so a figure can take its
 * final shape at once (BespokeMotionFigure).
 */
export function useMotionGate(id: string) {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  const [reduceMotion, setReduceMotion] = useState(() => window.matchMedia?.(REDUCED_MOTION_QUERY)?.matches === true);

  useEffect(() => {
    const query = window.matchMedia?.(REDUCED_MOTION_QUERY);
    if (!query) return;
    const update = () => setReduceMotion(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);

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

  return { ref, animate: visible && !reduceMotion, reduceMotion };
}
