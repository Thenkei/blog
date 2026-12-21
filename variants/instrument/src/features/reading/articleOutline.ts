// A number the author already wrote at the start of a heading: "1. ", "2) ".
const OWN_NUMBER = /^\s*\d+[.)]\s/;

function startsWithOwnNumber(heading: Element): boolean {
  return OWN_NUMBER.test(heading.textContent ?? "");
}

/**
 * Whether the stylesheet numbers the sections of this article. The h2 and h3
 * of an article are numbered by CSS counters ("01" above an h2, "4.1" before
 * an h3), and the contents list repeats the h2 numbers. A few articles number
 * their headings in the text; counting them again would print "02 1. The
 * Gateway". Each level the author numbered is left to the author, and the h3
 * numbers follow the h2 ones, since "4.1" means nothing without a "04".
 */
export function readSectionNumbering(root: Element): {
  sections: boolean;
  subsections: boolean;
} {
  const sections = !Array.from(root.querySelectorAll(":scope > h2")).some(
    startsWithOwnNumber,
  );
  const subsections =
    sections &&
    !Array.from(root.querySelectorAll(":scope > h3")).some(startsWithOwnNumber);
  return { sections, subsections };
}

function isWholeEmphasis(paragraph: Element): boolean {
  const meaningful = Array.from(paragraph.childNodes).filter(
    (node) => !(node.nodeType === Node.TEXT_NODE && !node.textContent?.trim()),
  );
  const [only] = meaningful;
  return meaningful.length === 1 && only instanceof HTMLElement && only.tagName === "EM";
}

/**
 * Marks what the stylesheet cannot see in the article's own markup, once,
 * before the first paint of the body:
 *
 * - `data-section-numbers="own"` / `data-subsection-numbers="own"` on the
 *   body when the author numbered that level (see `readSectionNumbering`);
 * - `post-note` on a paragraph that is a single italic sentence set apart
 *   ("Note: this article was written post-mortem…"), set as a note.
 */
export function markArticleOutline(root: HTMLElement): void {
  const { sections, subsections } = readSectionNumbering(root);
  if (sections) {
    delete root.dataset.sectionNumbers;
  } else {
    root.dataset.sectionNumbers = "own";
  }
  if (subsections) {
    delete root.dataset.subsectionNumbers;
  } else {
    root.dataset.subsectionNumbers = "own";
  }

  root.querySelectorAll(":scope > p").forEach((paragraph) => {
    paragraph.classList.toggle("post-note", isWholeEmphasis(paragraph));
  });
}
