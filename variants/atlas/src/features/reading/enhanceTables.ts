import { markScrollEdges, readScrollEdges, writeScrollEdges } from "./enhanceCodeBlocks";

type WatchedTable = {
  scroller: HTMLElement;
  table: HTMLTableElement;
  onScroll: () => void;
};

/**
 * The element a table scrolls in: an `.article-table-scroll` written in the
 * post (which then holds the `mdxComponents` wrapper as `display: contents`),
 * or that wrapper, `div.article-table-wrap`.
 */
function scrollerOf(table: HTMLTableElement): HTMLElement | null {
  return (
    table.closest<HTMLElement>(".article-table-scroll") ??
    table.closest<HTMLElement>(".article-table-wrap")
  );
}

/**
 * A table wider than its column scrolls sideways. As on a listing
 * (`enhanceCodeBlocks`), the edges with columns past them are marked on the
 * element that scrolls (`data-more`: "start", "end" or "both") when it
 * scrolls or changes size, and the stylesheet fades those edges, so a head
 * or a figure cut by the edge shows that it goes on. Where a phone holds
 * the first column at the left, the stylesheet draws the fade of the start
 * from that column, so the rules of the rows stay whole.
 */
export function enhanceTables(article: HTMLElement): () => void {
  const watched: WatchedTable[] = [];

  for (const table of article.querySelectorAll("table")) {
    const scroller = scrollerOf(table);
    if (!scroller || !article.contains(scroller)) {
      continue;
    }
    if (watched.some((entry) => entry.scroller === scroller)) {
      continue;
    }
    const onScroll = () => markScrollEdges(scroller);
    scroller.addEventListener("scroll", onScroll, { passive: true });
    watched.push({ scroller, table, onScroll });
  }

  if (watched.length === 0) {
    return () => {};
  }

  let stopped = false;

  // Every read, then every write: a resize lays the page out once.
  const update = () => {
    if (stopped) {
      return;
    }
    const measures = watched.map(({ scroller }) => readScrollEdges(scroller));
    watched.forEach(({ scroller }, index) => {
      writeScrollEdges(scroller, measures[index] ?? null);
    });
  };

  update();

  // The text font is narrower or wider than its fallback.
  void document.fonts?.ready.then(update);

  const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(update);
  if (observer) {
    for (const { scroller, table } of watched) {
      observer.observe(scroller);
      observer.observe(table);
    }
  }

  return () => {
    stopped = true;
    observer?.disconnect();
    for (const { scroller, onScroll } of watched) {
      scroller.removeEventListener("scroll", onScroll);
      delete scroller.dataset.more;
    }
  };
}
