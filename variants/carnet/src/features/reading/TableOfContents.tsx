import { useEffect, useId, useRef, useState, type RefObject } from "react";
import { useTranslation } from "react-i18next";
import { IndexIcon } from "../posts/IndexIcons";
import { KeepPunctuation } from "../../shared/components/FrenchPunctuation";
import { articleText, headerHeight, headingText } from "./articleSections";
import { readingLine } from "./readingProgressState";
import { REDUCED_MOTION_QUERY } from "./useMediaQuery";

type HeadingItem = {
  id: string;
  text: string;
  level: 2 | 3;
  /** The number of the section (its h2), counted from 1. */
  section: number;
};

type TableOfContentsProps = {
  articleRef: RefObject<HTMLElement | null>;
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

/** Deeper than any article: the observed area reaches its last heading. */
const OBSERVED_DEPTH_PX = 100_000;

/** Room kept above and below the entry being read when the contents scroll to it. */
const SCROLL_MARGIN_PX = 24;

/**
 * Where the reader stands for one entry of the contents. `reached`: its
 * heading is at or above the reading line (the ring or dot is filled).
 * `left`: a later heading is reached too, so the stretch of the route below
 * this stop is behind the reader.
 */
function stateOf(index: number, activeIndex: number) {
  return { reached: index <= activeIndex, left: index < activeIndex };
}

/**
 * The contents of an article: its sections as numbered stops, the
 * sub-sections as dots between them. Wide screens show the list in the
 * aside; narrower ones fold it into a "Contents" row that opens it (the
 * toggle is hidden by the stylesheet where the list is always shown).
 */
export function TableOfContents({
  articleRef,
  contentKey,
}: TableOfContentsProps) {
  const [headings, setHeadings] = useState<HeadingItem[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const containerRef = useRef<HTMLElement | null>(null);
  const listRef = useRef<HTMLOListElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const panelId = useId();
  const countId = useId();
  const { t } = useTranslation();

  useEffect(() => {
    // The text of the article only, not the headings of its end (next
    // recommended, related posts), and nothing while the text loads or when
    // it could not be loaded.
    const contentRoot = articleText(articleRef.current);
    if (!contentRoot) {
      setHeadings([]);
      return;
    }

    const headingNodes = Array.from(
      contentRoot.querySelectorAll<HTMLElement>("h2, h3"),
    );
    const counter = new Map<string, number>();
    let section = 0;

    const nextHeadings = headingNodes
      .map((heading): HeadingItem | null => {
        const level = heading.tagName === "H2" ? 2 : 3;
        if (level === 2) {
          section += 1;
        } else if (section === 0) {
          // A sub-heading before the first section has no stop to hang on.
          return null;
        }

        const text = headingText(heading);
        if (!text) {
          return null;
        }

        const base = heading.id || slugify(text) || "section";
        const occurrence = counter.get(base) ?? 0;
        counter.set(base, occurrence + 1);

        const id = occurrence === 0 ? base : `${base}-${occurrence + 1}`;
        heading.id = id;

        return { id, text, level, section };
      })
      .filter((item): item is HeadingItem => item !== null);

    setHeadings(nextHeadings);
    setActiveIndex(-1);
    setIsOpen(false);
  }, [articleRef, contentKey]);

  const sectionCount = headings.filter((heading) => heading.level === 2).length;

  // The reading line, 32px under the header (readingProgressState.ts): the
  // reading devices reach a section at the same line. The header is taller
  // on phones, so the line is read again when the window changes size.
  const [line, setLine] = useState(() => readingLine(headerHeight()));
  useEffect(() => {
    const handleResize = () => setLine(readingLine(headerHeight()));
    handleResize();
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  // Mark the stop being read. The observer only wakes this up when a heading
  // crosses the reading line, not on every scroll frame.
  useEffect(() => {
    if (sectionCount < 2 || typeof IntersectionObserver === "undefined") {
      return;
    }

    const nodes = headings.map((heading) => document.getElementById(heading.id));
    if (nodes.every((node) => node === null)) {
      return;
    }

    const updateActiveHeading = () => {
      let reached = -1;
      nodes.forEach((node, index) => {
        if (node && node.getBoundingClientRect().top <= line + 1) {
          reached = index;
        }
      });
      setActiveIndex(reached);
    };

    // The observed area starts a pixel under the line (where a heading
    // counts as reached, as for the reading devices) and runs far below the
    // window, so a heading changes state each time it crosses the line, even
    // when a jump (Home, a link back up) carries it straight from above the
    // window to below it, or stops it right on the line.
    const observer = new IntersectionObserver(updateActiveHeading, {
      rootMargin: `-${line + 1}px 0px ${OBSERVED_DEPTH_PX}px 0px`,
      threshold: [0, 1],
    });
    nodes.forEach((node) => {
      if (node) {
        observer.observe(node);
      }
    });
    updateActiveHeading();

    return () => observer.disconnect();
  }, [headings, line, sectionCount]);

  // Where the route card is shorter than what it holds (a short window, a
  // long article), the contents scroll on their own under the reading head
  // (article.css): bring the entry being read into their view when the
  // reader reaches it. Once per new entry, not per frame. Above the first
  // section (back at the top, even in one jump) they show their start.
  useEffect(() => {
    const box = containerRef.current;
    if (!box || box.scrollHeight <= box.clientHeight + 1) {
      return;
    }
    if (getComputedStyle(box).overflowY === "visible") {
      return;
    }
    const behavior = window.matchMedia(REDUCED_MOTION_QUERY).matches ? "auto" : "smooth";
    if (activeIndex < 0) {
      if (box.scrollTop > 0) {
        box.scrollTo({ top: 0, behavior });
      }
      return;
    }
    const link = listRef.current?.querySelectorAll<HTMLElement>(".toc-link")[activeIndex];
    if (!link) {
      return;
    }
    const boxRect = box.getBoundingClientRect();
    const linkRect = link.getBoundingClientRect();
    let delta = 0;
    if (linkRect.top < boxRect.top + SCROLL_MARGIN_PX) {
      delta = linkRect.top - boxRect.top - SCROLL_MARGIN_PX;
    } else if (linkRect.bottom > boxRect.bottom - SCROLL_MARGIN_PX) {
      delta = linkRect.bottom - boxRect.bottom + SCROLL_MARGIN_PX;
    }
    if (delta !== 0) {
      box.scrollBy({ top: delta, behavior });
    }
  }, [activeIndex]);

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

  if (sectionCount < 2) {
    return null;
  }

  // The section the reader is in: the last h2 at or above the active stop.
  const currentSection =
    activeIndex >= 0 ? (headings[activeIndex]?.section ?? 0) : 0;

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
      <p className="label toc-label" aria-hidden="true">
        {t("article.contents")}
      </p>
      {/* The button shows only the word its name holds ("Contents" in
          "Table of Contents"). The count is laid over the row beside it,
          lets the pointer through, and is read as the button's description. */}
      <div className="toc-head">
        <button
          ref={triggerRef}
          className="toc-toggle"
          type="button"
          aria-label={t("ui.tableOfContents")}
          aria-describedby={countId}
          aria-expanded={isOpen}
          aria-controls={panelId}
          onClick={() => setIsOpen((open) => !open)}
        >
          <span className="label toc-toggle-label">{t("article.contents")}</span>
          <IndexIcon name="chevron-down" className="toc-toggle-icon" />
        </button>
        <span className="toc-toggle-count" id={countId} aria-hidden="true">
          {t("article.sections", { count: sectionCount })}
        </span>
      </div>
      <ol className="toc-list" id={panelId} ref={listRef}>
        {headings.map((heading, index) => {
          const { reached, left } = stateOf(index, activeIndex);
          const isSection = heading.level === 2;
          const isCurrent = isSection
            ? heading.section === currentSection
            : index === activeIndex;

          return (
            <li
              key={heading.id}
              className={`toc-item${isSection ? "" : " toc-item-sub"}`}
              data-reached={reached ? "" : undefined}
              data-left={left ? "" : undefined}
            >
              <a
                className="toc-link"
                href={`#${heading.id}`}
                aria-current={isSection && isCurrent ? "location" : undefined}
                data-current={isCurrent ? "" : undefined}
                onClick={() => setIsOpen(false)}
              >
                {isSection ? (
                  <span className="ring toc-ring" aria-hidden="true">
                    {heading.section}
                  </span>
                ) : (
                  <span className="toc-dot" aria-hidden="true" />
                )}
                <span className="toc-text">
                  <KeepPunctuation>{heading.text}</KeepPunctuation>
                </span>
              </a>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
