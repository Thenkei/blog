import { useEffect, type RefObject } from "react";

export type CinematicProgressRenderer = (
  stage: HTMLElement,
  progress: number,
  isReducedMotion: boolean,
) => void;

type UseCinematicScrollOptions = {
  shellRef: RefObject<HTMLElement | null>;
  stageRef: RefObject<HTMLElement | null>;
  enabled: boolean;
  isReducedMotion: boolean;
  renderProgress: CinematicProgressRenderer;
};

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

export function computeCinematicProgress(
  scrollY: number,
  startY: number,
  range: number,
): number {
  if (
    !Number.isFinite(scrollY) ||
    !Number.isFinite(startY) ||
    !Number.isFinite(range) ||
    range <= 0
  ) {
    return 0;
  }

  return clamp((scrollY - startY) / range, 0, 1);
}

/**
 * Where the scroll track of a scene starts (page offset) and how long it is.
 *
 * The stage sticks when the shell's top reaches the sticky box's `top` (the
 * header's height, under an opaque header), so the journey starts there, not
 * when the shell reaches the top of the window; it ends when the sticky box
 * lets go. Reads layout: call it on mount and resize, never while scrolling.
 */
export function measureCinematicTrack(
  shell: HTMLElement,
  stage: HTMLElement,
): { startY: number; range: number } {
  let sticky: HTMLElement | null = null;
  for (
    let element: HTMLElement | null = stage;
    element && element !== shell;
    element = element.parentElement
  ) {
    if (getComputedStyle(element).position === "sticky") {
      sticky = element;
      break;
    }
  }

  const stickyTop = sticky ? Number.parseFloat(getComputedStyle(sticky).top) || 0 : 0;
  return {
    startY: window.scrollY + shell.getBoundingClientRect().top - stickyTop,
    range: Math.max(0, shell.offsetHeight - (sticky ?? stage).offsetHeight),
  };
}

export function useCinematicScroll({
  shellRef,
  stageRef,
  enabled,
  isReducedMotion,
  renderProgress,
}: UseCinematicScrollOptions): void {
  useEffect(() => {
    if (!enabled) {
      return;
    }

    const shell = shellRef.current;
    const stage = stageRef.current;
    if (!shell || !stage) {
      return;
    }

    let startY = 0;
    let range = 0;
    let rafId: number | null = null;
    let lastProgress: number | null = null;
    let lastReducedMotion: boolean | null = null;

    const renderIfChanged = (progress: number, reducedMotion: boolean) => {
      const normalizedProgress = clamp(progress, 0, 1);
      if (
        normalizedProgress === lastProgress &&
        reducedMotion === lastReducedMotion
      ) {
        return;
      }

      lastProgress = normalizedProgress;
      lastReducedMotion = reducedMotion;
      renderProgress(stage, normalizedProgress, reducedMotion);
    };

    if (isReducedMotion) {
      renderIfChanged(0, true);
      return;
    }

    const measure = () => {
      ({ startY, range } = measureCinematicTrack(shell, stage));
    };

    const renderFromScroll = () => {
      rafId = null;
      renderIfChanged(
        computeCinematicProgress(window.scrollY, startY, range),
        false,
      );
    };

    const requestRender = () => {
      if (rafId !== null) {
        return;
      }

      rafId = window.requestAnimationFrame(renderFromScroll);
    };

    const handleResize = () => {
      measure();
      requestRender();
    };

    measure();
    renderFromScroll();

    window.addEventListener("scroll", requestRender, { passive: true });
    window.addEventListener("resize", handleResize);

    const resizeObserver =
      typeof ResizeObserver === "undefined"
        ? null
        : new ResizeObserver(handleResize);
    resizeObserver?.observe(shell);
    resizeObserver?.observe(stage);

    return () => {
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
      }

      window.removeEventListener("scroll", requestRender);
      window.removeEventListener("resize", handleResize);
      resizeObserver?.disconnect();
    };
  }, [enabled, isReducedMotion, renderProgress, shellRef, stageRef]);
}
