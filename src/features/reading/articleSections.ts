/**
 * What the contents list and the reading devices read from an article: its
 * text, the words of a heading, and the sections (its `h2`s), counted the
 * same way by both so that ring 3 of the device is ring 3 of the list.
 */

/**
 * The text of the article only: not the headings of its end (next
 * recommended, related posts), and nothing while the text loads or when it
 * could not be loaded.
 */
export function articleText(article: Element | null | undefined): HTMLElement | null {
  return article?.querySelector<HTMLElement>(".post-document:not(.post-load-error)") ?? null;
}

/** The words of a heading, without the copy button set inside an h2. */
export function headingText(heading: Element): string {
  let text = "";
  heading.childNodes.forEach((node) => {
    if (node instanceof Element && node.classList.contains("copy-link-button")) {
      return;
    }
    text += node.textContent ?? "";
  });
  return text.replace(/\s+/g, " ").trim();
}

/** The sections of the text: its `h2`s that have words. */
export function sectionHeadings(text: Element): HTMLElement[] {
  return Array.from(text.querySelectorAll<HTMLElement>("h2")).filter(
    (heading) => headingText(heading) !== "",
  );
}

/**
 * The height the sticky header covers, as the header publishes it. It is 0
 * where the header does not stay on screen (the narrowest phones).
 */
export function headerHeight(): number {
  const value = window
    .getComputedStyle(document.documentElement)
    .getPropertyValue("--global-header-height");
  const height = Number.parseFloat(value);
  return Number.isFinite(height) ? height : 0;
}
