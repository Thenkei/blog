import { describe, expect, it } from "vitest";
import {
  computeArticleReadingProgress,
  computeFlightState,
  computeSectionProgress,
  findCurrentSection,
  spreadMarks,
} from "../../src/features/reading/readingProgressState";

const ARTICLE = { articleTop: 500, articleBottom: 2900, viewportHeight: 1000 };

describe("reading progress state", () => {
  it.each([
    [300, 0],
    [750, 25],
    [1200, 50],
    [1650, 75],
    [2100, 100],
  ])("maps scroll position %d to %d percent linearly", (scrollY, expected) => {
    expect(computeArticleReadingProgress({ ...ARTICLE, scrollY })).toBe(expected);
  });

  it("clamps progress outside the article range", () => {
    expect(computeArticleReadingProgress({ ...ARTICLE, scrollY: -400 })).toBe(0);
    expect(computeArticleReadingProgress({ ...ARTICLE, scrollY: 4000 })).toBe(100);
  });

  it("reads 0% at the top of the page when the article starts in the window's upper fifth", () => {
    // The article starts 124px down a 900px window: above its upper fifth
    // (180px) before any scroll. The range then starts at the page's top.
    const shortHeader = { articleTop: 124, articleBottom: 6124, viewportHeight: 900 };
    expect(computeArticleReadingProgress({ ...shortHeader, scrollY: 0 })).toBe(0);
    // The end is where it was: the article's bottom at the lower fifth.
    expect(computeArticleReadingProgress({ ...shortHeader, scrollY: 6124 - 720 })).toBe(100);
    expect(computeArticleReadingProgress({ ...shortHeader, scrollY: (6124 - 720) / 2 })).toBe(50);
  });

  describe("sections", () => {
    it("starts a section at the progress where its heading reaches the section line", () => {
      // The heading at 1232 reaches a line 32px under the window's top at a
      // scroll of 1200: halfway through the article.
      expect(
        computeSectionProgress({ ...ARTICLE, headingTop: 1232, sectionLine: 32 }),
      ).toBe(50);
      // A heading already past the line at the article's start begins at 0;
      // one that never reaches it begins at 100.
      expect(
        computeSectionProgress({ ...ARTICLE, headingTop: 120, sectionLine: 32 }),
      ).toBe(0);
      expect(
        computeSectionProgress({ ...ARTICLE, headingTop: 2800, sectionLine: 32 }),
      ).toBe(100);
    });

    it("finds the section being read, and none before the first heading", () => {
      const sections = [20, 50, 51, 80];

      expect(findCurrentSection(sections, 0)).toBe(-1);
      expect(findCurrentSection(sections, 19.99)).toBe(-1);
      expect(findCurrentSection(sections, 20)).toBe(0);
      expect(findCurrentSection(sections, 50.5)).toBe(1);
      expect(findCurrentSection(sections, 51)).toBe(2);
      expect(findCurrentSection(sections, 100)).toBe(3);
      expect(findCurrentSection([], 60)).toBe(-1);
    });
  });

  describe("spreading section rings", () => {
    it("leaves rings alone when they are far enough apart", () => {
      expect(spreadMarks([10, 40, 90], 11, 100)).toEqual([10, 40, 90]);
    });

    it("moves close rings apart by the gap, keeping their order", () => {
      expect(spreadMarks([50, 51, 52], 10, 100)).toEqual([50, 60, 70]);
    });

    it("pulls rings back from the end of the line", () => {
      expect(spreadMarks([20, 97, 99, 100], 10, 100)).toEqual([20, 80, 90, 100]);
    });

    it("keeps the rings within the line at both ends", () => {
      const placed = spreadMarks([0, 0, 0, 100, 100], 20, 100);

      expect(placed).toEqual([0, 20, 40, 80, 100]);
      placed.slice(1).forEach((position, index) => {
        expect(position - (placed[index] ?? 0)).toBeGreaterThanOrEqual(20);
      });
    });

    it("spaces rings evenly when they cannot all keep the gap", () => {
      expect(spreadMarks([0, 1, 2, 3, 4], 30, 100)).toEqual([0, 25, 50, 75, 100]);
    });

    it("handles no ring and one ring", () => {
      expect(spreadMarks([], 11, 100)).toEqual([]);
      expect(spreadMarks([140], 11, 100)).toEqual([100]);
    });
  });

  describe("the flight", () => {
    it("is on the launch pad until the reading starts", () => {
      expect(computeFlightState(-20)).toBe("launch");
      expect(computeFlightState(0)).toBe("launch");
      expect(computeFlightState(0.01)).toBe("flight");
    });

    it("enters the moon's orbit only at the very end", () => {
      expect(computeFlightState(75)).toBe("flight");
      expect(computeFlightState(99.8)).toBe("flight");
      expect(computeFlightState(99.9)).toBe("orbit");
      expect(computeFlightState(140)).toBe("orbit");
    });
  });
});
