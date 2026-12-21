import { useEffect, type RefObject } from "react";

export type CinematicProgressRenderer = (
  stage: HTMLElement,
  progress: number,
  isReducedMotion: boolean,
) => void;

type UseCinematicScrollOptions = {
  /** The scene's own element, standing in the stage (see findSceneHost). */
  sceneRef: RefObject<Element | null>;
  enabled: boolean;
  isReducedMotion: boolean;
  renderProgress: CinematicProgressRenderer;
  /**
   * Called when the shell, the stage or one of `observe`'s elements changes
   * size, before the frame it asks for: the camera frames the scene again.
   * One observer serves the scroll and the camera.
   */
  onResize?: (() => void) | undefined;
  /** More elements the camera frames the scene by (the copy, the caption). */
  observe?: ((stage: HTMLElement) => readonly Element[]) | undefined;
};

/** Where a scene stands: the stage it is drawn in, and the shell the reader
 * scrolls through (the shell holds the sticky box, which holds the stage). */
export type SceneHost = {
  shell: HTMLElement;
  stage: HTMLElement;
};

/**
 * The stage and the shell of a scene, found from the scene's own element. A
 * scene's chunk owns its camera, and its layout effects run before the hero
 * around it has attached refs of its own: the scene finds its frame itself.
 */
export function findSceneHost(scene: Element | null): SceneHost | null {
  const stage = scene?.closest<HTMLElement>(".parallax-container");
  const shell = stage?.parentElement?.parentElement;
  return stage && shell ? { shell, stage } : null;
}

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

/** Where the scroll through the shell starts and how long it runs. */
export function measureCinematicScroll({ shell, stage }: SceneHost) {
  // The stage sticks under the header, not at the top of the window: the
  // scroll through the scene starts and ends where it sticks and lets go.
  const sticky = stage.parentElement;
  const stickyTop = sticky
    ? Number.parseFloat(getComputedStyle(sticky).top) || 0
    : 0;

  return {
    startY: window.scrollY + shell.getBoundingClientRect().top - stickyTop,
    range: Math.max(0, shell.offsetHeight - stage.offsetHeight),
  };
}

export function useCinematicScroll({
  sceneRef,
  enabled,
  isReducedMotion,
  renderProgress,
  onResize,
  observe,
}: UseCinematicScrollOptions): void {
  useEffect(() => {
    if (!enabled) {
      return;
    }

    const host = findSceneHost(sceneRef.current);
    if (!host) {
      return;
    }
    const { shell, stage } = host;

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

    const measure = () => {
      ({ startY, range } = measureCinematicScroll(host));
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

    // The poster is one still: no scroll moves it, but a new size frames
    // it again.
    const handleResize = isReducedMotion
      ? () => {
          onResize?.();
        }
      : () => {
          measure();
          onResize?.();
          requestRender();
        };

    if (isReducedMotion) {
      renderIfChanged(0, true);
    } else {
      measure();
      renderFromScroll();
      window.addEventListener("scroll", requestRender, { passive: true });
    }
    window.addEventListener("resize", handleResize);

    const resizeObserver =
      typeof ResizeObserver === "undefined"
        ? null
        : new ResizeObserver(handleResize);
    for (const element of [shell, stage, ...(observe?.(stage) ?? [])]) {
      resizeObserver?.observe(element);
    }

    return () => {
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
      }

      window.removeEventListener("scroll", requestRender);
      window.removeEventListener("resize", handleResize);
      resizeObserver?.disconnect();
    };
  }, [enabled, isReducedMotion, observe, onResize, renderProgress, sceneRef]);
}
