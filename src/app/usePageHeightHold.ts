import { useEffect, useState, type CSSProperties, type RefObject } from "react";

const STORAGE_KEY = "blog:page-height";
/** As long as the scroll restoration waits for a lazy page (useScrollManagement). */
const HOLD_TIMEOUT_MS = 2500;

type StoredPageHeight = {
  /** The history entry: its key, path and query. */
  key: string;
  height: number;
  scrollY: number;
};

function isReloadOrHistoryTraversal(): boolean {
  const [entry] = window.performance?.getEntriesByType?.("navigation") ?? [];
  const type = (entry as PerformanceNavigationTiming | undefined)?.type;
  return type === "reload" || type === "back_forward";
}

function readHeldHeight(entryKey: string): number | null {
  if (typeof window === "undefined" || !isReloadOrHistoryTraversal()) {
    return null;
  }
  try {
    const stored = JSON.parse(
      window.sessionStorage.getItem(STORAGE_KEY) ?? "null",
    ) as Partial<StoredPageHeight> | null;
    if (
      stored?.key !== entryKey ||
      typeof stored.height !== "number" ||
      typeof stored.scrollY !== "number" ||
      stored.height <= 0 ||
      stored.scrollY <= 0
    ) {
      return null;
    }
    return stored.height;
  } catch {
    return null;
  }
}

/**
 * After a reload, or a return from another site, the page can only open
 * where the reader left it once it is that tall again, and its route and
 * article chunks load first: until then the position is clamped, and a
 * scene that mounts meanwhile paints its first frame there, then jumps.
 *
 * The element behind `ref`, given the returned style, keeps the height it
 * had when the reader left the document until its content has grown back
 * to it (or the restoration's own deadline passes), so the position is
 * restored at once and the page mounts in place.
 */
export function usePageHeightHold(
  ref: RefObject<HTMLElement | null>,
  entryKey: string,
): CSSProperties | undefined {
  const [held, setHeld] = useState(() => readHeldHeight(entryKey));

  // Remembered whenever the reader leaves the document, for this entry.
  useEffect(() => {
    const save = () => {
      const page = ref.current;
      if (!page) {
        return;
      }
      try {
        const stored: StoredPageHeight = {
          key: entryKey,
          height: Math.round(page.offsetHeight),
          scrollY: Math.round(window.scrollY),
        };
        window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(stored));
      } catch {
        // Storage can be full or blocked: the page then opens as before.
      }
    };
    const saveWhenHidden = () => {
      if (document.visibilityState === "hidden") {
        save();
      }
    };

    window.addEventListener("pagehide", save);
    document.addEventListener("visibilitychange", saveWhenHidden);
    return () => {
      window.removeEventListener("pagehide", save);
      document.removeEventListener("visibilitychange", saveWhenHidden);
    };
  }, [entryKey, ref]);

  useEffect(() => {
    const page = ref.current;
    if (held === null || !page) {
      return;
    }

    const release = () => setHeld(null);
    const timeout = window.setTimeout(release, HOLD_TIMEOUT_MS);
    if (typeof ResizeObserver === "undefined") {
      return () => window.clearTimeout(timeout);
    }

    // The content's own height: from the top of the element to the bottom
    // of its lowest child, whatever the hold adds below.
    const measure = () => {
      const top = page.getBoundingClientRect().top;
      let bottom = top;
      for (const child of page.children) {
        bottom = Math.max(bottom, child.getBoundingClientRect().bottom);
      }
      if (bottom - top >= held - 1) {
        release();
      }
    };
    const sizes = new ResizeObserver(measure);
    const observeChildren = () => {
      sizes.disconnect();
      for (const child of page.children) {
        sizes.observe(child);
      }
    };
    // A route's chunk replaces the placeholder: watch the new children.
    const children = new MutationObserver(observeChildren);
    children.observe(page, { childList: true });
    observeChildren();

    return () => {
      window.clearTimeout(timeout);
      sizes.disconnect();
      children.disconnect();
    };
  }, [held, ref]);

  return held === null ? undefined : { minHeight: held };
}
