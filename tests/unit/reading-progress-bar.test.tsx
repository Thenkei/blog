import { act, fireEvent, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useRef, type ReactNode } from "react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import "../../src/i18n/config";
import {
  ThemeProvider,
  type ThemeMode,
  useTheme,
} from "../../src/app/providers/ThemeProvider";
import {
  COMPACT_READING_QUERY,
  READING_LINE_QUERY,
  ReadingProgressBar,
} from "../../src/features/reading/ReadingProgressBar";
import {
  LINE_END,
  LINE_START,
  LINE_Y,
  TRAIL_FRAME,
  getCourseGeometry,
  sampleReadingCourse,
} from "../../src/features/reading/readingCourseGeometry";

const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";

// The article's block runs from 500 to 2900 in a 1000px window: the progress
// runs from scrollY 300 (its top 20% down the window) to 2100 (its end 80%
// down), 1% every 18px.
const ARTICLE_TOP = 500;
const ARTICLE_HEIGHT = 2400;

// No header in these tests: the reading line is 32px from the top of the
// window, and a heading is reached one pixel before it.
const READING_LINE = 32;

/** The heading top (in the page) that is reached at a scroll position. */
const headingReachedAt = (scrollY: number) => scrollY + READING_LINE + 1;

type Section = { text: string; top: number };

function mountRect(element: Element, getTop: () => number, height: number) {
  Object.defineProperty(element, "getBoundingClientRect", {
    configurable: true,
    value: () => {
      const top = getTop() - window.scrollY;
      return {
        top,
        bottom: top + height,
        left: 0,
        right: 900,
        width: 900,
        height,
        x: 0,
        y: top,
        toJSON: () => ({}),
      };
    },
  });
}

type HarnessProps = {
  sections?: Section[];
  readingMinutes?: number;
};

function ProgressHarness({ sections = [], readingMinutes = 8 }: HarnessProps) {
  const articleRef = useRef<HTMLElement | null>(null);

  return (
    <>
      <article
        ref={(element) => {
          articleRef.current = element;
          if (element) {
            mountRect(element, () => ARTICLE_TOP, ARTICLE_HEIGHT);
          }
        }}
      >
        <div className="post-document">
          {sections.map((section, index) => (
            <h2
              key={index}
              data-index={index}
              ref={(element) => {
                if (element) {
                  mountRect(element, () => section.top, 40);
                }
              }}
            >
              {section.text}
            </h2>
          ))}
        </div>
        {/* The end of the article: its headings are not sections. */}
        <h2>Next recommended</h2>
      </article>
      <ReadingProgressBar
        articleRef={articleRef}
        contentKey="post:test"
        readingMinutes={readingMinutes}
      />
    </>
  );
}

function renderProgress(
  theme: ThemeMode,
  props: HarnessProps = {},
  wrap: (children: ReactNode) => ReactNode = (children) => children,
) {
  localStorage.setItem("themeMode", theme);
  return render(
    <ThemeProvider>{wrap(<ProgressHarness {...props} />)}</ThemeProvider>,
  );
}

function ProgressThemeSwitchHarness() {
  const { setThemeMode } = useTheme();

  return (
    <>
      <button type="button" onClick={() => setThemeMode("mountain")}>
        Mountain
      </button>
      <ProgressHarness />
    </>
  );
}

/**
 * Animation frames held in a queue and run on demand, so a scroll is drawn
 * exactly when a test says so.
 */
function installFrames() {
  const queue = new Map<number, FrameRequestCallback>();
  let next = 0;
  const request = vi
    .spyOn(window, "requestAnimationFrame")
    .mockImplementation((callback) => {
      next += 1;
      queue.set(next, callback);
      return next;
    });
  const cancel = vi
    .spyOn(window, "cancelAnimationFrame")
    .mockImplementation((id) => {
      queue.delete(id);
    });

  return {
    request,
    cancel,
    pending: () => [...queue.keys()],
    flush() {
      act(() => {
        const callbacks = [...queue.values()];
        queue.clear();
        callbacks.forEach((callback) => callback(0));
      });
    },
    restore() {
      request.mockRestore();
      cancel.mockRestore();
    },
  };
}

let frames: ReturnType<typeof installFrames>;

function scrollTo(scrollY: number) {
  window.scrollY = scrollY;
  act(() => {
    window.dispatchEvent(new Event("scroll"));
  });
  frames.flush();
}

/**
 * A matchMedia that answers the reading queries one by one, and can change
 * its answers as a window that is resized or a phone that is turned.
 */
function installViewport(initial: {
  folded?: boolean;
  compact?: boolean;
  reduced?: boolean;
}) {
  const originalMatchMedia = window.matchMedia.bind(window);
  const state = new Map<string, boolean>([
    [READING_LINE_QUERY, initial.folded ?? false],
    [COMPACT_READING_QUERY, initial.compact ?? false],
    [REDUCED_MOTION_QUERY, initial.reduced ?? false],
  ]);
  const listeners = new Map<string, Set<() => void>>();
  const removeEventListener = vi.fn(
    (query: string, _type: string, listener: () => void) => {
      listeners.get(query)?.delete(listener);
    },
  );

  window.matchMedia = vi.fn((query: string) => ({
    get matches() {
      return state.get(query) ?? false;
    },
    media: query,
    onchange: null,
    addEventListener: (_type: string, listener: () => void) => {
      const set = listeners.get(query) ?? new Set();
      set.add(listener);
      listeners.set(query, set);
    },
    removeEventListener: (type: string, listener: () => void) =>
      removeEventListener(query, type, listener),
    addListener: vi.fn(),
    removeListener: vi.fn(),
    dispatchEvent: vi.fn(() => false),
  })) as unknown as typeof window.matchMedia;

  return {
    removeEventListener,
    set(next: { folded?: boolean; compact?: boolean }) {
      if (next.folded !== undefined) state.set(READING_LINE_QUERY, next.folded);
      if (next.compact !== undefined) {
        state.set(COMPACT_READING_QUERY, next.compact);
      }
      act(() => {
        listeners.forEach((set) => set.forEach((listener) => listener()));
      });
    },
    restore() {
      window.matchMedia = originalMatchMedia;
    },
  };
}

function device(container: HTMLElement) {
  const element = container.querySelector<HTMLElement>('[role="progressbar"]');
  if (!element) {
    throw new Error("no progress bar");
  }
  return element;
}

function markerPlace(container: HTMLElement) {
  const transform =
    container
      .querySelector(".reading-course-marker")
      ?.getAttribute("transform") ?? "";
  const match = /translate\(([-\d.]+) ([-\d.]+)\) rotate\(([-\d.]+)\)/.exec(
    transform,
  );
  if (!match) {
    throw new Error(`no marker transform: "${transform}"`);
  }
  return { x: Number(match[1]), y: Number(match[2]), rotate: Number(match[3]) };
}

function marks(container: HTMLElement) {
  return Array.from(
    container.querySelectorAll<SVGGElement>(".reading-course-mark"),
  ).map((mark) => {
    const match = /translate\(([-\d.]+) ([-\d.]+)\)/.exec(
      mark.getAttribute("transform") ?? "",
    );
    return {
      /** Where the ring is drawn on the course (0 to 1): lit from there. */
      drawn: Number(mark.style.getPropertyValue("--at")),
      x: Number(match?.[1]),
      y: Number(match?.[2]),
    };
  });
}

const courseOf = (container: HTMLElement) =>
  Number(device(container).style.getPropertyValue("--course"));

/** How many sections the device counts as reached (rings filled). */
const reachedOf = (container: HTMLElement) =>
  device(container).style.getPropertyValue("--reached");

describe("ReadingProgressBar", () => {
  beforeEach(() => {
    localStorage.clear();
    Object.defineProperty(window, "innerHeight", {
      configurable: true,
      writable: true,
      value: 1000,
    });
    Object.defineProperty(window, "scrollY", {
      configurable: true,
      writable: true,
      value: 0,
    });
    frames = installFrames();
  });

  afterEach(() => {
    frames.restore();
  });

  describe("the ruled line of Light and Dark", () => {
    it("draws the line in the rail with a named progress and a readout", () => {
      const { container } = renderProgress("light");
      const progress = device(container);

      expect(progress).toHaveClass("reading-course", "reading-course-line");
      expect(progress).toHaveAttribute("aria-label", "Reading progress");
      expect(progress).toHaveAttribute("aria-valuemin", "0");
      expect(progress).toHaveAttribute("aria-valuemax", "100");
      expect(progress).toHaveAttribute("aria-valuenow", "0");
      expect(progress).toHaveAttribute("aria-valuetext", "0%, 8\u00a0min left");
      expect(progress).toHaveAttribute("data-started", "false");
      expect(progress).toHaveAttribute("data-finished", "false");

      const drawing = progress.querySelector("svg.reading-course-drawing");
      expect(drawing).toHaveAttribute("aria-hidden", "true");
      expect(drawing).toHaveAttribute("focusable", "false");
      expect(drawing).toHaveAttribute("viewBox", "0 0 220 24");
      expect(progress.querySelector(".reading-course-axis")).toBeTruthy();
      expect(progress.querySelector(".reading-course-lit-line")).toBeTruthy();
      // The reader's place is the ring and dot of the site's ornament.
      expect(progress.querySelector(".reading-course-dot")).toBeTruthy();
      expect(progress.querySelector(".reading-course-dot-core")).toBeTruthy();
      expect(markerPlace(container)).toEqual({
        x: LINE_START,
        y: LINE_Y,
        rotate: 0,
      });

      expect(
        progress.querySelector(".reading-course-percent")?.textContent,
      ).toBe("0%");
      expect(progress.querySelector(".reading-course-left")?.textContent).toBe(
        "8\u00a0min left",
      );
    });

    it("draws the same line in the dark theme", () => {
      const { container } = renderProgress("dark");

      expect(device(container)).toHaveClass("reading-course-line");
      expect(container.querySelector(".reading-course-trail")).toBeNull();
      expect(container.querySelector(".reading-course-space")).toBeNull();
    });

    it("moves the marker and lights the line as the reading goes", () => {
      const { container } = renderProgress("light");
      const progress = device(container);

      scrollTo(1200);
      expect(progress).toHaveAttribute("aria-valuenow", "50");
      expect(progress).toHaveAttribute("data-started", "true");
      expect(progress.style.getPropertyValue("--read")).toBe("0.5000");
      expect(progress.style.getPropertyValue("--course")).toBe("0.50000");
      expect(markerPlace(container).x).toBeCloseTo(
        LINE_START + (LINE_END - LINE_START) / 2,
        2,
      );
      expect(progress).toHaveAttribute(
        "aria-valuetext",
        "50%, 4\u00a0min left",
      );

      scrollTo(1650);
      expect(progress).toHaveAttribute("aria-valuenow", "75");
      expect(progress.querySelector(".reading-course-left")?.textContent).toBe(
        "2\u00a0min left",
      );

      scrollTo(2100);
      expect(progress).toHaveAttribute("aria-valuenow", "100");
      expect(progress).toHaveAttribute("data-finished", "true");
      expect(markerPlace(container).x).toBe(LINE_END);
      expect(progress.querySelector(".reading-course-left")?.textContent).toBe(
        "Finished",
      );
      expect(progress).toHaveAttribute("aria-valuetext", "100%, Finished");
    });

    it("holds the start above the article and the end below it", () => {
      const { container } = renderProgress("light");
      const progress = device(container);

      scrollTo(200);
      expect(progress).toHaveAttribute("aria-valuenow", "0");
      expect(progress).toHaveAttribute("data-started", "false");
      expect(markerPlace(container).x).toBe(LINE_START);

      scrollTo(4000);
      expect(progress).toHaveAttribute("aria-valuenow", "100");
      expect(progress.style.getPropertyValue("--course")).toBe("1.00000");
      expect(markerPlace(container).x).toBe(LINE_END);
    });

    it("floors the percentage, so 100% means the end, and rounds the minutes up", () => {
      const { container } = renderProgress("light", { readingMinutes: 1 });
      const progress = device(container);

      expect(progress.querySelector(".reading-course-left")?.textContent).toBe(
        "1\u00a0min left",
      );

      // One pixel short of the end: 99.94%, still a minute to read.
      scrollTo(2099);
      expect(progress).toHaveAttribute("aria-valuenow", "99");
      expect(progress).toHaveAttribute("data-finished", "false");
      expect(progress.querySelector(".reading-course-left")?.textContent).toBe(
        "1\u00a0min left",
      );
    });

    it("leaves the minutes out when the post has no reading time", () => {
      const { container } = renderProgress("light", { readingMinutes: 0 });
      const progress = device(container);

      expect(progress).not.toHaveAttribute("aria-valuetext");
      expect(progress.querySelector(".reading-course-left")).toBeNull();
      expect(
        progress.querySelector(".reading-course-percent")?.textContent,
      ).toBe("0%");
    });

    it("reads in French on a French address", () => {
      const { container } = renderProgress("light", {}, (children) => (
        <MemoryRouter initialEntries={["/fr/posts/test"]}>
          <Routes>
            <Route path="/:locale/*" element={children} />
          </Routes>
        </MemoryRouter>
      ));
      const progress = device(container);

      expect(progress).toHaveAttribute(
        "aria-label",
        "Progression de la lecture",
      );
      scrollTo(1200);
      // A no-break space before the sign, as French sets it (the width of
      // the space depends on the ICU data).
      expect(
        progress.querySelector(".reading-course-percent")?.textContent,
      ).toMatch(/^50[\u00a0\u202f]%$/);
      expect(progress.querySelector(".reading-course-left")?.textContent).toBe(
        "4\u00a0min restantes",
      );

      scrollTo(2100);
      expect(progress.querySelector(".reading-course-left")?.textContent).toBe(
        "Lecture terminée",
      );
    });
  });

  describe("the marks of the sections", () => {
    // Headings reached at 25%, 50% and 75% of the reading.
    const sections: Section[] = [
      { text: "Beginning", top: headingReachedAt(750) },
      { text: "Middle", top: headingReachedAt(1200) },
      { text: "Later", top: headingReachedAt(1650) },
    ];

    it("puts one ring per section where its heading reaches the reading line", () => {
      const { container } = renderProgress("light", {
        sections: [...sections, { text: "  ", top: headingReachedAt(1800) }],
      });

      // The empty heading and the heading of the end of the article are not
      // sections.
      const placed = marks(container);
      expect(placed.map((mark) => mark.drawn)).toEqual([0.25, 0.5, 0.75]);
      placed.forEach((mark) => {
        expect(mark.x).toBeCloseTo(
          LINE_START + mark.drawn * (LINE_END - LINE_START),
          2,
        );
        expect(mark.y).toBe(LINE_Y);
      });
      expect(container.querySelectorAll(".reading-course-ring")).toHaveLength(
        3,
      );
      expect(
        container.querySelectorAll(".reading-course-ring-lit"),
      ).toHaveLength(3);
      // Each ring knows its rank among the sections.
      expect(
        Array.from(
          container.querySelectorAll<SVGGElement>(".reading-course-mark"),
        ).map((mark) => mark.style.getPropertyValue("--index")),
      ).toEqual(["0", "1", "2"]);
    });

    it("reaches a section's ring when its heading reaches the line, as the contents do", () => {
      const { container } = renderProgress("light", { sections });
      const middle = marks(container)[1];
      expect(middle?.drawn).toBe(0.5);
      expect(reachedOf(container)).toBe("0");

      // The stylesheet fills the rings whose rank is under --reached; the
      // marker arrives on a ring at the same scroll position.
      scrollTo(1199);
      expect(reachedOf(container)).toBe("1");
      expect(courseOf(container)).toBeLessThan(0.5);
      scrollTo(1200);
      expect(reachedOf(container)).toBe("2");
      expect(courseOf(container)).toBe(0.5);
      expect(markerPlace(container).x).toBeCloseTo(middle?.x ?? Number.NaN, 2);
    });

    it("puts the ring of a section reached only after the text at the destination", () => {
      const { container } = renderProgress("light", {
        sections: [
          { text: "Body", top: headingReachedAt(1200) },
          // Its heading would reach the line at 2600, past the end at 2100.
          { text: "Short last section", top: headingReachedAt(2600) },
        ],
      });
      const [, last] = marks(container);

      expect(last?.drawn).toBe(1);
      expect(last?.x).toBe(LINE_END);
      scrollTo(2099);
      expect(reachedOf(container)).toBe("1");
      expect(courseOf(container)).toBeLessThan(1);
      scrollTo(2100);
      expect(reachedOf(container)).toBe("2");
      expect(courseOf(container)).toBe(1);
    });

    it("spreads the rings of short sections and still reaches each on time", () => {
      const geometry = getCourseGeometry("line");
      const { container } = renderProgress("light", {
        sections: [
          { text: "One", top: headingReachedAt(1200) },
          { text: "Two", top: headingReachedAt(1203) },
          { text: "Three", top: headingReachedAt(1206) },
        ],
      });
      const placed = marks(container);
      const gap = geometry.markGap / geometry.length;

      expect(placed).toHaveLength(3);
      for (let index = 1; index < placed.length; index += 1) {
        expect(
          (placed[index]?.drawn ?? 0) - (placed[index - 1]?.drawn ?? 0),
        ).toBeGreaterThanOrEqual(gap - 1e-5);
      }
      // The marker stands on each ring the moment its section is reached,
      // and the ring fills then, not a pixel before.
      [1200, 1203, 1206].forEach((scrollY, index) => {
        scrollTo(scrollY - 1);
        expect(reachedOf(container)).toBe(String(index));
        scrollTo(scrollY);
        expect(reachedOf(container)).toBe(String(index + 1));
        expect(courseOf(container)).toBeCloseTo(
          placed[index]?.drawn ?? Number.NaN,
          4,
        );
      });
      scrollTo(1650);
      expect(courseOf(container)).toBeGreaterThan(placed[2]?.drawn ?? 1);
      expect(courseOf(container)).toBeLessThan(1);
    });

    it("measures the sections again when the window changes size", () => {
      const moving: Section[] = [
        { text: "Moving", top: headingReachedAt(750) },
        { text: "Still", top: headingReachedAt(1650) },
      ];
      const { container } = renderProgress("light", { sections: moving });
      expect(marks(container)[0]?.drawn).toBe(0.25);

      // The text reflows: the heading is now reached at half the reading.
      const heading = container.querySelector('h2[data-index="0"]');
      if (heading) {
        mountRect(heading, () => headingReachedAt(1200), 40);
      }
      act(() => {
        window.dispatchEvent(new Event("resize"));
      });
      frames.flush();
      expect(marks(container)[0]?.drawn).toBe(0.5);
    });
  });

  describe("the climb of the Trail theme", () => {
    it("draws the course's elevation profile, the flag at the pass and the home scene's runner", () => {
      const { container } = renderProgress("mountain");
      const progress = device(container);
      const geometry = getCourseGeometry("trail");

      expect(progress).toHaveClass("reading-course", "reading-course-trail");
      expect(progress.querySelector("svg")).toHaveAttribute(
        "viewBox",
        "0 0 220 116",
      );
      expect(progress.querySelector("svg")).toHaveAttribute(
        "aria-hidden",
        "true",
      );

      // The plan, the land under it and the lit course are the same course,
      // so they cannot part.
      expect(
        progress.querySelector(".reading-course-plan")?.getAttribute("d"),
      ).toBe(geometry.d);
      expect(
        progress.querySelector(".reading-trail-land")?.getAttribute("d"),
      ).toBe(`${geometry.d}V${TRAIL_FRAME.base}H${TRAIL_FRAME.left}Z`);
      const pieces = progress.querySelectorAll(".reading-course-lit-piece");
      expect(pieces).toHaveLength(geometry.litSegments.length);
      expect(pieces[0]?.getAttribute("d")).toBe(geometry.litSegments[0]);

      // The course runs from km 0 at the foot to the pass at its top.
      expect(sampleReadingCourse(geometry, 0)).toMatchObject({
        x: TRAIL_FRAME.left,
        y: TRAIL_FRAME.low,
      });
      expect(sampleReadingCourse(geometry, 1)).toMatchObject({
        x: TRAIL_FRAME.right,
        y: TRAIL_FRAME.high,
      });
      expect(progress.querySelector(".reading-trail-flag")).toBeTruthy();
      expect(progress.querySelector(".reading-trail-pole")).toBeTruthy();

      const runner = progress.querySelector(".reading-course-marker");
      expect(runner).toHaveAttribute("data-stride", "a");
      expect(runner?.querySelector(".mountain-runner-figure")).toBeTruthy();
      expect(runner?.querySelectorAll(".mountain-runner-pose")).toHaveLength(2);
    });

    it("names the climb and reaches the pass at the end", () => {
      const { container } = renderProgress("mountain");
      const progress = device(container);

      expect(progress).toHaveAttribute("aria-label", "Reading progress");
      expect(progress).toHaveAttribute("aria-valuenow", "0");
      expect(progress).toHaveAttribute("data-finished", "false");
      expect(progress.querySelector(".reading-course-left")?.textContent).toBe(
        "8\u00a0min to the pass",
      );

      scrollTo(2100);
      expect(progress).toHaveAttribute("aria-valuenow", "100");
      expect(progress).toHaveAttribute("data-finished", "true");
      expect(progress.querySelector(".reading-course-left")?.textContent).toBe(
        "At the pass",
      );
      expect(progress).toHaveAttribute("aria-valuetext", "100%, At the pass");
      expect(markerPlace(container)).toMatchObject({
        x: TRAIL_FRAME.right,
        y: TRAIL_FRAME.high,
      });
    });

    it("runs the runner up the course, changing stride as it goes", () => {
      const { container } = renderProgress("mountain");
      const start = markerPlace(container);

      scrollTo(1200);
      const middle = markerPlace(container);
      expect(middle.x).toBeGreaterThan(start.x);
      // Up the slope: the drawing's y grows downwards.
      expect(middle.y).toBeLessThan(start.y);

      const strides = new Set<string | null>();
      for (let scrollY = 1200; scrollY <= 1290; scrollY += 6) {
        scrollTo(scrollY);
        strides.add(
          container
            .querySelector(".reading-course-marker")
            ?.getAttribute("data-stride") ?? null,
        );
      }
      expect(strides).toEqual(new Set(["a", "b"]));
    });

    it("keeps the runner at the foot above the article", () => {
      const { container } = renderProgress("mountain");
      const start = markerPlace(container);

      scrollTo(200);
      expect(markerPlace(container)).toEqual(start);
      expect(start.x).toBeCloseTo(TRAIL_FRAME.left, 1);
      expect(container.querySelector(".reading-course-marker")).toHaveAttribute(
        "data-stride",
        "a",
      );
    });
  });

  describe("the flight of the Space theme", () => {
    it("flies the home scene's ship from the pad to the moon", () => {
      const { container } = renderProgress("rocket");
      const progress = device(container);
      const geometry = getCourseGeometry("space");

      expect(progress).toHaveClass("reading-course", "reading-course-space");
      expect(progress).toHaveAttribute("aria-valuenow", "0");
      expect(progress).toHaveAttribute("data-flight-phase", "ignition");
      expect(progress).toHaveAttribute("data-orbiting", "false");
      expect(
        progress.querySelector(".reading-course-plan")?.getAttribute("d"),
      ).toBe(geometry.d);
      expect(progress.querySelector(".reading-space-moon")).toBeTruthy();
      expect(progress.querySelector(".reading-space-pad")).toBeTruthy();

      // The ship is the home scene's (SpaceShipShape), plume included.
      const ship = progress.querySelector(
        ".reading-course-marker .reading-space-ship",
      );
      expect(ship?.querySelector(".ship-hull")).toBeTruthy();
      expect(ship?.querySelector(".ship-plume")).toBeTruthy();
      expect(progress.querySelector(".reading-course-left")?.textContent).toBe(
        "8\u00a0min to the moon",
      );
    });

    it("keeps the travel linear while the boost follows its own envelope", () => {
      const { container } = renderProgress("rocket");
      const progress = device(container);

      scrollTo(1200);
      expect(progress).toHaveAttribute("aria-valuenow", "50");
      expect(progress.style.getPropertyValue("--course")).toBe("0.50000");
      expect(progress).toHaveAttribute("data-flight-phase", "boost");
      expect(
        Number(progress.style.getPropertyValue("--boost")),
      ).toBeGreaterThan(0.64);
      const half = markerPlace(container);
      const expected = sampleReadingCourse(getCourseGeometry("space"), 0.5);
      expect(half.x).toBeCloseTo(expected.x, 2);
      expect(half.y).toBeCloseTo(expected.y, 2);

      scrollTo(1650);
      expect(progress.style.getPropertyValue("--course")).toBe("0.75000");
      expect(progress).toHaveAttribute("data-flight-phase", "approach");
    });

    it("keeps the ship linear with reading where the rings of short sections are spread", () => {
      const geometry = getCourseGeometry("space");
      // Three sections reached 3px apart, early in the reading, and two
      // reached just before the end: their rings cannot stand where they are
      // reached, so they are pushed apart (forwards, and back from the moon).
      const reachedAt = [700, 703, 706, 2090, 2094];
      const { container } = renderProgress("rocket", {
        sections: reachedAt.map((scrollY, index) => ({
          text: `Section ${index + 1}`,
          top: headingReachedAt(scrollY),
        })),
      });
      const progress = device(container);
      const placed = marks(container);
      const readAt = (scrollY: number) => (scrollY - 300) / 1800;

      expect(placed).toHaveLength(reachedAt.length);
      // The spread moved rings away from where they are reached, in both
      // directions: a linear ship is a real constraint here.
      expect(placed[2]?.drawn ?? 0).toBeGreaterThan(readAt(706) + 0.01);
      expect(placed[3]?.drawn ?? 1).toBeLessThan(readAt(2090) - 0.01);
      expect(placed[4]?.drawn ?? 1).toBeLessThanOrEqual(
        1 - geometry.markGap / geometry.length + 1e-5,
      );

      // At every scroll position, the ship stands where the reading is.
      for (let scrollY = 0; scrollY <= 2200; scrollY += 37) {
        scrollTo(scrollY);
        const read = Math.min(Math.max(readAt(scrollY), 0), 1);
        expect(Number(progress.style.getPropertyValue("--course"))).toBeCloseTo(
          read,
          4,
        );
        const ship = markerPlace(container);
        const expected = sampleReadingCourse(geometry, read);
        expect(ship.x).toBeCloseTo(expected.x, 2);
        expect(ship.y).toBeCloseTo(expected.y, 2);
      }

      // Each ring still fills when its section is reached, not a pixel
      // before, wherever the ship stands then.
      reachedAt.forEach((scrollY, index) => {
        scrollTo(scrollY - 1);
        expect(reachedOf(container)).toBe(String(index));
        scrollTo(scrollY);
        expect(reachedOf(container)).toBe(String(index + 1));
        expect(Number(progress.style.getPropertyValue("--course"))).toBeCloseTo(
          readAt(scrollY),
          4,
        );
      });
    });

    it("enters orbit only at the end and leaves it when scrolling back", () => {
      const { container } = renderProgress("rocket");
      const progress = device(container);

      scrollTo(2098);
      expect(progress).toHaveAttribute("data-flight-phase", "approach");
      expect(progress).toHaveAttribute("data-orbiting", "false");

      scrollTo(2100);
      expect(progress).toHaveAttribute("data-flight-phase", "orbit");
      expect(progress).toHaveAttribute("data-orbiting", "true");
      expect(progress.style.getPropertyValue("--boost")).toBe("0.000");
      expect(progress.querySelector(".reading-course-left")?.textContent).toBe(
        "In orbit",
      );

      scrollTo(1650);
      expect(progress).toHaveAttribute("data-orbiting", "false");
      expect(progress).toHaveAttribute("data-flight-phase", "approach");
    });

    it("shows where the reader is from the first frame, mid-article", () => {
      window.scrollY = 1200;
      const { container } = renderProgress("rocket");
      const progress = device(container);

      // No frame has run: the device was drawn before the first paint.
      expect(frames.request).not.toHaveBeenCalled();
      expect(progress).toHaveAttribute("aria-valuenow", "50");
      expect(progress).toHaveAttribute("data-started", "true");
      expect(progress.style.getPropertyValue("--course")).toBe("0.50000");
    });

    it("removes the Space drawing when the theme changes", () => {
      localStorage.setItem("themeMode", "rocket");
      const { container, getByRole } = render(
        <ThemeProvider>
          <ProgressThemeSwitchHarness />
        </ThemeProvider>,
      );

      expect(container.querySelector(".ship-hull")).toBeTruthy();
      fireEvent.click(getByRole("button", { name: "Mountain" }));

      expect(container.querySelector(".reading-course-space")).toBeNull();
      expect(container.querySelector(".ship-hull")).toBeNull();
      expect(container.querySelector(".reading-course-trail")).toBeTruthy();
      expect(container.querySelector(".mountain-runner-figure")).toBeTruthy();
    });
  });

  it("draws once per frame and cancels a pending frame when unmounted", () => {
    const { unmount } = renderProgress("rocket");

    window.scrollY = 1200;
    act(() => {
      window.dispatchEvent(new Event("scroll"));
      window.dispatchEvent(new Event("scroll"));
    });
    expect(frames.request).toHaveBeenCalledTimes(1);
    const [pending] = frames.pending();
    expect(pending).toBeDefined();

    unmount();
    expect(frames.cancel).toHaveBeenCalledWith(pending);
  });

  describe("under reduced motion", () => {
    it("holds a steady plume and lets go of the query when unmounted", () => {
      const viewport = installViewport({ reduced: true });

      try {
        const { container, unmount } = renderProgress("rocket");
        const progress = device(container);

        expect(progress).toHaveAttribute("data-reduced-motion", "true");
        scrollTo(400);
        expect(progress.style.getPropertyValue("--boost")).toBe("0.600");
        scrollTo(1200);
        expect(progress.style.getPropertyValue("--boost")).toBe("0.600");
        // The place still follows the reading: it is the state, not a motion.
        expect(progress.style.getPropertyValue("--course")).toBe("0.50000");

        scrollTo(2100);
        expect(progress).toHaveAttribute("data-orbiting", "true");
        expect(progress.style.getPropertyValue("--boost")).toBe("0.000");

        unmount();
        expect(viewport.removeEventListener).toHaveBeenCalledWith(
          REDUCED_MOTION_QUERY,
          "change",
          expect.any(Function),
        );
      } finally {
        viewport.restore();
      }
    });

    it("holds the runner's stride", () => {
      const viewport = installViewport({ reduced: true });

      try {
        const { container } = renderProgress("mountain");
        const strides = new Set<string | null>();
        for (let scrollY = 1200; scrollY <= 1290; scrollY += 6) {
          scrollTo(scrollY);
          strides.add(
            container
              .querySelector(".reading-course-marker")
              ?.getAttribute("data-stride") ?? null,
          );
        }
        expect(strides).toEqual(new Set(["a"]));
        expect(markerPlace(container).x).toBeGreaterThan(TRAIL_FRAME.left);
      } finally {
        viewport.restore();
      }
    });
  });

  describe("where the rail folds", () => {
    it("becomes a line under the header, in every theme", () => {
      const viewport = installViewport({ folded: true });

      try {
        const { container } = renderProgress("light");
        const progress = device(container);

        expect(progress).toHaveClass("reading-line");
        expect(progress).toHaveAttribute("aria-label", "Reading progress");
        expect(progress.querySelector(".reading-line-fill")).toBeTruthy();
        expect(progress.querySelector("svg")).toBeNull();

        scrollTo(1200);
        expect(progress).toHaveAttribute("aria-valuenow", "50");
        expect(progress.style.getPropertyValue("--read")).toBe("0.5000");
        expect(progress).toHaveAttribute(
          "aria-valuetext",
          "50%, 4\u00a0min left",
        );
      } finally {
        viewport.restore();
      }
    });
  });

  describe("on a phone", () => {
    it.each(["mountain", "rocket"] as const)(
      "draws no %s artwork: the line under the header stands for it",
      (theme) => {
        const viewport = installViewport({ folded: true, compact: true });

        try {
          const { container } = renderProgress(theme);

          expect(device(container)).toHaveClass("reading-line");
          expect(container.querySelector(".reading-course")).toBeNull();
          scrollTo(1200);
          expect(container.querySelector(".mountain-runner-figure")).toBeNull();
          expect(container.querySelector(".ship-hull")).toBeNull();
          expect(device(container)).toHaveAttribute("aria-valuenow", "50");
        } finally {
          viewport.restore();
        }
      },
    );

    it.each(["mountain", "rocket"] as const)(
      "keeps the ruled line in the rail for %s in a window too low for a drawing",
      (theme) => {
        const viewport = installViewport({ compact: true });

        try {
          const { container } = renderProgress(theme);

          expect(device(container)).toHaveClass("reading-course-line");
          expect(container.querySelector(".mountain-runner-figure")).toBeNull();
          expect(container.querySelector(".ship-hull")).toBeNull();
        } finally {
          viewport.restore();
        }
      },
    );

    it("keeps the line of the light theme", () => {
      const viewport = installViewport({ folded: true, compact: true });

      try {
        const { container } = renderProgress("light");
        expect(device(container)).toHaveClass("reading-line");
      } finally {
        viewport.restore();
      }
    });

    it("brings the drawing back at the current place when the window widens", () => {
      const viewport = installViewport({ folded: true, compact: true });

      try {
        const { container } = renderProgress("rocket");
        expect(container.querySelector(".reading-course-space")).toBeNull();

        scrollTo(1200);
        viewport.set({ folded: false, compact: false });

        const progress = device(container);
        expect(progress).toHaveClass("reading-course-space");
        expect(progress).toHaveAttribute("aria-valuenow", "50");
        expect(progress.style.getPropertyValue("--course")).toBe("0.50000");

        viewport.set({ folded: true, compact: true });
        expect(container.querySelector(".reading-course-space")).toBeNull();
        expect(device(container)).toHaveClass("reading-line");
        expect(device(container)).toHaveAttribute("aria-valuenow", "50");
      } finally {
        viewport.restore();
      }
    });
  });
});
