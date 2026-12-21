import { useEffect, type RefObject } from "react";
import {
  computeReadingGeometry,
  computeReadingProgress,
  type ReadingGeometry,
} from "./readingProgressState";
import type { ReadingSource, ReadingStore } from "./readingStore";
import { getSectionHeadings, getSectionNumber } from "./sectionHeadings";

/**
 * A heading opens its section when it crosses this line under the header and
 * the band: 8px below where an anchor jump leaves it (`--anchor-offset`), so
 * a jump from the contents list lands inside the section it names.
 */
export const READING_LINE_OFFSET_PX = 32;

// The header, plus the reading band under it where one is shown.
function readPinnedHeight(): number {
  const header =
    document.querySelector(".global-header")?.getBoundingClientRect().height ?? 0;
  const band = Number.parseFloat(
    getComputedStyle(document.documentElement).getPropertyValue("--band-h"),
  );
  return header + (Number.isFinite(band) ? band : 0);
}

/** The reading line, as a height in the viewport. */
export function readReadingLine(): number {
  return readPinnedHeight() + READING_LINE_OFFSET_PX;
}

/**
 * Drives the reading store of an article page. The geometry (where the text
 * starts and ends, where each section opens) is measured on layout changes
 * only: on mount, when the content or the instrument changes (`layoutKey`),
 * on resize, and when the article changes size (images, fonts, the contents
 * disclosure). A scroll frame reads `scrollY` and nothing else, and one
 * `requestAnimationFrame` serves every scroll event of a frame.
 */
export function useReadingEngine(
  store: ReadingStore,
  articleRef: RefObject<HTMLElement | null>,
  contentKey: string,
  layoutKey: string,
): void {
  // A passive effect: the instrument is rendered before the article, whose
  // ref is attached only once the whole page has committed.
  useEffect(() => {
    let frame: number | null = null;
    let geometry: ReadingGeometry | null = null;
    let stale = true;
    let scrolled = false;
    let lastScrollY = window.scrollY;

    const measure = () => {
      const article = articleRef.current;
      if (!article) {
        geometry = null;
        store.setSections([], []);
        return;
      }

      // The text of the article; its whole box until the text has loaded.
      const body = article.querySelector<HTMLElement>(".post-document");
      const text = body ?? article;
      const scrollY = window.scrollY;
      const box = text.getBoundingClientRect();
      const headings = body ? getSectionHeadings(body) : [];
      const ownNumbers = body?.dataset.sectionNumbers === "own";

      geometry = computeReadingGeometry({
        textTop: box.top + scrollY,
        textBottom: box.bottom + scrollY,
        headingTops: headings.map(
          (heading) => heading.getBoundingClientRect().top + scrollY,
        ),
        viewportHeight: window.innerHeight,
        readingLine: readReadingLine(),
        maxScroll: Math.max(
          0,
          document.documentElement.scrollHeight - window.innerHeight,
        ),
      });
      store.setSections(
        geometry.marks,
        headings.map((heading, index) => getSectionNumber(heading, index, ownNumbers)),
      );
    };

    const update = (source: ReadingSource) => {
      if (stale) {
        measure();
        stale = false;
      }
      store.publish(
        geometry ? computeReadingProgress(geometry, window.scrollY) : 0,
        source,
      );
    };

    const schedule = (remeasure: boolean) => {
      if (remeasure) {
        stale = true;
      }
      if (frame !== null) {
        return;
      }
      frame = window.requestAnimationFrame(() => {
        frame = null;
        // A frame that a scroll moved is the reader's doing (the Space
        // device's liftoff counts only those); a resize is not.
        const source: ReadingSource = scrolled ? "scroll" : "layout";
        scrolled = false;
        update(source);
      });
    };

    const handleScroll = () => {
      const scrollY = window.scrollY;
      if (Math.abs(scrollY - lastScrollY) > 0.1) {
        scrolled = true;
        lastScrollY = scrollY;
      }
      schedule(false);
    };
    const handleLayout = () => schedule(true);

    update("layout");
    window.addEventListener("scroll", handleScroll, { passive: true });
    window.addEventListener("resize", handleLayout);

    const article = articleRef.current;
    const resizeObserver =
      typeof ResizeObserver === "undefined" || !article
        ? null
        : new ResizeObserver(handleLayout);
    if (article) {
      resizeObserver?.observe(article);
    }

    let live = true;
    // Line breaks move once the faces have loaded.
    void document.fonts?.ready.then(() => {
      if (live) {
        handleLayout();
      }
    });

    return () => {
      live = false;
      window.removeEventListener("scroll", handleScroll);
      window.removeEventListener("resize", handleLayout);
      resizeObserver?.disconnect();
      if (frame !== null) {
        window.cancelAnimationFrame(frame);
      }
    };
  }, [store, articleRef, contentKey, layoutKey]);
}
