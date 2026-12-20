export type ArticleProgressInput = {
  articleTop: number;
  articleBottom: number;
  scrollY: number;
  viewportHeight: number;
};

export type RocketReadingPhase =
  | "ignition"
  | "boost"
  | "approach"
  | "orbit";

export type RocketReadingState = {
  progress: number;
  travelProgress: number;
  boostPower: number;
  phase: RocketReadingPhase;
  orbitActive: boolean;
};

const ORBIT_ENTRY_PROGRESS = 0.999;

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

function smoothstep(start: number, end: number, value: number): number {
  const normalized = clamp((value - start) / (end - start), 0, 1);
  return normalized * normalized * (3 - 2 * normalized);
}

function interpolate(start: number, end: number, progress: number): number {
  return start + (end - start) * progress;
}

/**
 * The reading is complete once the bottom of the block has risen to this
 * line, as a share of the window's height from its top (80% down). The
 * contents list watches the same line to make the last section current at
 * the end.
 */
export const READING_END_LINE = 0.8;

export function computeArticleReadingProgress({
  articleTop,
  articleBottom,
  scrollY,
  viewportHeight,
}: ArticleProgressInput): number {
  const viewport = Math.max(1, viewportHeight);
  const start = articleTop - viewport * 0.2;
  const end = articleBottom - viewport * READING_END_LINE;
  const range = Math.max(1, end - start);

  return clamp(((scrollY - start) / range) * 100, 0, 100);
}

/**
 * How far under the header a heading counts as reached: the contents list
 * marks its section current there, and the course lights its mark there.
 */
export const READING_LINE_OFFSET_PX = 32;

/**
 * The scroll position at which a heading counts as reached: its top on the
 * reading line, give or take the pixel the contents list allows.
 */
export function computeSectionReach(
  headingTop: number,
  readingLine: number,
): number {
  return headingTop - readingLine - 1;
}

export type MarkSpacing = {
  /** Least distance between two marks, as a fraction of the course. */
  gap: number;
  /** Where the first and the last mark may sit, as fractions of the course. */
  min: number;
  max: number;
};

/**
 * Where to draw the mark of each section on the course. Marks keep their
 * order and their place when they have room; sections too short to keep two
 * marks apart push them apart by the least total shift (pool adjacent
 * violators on `position - index * gap`), within [min, max]. When there are
 * more marks than room, the gap shrinks to fit them all.
 */
export function spreadMarks(
  positions: readonly number[],
  { gap, min, max }: MarkSpacing,
): number[] {
  const count = positions.length;
  if (count === 0) {
    return [];
  }

  const room = Math.max(0, max - min);
  const step = count > 1 ? Math.min(gap, room / (count - 1)) : 0;

  // Blocks of pooled values: each holds its mean and its size.
  const means: number[] = [];
  const sizes: number[] = [];
  positions.forEach((position, index) => {
    means.push(position - index * step);
    sizes.push(1);
    while (
      means.length > 1 &&
      (means.at(-2) ?? 0) > (means.at(-1) ?? 0)
    ) {
      const lastMean = means.pop() ?? 0;
      const lastSize = sizes.pop() ?? 1;
      const previousMean = means.pop() ?? 0;
      const previousSize = sizes.pop() ?? 1;
      const size = previousSize + lastSize;
      means.push((previousMean * previousSize + lastMean * lastSize) / size);
      sizes.push(size);
    }
  });

  const highest = max - (count - 1) * step;
  const spread: number[] = [];
  means.forEach((mean, block) => {
    const value = clamp(mean, min, Math.max(min, highest));
    for (let item = 0; item < (sizes[block] ?? 0); item += 1) {
      spread.push(value + spread.length * step);
    }
  });

  return spread;
}

export type CourseMark = {
  /** Reading progress (0 to 1) at which the section is reached. */
  at: number;
  /** Where its mark is drawn on the course (0 to 1). */
  drawn: number;
};

/**
 * The marks of the sections, from the progress at which each is reached
 * (in order). A section reached before the end gets a mark on the way,
 * spread from its neighbours (`spreadMarks`). A section whose heading only
 * reaches the reading line once the text is over (a short last section) is
 * reached at the end: its mark stands at the destination.
 */
export function placeCourseMarks(
  reached: readonly number[],
  spacing: MarkSpacing,
): CourseMark[] {
  const onTheWay = spreadMarks(
    reached.filter((at) => at < 1),
    spacing,
  );
  let next = 0;

  return reached.map((at) => {
    if (at >= 1) {
      return { at: 1, drawn: 1 };
    }
    const drawn = onTheWay[next] ?? at;
    next += 1;
    return { at: clamp(at, 0, 1), drawn };
  });
}

/**
 * Where the marker stands on the course for a reading progress (0 to 1).
 * Without marks, or when no mark had to move, the course follows reading
 * exactly. When marks were pushed apart, each leg between two marks is run
 * at its own steady pace, so the marker reaches a mark at the very moment
 * its section is reached. Used by the line and the Trail profile; the Space
 * ship stays linear with the reading (ReadingProgressBar).
 */
export function mapReadingToCourse(
  read: number,
  marks: readonly CourseMark[],
): number {
  const progress = clamp(read, 0, 1);
  let fromAt = 0;
  let fromDrawn = 0;

  for (const mark of marks) {
    if (mark.at > progress) {
      const span = mark.at - fromAt;
      return span <= 0
        ? fromDrawn
        : fromDrawn + ((progress - fromAt) / span) * (mark.drawn - fromDrawn);
    }
    fromAt = mark.at;
    fromDrawn = mark.drawn;
  }

  if (progress >= 1) {
    return 1;
  }

  const span = 1 - fromAt;
  return span <= 0
    ? 1
    : fromDrawn + ((progress - fromAt) / span) * (1 - fromDrawn);
}

/**
 * Whole minutes of reading left, rounded up, from the post's reading time;
 * null when the post has none.
 */
export function computeMinutesLeft(
  readingMinutes: number | undefined,
  read: number,
): number | null {
  if (
    readingMinutes === undefined ||
    !Number.isFinite(readingMinutes) ||
    readingMinutes <= 0
  ) {
    return null;
  }

  return Math.max(0, Math.ceil(readingMinutes * (1 - clamp(read, 0, 1)) - 1e-9));
}

export function computeRocketReadingState(
  progressPercent: number,
): RocketReadingState {
  const progress = clamp(progressPercent, 0, 100);
  const travelProgress = progress / 100;

  if (travelProgress >= ORBIT_ENTRY_PROGRESS) {
    return {
      progress,
      travelProgress,
      boostPower: 0.24,
      phase: "orbit",
      orbitActive: true,
    };
  }

  if (travelProgress < 0.12) {
    return {
      progress,
      travelProgress,
      boostPower: interpolate(
        0.22,
        0.5,
        smoothstep(0, 0.12, travelProgress),
      ),
      phase: "ignition",
      orbitActive: false,
    };
  }

  if (travelProgress < 0.72) {
    return {
      progress,
      travelProgress,
      boostPower: interpolate(
        0.5,
        1,
        smoothstep(0.12, 0.72, travelProgress),
      ),
      phase: "boost",
      orbitActive: false,
    };
  }

  return {
    progress,
    travelProgress,
    boostPower: interpolate(
      1,
      0.32,
      smoothstep(0.72, 1, travelProgress),
    ),
    phase: "approach",
    orbitActive: false,
  };
}
