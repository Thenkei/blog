import { act, fireEvent, render, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useRef } from "react";
import "../../src/i18n/config";
import {
  ThemeProvider,
  type ThemeMode,
  useTheme,
} from "../../src/app/providers/ThemeProvider";
import {
  COMPACT_READING_QUERY,
  READING_RAIL_QUERY,
  ReadingProgressBar,
} from "../../src/features/reading/ReadingProgressBar";
import { RING_GAP } from "../../src/features/reading/readingRail";

// The article runs from 500 to 2900 in a 1000px window: the progress runs
// from a scroll of 300 (0%) to 2100 (100%), 18px per percent.
const ARTICLE_TOP = 500;
const ARTICLE_HEIGHT = 2400;
// Section headings, in document px. With no header, the section line is
// 32px under the window's top: they begin at 20%, 50%, 51% and 80%.
const HEADING_TOPS = [692, 1232, 1250, 1772];
const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";

function rectAt(top: number, height: number): DOMRect {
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
}

function placeInDocument(element: HTMLElement, documentTop: number, height: number) {
  Object.defineProperty(element, "getBoundingClientRect", {
    configurable: true,
    value: () => rectAt(documentTop - window.scrollY, height),
  });
}

function ProgressHarness() {
  const articleRef = useRef<HTMLElement | null>(null);

  return (
    <article
      ref={(element) => {
        articleRef.current = element;
        if (!element) {
          return;
        }
        placeInDocument(element, ARTICLE_TOP, ARTICLE_HEIGHT);
        element.querySelectorAll<HTMLElement>("h2").forEach((heading, index) => {
          placeInDocument(heading, HEADING_TOPS[index] ?? 0, 40);
        });
      }}
    >
      <ReadingProgressBar articleRef={articleRef} contentKey="post:test" />
      <div className="post-document">
        <h2>Why</h2>
        <h2>How</h2>
        <h2>Short</h2>
        <h2>Closing</h2>
      </div>
    </article>
  );
}

function renderProgress(theme: ThemeMode) {
  localStorage.setItem("themeMode", theme);
  return render(
    <ThemeProvider>
      <ProgressHarness />
    </ThemeProvider>,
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

/** Scrolls, then waits for the frame that reads the new position. */
async function scrollTo(position: number) {
  await act(async () => {
    window.scrollY = position;
    window.dispatchEvent(new Event("scroll"));
    await new Promise((resolve) => window.requestAnimationFrame(() => resolve(null)));
  });
}

/** A window whose answers to the three reading queries can change. */
function installViewport(initial: { rail: boolean; compact: boolean; reduced: boolean }) {
  const originalMatchMedia = window.matchMedia.bind(window);
  const state = { ...initial };
  const listeners = new Map<string, Set<() => void>>();
  const removeEventListener = vi.fn((query: string, listener: () => void) => {
    listeners.get(query)?.delete(listener);
  });

  const answer = (query: string) => {
    if (query === READING_RAIL_QUERY) return state.rail;
    if (query === COMPACT_READING_QUERY) return state.compact;
    if (query === REDUCED_MOTION_QUERY) return state.reduced;
    return false;
  };

  window.matchMedia = vi.fn((query: string) => ({
    get matches() {
      return answer(query);
    },
    media: query,
    onchange: null,
    addEventListener: (_type: string, listener: () => void) => {
      const set = listeners.get(query) ?? new Set<() => void>();
      set.add(listener);
      listeners.set(query, set);
    },
    removeEventListener: (_type: string, listener: () => void) =>
      removeEventListener(query, listener),
    addListener: vi.fn(),
    removeListener: vi.fn(),
    dispatchEvent: vi.fn(() => false),
  })) as unknown as typeof window.matchMedia;

  return {
    removeEventListener,
    set(next: Partial<typeof initial>) {
      Object.assign(state, next);
      act(() => listeners.forEach((set) => set.forEach((listener) => listener())));
    },
    restore() {
      window.matchMedia = originalMatchMedia;
    },
  };
}

function translateOf(element: Element | null) {
  const match = element
    ?.getAttribute("transform")
    ?.match(/translate\((-?[\d.]+) (-?[\d.]+)\)/);
  return { x: Number(match?.[1]), y: Number(match?.[2]) };
}

function scaleXOf(element: Element | null) {
  return Number(element?.getAttribute("transform")?.match(/scale\((-?[\d.]+)/)?.[1]);
}

function sectionStates(container: HTMLElement) {
  return Array.from(container.querySelectorAll(".reading-rail-section")).map((ring) =>
    ring.getAttribute("data-state"),
  );
}

async function findRail(container: HTMLElement, selector: string) {
  await waitFor(() => expect(container.querySelector(selector)).toBeInTheDocument());
  return container.querySelector(selector) as HTMLElement;
}

describe("ReadingProgressBar", () => {
  let viewport: ReturnType<typeof installViewport>;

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
    // A desktop window, 1180px wide and 600px tall or more.
    viewport = installViewport({ rail: true, compact: false, reduced: false });
  });

  afterEach(() => {
    viewport.restore();
  });

  describe("the line", () => {
    it.each(["light", "dark"] as const)(
      "is the %s theme's device, a progressbar that scales with reading",
      async (theme) => {
        const { container } = renderProgress(theme);
        const line = container.querySelector(".reading-line");

        expect(line).toHaveAttribute("role", "progressbar");
        expect(line).toHaveAttribute("aria-valuemin", "0");
        expect(line).toHaveAttribute("aria-valuemax", "100");
        expect(line).toHaveAttribute("aria-valuenow", "0");
        expect(line).toHaveAttribute("aria-label", "Reading 0%");
        expect(line?.querySelector(".reading-line-fill")).toBeInTheDocument();
        expect(container.querySelector(".reading-rail")).toBeNull();

        await scrollTo(1200);
        expect(line).toHaveAttribute("aria-valuenow", "50");
        expect(line).toHaveAttribute("aria-label", "Reading 50%");
        expect((line as HTMLElement).style.getPropertyValue("--reading-ratio")).toBe(
          "0.5000",
        );
      },
    );

    it.each(["mountain", "rocket"] as const)(
      "stands in for the %s rail under 1180px wide or 600px tall",
      (theme) => {
        viewport.set({ rail: false });
        const { container } = renderProgress(theme);

        expect(container.querySelector(".reading-line")).toHaveAttribute(
          "role",
          "progressbar",
        );
        expect(container.querySelector(".reading-rail")).toBeNull();
        expect(container.querySelectorAll('[role="progressbar"]')).toHaveLength(1);
      },
    );
  });

  describe("on a phone or in a short window", () => {
    it("pins the query under which the rails are never rendered", () => {
      expect(COMPACT_READING_QUERY).toBe("(max-width: 900px), (max-height: 520px)");
    });

    it.each(["mountain", "rocket"] as const)(
      "does not render the %s rail, even if the rail query matched",
      async (theme) => {
        viewport.set({ compact: true, rail: true });
        const { container } = renderProgress(theme);

        // Give a lazy rail every chance to arrive.
        await act(async () => {
          await new Promise((resolve) => setTimeout(resolve, 20));
        });
        expect(container.querySelector(".reading-rail")).toBeNull();
        expect(container.querySelector(".reading-climb, .reading-flight")).toBeNull();
        expect(container.querySelectorAll('[role="progressbar"]')).toHaveLength(1);
        expect(container.querySelector(".reading-line")).toBeInTheDocument();
      },
    );

    it("brings the rail back at the current position when the window widens", async () => {
      viewport.set({ compact: true, rail: false });
      const { container } = renderProgress("rocket");
      expect(container.querySelector(".reading-flight")).toBeNull();

      await scrollTo(1200);
      viewport.set({ compact: false, rail: true });

      const rail = await findRail(container, ".reading-flight");
      expect(rail).toHaveAttribute("aria-valuenow", "50");
      expect(rail).toHaveAttribute("data-flight-state", "flight");
      expect(container.querySelector(".reading-line")).toBeNull();

      viewport.set({ compact: true, rail: false });
      expect(container.querySelector(".reading-flight")).toBeNull();
      expect(container.querySelector(".reading-line")).toHaveAttribute("aria-valuenow", "50");
    });
  });

  describe("the climb (Trail)", () => {
    it("is a progressbar with the reading value and the climb's readout", async () => {
      const { container } = renderProgress("mountain");
      const climb = await findRail(container, ".reading-climb");

      expect(climb).toHaveAttribute("role", "progressbar");
      expect(climb).toHaveAttribute("aria-valuemin", "0");
      expect(climb).toHaveAttribute("aria-valuemax", "100");
      expect(climb).toHaveAttribute("aria-valuenow", "0");
      expect(climb).toHaveAttribute("aria-label", "Reading 0%");
      expect(climb).toHaveAttribute("aria-valuetext", "0% of the climb");
      expect(climb.querySelector(".reading-rail-value")).toHaveTextContent("0% of the climb");
      expect(container.querySelector(".reading-line")).toBeNull();

      await scrollTo(1650);
      expect(climb).toHaveAttribute("aria-valuenow", "75");
      expect(climb).toHaveAttribute("aria-label", "Reading 75%");
      expect(climb).toHaveAttribute("aria-valuetext", "75% of the climb");
    });

    it("draws the scene's route, its lit steps, the flag at the pass and the hero's runner", async () => {
      const { container } = renderProgress("mountain");
      const climb = await findRail(container, ".reading-climb");
      const drawing = climb.querySelector("svg.reading-rail-drawing");

      expect(drawing).toHaveAttribute("aria-hidden", "true");
      expect(drawing).toHaveAttribute("viewBox", "0 0 156 452");
      expect(drawing?.querySelector(".reading-climb-route")?.getAttribute("d")).toMatch(/^M/);
      const steps = drawing?.querySelectorAll(".reading-climb-trace path") ?? [];
      expect(steps.length).toBeGreaterThan(20);
      steps.forEach((step) => {
        expect((step as SVGElement).style.getPropertyValue("--step-at")).not.toBe("");
      });
      expect(drawing?.querySelector(".reading-climb-flag .mountain-pass-pole")).toBeInTheDocument();
      expect(drawing?.querySelector(".reading-climb-flag .mountain-pass-flag")).toBeInTheDocument();
      const runner = drawing?.querySelector(".reading-climb-runner");
      expect(runner?.querySelectorAll(".mountain-runner-pose")).toHaveLength(2);
      expect(runner?.querySelector(".mountain-runner-head")).toBeInTheDocument();
      expect(runner?.getAttribute("data-stride")).toMatch(/^[ab]$/);
      // One static mask, on the land; nothing that moves is masked.
      expect(drawing?.querySelectorAll("mask")).toHaveLength(1);
      expect(drawing?.querySelector(".reading-climb-land")).toHaveAttribute("mask");
      expect(runner?.closest("[mask]")).toBeNull();
      expect(drawing?.querySelector("filter")).toBeNull();
    });

    it("moves the runner up the trail with reading and stops him at the flag", async () => {
      const { container } = renderProgress("mountain");
      const climb = await findRail(container, ".reading-climb");
      const runner = () => climb.querySelector(".reading-climb-runner");
      const route = () =>
        Number(
          (climb.querySelector("svg") as SVGElement).style.getPropertyValue("--climb-route"),
        );

      const start = translateOf(runner());
      const startRoute = route();
      expect(climb).toHaveAttribute("data-summit", "false");

      await scrollTo(1200);
      const middle = translateOf(runner());
      expect(route()).toBeGreaterThan(startRoute);
      expect(middle.y).toBeLessThan(start.y);

      await scrollTo(2100);
      const end = translateOf(runner());
      expect(route()).toBeGreaterThan(0.99);
      expect(end.y).toBeLessThan(middle.y);
      expect(climb).toHaveAttribute("data-summit", "true");

      // Past the end, he stays at the flag.
      await scrollTo(2600);
      expect(translateOf(runner())).toEqual(end);
    });

    it("turns the runner round when the reader scrolls back up", async () => {
      const { container } = renderProgress("mountain");
      const climb = await findRail(container, ".reading-climb");

      await scrollTo(1200);
      expect(climb).toHaveAttribute("data-direction", "down");
      const facingDown = Math.sign(scaleXOf(climb.querySelector(".reading-climb-runner")));

      await scrollTo(1150);
      expect(climb).toHaveAttribute("data-direction", "up");
      expect(Math.sign(scaleXOf(climb.querySelector(".reading-climb-runner")))).toBe(
        -facingDown,
      );
    });

    it("draws one ring per section and marks the current one by shape", async () => {
      const { container } = renderProgress("mountain");
      await findRail(container, ".reading-climb");

      expect(sectionStates(container)).toEqual(["ahead", "ahead", "ahead", "ahead"]);
      container.querySelectorAll(".reading-rail-section").forEach((ring) => {
        expect(ring.querySelector(".reading-rail-section-ring")).toBeInTheDocument();
        expect(ring.querySelector(".reading-rail-section-halo")).toBeInTheDocument();
      });

      // A ring fills when its heading reaches the line where the contents
      // list marks the section current: 32px under the top here, with the
      // list's tolerance of 1px, so a heading counts once its top is above
      // 33px. "How" (at 1232) sits on that edge at a scroll of 1199 and is
      // past it half a pixel later.
      await scrollTo(1198);
      expect(sectionStates(container)).toEqual(["current", "ahead", "ahead", "ahead"]);
      await scrollTo(1199);
      expect(sectionStates(container)).toEqual(["current", "ahead", "ahead", "ahead"]);
      await scrollTo(1199.5);
      expect(sectionStates(container)).toEqual(["passed", "current", "ahead", "ahead"]);
      await scrollTo(1200);
      expect(sectionStates(container)).toEqual(["passed", "current", "ahead", "ahead"]);
      await scrollTo(2100);
      expect(sectionStates(container)).toEqual(["passed", "passed", "passed", "current"]);
    });

    it("keeps the rings of short sections a ring's width apart", async () => {
      const { container } = renderProgress("mountain");
      await findRail(container, ".reading-climb");
      const [, how, short] = Array.from(container.querySelectorAll(".reading-rail-section")).map(
        translateOf,
      );

      // "How" and "Short" begin 1% apart: their rings are spread.
      expect(Math.hypot((short?.x ?? 0) - (how?.x ?? 0), (short?.y ?? 0) - (how?.y ?? 0))).toBeGreaterThanOrEqual(
        RING_GAP - 0.5,
      );
    });

    it("keeps one pose under reduced motion", async () => {
      viewport.set({ reduced: true });
      const { container, unmount } = renderProgress("mountain");
      const climb = await findRail(container, ".reading-climb");

      for (const position of [300, 800, 1200, 1650, 2100]) {
        await scrollTo(position);
        expect(climb.querySelector(".reading-climb-runner")).toHaveAttribute("data-stride", "a");
      }

      unmount();
      expect(viewport.removeEventListener).toHaveBeenCalledWith(
        REDUCED_MOTION_QUERY,
        expect.any(Function),
      );
    });
  });

  describe("the flight (Space)", () => {
    it("is a progressbar with the reading value and the flight's readout", async () => {
      const { container } = renderProgress("rocket");
      const flight = await findRail(container, ".reading-flight");

      expect(flight).toHaveAttribute("role", "progressbar");
      expect(flight).toHaveAttribute("aria-valuemin", "0");
      expect(flight).toHaveAttribute("aria-valuemax", "100");
      expect(flight).toHaveAttribute("aria-valuenow", "0");
      expect(flight).toHaveAttribute("aria-label", "Reading 0%");
      expect(flight).toHaveAttribute("aria-valuetext", "0% of the flight");
      expect(flight.querySelector(".reading-rail-value")).toHaveTextContent("0% of the flight");
    });

    it("flies the scene's ship mark on the scene's course, to the moon", async () => {
      const { container } = renderProgress("rocket");
      const flight = await findRail(container, ".reading-flight");
      const drawing = flight.querySelector("svg.reading-rail-drawing");
      const ship = drawing?.querySelector(".reading-flight-ship");

      expect(drawing).toHaveAttribute("aria-hidden", "true");
      expect(ship?.querySelector(".rocket-ship-hull")).toBeInTheDocument();
      expect(ship?.querySelector(".rocket-ship-exhaust-main")).toBeInTheDocument();
      expect(drawing?.querySelector(".reading-flight-course")?.getAttribute("d")).toMatch(
        /^M150 1084C/,
      );
      expect(drawing?.querySelectorAll(".reading-flight-wake path").length).toBeGreaterThan(100);
      expect(drawing?.querySelector(".reading-flight-orbit")).toBeInTheDocument();
      expect(drawing?.querySelector(".reading-flight-orbit-lit")).toBeInTheDocument();
      expect(drawing?.querySelector("filter, mask")).toBeNull();
    });

    it("moves the ship linearly with reading", async () => {
      const { container } = renderProgress("rocket");
      const flight = await findRail(container, ".reading-flight");
      const route = () =>
        (flight.querySelector("svg") as SVGElement).style.getPropertyValue("--flight-route");

      expect(route()).toBe("0.0000");
      await scrollTo(750);
      expect(route()).toBe("0.2500");
      await scrollTo(1200);
      expect(route()).toBe("0.5000");
      await scrollTo(1650);
      expect(route()).toBe("0.7500");
      await scrollTo(2100);
      expect(route()).toBe("1.0000");
    });

    it("waits on the launch pad, flies, and enters the orbit only at the end", async () => {
      const { container } = renderProgress("rocket");
      const flight = await findRail(container, ".reading-flight");
      const pad = translateOf(flight.querySelector(".reading-flight-ship"));

      expect(flight).toHaveAttribute("data-flight-state", "launch");
      await scrollTo(300);
      expect(flight).toHaveAttribute("data-flight-state", "launch");

      await scrollTo(1200);
      expect(flight).toHaveAttribute("data-flight-state", "flight");
      expect(translateOf(flight.querySelector(".reading-flight-ship")).y).toBeLessThan(pad.y);

      await scrollTo(2098);
      expect(flight).toHaveAttribute("data-flight-state", "flight");
      await scrollTo(2100);
      expect(flight).toHaveAttribute("data-flight-state", "orbit");

      await scrollTo(1650);
      expect(flight).toHaveAttribute("data-flight-state", "flight");
      await scrollTo(0);
      expect(flight).toHaveAttribute("data-flight-state", "launch");
      expect(translateOf(flight.querySelector(".reading-flight-ship"))).toEqual(pad);
    });

    it("draws one ring per section on the course", async () => {
      const { container } = renderProgress("rocket");
      await findRail(container, ".reading-flight");

      await scrollTo(1200);
      expect(sectionStates(container)).toEqual(["passed", "current", "ahead", "ahead"]);
    });

    it("gives way to the climb when the theme changes", async () => {
      localStorage.setItem("themeMode", "rocket");
      const { container, getByRole } = render(
        <ThemeProvider>
          <ProgressThemeSwitchHarness />
        </ThemeProvider>,
      );
      await findRail(container, ".reading-flight");

      fireEvent.click(getByRole("button", { name: "Mountain" }));

      await findRail(container, ".reading-climb");
      expect(container.querySelector(".reading-flight")).toBeNull();
      expect(container.querySelector(".rocket-ship-hull")).toBeNull();
    });
  });

  describe("frames", () => {
    it("reads the article once per frame, however many scroll events arrive", () => {
      const requestFrame = vi.spyOn(window, "requestAnimationFrame").mockReturnValue(41);
      try {
        renderProgress("light");
        window.scrollY = 1200;
        window.dispatchEvent(new Event("scroll"));
        window.dispatchEvent(new Event("scroll"));
        window.dispatchEvent(new Event("scroll"));
        expect(requestFrame).toHaveBeenCalledTimes(1);
      } finally {
        requestFrame.mockRestore();
      }
    });

    it("cancels a pending progress frame when unmounted", () => {
      const requestFrame = vi.spyOn(window, "requestAnimationFrame").mockReturnValue(41);
      const cancelFrame = vi
        .spyOn(window, "cancelAnimationFrame")
        .mockImplementation(() => undefined);

      try {
        const { unmount } = renderProgress("rocket");

        window.scrollY = 1200;
        window.dispatchEvent(new Event("scroll"));
        expect(requestFrame).toHaveBeenCalledTimes(1);

        unmount();
        expect(cancelFrame).toHaveBeenCalledWith(41);
      } finally {
        requestFrame.mockRestore();
        cancelFrame.mockRestore();
      }
    });
  });
});
