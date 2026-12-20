import { useEffect, useId, useRef, useState, type RefObject } from "react";
import { useLocaleTranslation } from "../../shared/components/useLocaleTranslation";
import { READING_END_LINE } from "./readingProgressState";
import {
  findSectionHeadings,
  measureReadingLine,
  readHeadingText,
  setEntryText,
} from "./readingSections";

const ChevronIcon = () => (
  <svg
    className="toc-chevron"
    viewBox="0 0 20 20"
    aria-hidden="true"
    focusable="false"
  >
    <path d="M5 8l5 5 5-5" />
  </svg>
);

type HeadingItem = {
  id: string;
  text: string;
  /** The sections of a section (H3) under the section (H2) they belong to. */
  children: Array<{ id: string; text: string }>;
};

type TableOfContentsProps = {
  articleRef: RefObject<HTMLElement | null>;
  /**
   * The block the reading progress runs over: once its end has risen to the
   * end line, the reading is complete and the last section is current.
   */
  readingRef?: RefObject<HTMLElement | null> | undefined;
  contentKey: string;
};

function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, "")
    .trim()
    .replace(/\s+/g, "-")
    .slice(0, 60);
}

/**
 * How far under the window the observed band reaches: past the foot of any
 * article, so that a heading below the window counts as not reached yet
 * rather than out of sight.
 */
const BAND_BELOW_WINDOW_PX = 1_000_000;

/**
 * The contents of an article: one entry per section (H2), and under it its
 * subsections (H3). From 1041px it stands in the rail of the article, always
 * open, a vertical route with one ring per section: passed sections full,
 * the current one ringed with a dot. Narrower, it folds into a line above the
 * text that opens and closes it (article.css).
 *
 * A section is reached when its heading crosses the reading line under the
 * header (`measureReadingLine`); the reading course above the list lights
 * its mark for that section at the same line.
 */
export function TableOfContents({
  articleRef,
  readingRef,
  contentKey,
}: TableOfContentsProps) {
  const [headings, setHeadings] = useState<HeadingItem[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [isReadingComplete, setIsReadingComplete] = useState(false);
  const containerRef = useRef<HTMLElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const panelRef = useRef<HTMLDivElement | null>(null);
  const panelId = useId();
  const { t, locale } = useLocaleTranslation();

  useEffect(() => {
    const article = articleRef.current;
    if (!article) {
      setHeadings([]);
      return;
    }

    // Only the text of the post: while it downloads, or when it could not be,
    // the headings of the end of the article are not its sections.
    const headingNodes = findSectionHeadings(article, "h2, h3");
    const counter = new Map<string, number>();
    const nextHeadings: HeadingItem[] = [];

    for (const heading of headingNodes) {
      const text = readHeadingText(heading);
      const base = heading.id || slugify(text) || "section";
      const occurrence = counter.get(base) ?? 0;
      counter.set(base, occurrence + 1);

      const id = occurrence === 0 ? base : `${base}-${occurrence + 1}`;
      heading.id = id;

      if (heading.tagName === "H2") {
        nextHeadings.push({ id, text, children: [] });
      } else {
        // A subsection before the first section has no entry to sit under.
        nextHeadings.at(-1)?.children.push({ id, text });
      }
    }

    setHeadings(nextHeadings);
    setIsOpen(false);
  }, [articleRef, contentKey]);

  // Mark the section being read. The observer only wakes this up when a
  // heading crosses the line under the header, not on every scroll frame.
  // It watches the band from that line down past the end of the page, with
  // a threshold at 0 and 1: a heading is wholly in the band until it is
  // reached, so a jump that carries one across the line from far away
  // (Home, End, the scroll bar, a link) changes its ratio and is seen too.
  // A heading counts as reached a pixel before the line, as on the reading
  // course (`computeSectionReach`); the band starts at that pixel, so the
  // observer wakes when the course lights the section's mark.
  // The header changes height at its breakpoints: when the window is resized
  // across one, the line moves and the observer follows it.
  useEffect(() => {
    if (headings.length < 2 || typeof IntersectionObserver === "undefined") {
      return;
    }

    const nodes = headings
      .map((heading) => document.getElementById(heading.id))
      .filter((node): node is HTMLElement => node !== null);
    if (nodes.length === 0) {
      return;
    }

    let line = -1;
    let observer: IntersectionObserver | null = null;
    const updateActiveHeading = () => {
      const reached = nodes.filter(
        (node) => node.getBoundingClientRect().top <= line + 1,
      );
      setActiveId(reached.at(-1)?.id ?? null);
    };
    const observe = () => {
      const next = measureReadingLine();
      if (next === line) {
        return;
      }
      line = next;
      observer?.disconnect();
      observer = new IntersectionObserver(updateActiveHeading, {
        rootMargin: `-${line + 1}px 0px ${BAND_BELOW_WINDOW_PX}px 0px`,
        threshold: [0, 1],
      });
      nodes.forEach((node) => observer?.observe(node));
      updateActiveHeading();
    };

    observe();
    window.addEventListener("resize", observe);
    return () => {
      window.removeEventListener("resize", observe);
      observer?.disconnect();
    };
  }, [headings]);

  // A short last section may never bring its heading up to the line: the
  // page ends first. The reading is complete when the end of the reading
  // block has risen to the end line (the reading course is at 100% then),
  // and the last section is current from there. A second observer watches
  // that: the block lies wholly in the band from far above the window down
  // to the end line once its end has passed the line.
  useEffect(() => {
    const block = readingRef?.current;
    if (
      !block ||
      headings.length < 2 ||
      typeof IntersectionObserver === "undefined"
    ) {
      setIsReadingComplete(false);
      return;
    }

    const below = Math.round((1 - READING_END_LINE) * 100);
    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries.at(-1);
        if (entry) {
          setIsReadingComplete(entry.intersectionRatio >= 1);
        }
      },
      {
        rootMargin: `${BAND_BELOW_WINDOW_PX}px 0px -${below}% 0px`,
        threshold: [0, 1],
      },
    );
    observer.observe(block);
    return () => observer.disconnect();
  }, [headings, readingRef]);

  // Above the first heading the reader is about to begin it: the first
  // section is the current one until a heading crosses the line. At the end
  // of the reading, the last one is.
  const currentId = isReadingComplete
    ? (headings.at(-1)?.id ?? null)
    : (activeId ?? headings[0]?.id ?? null);

  // A long contents list scrolls inside the rail (its panel is the scroller,
  // article.css): keep the entry of the current section in view, clear of
  // the faded edges (the panel's scroll padding). This runs when the section
  // changes, not on scroll.
  useEffect(() => {
    const panel = panelRef.current;
    if (!panel || currentId === null || panel.scrollHeight <= panel.clientHeight + 1) {
      return;
    }

    const item = Array.from(
      panel.querySelectorAll<HTMLElement>(".toc-item"),
    ).find((node) => node.dataset.headingId === currentId);
    const entry = item?.querySelector<HTMLElement>(".toc-link");
    if (!entry) {
      return;
    }

    const view = panel.getBoundingClientRect();
    const box = entry.getBoundingClientRect();
    const style = getComputedStyle(panel);
    const clearTop = view.top + (Number.parseFloat(style.scrollPaddingTop) || 0);
    const clearBottom =
      view.bottom - (Number.parseFloat(style.scrollPaddingBottom) || 0);
    if (box.top < clearTop || box.bottom > clearBottom) {
      panel.scrollTop += box.top - view.top - panel.clientHeight / 3;
    }
  }, [currentId]);

  // When the list scrolls, the edge with more entries past it fades out
  // (article.css) rather than cutting a title through its words. The panel
  // says which edges those are; this runs when the panel scrolls or changes
  // size, not on the page's scroll.
  useEffect(() => {
    const panel = panelRef.current;
    if (!panel) {
      return;
    }

    const markEdges = () => {
      const top = panel.scrollTop;
      const room = panel.scrollHeight - panel.clientHeight;
      const above = room > 1 && top > 1;
      const below = room > 1 && top < room - 1;
      const more = above && below ? "both" : above ? "above" : below ? "below" : null;
      if (more === null) {
        delete panel.dataset.more;
      } else if (panel.dataset.more !== more) {
        panel.dataset.more = more;
      }
    };

    markEdges();
    panel.addEventListener("scroll", markEdges, { passive: true });
    const resizeObserver =
      typeof ResizeObserver === "undefined" ? null : new ResizeObserver(markEdges);
    resizeObserver?.observe(panel);
    if (panel.firstElementChild) {
      resizeObserver?.observe(panel.firstElementChild);
    }
    return () => {
      panel.removeEventListener("scroll", markEdges);
      resizeObserver?.disconnect();
    };
  }, [headings]);

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    const handlePointerDown = (event: PointerEvent) => {
      if (
        event.target instanceof Node &&
        !containerRef.current?.contains(event.target)
      ) {
        setIsOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") {
        return;
      }

      setIsOpen(false);
      triggerRef.current?.focus();
    };

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen]);

  if (headings.length < 2) {
    return null;
  }

  const activeIndex = Math.max(
    0,
    headings.findIndex((heading) => heading.id === currentId),
  );

  return (
    <nav
      className={`toc${isOpen ? " open" : ""}`}
      aria-label={t("ui.tableOfContents")}
      ref={containerRef}
      onBlur={(event) => {
        // Tabbing out of the panel closes it; moving inside it does not.
        if (!event.currentTarget.contains(event.relatedTarget)) {
          setIsOpen(false);
        }
      }}
    >
      {/* The rail's heading; the navigation is already named. */}
      <p className="toc-title" aria-hidden="true">
        {t("ui.contents")}
      </p>
      <button
        ref={triggerRef}
        className="toc-toggle"
        type="button"
        aria-label={t("ui.tableOfContents")}
        aria-expanded={isOpen}
        aria-controls={panelId}
        onClick={() => setIsOpen((open) => !open)}
      >
        <span className="toc-toggle-label">{t("ui.contents")}</span>
        <ChevronIcon />
      </button>
      <div className="toc-content" id={panelId} ref={panelRef}>
        <ol className="toc-list">
          {headings.map((heading, index) => (
            <li
              key={heading.id}
              className="toc-item"
              data-heading-id={heading.id}
              data-state={
                index > activeIndex
                  ? undefined
                  : index < activeIndex
                    ? "passed"
                    : "current"
              }
            >
              <a
                className="toc-link"
                href={`#${heading.id}`}
                aria-current={index === activeIndex ? "location" : undefined}
                onClick={() => setIsOpen(false)}
              >
                {setEntryText(heading.text, locale)}
              </a>
              {heading.children.length > 0 ? (
                <ol className="toc-sublist">
                  {heading.children.map((child) => (
                    <li key={child.id} className="toc-subitem">
                      <a
                        className="toc-link toc-sublink"
                        href={`#${child.id}`}
                        onClick={() => setIsOpen(false)}
                      >
                        {setEntryText(child.text, locale)}
                      </a>
                    </li>
                  ))}
                </ol>
              ) : null}
            </li>
          ))}
        </ol>
      </div>
    </nav>
  );
}
