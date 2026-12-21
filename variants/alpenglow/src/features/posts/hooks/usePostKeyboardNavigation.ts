import { useCallback, useEffect, useRef } from "react";

type UsePostKeyboardNavigationParams = {
  enabled: boolean;
  count: number;
};

/**
 * Anything that already gives letter keys a meaning. A shortcut fired from
 * inside a field, a menu or a dialog would fight the control the reader is
 * using. A radio or a checkbox does nothing with a letter, so the shortcut
 * keeps working while one of them holds the focus (the theme options are
 * radios).
 */
const KEY_CONSUMER_SELECTOR =
  'input:not([type="radio"]):not([type="checkbox"]), textarea, select, [contenteditable]:not([contenteditable="false"]), [role="menu"], [role="listbox"], [role="dialog"]';

function isKeyConsumer(target: EventTarget | null): boolean {
  return target instanceof Element && target.closest(KEY_CONSUMER_SELECTOR) !== null;
}

/** Keyboard focus, as the browser draws it (jsdom does not know the selector). */
function matchesFocusVisible(element: Element): boolean {
  try {
    return element.matches(":focus-visible");
  } catch {
    return false;
  }
}

/**
 * `j` / `k` move through the post cards, vim-style.
 *
 * The shortcut moves real keyboard focus rather than painting a highlight, so
 * Enter, the focus ring and assistive technology all agree on which card is
 * current. Arrow keys are left alone: they scroll the page.
 */
export function usePostKeyboardNavigation({
  enabled,
  count,
}: UsePostKeyboardNavigationParams) {
  const cardRefs = useRef<(HTMLElement | null)[]>([]);
  // Set while `j` / `k` move the focus: they bring the entry in themselves.
  const movingFocus = useRef(false);

  // Tab and Shift+Tab. The browser brings the focused title into view, clear
  // of the header (its scroll-margin, base.css), but the ring is drawn around
  // the whole entry, which starts higher: above a lead story's title its
  // label, above a card's its cover. Once the browser has scrolled, an entry
  // whose ring would still sit under the header is brought down to its own
  // scroll-margin (home.css), when it fits in the window; a taller entry
  // keeps its title in view. Only for keyboard focus: a click opens the post.
  useEffect(() => {
    if (!enabled || count === 0) {
      return;
    }

    let frame = 0;
    const handleFocusIn = (event: FocusEvent) => {
      const link = event.target;
      if (
        movingFocus.current ||
        !(link instanceof HTMLElement) ||
        !cardRefs.current.slice(0, count).includes(link)
      ) {
        return;
      }
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        if (document.activeElement !== link || !matchesFocusVisible(link)) {
          return;
        }
        const entry = link.closest<HTMLElement>(".post-card");
        if (!entry) {
          return;
        }
        const clearance =
          Number.parseFloat(getComputedStyle(entry).scrollMarginTop) || 0;
        const box = entry.getBoundingClientRect();
        if (box.top < clearance && box.height <= window.innerHeight - clearance) {
          entry.scrollIntoView({ block: "start" });
        }
      });
    };

    document.addEventListener("focusin", handleFocusIn);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener("focusin", handleFocusIn);
    };
  }, [count, enabled]);

  useEffect(() => {
    if (!enabled || count === 0) {
      return;
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (
        event.defaultPrevented ||
        event.metaKey ||
        event.ctrlKey ||
        event.altKey ||
        (event.key !== "j" && event.key !== "k") ||
        isKeyConsumer(event.target)
      ) {
        return;
      }

      const cards = cardRefs.current.slice(0, count);
      const current = cards.findIndex(
        (card) => card !== null && card === document.activeElement,
      );
      const step = event.key === "j" ? 1 : -1;
      // From outside the list, `j` enters at the first card and `k` at the last.
      const next =
        current === -1
          ? step === 1
            ? 0
            : count - 1
          : (current + step + count) % count;
      const card = cards[next];
      if (!card) {
        return;
      }

      event.preventDefault();
      movingFocus.current = true;
      card.focus({ preventScroll: true });
      movingFocus.current = false;
      // The focus is drawn around the whole entry, so the whole entry is
      // centred when it fits under the header (its scroll-margin, home.css);
      // in a window too short for it, the title is centred instead.
      const entry = card.closest<HTMLElement>(".post-card") ?? card;
      const headerClearance =
        Number.parseFloat(getComputedStyle(entry).scrollMarginTop) || 0;
      const fits =
        entry.getBoundingClientRect().height <=
        window.innerHeight - headerClearance;
      // An explicit "smooth" would override the reduced-motion preference.
      const reducedMotion =
        typeof window.matchMedia === "function" &&
        window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      (fits ? entry : card).scrollIntoView({
        behavior: reducedMotion ? "auto" : "smooth",
        block: "center",
      });
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [count, enabled]);

  // A ref callback for the entry at `index` in visual order.
  const registerCard = useCallback(
    (index: number) => (element: HTMLElement | null) => {
      cardRefs.current[index] = element;
    },
    [],
  );

  return { cardRefs, registerCard };
}
