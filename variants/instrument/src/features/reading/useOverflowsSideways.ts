import { useEffect, useState, type RefObject } from "react";

/**
 * Whether an element that scrolls sideways holds more than its width: a
 * table or a figure on a phone. Measured again when the element or its
 * content changes size, and once the fonts have loaded (a fallback face is
 * narrower or wider). False until the first measure, and wherever nothing is
 * laid out (tests).
 */
export function useOverflowsSideways(ref: RefObject<HTMLElement | null>): boolean {
  const [overflows, setOverflows] = useState(false);

  useEffect(() => {
    const element = ref.current;
    if (!element) {
      return;
    }
    let stopped = false;
    const measure = () => {
      if (!stopped) {
        setOverflows(element.scrollWidth > element.clientWidth + 1);
      }
    };

    measure();
    void document.fonts?.ready.then(measure);
    const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(measure);
    observer?.observe(element);
    if (element.firstElementChild) {
      observer?.observe(element.firstElementChild);
    }
    return () => {
      stopped = true;
      observer?.disconnect();
    };
  }, [ref]);

  return overflows;
}
