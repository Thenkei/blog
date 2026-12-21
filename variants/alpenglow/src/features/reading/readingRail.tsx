import { memo } from "react";
import { findCurrentSection } from "./readingProgressState";

/**
 * What the two reading rails (the climb and the flight) share: their size,
 * their props, and the rings that mark where each section begins.
 */

/** The rails' drawing, in its own units: 1 unit is 1 px at full size. */
export const RAIL_VIEW_WIDTH = 156;
export const RAIL_VIEW_HEIGHT = 452;

/** The least distance between two section rings, centre to centre. */
export const RING_GAP = 11;

export type ReadingRailProps = {
  /** Reading progress, 0 to 100, not rounded. */
  progress: number;
  /** Where each section begins on the same scale, in reading order. */
  sections: readonly number[];
  /** The progressbar's name: "Reading n%". */
  label: string;
  /** Which way the reader last scrolled. */
  direction: "down" | "up";
  reducedMotion: boolean;
};

export type RailPoint = { x: number; y: number };

type SectionState = "passed" | "current" | "ahead";

function sectionState(index: number, current: number): SectionState {
  if (index === current) {
    return "current";
  }
  return index < current ? "passed" : "ahead";
}

/**
 * One ring per section, at the place where its heading reaches the section
 * line. A passed ring is filled; the current one is filled and circled; the
 * ones ahead are open. The shape tells them apart, not the colour.
 */
export const SectionRings = memo(function SectionRings({
  marks,
  sections,
  progress,
}: {
  marks: readonly RailPoint[];
  sections: readonly number[];
  progress: number;
}) {
  const current = findCurrentSection(sections, progress);

  return (
    <g className="reading-rail-sections">
      {marks.map((mark, index) => (
        <g
          // The rings are the article's sections, in order: their index is
          // their identity.
          key={index}
          className="reading-rail-section"
          data-state={sectionState(index, current)}
          transform={`translate(${mark.x.toFixed(1)} ${mark.y.toFixed(1)})`}
        >
          <circle className="reading-rail-section-halo" r="6.4" />
          <circle className="reading-rail-section-ring" r="3.2" />
        </g>
      ))}
    </g>
  );
});
