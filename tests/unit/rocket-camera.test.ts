import { act, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  STAR_DRIFT,
  computeRocketProgress,
  computeRocketVars,
  useRocketCamera,
  type RocketCameraVars,
} from "../../src/shared/components/parallax/useRocketCamera";
import { SHORT_VIEWPORT_QUERY } from "../../src/shared/components/parallax/useMultiplaneCamera";

const STEPS = 500;

function sweep(compact: boolean): RocketCameraVars[] {
  return Array.from({ length: STEPS + 1 }, (_, index) =>
    computeRocketVars(index / STEPS, compact),
  );
}

describe("Space camera math", () => {
  it("normalizes and clamps progress from the available scrub range", () => {
    expect(computeRocketProgress(80, 140, 900)).toBe(0);
    expect(computeRocketProgress(590, 140, 900)).toBeCloseTo(0.5, 5);
    expect(computeRocketProgress(1200, 140, 900)).toBe(1);
    expect(computeRocketProgress(590, 140, 0)).toBe(0);
    expect(computeRocketProgress(Number.NaN, 140, 900)).toBe(0);
  });

  it("flies the ship from the window's start to its end, never backwards", () => {
    const steps = sweep(false);

    expect(steps[0]?.journey).toBe(0);
    expect(steps[STEPS]?.journey).toBe(1);
    steps.slice(1).forEach((step, index) => {
      const before = steps[index];
      if (!before) {
        throw new Error("missing step");
      }
      expect(step.journey).toBeGreaterThan(before.journey);
      expect(step.progress).toBeGreaterThan(before.progress);
      // The stars drift one way only: left and down.
      expect(step.starShiftX).toBeLessThan(before.starShiftX);
      expect(step.starShiftY).toBeGreaterThan(before.starShiftY);
    });
  });

  it("has no dead scroll: the ship answers the first pixel and flies to the last", () => {
    // Strictly rising across the whole range (above), so also at both ends:
    expect(computeRocketVars(0.002, false).journey).toBeGreaterThan(0.001);
    expect(computeRocketVars(0.998, false).journey).toBeLessThan(1);
    expect(computeRocketVars(0.998, false).journey).toBeGreaterThan(0.998);
    // Mostly linear: half the scroll flies half the window.
    expect(computeRocketVars(0.5, false).journey).toBeCloseTo(0.5, 5);
    expect(computeRocketVars(0.25, false).journey).toBeGreaterThan(0.2);
    expect(computeRocketVars(0.25, false).journey).toBeLessThan(0.25);
    // The stage lets go exactly when the ship reaches the end of its window.
    expect(computeRocketVars(1, false).journey).toBe(1);
    expect(computeRocketVars(1.4, false)).toEqual(computeRocketVars(1, false));
    expect(computeRocketVars(-0.3, false)).toEqual(computeRocketVars(0, false));
  });

  it("pins the end states: at rest at 0, arrived at 1", () => {
    expect(computeRocketVars(0, false)).toEqual({
      progress: 0,
      journey: 0,
      poster: false,
      starShiftX: 0,
      starShiftY: 0,
    });
    expect(computeRocketVars(1, false)).toEqual({
      progress: 1,
      journey: 1,
      poster: false,
      starShiftX: STAR_DRIFT.wide.x,
      starShiftY: STAR_DRIFT.wide.y,
    });
    // A value the scroll cannot give leaves the plate at rest.
    expect(computeRocketVars(Number.NaN, false)).toEqual(computeRocketVars(0, false));
    expect(computeRocketVars(Number.POSITIVE_INFINITY, true)).toEqual(
      computeRocketVars(0, true),
    );
  });

  it("keeps the drawing registered: only the stars drift, a few pixels", () => {
    const middle = computeRocketVars(0.5, false);

    expect(middle.starShiftX).toBeCloseTo(STAR_DRIFT.wide.x / 2, 5);
    expect(middle.starShiftY).toBeCloseTo(STAR_DRIFT.wide.y / 2, 5);
    for (const drift of [STAR_DRIFT.wide, STAR_DRIFT.compact]) {
      expect(Math.hypot(drift.x, drift.y)).toBeGreaterThan(0);
      expect(Math.hypot(drift.x, drift.y)).toBeLessThanOrEqual(12);
    }
    // The vars carry nothing else that moves: the planet, the rings, the
    // course and the marks stay where the plate draws them.
    expect(Object.keys(middle).sort()).toEqual(
      ["journey", "poster", "progress", "starShiftX", "starShiftY"].sort(),
    );
  });

  it("stays continuous: no value jumps between two adjacent frames", () => {
    for (const compact of [false, true]) {
      const steps = sweep(compact);
      steps.slice(1).forEach((after, index) => {
        const before = steps[index];
        if (!before) {
          throw new Error("missing step");
        }
        expect(Math.abs(after.journey - before.journey)).toBeLessThan(0.01);
        expect(Math.abs(after.starShiftX - before.starShiftX)).toBeLessThan(0.05);
        expect(Math.abs(after.starShiftY - before.starShiftY)).toBeLessThan(0.05);
      });
    }
  });

  it("reduces the drift for compact layouts and keeps the same timing", () => {
    const desktop = computeRocketVars(0.5, false);
    const compact = computeRocketVars(0.5, true);

    expect(Math.abs(compact.starShiftX)).toBeLessThan(Math.abs(desktop.starShiftX));
    expect(Math.abs(compact.starShiftY)).toBeLessThan(Math.abs(desktop.starShiftY));
    expect(compact.starShiftX).toBeCloseTo(STAR_DRIFT.compact.x / 2, 5);
    expect(compact.starShiftY).toBeCloseTo(STAR_DRIFT.compact.y / 2, 5);
    // The ship keeps the same timing in both framings.
    expect(compact.journey).toBe(desktop.journey);
    expect(compact.progress).toBe(desktop.progress);
  });

  it("returns a complete, still poster for reduced motion", () => {
    const poster = computeRocketVars(0, false, true);

    // The flight completed: the course is drawn to the arrival.
    expect(poster).toEqual({
      progress: 0,
      journey: 1,
      poster: true,
      starShiftX: 0,
      starShiftY: 0,
    });
    // Whatever the scroll and the framing.
    expect(computeRocketVars(0.9, false, true)).toEqual(poster);
    expect(computeRocketVars(0.3, true, true)).toEqual(poster);
    expect(computeRocketVars(Number.NaN, true, true)).toEqual(poster);
  });
});

describe("the Space camera hook", () => {
  // The test setup's stand-in, restored after a test replaces it.
  const setupMatchMedia = Object.getOwnPropertyDescriptor(window, "matchMedia")
    ?.value as typeof window.matchMedia;

  afterEach(() => {
    window.matchMedia = setupMatchMedia;
    vi.restoreAllMocks();
  });

  function mediaMatching(queries: string[]) {
    return vi.fn((query: string) => ({
      matches: queries.includes(query),
      media: query,
      onchange: null,
      addEventListener: () => {},
      removeEventListener: () => {},
      addListener: () => {},
      removeListener: () => {},
      dispatchEvent: () => false,
    })) as unknown as typeof window.matchMedia;
  }

  /**
   * A shell 1900px tall whose stage is 900px: 1000px of scroll. The sticky
   * pins the stage under a 64px header and the shell starts 204px down the
   * page, so the journey starts at a scroll of 140px.
   */
  function renderCamera(options: { isReducedMotion: boolean; compactLayout: boolean }) {
    const shell = document.createElement("div");
    const sticky = document.createElement("div");
    const stage = document.createElement("div");
    sticky.style.top = "64px";
    sticky.append(stage);
    shell.append(sticky);
    document.body.append(shell);
    let scrollY = 0;
    vi.spyOn(window, "scrollY", "get").mockImplementation(() => scrollY);
    vi.spyOn(shell, "offsetHeight", "get").mockReturnValue(1900);
    vi.spyOn(stage, "offsetHeight", "get").mockReturnValue(900);
    vi.spyOn(shell, "getBoundingClientRect").mockImplementation(
      () => new DOMRect(0, 204 - scrollY, 1440, 1900),
    );
    // Frames run when the test says so, as the browser runs them after the
    // scroll event.
    const frames: FrameRequestCallback[] = [];
    vi.spyOn(window, "requestAnimationFrame").mockImplementation((callback) => {
      frames.push(callback);
      return frames.length;
    });
    const hook = renderHook(() =>
      useRocketCamera({
        shellRef: { current: shell },
        stageRef: { current: stage },
        enabled: true,
        ...options,
      }),
    );
    const scrollTo = (y: number) => {
      scrollY = y;
      act(() => {
        window.dispatchEvent(new Event("scroll"));
        // Several scroll events before a frame ask for one frame only.
        window.dispatchEvent(new Event("scroll"));
        expect(frames.length).toBeLessThanOrEqual(1);
        frames.splice(0).forEach((frame) => frame(0));
      });
    };
    return { ...hook, scrollTo, cleanup: () => shell.remove() };
  }

  it("draws a scene the moment it registers, then every new scroll position", () => {
    const { result, scrollTo, cleanup } = renderCamera({
      isReducedMotion: false,
      compactLayout: false,
    });
    const draw = vi.fn();

    expect(result.current.showPoster).toBe(false);
    act(() => {
      result.current.attach({ draw });
    });
    expect(draw).toHaveBeenCalledTimes(1);
    expect(draw).toHaveBeenLastCalledWith(computeRocketVars(0, false));

    // Half the scroll range below the header line: half the journey.
    scrollTo(640);
    expect(draw).toHaveBeenCalledTimes(2);
    expect(draw).toHaveBeenLastCalledWith(computeRocketVars(0.5, false));
    // The same position again draws nothing.
    scrollTo(640);
    expect(draw).toHaveBeenCalledTimes(2);
    // Past the range, the ship stays at its arrival.
    scrollTo(1600);
    expect(draw).toHaveBeenLastCalledWith(computeRocketVars(1, false));

    // Unregistered, it is left alone.
    act(() => {
      result.current.attach(null);
    });
    scrollTo(300);
    expect(draw).toHaveBeenCalledTimes(3);
    cleanup();
  });

  it("draws a scene that registers late at the current scroll, not at rest", () => {
    const { result, scrollTo, cleanup } = renderCamera({
      isReducedMotion: false,
      compactLayout: true,
    });
    const draw = vi.fn();

    scrollTo(390);
    act(() => {
      result.current.attach({ draw });
    });
    expect(draw).toHaveBeenCalledTimes(1);
    expect(draw).toHaveBeenLastCalledWith(computeRocketVars(0.25, true));
    cleanup();
  });

  it("shows the poster when motion is reduced, whatever the scroll", () => {
    const { result, scrollTo, cleanup } = renderCamera({
      isReducedMotion: true,
      compactLayout: true,
    });
    const draw = vi.fn();

    expect(result.current.showPoster).toBe(true);
    act(() => {
      result.current.attach({ draw });
    });
    expect(draw).toHaveBeenLastCalledWith(computeRocketVars(0, true, true));
    scrollTo(640);
    expect(draw).toHaveBeenCalledTimes(1);
    cleanup();
  });

  it("shows the poster on windows too short to pin the stage", () => {
    window.matchMedia = mediaMatching([SHORT_VIEWPORT_QUERY]);
    const { result, cleanup } = renderCamera({
      isReducedMotion: false,
      compactLayout: false,
    });
    const draw = vi.fn();

    expect(result.current.showPoster).toBe(true);
    act(() => {
      result.current.attach({ draw });
    });
    expect(draw).toHaveBeenLastCalledWith(computeRocketVars(0, false, true));
    cleanup();
  });
});
