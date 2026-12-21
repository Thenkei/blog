/**
 * The reading model shared by the three reading devices (the line, the climb
 * and the flight): how far the reader is through the article, where each
 * section begins on that scale, which section is being read, and where the
 * Space ship stands in its flight.
 */

export type ArticleProgressInput = {
  articleTop: number;
  articleBottom: number;
  scrollY: number;
  viewportHeight: number;
};

export type SectionProgressInput = Omit<ArticleProgressInput, "scrollY"> & {
  /** Top of the section's heading, in document px. */
  headingTop: number;
  /** Distance from the top of the window to the section line, in px. */
  sectionLine: number;
};

/** The ship on its pad by the planet, in flight, or in the moon's orbit. */
export type FlightState = "launch" | "flight" | "orbit";

/** The ship reaches the moon's orbit only at the very end of the article. */
const ORBIT_ENTRY_PROGRESS = 99.9;

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

/**
 * Reading progress, from 0 to 100: 0 until the article's top has gone up to
 * the upper fifth of the window, 100 once its end has come up to the lower
 * fifth. An article that already starts in the upper fifth (a short header,
 * a tall window) starts at the top of the page: nothing is read before the
 * reader scrolls.
 */
export function computeArticleReadingProgress({
  articleTop,
  articleBottom,
  scrollY,
  viewportHeight,
}: ArticleProgressInput): number {
  const viewport = Math.max(1, viewportHeight);
  const start = Math.max(0, articleTop - viewport * 0.2);
  const end = articleBottom - viewport * 0.8;
  const range = Math.max(1, end - start);

  return clamp(((scrollY - start) / range) * 100, 0, 100);
}

/**
 * The progress at which a section begins: the reading progress at the scroll
 * position that brings its heading up to the section line.
 */
export function computeSectionProgress({
  headingTop,
  sectionLine,
  ...article
}: SectionProgressInput): number {
  return computeArticleReadingProgress({
    ...article,
    scrollY: headingTop - sectionLine,
  });
}

/**
 * The section being read: the last one whose start the reader has passed,
 * or -1 before the first heading.
 */
export function findCurrentSection(
  sections: readonly number[],
  progress: number,
): number {
  let current = -1;
  sections.forEach((start, index) => {
    if (progress >= start) {
      current = index;
    }
  });
  return current;
}

/**
 * Spreads marks along a line so that no two centres are closer than `gap`,
 * moving each as little as their order allows: forward from the start, then
 * back from the end, so the marks stay within 0 and `length`. When they
 * cannot all fit, they are spaced evenly over the whole line.
 */
export function spreadMarks(
  positions: readonly number[],
  gap: number,
  length: number,
): number[] {
  const count = positions.length;
  if (count === 0) {
    return [];
  }

  if (count > 1 && gap * (count - 1) > length) {
    return positions.map((_, index) => (length * index) / (count - 1));
  }

  const placed = positions.map((position) => clamp(position, 0, length));
  for (let index = 1; index < count; index += 1) {
    placed[index] = Math.max(placed[index] ?? 0, (placed[index - 1] ?? 0) + gap);
  }
  placed[count - 1] = Math.min(placed[count - 1] ?? 0, length);
  for (let index = count - 2; index >= 0; index -= 1) {
    placed[index] = Math.min(placed[index] ?? 0, (placed[index + 1] ?? 0) - gap);
  }
  return placed;
}

export function computeFlightState(progress: number): FlightState {
  if (progress >= ORBIT_ENTRY_PROGRESS) {
    return "orbit";
  }
  return progress <= 0 ? "launch" : "flight";
}
