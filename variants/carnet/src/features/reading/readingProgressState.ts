/**
 * Reading progress, as plain functions of the page's geometry. No DOM here:
 * `useReadingProgress` measures the article and feeds these numbers, the
 * devices draw what they return.
 *
 * The model. The reader's place is the reading line, 32px under the sticky
 * header: the line at which the contents list marks a section as reached
 * (TableOfContents.tsx uses the same line). Progress is the share of the
 * article's text (`.post-document`) that has passed that line: 0 until its
 * first line reaches it, 1 once its last line has passed it. So a section's
 * mark sits where its heading sits in the text, and the device reaches a
 * mark at the very scroll position at which the contents list reaches the
 * section. All positions are document coordinates, in CSS pixels.
 */

/** The reading line sits this far under the sticky header. */
export const READING_LINE_OFFSET = 32;

export type ReadingGeometry = {
  /** Top and bottom of the article's text. */
  textTop: number;
  textBottom: number;
  /** Top of each section heading (`h2`) of the text, in order. */
  headingTops: readonly number[];
  /** Height the sticky header covers (0 where it scrolls away). */
  headerHeight: number;
  /** The page's last scroll position. */
  maxScroll: number;
};

export type ReadingTrack = {
  /** Scroll positions at which progress starts and ends. */
  start: number;
  end: number;
  /** Where the reading line sits in the window. */
  line: number;
  /** Scroll position at which each section's heading reaches the line. */
  sectionStarts: readonly number[];
  /** The same, as progress (0 to 1): where each section's mark sits. */
  marks: readonly number[];
};

export function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

export function readingLine(headerHeight: number): number {
  return Math.round(Math.max(0, headerHeight)) + READING_LINE_OFFSET;
}

/**
 * The track of one article. It ends where the last line of the text passes
 * the reading line, or at the page's last scroll position if the page stops
 * before (a window taller than the end of the page); a mark beyond the end
 * then sits at the end.
 */
export function computeReadingTrack({
  textTop,
  textBottom,
  headingTops,
  headerHeight,
  maxScroll,
}: ReadingGeometry): ReadingTrack {
  const line = readingLine(headerHeight);
  const start = textTop - line;
  const end = Math.max(start + 1, Math.min(textBottom - line, Math.max(0, maxScroll)));
  const range = end - start;
  const sectionStarts = headingTops.map((top) => top - line);
  return {
    start,
    end,
    line,
    sectionStarts,
    marks: sectionStarts.map((position) => clamp((position - start) / range, 0, 1)),
  };
}

/** Progress (0 to 1) at a scroll position: linear between the track's ends. */
export function readingProgressAt(track: ReadingTrack, scrollY: number): number {
  return clamp((scrollY - track.start) / (track.end - track.start), 0, 1);
}

/** The percentage shown and announced: whole, and 100 only at the very end. */
export function readingPercent(progress: number): number {
  return progress >= 1 ? 100 : Math.floor(clamp(progress, 0, 1) * 100);
}

/**
 * How many sections the reader has reached at a scroll position. A section
 * is reached once its heading is at the reading line or above it, give or
 * take the pixel that rounding leaves (as in the contents list).
 */
export function sectionsReached(track: ReadingTrack, scrollY: number): number {
  let reached = 0;
  for (const position of track.sectionStarts) {
    if (scrollY + 1 >= position) reached += 1;
  }
  return reached;
}

/** Where the reader is: before the text, under way, or at its end. */
export type ReadingStage = "start" | "under-way" | "arrived";

export function readingStage(progress: number): ReadingStage {
  if (progress <= 0) return "start";
  return progress >= 1 ? "arrived" : "under-way";
}

/**
 * Where a device stands for a reader who asked for reduced motion: at the
 * start of the section being read (right over its stop), at the trailhead
 * before the first one, at the end once the text is read. It changes a
 * section at a time and never moves with the scroll.
 */
export function restingProgress(track: ReadingTrack, scrollY: number): number {
  if (readingProgressAt(track, scrollY) >= 1) return 1;
  const reached = sectionsReached(track, scrollY);
  return reached > 0 ? (track.marks[reached - 1] ?? 0) : 0;
}

/**
 * Spread marks along a line so that no two are closer than `gap`, moving
 * them as little as possible (least squares) and keeping their order, all
 * within [`min`, `max`]. Marks far enough apart do not move. When the line
 * is too short for the gap, the gap shrinks to what fits.
 *
 * Shifting the i-th mark by i gaps turns "at least `gap` apart" into "in
 * order", which pooling adjacent violators solves exactly; the bounds then
 * clip the solution.
 */
export function spreadMarks(
  positions: readonly number[],
  gap: number,
  min: number,
  max: number,
): number[] {
  const count = positions.length;
  if (count === 0) return [];
  const step = count > 1 ? Math.min(gap, (max - min) / (count - 1)) : 0;
  const shifted = positions.map((position, index) => clamp(position, min, max) - index * step);

  // Pool adjacent violators: blocks of equal value, each the mean of its members.
  const values: number[] = [];
  const sizes: number[] = [];
  for (const value of shifted) {
    values.push(value);
    sizes.push(1);
    while (values.length > 1) {
      const last = values.length - 1;
      const lastValue = values[last] ?? 0;
      const previousValue = values[last - 1] ?? 0;
      if (previousValue <= lastValue) break;
      const lastSize = sizes[last] ?? 1;
      const previousSize = sizes[last - 1] ?? 1;
      const size = lastSize + previousSize;
      values.splice(last - 1, 2, (previousValue * previousSize + lastValue * lastSize) / size);
      sizes.splice(last - 1, 2, size);
    }
  }

  const low = min;
  const high = max - (count - 1) * step;
  const spread: number[] = [];
  values.forEach((value, block) => {
    const size = sizes[block] ?? 1;
    for (let member = 0; member < size; member += 1) {
      const index = spread.length;
      spread.push(clamp(value, low, high) + index * step);
    }
  });
  return spread;
}
