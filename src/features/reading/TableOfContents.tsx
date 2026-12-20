import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type RefObject,
} from "react";
import { flushSync } from "react-dom";
import { useTranslation } from "react-i18next";
import type { PostLocale } from "../posts/content";
import { bindFrenchPunctuation } from "../posts/postIndex";
import type { ReadingStore } from "./readingStore";

const ChevronIcon = () => (
  <svg className="toc-chevron" viewBox="0 0 10 10" aria-hidden="true" focusable="false">
    <path d="M1 3l4 4 4-4" />
  </svg>
);

type SubheadingItem = {
  id: string;
  text: string;
};

type HeadingItem = SubheadingItem & {
  /** The h3 of the section, in order. */
  children: SubheadingItem[];
};

type ListMetrics = {
  /** The pinned list is taller than its box and scrolls. */
  scrolls: boolean;
  viewHeight: number;
  maxScroll: number;
  /** Each section's entry, in the list's scroll coordinates. */
  entries: Array<{ top: number; height: number }>;
};

type TableOfContentsProps = {
  articleRef: RefObject<HTMLElement | null>;
  contentKey: string;
  /**
   * The article's reading position (`useReadingEngine`): the section being
   * read is the one the reading instrument marks, from the same numbers.
   */
  store: ReadingStore;
  /** Reading time as the article header prints it ("8 min"). */
  readTime?: string | undefined;
  /** In French the entries keep ":" and "?" on the line of their word. */
  locale?: PostLocale | undefined;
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
 * The article's contents. Above 1100px it is a list pinned beside the text,
 * always open; at 1100px and below it is a disclosure before the text, closed
 * at first. The stylesheet decides which form shows: the list is always in
 * the document (only collapsed by CSS), and the button is hidden where the
 * list cannot close.
 */
export function TableOfContents({
  articleRef,
  contentKey,
  store,
  readTime,
  locale = "en",
}: TableOfContentsProps) {
  const [headings, setHeadings] = useState<HeadingItem[]>([]);
  const [numbered, setNumbered] = useState(true);
  const [isOpen, setIsOpen] = useState(false);
  // Re-renders only when the reader enters another section.
  const current = useSyncExternalStore(
    store.subscribe,
    () => store.getSnapshot().current,
  );
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const navRef = useRef<HTMLElement | null>(null);
  const listMetricsRef = useRef<ListMetrics | null>(null);
  const listScrollRef = useRef(0);
  const panelId = useId();
  const { t } = useTranslation();

  useEffect(() => {
    const article = articleRef.current;
    if (!article) {
      setHeadings([]);
      return;
    }

    const contentRoot = article.querySelector<HTMLElement>(".post-document");
    if (!contentRoot) {
      setHeadings([]);
      return;
    }

    // The h2 kept here are the sections of getSectionHeadings (an h2 with
    // words), in the same order: the reading store's section index points
    // into this list.
    const headingNodes = Array.from(
      contentRoot.querySelectorAll<HTMLElement>(":scope > h2, :scope > h3"),
    );
    const counter = new Map<string, number>();
    const nextHeadings: HeadingItem[] = [];

    for (const heading of headingNodes) {
      const text = heading.textContent?.trim() ?? "";
      if (!text) {
        continue;
      }

      const base = heading.id || slugify(text) || "section";
      const occurrence = counter.get(base) ?? 0;
      counter.set(base, occurrence + 1);

      const id = occurrence === 0 ? base : `${base}-${occurrence + 1}`;
      heading.id = id;

      if (heading.tagName === "H2") {
        nextHeadings.push({ id, text, children: [] });
      } else {
        // An h3 before the first h2 has no section to sit in.
        nextHeadings.at(-1)?.children.push({ id, text });
      }
    }

    setHeadings(nextHeadings);
    // Same rule as the counters of the stylesheet (articleOutline.ts).
    setNumbered(contentRoot.dataset.sectionNumbers !== "own");
    setIsOpen(false);
  }, [articleRef, contentKey]);

  // Above 1100px the list is pinned beside the text and scrolls on its own
  // when it is taller than the window: it keeps the section being read in
  // view. The list is measured when it or the window changes size; a change
  // of section happens on a scroll frame, so it only writes the list's
  // scroll position, from those measures. The page never moves.
  useLayoutEffect(() => {
    const nav = navRef.current;
    if (!nav) {
      listMetricsRef.current = null;
      return;
    }

    const measure = () => {
      const scrollTop = nav.scrollTop;
      const top = nav.getBoundingClientRect().top + nav.clientTop - scrollTop;
      listScrollRef.current = scrollTop;
      listMetricsRef.current = {
        scrolls: nav.scrollHeight > nav.clientHeight + 1,
        viewHeight: nav.clientHeight,
        maxScroll: Math.max(0, nav.scrollHeight - nav.clientHeight),
        entries: Array.from(
          nav.querySelectorAll<HTMLElement>(".toc-list > li > .toc-link"),
          (link) => {
            const box = link.getBoundingClientRect();
            return { top: box.top - top, height: box.height };
          },
        ),
      };
    };
    const handleScroll = () => {
      listScrollRef.current = nav.scrollTop;
    };

    measure();
    const list = nav.querySelector(".toc-list");
    const observer =
      typeof ResizeObserver === "undefined" ? null : new ResizeObserver(measure);
    observer?.observe(nav);
    if (list) {
      observer?.observe(list);
    }
    nav.addEventListener("scroll", handleScroll, { passive: true });
    return () => {
      observer?.disconnect();
      nav.removeEventListener("scroll", handleScroll);
    };
  }, [headings]);

  useLayoutEffect(() => {
    const nav = navRef.current;
    const metrics = listMetricsRef.current;
    const entry = metrics?.entries[current];
    if (!nav || !metrics?.scrolls || !entry) {
      return;
    }
    // One entry of air above or below the one being read.
    const margin = entry.height;
    const scrollTop = listScrollRef.current;
    const target =
      entry.top - margin < scrollTop
        ? entry.top - margin
        : entry.top + entry.height + margin > scrollTop + metrics.viewHeight
          ? entry.top + entry.height + margin - metrics.viewHeight
          : scrollTop;
    const next = Math.min(Math.max(target, 0), metrics.maxScroll);
    if (Math.abs(next - scrollTop) >= 1) {
      nav.scrollTo({
        top: next,
        behavior: window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
          ? "auto"
          : "smooth",
      });
    }
  }, [current, headings]);

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") {
        return;
      }

      setIsOpen(false);
      triggerRef.current?.focus();
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen]);

  if (headings.length < 2) {
    return null;
  }

  const sectionCount = t("article.sectionCount", { count: headings.length });
  // The list closes before the browser follows the link: the text moves up
  // by the height of the list, and the section must be found where it ends.
  const closeBeforeJump = () => {
    flushSync(() => setIsOpen(false));
  };

  return (
    <nav
      ref={navRef}
      className={`toc${isOpen ? " open" : ""}${numbered ? "" : " toc-unnumbered"}`}
      aria-label={t("ui.tableOfContents")}
    >
      <p className="toc-title" aria-hidden="true">
        {t("article.contents")}
      </p>
      <button
        ref={triggerRef}
        className="toc-toggle"
        type="button"
        aria-label={t("ui.tableOfContents")}
        aria-expanded={isOpen}
        aria-controls={panelId}
        // The count is drawn by the stylesheet with no alternative text: the
        // button's name stays the words of its label (WCAG 2.5.3).
        data-count={sectionCount}
        onClick={() => setIsOpen((open) => !open)}
      >
        <span className="toc-toggle-label">{t("article.contents")}</span>
        <ChevronIcon />
      </button>
      <div className="toc-content" id={panelId}>
        <ol className="toc-list">
          {headings.map((heading, index) => (
            <li key={heading.id}>
              <a
                className="toc-link"
                href={`#${heading.id}`}
                aria-current={index === current ? "location" : undefined}
                onClick={closeBeforeJump}
              >
                {numbered ? (
                  <span className="toc-number" aria-hidden="true">
                    {String(index + 1).padStart(2, "0")}
                  </span>
                ) : null}
                <span className="toc-text">
                  {bindFrenchPunctuation(heading.text, locale)}
                </span>
              </a>
              {heading.children.length > 0 ? (
                <ol className="toc-sublist">
                  {heading.children.map((child) => (
                    <li key={child.id}>
                      <a
                        className="toc-link toc-sublink"
                        href={`#${child.id}`}
                        onClick={closeBeforeJump}
                      >
                        {bindFrenchPunctuation(child.text, locale)}
                      </a>
                    </li>
                  ))}
                </ol>
              ) : null}
            </li>
          ))}
        </ol>
        <p className="toc-foot">
          {readTime ? `${readTime} · ${sectionCount}` : sectionCount}
        </p>
      </div>
    </nav>
  );
}
