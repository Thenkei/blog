/**
 * The sections of an article, as the contents list and the reading
 * instrument both count them: each `h2` directly in the body that has words.
 * One rule in one place, so the list's numbers and the instrument's marks
 * cannot drift apart.
 */
export function getSectionHeadings(root: ParentNode): HTMLElement[] {
  return Array.from(root.querySelectorAll<HTMLElement>(":scope > h2")).filter(
    (heading) => (heading.textContent?.trim() ?? "") !== "",
  );
}

// A number the author wrote at the start of a heading: "1. ", "2) ".
const OWN_NUMBER = /^\s*(\d+)[.)]\s/;

/**
 * The number printed beside a section: "01", "02"… in order, as the contents
 * list and the counters above the headings print them. Where the author
 * numbered the headings ("1. The Gateway"), their own number, so the mark
 * agrees with the heading it stands for; a heading the author left without
 * one ("Introduction", "Conclusion") has none, as in the contents list, and
 * its mark is a tick without a number. Numbering it by its place would
 * print a second "01" beside the author's "1." and skip one further on.
 */
export function getSectionNumber(
  heading: Element,
  index: number,
  ownNumbers: boolean,
): string {
  if (!ownNumbers) {
    return String(index + 1).padStart(2, "0");
  }
  const own = OWN_NUMBER.exec(heading.textContent ?? "");
  return own?.[1]?.padStart(2, "0") ?? "";
}
