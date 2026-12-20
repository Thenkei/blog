import { act, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  PLANE_DRIFT,
  POSTER_DAWN,
  POSTER_JOURNEY,
  SHORT_VIEWPORT_QUERY,
  computeCameraProgress,
  computeMultiplaneVars,
  useMultiplaneCamera,
  type MultiplaneCameraVars,
} from "../../src/shared/components/parallax/useMultiplaneCamera";

const STEPS = 500;

function sweep(compact: boolean): MultiplaneCameraVars[] {
  return Array.from({ length: STEPS + 1 }, (_, index) =>
    computeMultiplaneVars(index / STEPS, compact),
  );
}

describe("mountain cinematic camera math", () => {
  it("normalizes and clamps progress from the available scrub range", () => {
    expect(computeCameraProgress(100, 200, 1000)).toBe(0);
    expect(computeCameraProgress(700, 200, 1000)).toBeCloseTo(0.5, 5);
    expect(computeCameraProgress(1300, 200, 1000)).toBe(1);
  });

  it("uses restrained, depth-ordered camera travel", () => {
    const vars = computeMultiplaneVars(0.5, false);

    // A technical drawing must not swim: a few pixels, the nearest plane most.
    expect(vars.skyShift).toBeCloseTo(PLANE_DRIFT.wide.sky / 2, 5);
    expect(vars.farShift).toBeCloseTo(PLANE_DRIFT.wide.far / 2, 5);
    expect(vars.nearShift).toBeCloseTo(PLANE_DRIFT.wide.near / 2, 5);
    expect(vars.skyShift).toBeGreaterThan(0);
    expect(vars.skyShift).toBeLessThan(vars.farShift);
    expect(vars.farShift).toBeLessThan(vars.nearShift);

    const end = computeMultiplaneVars(1, false);
    expect(end.nearShift).toBe(PLANE_DRIFT.wide.near);
    expect(end.nearShift).toBeLessThanOrEqual(12);
  });

  it("carries the runner from its first position to the pass, never backwards", () => {
    const steps = sweep(false);

    expect(steps[0]?.journey).toBe(0);
    expect(steps[STEPS]?.journey).toBe(1);
    steps.slice(1).forEach((step, index) => {
      expect(step.journey).toBeGreaterThan(steps[index]?.journey ?? 1);
      expect(step.skyShift).toBeGreaterThanOrEqual(steps[index]?.skyShift ?? 0);
      expect(step.farShift).toBeGreaterThanOrEqual(steps[index]?.farShift ?? 0);
      expect(step.nearShift).toBeGreaterThanOrEqual(steps[index]?.nearShift ?? 0);
    });
  });

  it("has no dead scroll: the runner answers the first pixel and climbs to the last", () => {
    // Strictly rising across the whole range (above), so also at both ends:
    expect(computeMultiplaneVars(0.002, false).journey).toBeGreaterThan(0.001);
    expect(computeMultiplaneVars(0.998, false).journey).toBeLessThan(1);
    expect(computeMultiplaneVars(0.998, false).journey).toBeGreaterThan(0.998);
    // The stage lets go exactly when the runner reaches the pass.
    expect(computeMultiplaneVars(1, false).journey).toBe(1);
    expect(computeMultiplaneVars(1.4, false)).toEqual(computeMultiplaneVars(1, false));
    expect(computeMultiplaneVars(-0.3, false)).toEqual(computeMultiplaneVars(0, false));
  });

  it("turns first light into sunrise over the scrub", () => {
    const start = computeMultiplaneVars(0, false);
    const middle = computeMultiplaneVars(0.5, false);
    const end = computeMultiplaneVars(1, false);

    expect(start.dawn).toBe(0);
    expect(middle.dawn).toBeGreaterThan(start.dawn);
    expect(middle.dawn).toBeLessThan(1);
    // The sun is up before the runner reaches the pass.
    expect(computeMultiplaneVars(0.85, false).dawn).toBe(1);
    expect(end.dawn).toBe(1);
    const steps = sweep(false);
    steps.slice(1).forEach((step, index) => {
      expect(step.dawn).toBeGreaterThanOrEqual(steps[index]?.dawn ?? 1);
    });
  });

  it("pins the end states: everything at rest at 0, everything arrived at 1", () => {
    expect(computeMultiplaneVars(0, false)).toEqual({
      progress: 0,
      journey: 0,
      dawn: 0,
      skyShift: 0,
      farShift: 0,
      nearShift: 0,
    });
    expect(computeMultiplaneVars(1, false)).toEqual({
      progress: 1,
      journey: 1,
      dawn: 1,
      skyShift: PLANE_DRIFT.wide.sky,
      farShift: PLANE_DRIFT.wide.far,
      nearShift: PLANE_DRIFT.wide.near,
    });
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
        expect(Math.abs(after.dawn - before.dawn)).toBeLessThan(0.01);
        expect(Math.abs(after.nearShift - before.nearShift)).toBeLessThan(0.05);
        expect(Math.abs(after.farShift - before.farShift)).toBeLessThan(0.05);
        expect(Math.abs(after.skyShift - before.skyShift)).toBeLessThan(0.05);
      });
    }
  });

  it("reduces travel for compact layouts and tells the same story", () => {
    const desktop = computeMultiplaneVars(0.5, false);
    const compact = computeMultiplaneVars(0.5, true);

    expect(compact.skyShift).toBeLessThan(desktop.skyShift);
    expect(compact.farShift).toBeLessThan(desktop.farShift);
    expect(compact.nearShift).toBeLessThan(desktop.nearShift);
    expect(compact.skyShift).toBeLessThan(compact.farShift);
    expect(compact.farShift).toBeLessThan(compact.nearShift);
    // The runner and the sun keep the same timing in both framings.
    expect(compact.journey).toBe(desktop.journey);
    expect(compact.dawn).toBe(desktop.dawn);
  });

  it("returns a complete, readable reduced-motion poster state", () => {
    const poster = computeMultiplaneVars(0, false, true);

    // On the last climb, with the pass still ahead.
    expect(poster.journey).toBe(POSTER_JOURNEY);
    expect(poster.journey).toBeGreaterThan(0.4);
    expect(poster.journey).toBeLessThan(1);
    // The sun is clearing the ridge.
    expect(poster.dawn).toBe(POSTER_DAWN);
    expect(poster.dawn).toBeGreaterThan(0.5);
    // A still: no plane is displaced.
    expect(poster.skyShift).toBe(0);
    expect(poster.farShift).toBe(0);
    expect(poster.nearShift).toBe(0);
    expect(poster.progress).toBe(0);
    // Whatever the scroll and the framing.
    expect(computeMultiplaneVars(0.9, false, true)).toEqual(poster);
    expect(computeMultiplaneVars(0.3, true, true)).toEqual(poster);
  });
});

describe("the camera hook", () => {
  // The test setup's stand-in, restored after a test replaces it.
  const setupMatchMedia = Object.getOwnPropertyDescriptor(window, "matchMedia")
    ?.value as typeof window.matchMedia;

  afterEach(() => {
    window.matchMedia = setupMatchMedia;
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

  function renderCamera(options: { isReducedMotion: boolean; compactLayout: boolean }) {
    const shell = document.createElement("div");
    const sticky = document.createElement("div");
    const stage = document.createElement("div");
    sticky.append(stage);
    shell.append(sticky);
    document.body.append(shell);
    const hook = renderHook(() =>
      useMultiplaneCamera({
        shellRef: { current: shell },
        stageRef: { current: stage },
        enabled: true,
        ...options,
      }),
    );
    return { ...hook, cleanup: () => shell.remove() };
  }

  it("draws a scene the moment it registers, at the current scroll", () => {
    const { result, cleanup } = renderCamera({ isReducedMotion: false, compactLayout: false });
    const draw = vi.fn();

    expect(result.current.showPoster).toBe(false);
    act(() => {
      result.current.attach({ draw });
    });
    expect(draw).toHaveBeenCalledTimes(1);
    expect(draw).toHaveBeenLastCalledWith(computeMultiplaneVars(0, false));

    // Unregistered, it is left alone.
    act(() => {
      result.current.attach(null);
    });
    expect(draw).toHaveBeenCalledTimes(1);
    cleanup();
  });

  it("shows the poster when motion is reduced", () => {
    const { result, cleanup } = renderCamera({ isReducedMotion: true, compactLayout: true });
    const draw = vi.fn();

    expect(result.current.showPoster).toBe(true);
    act(() => {
      result.current.attach({ draw });
    });
    expect(draw).toHaveBeenLastCalledWith(computeMultiplaneVars(0, true, true));
    cleanup();
  });

  it("shows the poster on windows too short to pin the stage", () => {
    window.matchMedia = mediaMatching([SHORT_VIEWPORT_QUERY]);
    const { result, cleanup } = renderCamera({ isReducedMotion: false, compactLayout: false });
    const draw = vi.fn();

    expect(result.current.showPoster).toBe(true);
    act(() => {
      result.current.attach({ draw });
    });
    expect(draw).toHaveBeenLastCalledWith(computeMultiplaneVars(0, false, true));
    cleanup();
  });
});
