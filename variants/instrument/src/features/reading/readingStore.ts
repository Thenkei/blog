import { findCurrentSection } from "./readingProgressState";

/**
 * One reading position for the whole article page. The engine
 * (`useReadingEngine`) writes it once per frame; the instrument and the
 * contents list read it. Two speeds:
 *
 * - `subscribe` / `getSnapshot` for React: the whole percent, the section
 *   marks and the section being read. It changes a hundred times over an
 *   article at most, so the components that show it re-render that often.
 * - `onFrame` for what moves continuously (the line, the marker, the live
 *   readout): those listeners write transforms and text straight to the DOM,
 *   and nothing re-renders on a scroll frame.
 */

export type ReadingSource = "scroll" | "layout";

export type ReadingSnapshot = {
  /** Whole percent: the progress bar's value and label. */
  rounded: number;
  /** Where each section opens, from 0 to 100. */
  marks: readonly number[];
  /** The number printed beside each mark ("01"). */
  numbers: readonly string[];
  /** The section being read, or -1 when the article has no sections. */
  current: number;
  /** Whether the reader has left the start, and reached the end. */
  started: boolean;
  atEnd: boolean;
};

export type ReadingFrameListener = (
  progress: number,
  source: ReadingSource,
) => void;

// Functions, not methods: they are handed around unbound
// (useSyncExternalStore(store.subscribe, store.getSnapshot)).
export type ReadingStore = {
  subscribe: (listener: () => void) => () => void;
  getSnapshot: () => ReadingSnapshot;
  /** The exact progress, from 0 to 100. */
  getProgress: () => number;
  onFrame: (listener: ReadingFrameListener) => () => void;
  setSections: (marks: readonly number[], numbers: readonly string[]) => void;
  publish: (progress: number, source: ReadingSource) => void;
};

const EMPTY_SNAPSHOT: ReadingSnapshot = {
  rounded: 0,
  marks: [],
  numbers: [],
  current: -1,
  started: false,
  atEnd: false,
};

function sameList<T>(a: readonly T[], b: readonly T[]): boolean {
  return a.length === b.length && a.every((value, index) => value === b[index]);
}

export function createReadingStore(): ReadingStore {
  let snapshot = EMPTY_SNAPSHOT;
  let progress = 0;
  const listeners = new Set<() => void>();
  const frameListeners = new Set<ReadingFrameListener>();

  const commit = (next: ReadingSnapshot) => {
    if (
      next.rounded === snapshot.rounded &&
      next.current === snapshot.current &&
      next.started === snapshot.started &&
      next.atEnd === snapshot.atEnd &&
      next.marks === snapshot.marks &&
      next.numbers === snapshot.numbers
    ) {
      return;
    }
    snapshot = next;
    listeners.forEach((listener) => listener());
  };

  const currentFor = (marks: readonly number[], value: number) =>
    marks.length === 0 ? -1 : findCurrentSection(marks, value);

  return {
    subscribe: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    getSnapshot: () => snapshot,
    getProgress: () => progress,
    onFrame: (listener) => {
      frameListeners.add(listener);
      return () => frameListeners.delete(listener);
    },
    setSections: (marks, numbers) => {
      // Measured again on every resize: the same marks keep the same arrays,
      // so nothing that reads them renders again.
      const nextMarks = sameList(marks, snapshot.marks) ? snapshot.marks : [...marks];
      const nextNumbers = sameList(numbers, snapshot.numbers)
        ? snapshot.numbers
        : [...numbers];
      commit({
        ...snapshot,
        marks: nextMarks,
        numbers: nextNumbers,
        current: currentFor(nextMarks, progress),
      });
    },
    publish: (value, source) => {
      progress = value;
      commit({
        ...snapshot,
        rounded: Math.round(value),
        current: currentFor(snapshot.marks, value),
        started: value > 0,
        atEnd: value >= 100,
      });
      frameListeners.forEach((listener) => listener(value, source));
    },
  };
}
