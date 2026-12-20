import { useLayoutEffect, useState, type RefObject } from "react";
import { articleText, headerHeight, sectionHeadings } from "./articleSections";
import {
  computeReadingTrack,
  readingProgressAt,
  type ReadingTrack,
} from "./readingProgressState";

/** What every part of the reading progress draws from, once per frame. */
export type ReadingFrame = {
  /** The measured article, or null while its text loads or if it failed. */
  readonly track: ReadingTrack | null;
  /** 0 to 1. */
  readonly progress: number;
  readonly scrollY: number;
};

export type ReadingListener = (frame: ReadingFrame) => void;

/**
 * The reading progress of the article on screen. The line under the header,
 * the route card's head and the Trail or Space device each subscribe; one
 * scroll listener and one animation frame serve them all.
 */
export type ReadingSource = {
  /** Calls `listener` now with the current frame, then on every frame. */
  subscribe(listener: ReadingListener): () => void;
  current(): ReadingFrame;
};

type ReadingDriver = ReadingSource & {
  measure(track: ReadingTrack | null): void;
  update(scrollY: number): void;
};

const EMPTY_FRAME: ReadingFrame = { track: null, progress: 0, scrollY: 0 };

function createReadingDriver(): ReadingDriver {
  const listeners = new Set<ReadingListener>();
  let frame = EMPTY_FRAME;
  let track: ReadingTrack | null = null;

  return {
    subscribe(listener) {
      listeners.add(listener);
      listener(frame);
      return () => {
        listeners.delete(listener);
      };
    },
    current: () => frame,
    measure(next) {
      track = next;
    },
    update(scrollY) {
      frame = {
        track,
        progress: track ? readingProgressAt(track, scrollY) : 0,
        scrollY,
      };
      listeners.forEach((listener) => listener(frame));
    },
  };
}

/**
 * Where the text and its sections sit in the page. Layout is read here
 * only: when the page mounts, when the window or the article changes size,
 * when the fonts arrive. A scroll frame reads the scroll position alone.
 */
export function measureReadingTrack(article: HTMLElement | null): ReadingTrack | null {
  const text = articleText(article);
  if (!text) return null;
  const scrollY = window.scrollY;
  const box = text.getBoundingClientRect();
  if (box.height <= 0) return null;
  return computeReadingTrack({
    textTop: box.top + scrollY,
    textBottom: box.bottom + scrollY,
    headingTops: sectionHeadings(text).map(
      (heading) => heading.getBoundingClientRect().top + scrollY,
    ),
    headerHeight: headerHeight(),
    maxScroll: document.documentElement.scrollHeight - window.innerHeight,
  });
}

export function useReadingProgress(
  articleRef: RefObject<HTMLElement | null>,
  contentKey: string,
): ReadingSource {
  const [driver] = useState(createReadingDriver);

  // A layout effect, so that a page opened mid-article (scroll restored)
  // paints its devices in place, not at the start first.
  useLayoutEffect(() => {
    const article = articleRef.current;
    if (!article) {
      driver.measure(null);
      driver.update(0);
      return;
    }

    let animationFrame: number | null = null;
    let active = true;

    const run = () => {
      animationFrame = null;
      driver.update(window.scrollY);
    };
    const schedule = () => {
      if (animationFrame === null) {
        animationFrame = window.requestAnimationFrame(run);
      }
    };
    const remeasure = () => {
      driver.measure(measureReadingTrack(article));
      schedule();
    };

    driver.measure(measureReadingTrack(article));
    driver.update(window.scrollY);

    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", remeasure);
    const resizeObserver =
      typeof ResizeObserver === "undefined" ? null : new ResizeObserver(remeasure);
    resizeObserver?.observe(article);
    if ("fonts" in document) {
      void document.fonts.ready.then(() => {
        if (active) remeasure();
      });
    }

    return () => {
      active = false;
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", remeasure);
      resizeObserver?.disconnect();
      if (animationFrame !== null) {
        window.cancelAnimationFrame(animationFrame);
      }
    };
  }, [articleRef, contentKey, driver]);

  return driver;
}
