import { useCallback, useLayoutEffect, useRef, type RefObject } from "react";

export type MarkLabelInput = {
  /** Where the label would put its left edge, in px from the track's start. */
  left: number;
  width: number;
  /** Placed first, and never hidden by a label of lower priority. */
  priority: number;
};

export type MarkLabelPlacement = {
  left: number;
  visible: boolean;
};

/**
 * Labels of the marks along a track, kept inside it and apart from each
 * other. Each label is first pulled inside the track, then placed in order of
 * priority (the end of the route, the section being read, then the others
 * from left to right); a label that would come closer than `gap` to one
 * already placed is not shown. Its mark stays: only the number goes.
 */
export function placeMarkLabels(
  labels: readonly MarkLabelInput[],
  trackWidth: number,
  gap: number,
): MarkLabelPlacement[] {
  const placements = labels.map((label) => ({
    left: Math.min(Math.max(label.left, 0), Math.max(0, trackWidth - label.width)),
    visible: false,
  }));
  const order = labels
    .map((_, index) => index)
    .sort(
      (a, b) =>
        (labels[b]?.priority ?? 0) - (labels[a]?.priority ?? 0) || a - b,
    );
  const taken: Array<[number, number]> = [];

  for (const index of order) {
    const placement = placements[index];
    const label = labels[index];
    if (!placement || !label) {
      continue;
    }
    const start = placement.left;
    const end = start + label.width;
    const clear = taken.every(
      ([takenStart, takenEnd]) => end + gap <= takenStart || start >= takenEnd + gap,
    );
    if (clear) {
      placement.visible = true;
      taken.push([start, end]);
    }
  }

  return placements;
}

export type MarkLabelAnchor = "center" | "after";

/** A number set after its tick starts this far right of it. */
export const AFTER_TICK_PX = 5;

type LabelMetrics = {
  trackWidth: number;
  /** Where each label would sit, and its width, in document order. */
  labels: Array<{ left: number; width: number }>;
};

/**
 * Places the labels found in `layerRef` (`[data-mark-label]`, with `data-at`
 * in percent of the track, `data-priority`, and `data-align="end"` for the
 * label that ends at its mark).
 *
 * Their widths and the track's are read when `measureKey` changes (other
 * marks or numbers), when the track is resized and once the fonts have
 * loaded. When only `placeKey` changes (another section is being read, so
 * other priorities), the labels are placed again from those measures,
 * without reading the layout: that happens on a scroll frame. The labels
 * are mono, so a number set in bold keeps its width.
 */
export function useMarkLabels(
  trackRef: RefObject<HTMLElement | null>,
  layerRef: RefObject<HTMLElement | null>,
  anchor: MarkLabelAnchor,
  gap: number,
  measureKey: string,
  placeKey: string,
): void {
  const metricsRef = useRef<LabelMetrics | null>(null);

  const place = useCallback(() => {
    const layer = layerRef.current;
    const metrics = metricsRef.current;
    if (!layer || !metrics) {
      return;
    }
    const elements = Array.from(
      layer.querySelectorAll<HTMLElement>("[data-mark-label]"),
    );
    if (elements.length !== metrics.labels.length) {
      return;
    }
    const inputs = elements.map((element, index) => ({
      left: metrics.labels[index]?.left ?? 0,
      width: metrics.labels[index]?.width ?? 0,
      priority: Number(element.dataset.priority ?? 0),
    }));
    placeMarkLabels(inputs, metrics.trackWidth, gap).forEach((placement, index) => {
      const element = elements[index];
      if (!element) {
        return;
      }
      element.style.transform = `translateX(${placement.left.toFixed(1)}px)`;
      element.dataset.hidden = placement.visible ? "false" : "true";
    });
  }, [layerRef, gap]);

  useLayoutEffect(() => {
    const track = trackRef.current;
    const layer = layerRef.current;
    if (!track || !layer) {
      metricsRef.current = null;
      return;
    }

    const measure = () => {
      const trackWidth = track.clientWidth;
      const labels = Array.from(
        layer.querySelectorAll<HTMLElement>("[data-mark-label]"),
      ).map((element) => {
        const at = (Number(element.dataset.at) / 100) * trackWidth;
        const width = element.offsetWidth;
        const left =
          element.dataset.align === "end"
            ? at - width
            : anchor === "center"
              ? at - width / 2
              : at + AFTER_TICK_PX;
        return { left, width };
      });
      metricsRef.current = { trackWidth, labels };
      place();
    };

    measure();
    const observer =
      typeof ResizeObserver === "undefined" ? null : new ResizeObserver(measure);
    observer?.observe(track);
    let live = true;
    // Mono advances change once the face has loaded.
    void document.fonts?.ready.then(() => {
      if (live) {
        measure();
      }
    });
    return () => {
      live = false;
      observer?.disconnect();
    };
  }, [trackRef, layerRef, anchor, place, measureKey]);

  useLayoutEffect(() => {
    place();
  }, [place, placeKey]);
}
