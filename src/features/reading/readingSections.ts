import { READING_LINE_OFFSET_PX } from "./readingProgressState";

/**
 * The sections of an article, as the contents list and the reading course
 * both count them, and the line under the header where a section begins.
 */

/**
 * The words of a heading, without the copy button set inside it. Runs of
 * spaces and line breaks become one space; no-break spaces stay.
 */
export function readHeadingText(heading: HTMLElement): string {
  return Array.from(heading.childNodes)
    .filter(
      (node) =>
        !(node instanceof Element && node.classList.contains("copy-link-button")),
    )
    .map((node) => node.textContent ?? "")
    .join("")
    .replace(/[ \t\n\r\f]+/g, " ")
    .trim();
}

/**
 * A contents entry as the narrow rail sets it. In French, a colon, a
 * semicolon, a question or an exclamation mark stays with the word before
 * it, and a guillemet with the word it opens or closes (no-break spaces, as
 * `typesetText` sets titles on the index), so no line of an entry starts
 * with a colon. Only the spaces change: the heading in the text is drawn as
 * written, and its id is made from the words as written.
 */
export function setEntryText(text: string, locale: string): string {
  if (locale !== "fr") {
    return text;
  }

  return text
    .replace(/ ([:;!?\u00bb])/g, "\u00a0$1")
    .replace(/\u00ab /g, "\u00ab\u00a0");
}

/**
 * The headings of the text of the post (`.post-document`) that have words:
 * sections (H2) only, or sections and subsections. Not the headings of the
 * end of the article, nor of a fallback while the text downloads.
 */
export function findSectionHeadings(
  root: ParentNode,
  levels: "h2" | "h2, h3" = "h2",
): HTMLElement[] {
  const document = root.querySelector(".post-document");
  if (!document) {
    return [];
  }

  return Array.from(document.querySelectorAll<HTMLElement>(levels)).filter(
    (heading) => readHeadingText(heading) !== "",
  );
}

/**
 * The reading line, in pixels from the top of the window: a heading counts
 * as reached once its top is this close to the sticky header.
 */
export function measureReadingLine(): number {
  const header = document.querySelector(".global-header");
  const height = header?.getBoundingClientRect().height ?? 0;
  return Math.round(height) + READING_LINE_OFFSET_PX;
}
