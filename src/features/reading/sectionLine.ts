/**
 * The line under the header where a section begins. The contents list marks
 * a section current, and the reading rails fill its ring, once the section's
 * heading reaches this line: both read it from here, so they always agree.
 */
export const SECTION_LINE_OFFSET_PX = 32;

/**
 * A heading has reached the line once its top is above the line plus this
 * distance (subpixel layouts put a heading a fraction of a pixel under the
 * place it was scrolled to). A whole number of pixels: the contents list's
 * observer puts its edge exactly there, and an edge in pixels is whole.
 */
export const SECTION_LINE_TOLERANCE_PX = 1;

/**
 * A heading exactly on the edge has not reached it. For a scroll position,
 * "just past" is this much further: less than any step between two scroll
 * positions or two layout positions.
 */
export const SECTION_EDGE_STEP_PX = 1 / 256;

/**
 * Height of the band the sticky header covers at the top of the window, in
 * px. On a short window the header is not pinned (shell.css sets it
 * `position: relative` there, --header-pinned is 0): it scrolls away and
 * covers nothing.
 */
export function getPinnedHeaderHeight(): number {
  const header = document.querySelector(".global-header");
  if (!header || getComputedStyle(header).position === "relative") {
    return 0;
  }
  return Math.round(header.getBoundingClientRect().height);
}

/** Distance from the top of the window to the section line, in px. */
export function getSectionLine(): number {
  return getPinnedHeaderHeight() + SECTION_LINE_OFFSET_PX;
}

/**
 * Distance from the top of the window to the edge a heading crosses to reach
 * the section line: a heading whose top is above it has reached the line.
 */
export function getSectionEdge(): number {
  return getSectionLine() + SECTION_LINE_TOLERANCE_PX;
}

/** The headings that open the article's sections, as the contents list reads them. */
export function getSectionHeadings(article: HTMLElement): HTMLElement[] {
  const contentRoot = article.querySelector(".post-document") ?? article;
  return Array.from(contentRoot.querySelectorAll<HTMLElement>("h2")).filter(
    (heading) => Boolean(heading.textContent?.trim()),
  );
}
