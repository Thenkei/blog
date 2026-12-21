import { useEffect, useId, useRef, useState, type RefObject } from "react";
import { useTranslation } from "react-i18next";
import { EntryText } from "../posts/PostEntries";
import { normalizeLocale } from "../../shared/routing";
import { getSectionEdge, getSectionHeadings } from "./sectionLine";

// The contents of an article take two forms, chosen by the stylesheet
// (article.css) at 1180px:
//
// - wide: a list pinned in the left margin, always shown, the section being
//   read marked in it. The toggle is not displayed.
// - narrow: a disclosure between the cover and the text. The toggle opens
//   and closes the list; Escape closes it and gives the focus back to the
//   toggle. Once the list has scrolled away above the window, a round button
//   at the bottom of the window brings the reader back to it; it shows while
//   the reader scrolls back up through the text.
//
// The list is hidden by the stylesheet only (never with `hidden`), so the
// links stay in the document in both forms.

type HeadingItem = {
  id: string;
  text: string;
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

function prefersReducedMotion(): boolean {
  return window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
}

function ContentsGlyph() {
  return (
    <svg
      className="toc-return-glyph"
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.4"
      strokeLinecap="round"
      aria-hidden="true"
      focusable="false"
    >
      <path d="M7 5.5h9M7 10h9M7 14.5h9" />
      <path d="M3.5 5.5h.01M3.5 10h.01M3.5 14.5h.01" strokeWidth="2" />
    </svg>
  );
}

export function TableOfContents({
  articleRef,
  contentKey,
}: TableOfContentsProps) {
  const [headings, setHeadings] = useState<HeadingItem[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [isReturnShown, setIsReturnShown] = useState(false);
  const containerRef = useRef<HTMLElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const panelId = useId();
  const { t, i18n } = useTranslation();
  const locale = normalizeLocale(i18n.language);

  useEffect(() => {
    const article = articleRef.current;
    if (!article) {
      setHeadings([]);
      return;
    }

    const headingNodes = getSectionHeadings(article);
    const counter = new Map<string, number>();

    const nextHeadings = headingNodes
      .map((heading) => {
        const text = heading.textContent?.trim() ?? "";
        if (!text) {
          return null;
        }

        const base = heading.id || slugify(text) || "section";
        const occurrence = counter.get(base) ?? 0;
        counter.set(base, occurrence + 1);

        const id = occurrence === 0 ? base : `${base}-${occurrence + 1}`;
        heading.id = id;

        return { id, text };
      })
      .filter((item): item is HeadingItem => Boolean(item));

    setHeadings(nextHeadings);
    setIsOpen(false);
  }, [articleRef, contentKey]);

  // The line follows the header: its height changes with the width (one,
  // two or three rows), and on a short window it is not pinned at all. The
  // edge is measured again whenever either can have changed, and the
  // observer below is rebuilt on it, so it keeps the rails' line.
  const [edge, setEdge] = useState<number | null>(null);
  useEffect(() => {
    const measure = () => setEdge(getSectionEdge());
    measure();
    const header = document.querySelector(".global-header");
    const headerObserver =
      header && typeof ResizeObserver !== "undefined" ? new ResizeObserver(measure) : null;
    if (header) {
      headerObserver?.observe(header);
    }
    window.addEventListener("resize", measure);
    return () => {
      headerObserver?.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, []);

  // Mark the section being read. The observer only wakes this up when a
  // heading crosses the line under the header, not on every scroll frame.
  // Its root runs from that line to far below the window, so a heading that
  // jumps across the line without stopping in the window (End, Home, a link
  // or a restored position) still wakes it.
  useEffect(() => {
    if (
      edge === null ||
      headings.length < 2 ||
      typeof IntersectionObserver === "undefined"
    ) {
      return;
    }

    const nodes = headings
      .map((heading) => document.getElementById(heading.id))
      .filter((node): node is HTMLElement => node !== null);
    if (nodes.length === 0) {
      return;
    }

    // The reading rails fill a section's ring on the same line. A heading
    // has reached it once its top is above the edge, which is where the
    // observer's root begins: a heading wakes the observer as it crosses.
    // Once the end of the article is read (the reading progress is then at
    // 100%), the last section is the current one, as on the rails, even when
    // a short last section never brings its heading up to the line.
    let endRead = false;
    const updateActiveHeading = () => {
      if (endRead) {
        setActiveId(nodes.at(-1)?.id ?? null);
        return;
      }
      const reached = nodes.filter((node) => node.getBoundingClientRect().top < edge);
      setActiveId(reached.at(-1)?.id ?? null);
    };

    const observer = new IntersectionObserver(updateActiveHeading, {
      rootMargin: `-${edge}px 0px 100000px 0px`,
      threshold: [0, 1],
    });
    nodes.forEach((node) => observer.observe(node));

    // This root runs from 80% of the window's height (where the reading
    // progress ends) to far below the window: the article leaves it only by
    // going up, when its end has been read.
    const article = articleRef.current;
    const endObserver = article
      ? new IntersectionObserver(
          (entries) => {
            for (const entry of entries) {
              endRead = !entry.isIntersecting;
            }
            updateActiveHeading();
          },
          { rootMargin: "-80% 0px 100000px 0px" },
        )
      : null;
    if (article) {
      endObserver?.observe(article);
    }
    updateActiveHeading();

    return () => {
      observer.disconnect();
      endObserver?.disconnect();
    };
  }, [articleRef, headings, edge]);

  // When the list is longer than the window (it then scrolls on its own, in
  // the margin), keep the section being read in its visible part. Runs when
  // the section changes, not on scroll.
  useEffect(() => {
    const list = containerRef.current;
    if (!list || !activeId || list.scrollHeight <= list.clientHeight) {
      return;
    }

    const link = Array.from(list.querySelectorAll<HTMLElement>(".toc-link")).find(
      (candidate) => candidate.getAttribute("href") === `#${activeId}`,
    );
    if (!link) {
      return;
    }

    const margin = link.offsetHeight;
    const linkTop = link.offsetTop;
    const linkBottom = linkTop + link.offsetHeight;
    if (
      linkTop >= list.scrollTop + margin &&
      linkBottom <= list.scrollTop + list.clientHeight - margin
    ) {
      return;
    }

    list.scrollTo({
      top: linkTop - list.clientHeight / 3,
      behavior: prefersReducedMotion() ? "auto" : "smooth",
    });
  }, [activeId]);

  // The way back to the list: offered while the list is above the window,
  // the text of the article is on screen and the reader is going back up
  // (reading down, nothing sits over the text). Observers for the first two;
  // the direction compares scroll positions only, it never reads the layout.
  // The stylesheet never shows the button where the list is pinned in the
  // margin.
  useEffect(() => {
    const contents = containerRef.current;
    const text = articleRef.current?.querySelector(".post-document");
    if (
      headings.length < 2 ||
      !contents ||
      !text ||
      typeof IntersectionObserver === "undefined"
    ) {
      setIsReturnShown(false);
      return;
    }

    let contentsAbove = false;
    let textOnScreen = false;
    let goingUp = false;
    let lastScrollY = window.scrollY;
    const update = () => setIsReturnShown(contentsAbove && textOnScreen && goingUp);

    // The list's observer reaches far below the window, so the list leaves
    // it only by going up, and a jump from under the window to above it (the
    // End key, a link to a section, a restored position) is still a change.
    const contentsObserver = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          contentsAbove = !entry.isIntersecting;
        }
        update();
      },
      { rootMargin: "0px 0px 100000px 0px" },
    );
    const textObserver = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        textOnScreen = entry.isIntersecting;
      }
      update();
    });
    contentsObserver.observe(contents);
    textObserver.observe(text);

    const handleScroll = () => {
      const scrollY = window.scrollY;
      // A few pixels either way are the hand resting on the screen.
      if (Math.abs(scrollY - lastScrollY) < 24) {
        return;
      }
      goingUp = scrollY < lastScrollY;
      lastScrollY = scrollY;
      update();
    };
    window.addEventListener("scroll", handleScroll, { passive: true });

    return () => {
      contentsObserver.disconnect();
      textObserver.disconnect();
      window.removeEventListener("scroll", handleScroll);
    };
  }, [articleRef, headings]);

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

  const returnToContents = () => {
    containerRef.current?.scrollIntoView({
      block: "start",
      behavior: prefersReducedMotion() ? "auto" : "smooth",
    });
    setIsOpen(true);
    triggerRef.current?.focus({ preventScroll: true });
  };

  return (
    <>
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
          <span className="toc-toggle-chevron" aria-hidden="true" />
        </button>
        <div className="toc-panel" id={panelId}>
          <p className="toc-title" aria-hidden="true">
            {t("ui.contents")}
          </p>
          <ol className="toc-list">
            {headings.map((heading) => (
              <li key={heading.id}>
                <a
                  className="toc-link"
                  href={`#${heading.id}`}
                  aria-current={heading.id === activeId ? "location" : undefined}
                  onClick={() => setIsOpen(false)}
                >
                  {/* A narrow column: "Server-Sent" never splits on its hyphen. */}
                  <EntryText text={heading.text} locale={locale} />
                </a>
              </li>
            ))}
          </ol>
        </div>
      </nav>
      <button
        className="toc-return"
        type="button"
        hidden={!isReturnShown}
        aria-label={t("ui.backToContents")}
        onClick={returnToContents}
      >
        <ContentsGlyph />
      </button>
    </>
  );
}
