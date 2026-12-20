import { useEffect } from "react";

/**
 * The blocks that come into view whole when Tab reaches one of their
 * controls: a post entry (`div.post-card`, whose title link stands for the
 * whole block), a row of the topics index, and the discovery bar of the home
 * page (`section.post-controls`).
 */
const REVEALED_BLOCK_SELECTOR = ".post-card, .topic-card, .post-controls";

/**
 * Tab and Shift+Tab bring the whole block into view, not only the control
 * that takes the focus.
 *
 * The browser scrolls the focused element into view and stops there: going
 * back up a list, a title clears the sticky header while the label, the
 * cover and the top of the focus frame, which surrounds the entry, stay under
 * it; the discovery bar stops a few pixels short of the header, a sliver of
 * the masthead showing above it. Once Tab has moved the focus into such a
 * block, the block follows into view as a whole, and its scroll-margin
 * places it under the header. A block taller than the window is left to the
 * browser, which keeps the focused element in view. The `j` / `k` shortcut
 * and the pointer place the page themselves and are left alone.
 */
export function useRevealOnTab() {
  useEffect(() => {
    let tabbing = false;

    const handleKeyDown = (event: KeyboardEvent) => {
      tabbing = event.key === "Tab";
    };
    const handleKeyUp = (event: KeyboardEvent) => {
      if (event.key === "Tab") {
        tabbing = false;
      }
    };
    const handlePointerDown = () => {
      tabbing = false;
    };
    const handleFocusIn = (event: FocusEvent) => {
      if (!tabbing || !(event.target instanceof Element)) {
        return;
      }

      const block = event.target.closest<HTMLElement>(REVEALED_BLOCK_SELECTOR);
      if (!block) {
        return;
      }

      const style = window.getComputedStyle(block);
      const room =
        window.innerHeight -
        (Number.parseFloat(style.scrollMarginTop) || 0) -
        (Number.parseFloat(style.scrollMarginBottom) || 0);
      if (block.getBoundingClientRect().height > room) {
        return;
      }

      block.scrollIntoView({ block: "nearest" });
    };

    window.addEventListener("keydown", handleKeyDown, true);
    window.addEventListener("keyup", handleKeyUp, true);
    window.addEventListener("pointerdown", handlePointerDown, true);
    document.addEventListener("focusin", handleFocusIn);
    return () => {
      window.removeEventListener("keydown", handleKeyDown, true);
      window.removeEventListener("keyup", handleKeyUp, true);
      window.removeEventListener("pointerdown", handlePointerDown, true);
      document.removeEventListener("focusin", handleFocusIn);
    };
  }, []);
}
