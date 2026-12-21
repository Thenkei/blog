import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi, type MockInstance } from "vitest";
import { useRef } from "react";
import "../../src/i18n/config";
import {
  ThemeProvider,
  type ThemeMode,
  useTheme,
} from "../../src/app/providers/ThemeProvider";
import {
  COMPACT_READING_QUERY,
  FOLDED_ROUTE_QUERY,
  ReadingLine,
  ReadingRoute,
  loadReadingDevice,
} from "../../src/features/reading/ReadingProgressBar";
import { useReadingProgress } from "../../src/features/reading/useReadingProgress";
import {
  STOP_HALO,
  TRAIL_DEVICE,
  spaceShipAt,
  spaceStops,
  trailRunnerAt,
  trailStops,
} from "../../src/features/reading/readingDeviceGeometry";
import { formatReadout } from "../../src/shared/components/parallax/trailJourney";
import { formatShipReadout } from "../../src/shared/components/parallax/spaceJourney";

// The page: a window 1000px tall under a 64px header, so the reading line
// sits at 96px. The article's text runs from 500 to 2900 in the document,
// with four sections. Progress runs from 404 (the text's top on the line) to
// 2804 (its last line on the line): 2400px of scroll.
const HEADER = 64;
const TEXT_TOP = 500;
const TEXT_HEIGHT = 2400;
const HEADING_TOPS = [740, 1220, 1940, 2660];
const START = TEXT_TOP - HEADER - 32;
const RANGE = TEXT_HEIGHT;
/** Scroll position at a progress (0 to 1). */
const at = (progress: number) => START + progress * RANGE;
/** The sections' marks: where their headings reach the reading line. */
const MARKS = HEADING_TOPS.map((top) => (top - HEADER - 32 - START) / RANGE);

function mockDocumentRect(element: HTMLElement, top: number, height: number) {
  Object.defineProperty(element, "getBoundingClientRect", {
    configurable: true,
    value: () => {
      const y = top - window.scrollY;
      return {
        top: y,
        bottom: y + height,
        left: 0,
        right: 648,
        width: 648,
        height,
        x: 0,
        y,
        toJSON: () => ({}),
      };
    },
  });
}

function ArticleHarness({ withText = true }: { withText?: boolean }) {
  const articleRef = useRef<HTMLElement | null>(null);
  const source = useReadingProgress(articleRef, "post:test");

  return (
    <>
      <ReadingLine source={source} />
      <article ref={articleRef} className="post-article">
        <div className="post-aside">
          <div className="post-route">
            <ReadingRoute source={source} />
          </div>
        </div>
        {withText ? (
          <div
            className="post-document"
            ref={(element) => {
              if (element) mockDocumentRect(element, TEXT_TOP, TEXT_HEIGHT);
            }}
          >
            {HEADING_TOPS.map((top, index) => (
              <h2
                key={top}
                ref={(element) => {
                  if (element) mockDocumentRect(element, top, 40);
                }}
              >
                Section {index + 1}
              </h2>
            ))}
          </div>
        ) : (
          <div className="post-document-fallback" aria-busy="true" />
        )}
      </article>
    </>
  );
}

function renderProgress(theme: ThemeMode, props: { withText?: boolean } = {}) {
  localStorage.setItem("themeMode", theme);
  return render(
    <ThemeProvider>
      <ArticleHarness {...props} />
    </ThemeProvider>,
  );
}

function ThemeSwitchHarness() {
  const { setThemeMode } = useTheme();
  return (
    <>
      <button type="button" onClick={() => setThemeMode("mountain")}>
        Mountain
      </button>
      <ArticleHarness />
    </>
  );
}

/** Scrolls the window and runs the frame the scroll asks for. */
function scrollTo(y: number) {
  window.scrollY = y;
  act(() => {
    window.dispatchEvent(new Event("scroll"));
  });
}

function translateOf(element: Element | null): { x: number; y: number } {
  const match = /translate\(([-\d.]+)px, ([-\d.]+)px\)/.exec(
    (element as HTMLElement | SVGElement | null)?.style.transform ?? "",
  );
  return { x: Number(match?.[1]), y: Number(match?.[2]) };
}

function stopStates(container: HTMLElement) {
  return Array.from(container.querySelectorAll(".device-stop")).map((stop) => ({
    number: stop.textContent,
    reached: stop.hasAttribute("data-reached"),
    current: stop.hasAttribute("data-current"),
  }));
}

describe("reading progress", () => {
  let frames: FrameRequestCallback[] = [];
  let requestFrame: MockInstance<typeof window.requestAnimationFrame>;
  let cancelFrame: MockInstance<typeof window.cancelAnimationFrame>;

  // The devices' modules load on demand (reading-device-loading.test.tsx):
  // here they are already there, as for a reader who has read one article.
  beforeAll(async () => {
    await Promise.all([loadReadingDevice("trail"), loadReadingDevice("space")]);
  });

  beforeEach(() => {
    localStorage.clear();
    // Each case opens a page: no theme on <html> yet, so the provider's
    // first theme is not a switch from the previous case's (whose frames
    // would count here).
    document.documentElement.removeAttribute("data-theme");
    frames = [];
    document.documentElement.style.setProperty("--global-header-height", `${HEADER}px`);
    Object.defineProperty(window, "innerHeight", { configurable: true, writable: true, value: 1000 });
    Object.defineProperty(window, "scrollY", { configurable: true, writable: true, value: 0 });
    Object.defineProperty(document.documentElement, "scrollHeight", {
      configurable: true,
      value: 5200,
    });
    // Frames run when the test says so: one callback per frame.
    requestFrame = vi.spyOn(window, "requestAnimationFrame").mockImplementation((callback) => {
      frames.push(callback);
      return frames.length;
    });
    cancelFrame = vi.spyOn(window, "cancelAnimationFrame").mockImplementation(() => undefined);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    document.documentElement.style.removeProperty("--global-header-height");
  });

  /** Runs the pending frame, as the browser would before painting. */
  function runFrame() {
    const pending = frames;
    frames = [];
    act(() => pending.forEach((callback) => callback(performance.now())));
  }

  function scrollAndPaint(y: number) {
    scrollTo(y);
    runFrame();
  }

  describe.each(["light", "dark"] as const)("%s", (theme) => {
    it("shows the percentage in the route card and draws the line under the header", () => {
      const { container } = renderProgress(theme);

      const progress = screen.getByRole("progressbar", { name: "Reading" });
      expect(progress).toHaveClass("reading-head");
      expect(progress).toHaveAttribute("aria-valuemin", "0");
      expect(progress).toHaveAttribute("aria-valuemax", "100");
      expect(progress).toHaveAttribute("aria-valuenow", "0");
      expect(progress).toHaveTextContent("Reading0%");
      // One progress bar: the line is a picture of it.
      expect(screen.getAllByRole("progressbar")).toHaveLength(1);
      const line = container.querySelector(".reading-line");
      expect(line).toHaveAttribute("aria-hidden", "true");
      expect(line?.querySelector<HTMLElement>(".reading-line-bar")?.style.transform).toBe(
        "scaleX(0.0000)",
      );
      expect(container.querySelector(".reading-device")).toBeNull();
    });
  });

  it.each([
    [START - 300, 0],
    [at(0), 0],
    [at(0.25), 25],
    [at(0.5), 50],
    [at(0.75), 75],
    [at(1), 100],
    [at(1) + 900, 100],
  ])("maps scroll position %d to %d percent and moves the line with it", (y, percent) => {
    const { container } = renderProgress("light");
    scrollAndPaint(y);

    expect(screen.getByRole("progressbar", { name: "Reading" })).toHaveAttribute(
      "aria-valuenow",
      String(percent),
    );
    expect(screen.getByRole("progressbar")).toHaveTextContent(`${percent}%`);
    expect(container.querySelector<HTMLElement>(".reading-line-bar")?.style.transform).toBe(
      `scaleX(${(percent / 100).toFixed(4)})`,
    );
  });

  it("measures the text only and shows nothing while it loads", () => {
    const { container } = renderProgress("rocket", { withText: false });

    expect(screen.queryByRole("progressbar")).toBeNull();
    expect(container.querySelector(".reading-route")).toBeNull();
    expect(container.querySelector(".reading-device")).toBeNull();
  });

  describe("Trail", () => {
    it("draws the route's profile with a stop per section, the runner and its readout", () => {
      const { container } = renderProgress("mountain");
      const device = container.querySelector(".reading-device-trail");

      expect(device).toBeInTheDocument();
      expect(device?.querySelector("svg")).toHaveAttribute("aria-hidden", "true");
      expect(device?.querySelector(".device-profile")?.getAttribute("d")).toMatch(/^M9\.0 /);
      expect(device?.querySelector(".device-walked")?.getAttribute("d")).toBe(
        device?.querySelector(".device-profile")?.getAttribute("d"),
      );
      expect(device?.querySelector(".device-flag")).toBeInTheDocument();
      expect(device?.querySelector(".device-runner")).toBeInTheDocument();
      expect(stopStates(container).map((stop) => stop.number)).toEqual(["1", "2", "3", "4"]);
      expect(device?.querySelector(".reading-device-readout")?.textContent).toBe(
        "05:40 · km\u00a00.0 · 1391\u00a0m",
      );
      expect(device?.querySelector(".reading-device-readout")).toHaveAttribute(
        "aria-hidden",
        "true",
      );
      // The device replaces the line; the card's head is the progress bar.
      expect(container.querySelector(".reading-line")).toBeNull();
      expect(screen.getByRole("progressbar", { name: "Reading" })).toHaveAttribute(
        "aria-valuenow",
        "0",
      );
    });

    it("places each stop where its section's heading sits in the text", () => {
      const { container } = renderProgress("mountain");
      const expected = trailStops(MARKS);
      const drawn = Array.from(container.querySelectorAll(".device-stop")).map((stop) =>
        stop.getAttribute("transform"),
      );

      expect(MARKS).toEqual([0.1, 0.3, 0.6, 0.9]);
      expect(drawn).toEqual(
        expected.map((stop) => `translate(${stop.x.toFixed(2)} ${stop.y.toFixed(2)})`),
      );
      // Far enough apart, the stops stand exactly at their sections.
      expected.forEach((stop, index) => {
        expect(stop.x).toBeCloseTo(trailRunnerAt(MARKS[index] ?? 0).x, 5);
      });
    });

    it("reaches each section at the scroll position of its heading, and circles the current one", () => {
      const { container } = renderProgress("mountain");

      scrollAndPaint(HEADING_TOPS[1]! - HEADER - 32 - 2);
      expect(stopStates(container)).toEqual([
        { number: "1", reached: true, current: true },
        { number: "2", reached: false, current: false },
        { number: "3", reached: false, current: false },
        { number: "4", reached: false, current: false },
      ]);

      scrollAndPaint(HEADING_TOPS[1]! - HEADER - 32);
      expect(stopStates(container)).toEqual([
        { number: "1", reached: true, current: false },
        { number: "2", reached: true, current: true },
        { number: "3", reached: false, current: false },
        { number: "4", reached: false, current: false },
      ]);
      expect(container.querySelector(".device-stop[data-current] .device-stop-halo")).toBeTruthy();
      expect(container.querySelectorAll(".device-stop-halo")).toHaveLength(1);

      // The runner stands right over the stop of the section it reached,
      // on the profile, clear of the stop's ink circle on the ground line.
      const runner = translateOf(container.querySelector(".device-runner"));
      const stop = trailStops(MARKS)[1]!;
      expect(runner.x).toBeCloseTo(stop.x, 1);
      expect(stop.y).toBe(TRAIL_DEVICE.ground);
      expect(runner.y).toBeLessThan(stop.y - STOP_HALO);
    });

    it("climbs linearly with reading and arrives at the pass at the end", () => {
      const { container } = renderProgress("mountain");
      const device = container.querySelector(".reading-device-trail");
      expect(device).toHaveAttribute("data-stage", "start");

      scrollAndPaint(at(0.5));
      const half = trailRunnerAt(0.5);
      expect(translateOf(container.querySelector(".device-runner"))).toEqual({
        x: Number(half.x.toFixed(2)),
        y: Number(half.y.toFixed(2)),
      });
      expect(device).toHaveAttribute("data-stage", "under-way");
      expect(device?.querySelector(".reading-device-readout")?.textContent).toBe(
        "06:56 · km\u00a03.8 · 1980\u00a0m",
      );

      scrollAndPaint(at(1));
      expect(device).toHaveAttribute("data-stage", "arrived");
      expect(device?.querySelector(".reading-device-readout")?.textContent).toBe(
        "08:12 · km\u00a07.7 · 2617\u00a0m",
      );
      expect(stopStates(container).every((stop) => stop.reached)).toBe(true);

      scrollAndPaint(at(0.8));
      expect(device).toHaveAttribute("data-stage", "under-way");
    });
  });

  describe("Space", () => {
    it("flies the home plate's ship along the course, with a stop per section and its readout", () => {
      const { container } = renderProgress("rocket");
      const device = container.querySelector(".reading-device-space");

      expect(device).toBeInTheDocument();
      expect(device?.querySelector("svg")).toHaveAttribute("aria-hidden", "true");
      expect(
        device?.querySelector('[data-artwork-source="rocket-camera-ship"] .rocket-ship-drawing'),
      ).toBeTruthy();
      expect(device?.querySelector(".device-planet")).toBeInTheDocument();
      expect(device?.querySelector(".device-course")).toBeInTheDocument();
      expect(device?.querySelector(".device-periapsis")).toBeInTheDocument();
      expect(stopStates(container).map((stop) => stop.number)).toEqual(["1", "2", "3", "4"]);
      expect(device?.querySelector(".reading-device-readout")?.textContent).toBe(
        "T+00:00 · 6.5\u00a0R",
      );
      expect(device).toHaveAttribute("data-stage", "start");
      expect(container.querySelector(".reading-line")).toBeNull();
      expect(screen.getAllByRole("progressbar")).toHaveLength(1);
      expect(
        Array.from(container.querySelectorAll(".device-stop")).map((stop) =>
          stop.getAttribute("transform"),
        ),
      ).toEqual(
        spaceStops(MARKS).map((stop) => `translate(${stop.x.toFixed(2)} ${stop.y.toFixed(2)})`),
      );
    });

    it("moves the ship linearly with reading, turned along the course", () => {
      const { container } = renderProgress("rocket");
      const ship = container.querySelector(".device-ship") as HTMLElement;

      for (const progress of [0.25, 0.5, 0.75]) {
        scrollAndPaint(at(progress));
        const pose = spaceShipAt(progress);
        expect(ship.style.transform).toBe(
          `translate(${pose.x.toFixed(2)}px, ${pose.y.toFixed(2)}px) rotate(${pose.heading.toFixed(2)}deg)`,
        );
      }
    });

    it("arrives at periapsis only at the end of the text, and leaves it when the reader goes back", () => {
      const { container } = renderProgress("rocket");
      const device = container.querySelector(".reading-device-space");

      scrollAndPaint(at(1) - 2);
      expect(device).toHaveAttribute("data-stage", "under-way");
      expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "99");

      scrollAndPaint(at(1));
      expect(device).toHaveAttribute("data-stage", "arrived");
      expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "100");
      expect(device?.querySelector(".reading-device-readout")?.textContent).toBe(
        "T+08:10 · 1.6\u00a0R",
      );

      scrollAndPaint(at(0.75));
      expect(device).toHaveAttribute("data-stage", "under-way");
      expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "75");
    });

    it("removes the Space device when the theme changes", async () => {
      localStorage.setItem("themeMode", "rocket");
      const { container } = render(
        <ThemeProvider>
          <ThemeSwitchHarness />
        </ThemeProvider>,
      );
      expect(container.querySelector(".reading-device-space")).toBeTruthy();

      fireEvent.click(screen.getByRole("button", { name: "Mountain" }));

      await waitFor(() => {
        expect(container.querySelector(".reading-device-space")).toBeNull();
      });
      expect(container.querySelector(".reading-device-trail")).toBeTruthy();
      expect(container.querySelector('[data-artwork-source="rocket-camera-ship"]')).toBeNull();
    });
  });

  it("runs one frame for a burst of scroll events, and no frame of its own after it", () => {
    renderProgress("rocket");
    requestFrame.mockClear();

    window.scrollY = at(0.3);
    window.dispatchEvent(new Event("scroll"));
    window.scrollY = at(0.4);
    window.dispatchEvent(new Event("scroll"));
    window.dispatchEvent(new Event("scroll"));
    expect(requestFrame).toHaveBeenCalledTimes(1);

    runFrame();
    expect(requestFrame).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "40");
  });

  it("cancels a pending progress frame when unmounted", () => {
    const { unmount } = renderProgress("rocket");
    requestFrame.mockReturnValue(41);

    window.scrollY = at(0.5);
    window.dispatchEvent(new Event("scroll"));
    expect(requestFrame).toHaveBeenCalledTimes(1);

    unmount();
    expect(cancelFrame).toHaveBeenCalledWith(41);
  });

  it("shows the reader's place without movement of its own when reduced motion is preferred", () => {
    const originalMatchMedia = window.matchMedia.bind(window);
    // Every media-query listener added, and every one removed.
    const added: Array<[string, unknown]> = [];
    const removed: Array<[string, unknown]> = [];
    window.matchMedia = vi.fn((query: string) => ({
      matches: query === "(prefers-reduced-motion: reduce)",
      media: query,
      onchange: null,
      addEventListener: vi.fn((type: string, listener: unknown) => {
        added.push([type, listener]);
      }),
      removeEventListener: vi.fn((type: string, listener: unknown) => {
        removed.push([type, listener]);
      }),
      addListener: vi.fn(),
      removeListener: vi.fn(),
      dispatchEvent: vi.fn(() => false),
    }));

    const runnerAt = (container: HTMLElement) =>
      translateOf(container.querySelector(".device-runner"));
    const pointOf = (progress: number) => {
      const point = trailRunnerAt(progress);
      return { x: Number(point.x.toFixed(2)), y: Number(point.y.toFixed(2)) };
    };

    try {
      // A page opened mid-article paints the device in place at once: the
      // runner stands at the start of the section being read (the second,
      // whose heading is at 0.3), the head gives the exact percentage.
      window.scrollY = at(0.5);
      const { container, unmount } = renderProgress("mountain");

      expect(runnerAt(container)).toEqual(pointOf(MARKS[1]!));
      expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "50");
      expect(container.querySelector(".reading-device-readout")?.textContent).toBe(
        formatReadout(trailRunnerAt(MARKS[1]!).distance, "en"),
      );
      // Nothing runs between scrolls: no frame is pending.
      expect(requestFrame).not.toHaveBeenCalled();

      // Reading on inside the section moves nothing but the number.
      scrollAndPaint(at(0.55));
      expect(runnerAt(container)).toEqual(pointOf(MARKS[1]!));
      expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "55");

      // The next section's heading takes the runner to its stop, in one step.
      scrollAndPaint(HEADING_TOPS[2]! - HEADER - 32);
      expect(runnerAt(container)).toEqual(pointOf(MARKS[2]!));
      expect(stopStates(container)[2]).toEqual({ number: "3", reached: true, current: true });

      // Before the first section it waits at the trailhead; at the end, on the pass.
      scrollAndPaint(at(0.05));
      expect(runnerAt(container)).toEqual(pointOf(0));
      scrollAndPaint(at(1));
      expect(runnerAt(container)).toEqual(pointOf(1));

      // Leaving the page removes every media listener it added, the reduced
      // motion one included.
      unmount();
      expect(added).toContainEqual(["change", expect.any(Function)]);
      for (const call of added) expect(removed).toContainEqual(call);
    } finally {
      window.matchMedia = originalMatchMedia;
    }
  });

  it("parks the ship at the start of the section being read when reduced motion is preferred", () => {
    const originalMatchMedia = window.matchMedia.bind(window);
    window.matchMedia = vi.fn((query: string) => ({
      matches: query === "(prefers-reduced-motion: reduce)",
      media: query,
      onchange: null,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      addListener: vi.fn(),
      removeListener: vi.fn(),
      dispatchEvent: vi.fn(() => false),
    }));
    const shipAt = (progress: number) => {
      const pose = spaceShipAt(progress);
      return `translate(${pose.x.toFixed(2)}px, ${pose.y.toFixed(2)}px) rotate(${pose.heading.toFixed(2)}deg)`;
    };

    try {
      window.scrollY = at(0.75);
      const { container } = renderProgress("rocket");
      const ship = container.querySelector<HTMLElement>(".device-ship");

      expect(ship?.style.transform).toBe(shipAt(MARKS[2]!));
      expect(container.querySelector(".reading-device-readout")?.textContent).toBe(
        formatShipReadout(spaceShipAt(MARKS[2]!).hours, "en"),
      );
      scrollAndPaint(at(0.85));
      expect(ship?.style.transform).toBe(shipAt(MARKS[2]!));
      expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "85");
      scrollAndPaint(at(1));
      expect(ship?.style.transform).toBe(shipAt(1));
    } finally {
      window.matchMedia = originalMatchMedia;
    }
  });

  describe("narrow and short windows", () => {
    // A matchMedia whose answers can change, as on rotation or resizing.
    function installViewport(initial: { compact: boolean; folded: boolean }) {
      const originalMatchMedia = window.matchMedia.bind(window);
      const listeners = new Map<string, Set<() => void>>();
      const state = { ...initial };
      const answer = (query: string) =>
        (query === COMPACT_READING_QUERY && state.compact) ||
        (query === FOLDED_ROUTE_QUERY && state.folded);

      window.matchMedia = vi.fn((query: string) => ({
        get matches() {
          return answer(query);
        },
        media: query,
        onchange: null,
        addEventListener: (_type: string, listener: () => void) => {
          const set = listeners.get(query) ?? new Set();
          set.add(listener);
          listeners.set(query, set);
        },
        removeEventListener: (_type: string, listener: () => void) => {
          listeners.get(query)?.delete(listener);
        },
        addListener: vi.fn(),
        removeListener: vi.fn(),
        dispatchEvent: vi.fn(() => false),
      })) as unknown as typeof window.matchMedia;

      return {
        set(next: Partial<typeof state>) {
          Object.assign(state, next);
          act(() => listeners.forEach((set) => set.forEach((listener) => listener())));
        },
        restore() {
          window.matchMedia = originalMatchMedia;
        },
      };
    }

    it.each(["mountain", "rocket"] as const)(
      "does not render the %s device under the pinned query, and draws the line instead",
      (theme) => {
        const viewport = installViewport({ compact: true, folded: false });

        try {
          const { container } = renderProgress(theme);

          expect(container.querySelector(".reading-device")).toBeNull();
          expect(container.querySelector(".device-stop")).toBeNull();
          expect(container.querySelector(".reading-line")).toBeInTheDocument();
          // A short, wide window keeps the route card: its head is the progress bar.
          expect(screen.getByRole("progressbar", { name: "Reading" })).toHaveClass(
            "reading-head",
          );
        } finally {
          viewport.restore();
        }
      },
    );

    it.each([
      ["light", false],
      ["dark", false],
      ["mountain", false],
      ["rocket", false],
      ["light", true],
      ["mountain", true],
      ["rocket", true],
    ] as const)(
      "folds the route card under 1181px: the %s line is then the progress bar (phone: %s)",
      (theme, phone) => {
        const viewport = installViewport({ compact: phone, folded: true });

        try {
          const { container } = renderProgress(theme);
          scrollAndPaint(at(0.25));

          expect(container.querySelector(".reading-route")).toBeNull();
          expect(container.querySelector(".reading-device")).toBeNull();
          const line = screen.getByRole("progressbar", { name: "Reading" });
          expect(line).toHaveClass("reading-line");
          expect(line).not.toHaveAttribute("aria-hidden");
          expect(line).toHaveAttribute("aria-valuenow", "25");
          expect(line.querySelector<HTMLElement>(".reading-line-bar")?.style.transform).toBe(
            "scaleX(0.2500)",
          );
        } finally {
          viewport.restore();
        }
      },
    );

    it("brings the device back at the reader's place when the window widens", () => {
      const viewport = installViewport({ compact: true, folded: true });

      try {
        const { container } = renderProgress("rocket");
        expect(container.querySelector(".reading-device")).toBeNull();

        scrollAndPaint(at(0.5));
        viewport.set({ compact: false, folded: false });

        const ship = container.querySelector<HTMLElement>(".device-ship");
        const pose = spaceShipAt(0.5);
        expect(ship?.style.transform).toBe(
          `translate(${pose.x.toFixed(2)}px, ${pose.y.toFixed(2)}px) rotate(${pose.heading.toFixed(2)}deg)`,
        );
        expect(screen.getByRole("progressbar", { name: "Reading" })).toHaveAttribute(
          "aria-valuenow",
          "50",
        );
        expect(container.querySelector(".reading-line")).toBeNull();

        viewport.set({ compact: true, folded: true });
        expect(container.querySelector(".reading-device")).toBeNull();
        expect(screen.getByRole("progressbar")).toHaveClass("reading-line");
      } finally {
        viewport.restore();
      }
    });
  });
});
