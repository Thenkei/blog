import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type RefObject,
} from "react";
import {
  computeCinematicProgress,
  useCinematicScroll,
  type CinematicProgressRenderer,
} from "./useCinematicScroll";

type UseMultiplaneCameraOptions = {
  shellRef: RefObject<HTMLElement | null>;
  stageRef: RefObject<HTMLElement | null>;
  enabled: boolean;
  isReducedMotion: boolean;
  compactLayout: boolean;
};

/**
 * The state of the Trail plate for one scroll position. The scene turns it
 * into transforms and opacities; nothing here reads or writes the DOM.
 */
export type MultiplaneCameraVars = {
  /** Scroll through the pinned stage, 0 to 1. */
  progress: number;
  /**
   * Share of the run done, from the runner's first position on screen (0) to
   * the pass (1). Rises from the first pixel of scroll and reaches 1 exactly
   * when the stage lets go: no dead scroll at either end.
   */
  journey: number;
  /** First light (0) to sunrise (1): the sun clears the ridge. */
  dawn: number;
  /**
   * Downward drift of the three planes, in px. The camera rises with the
   * runner, so the near ground sinks more than the far ridges: a few pixels,
   * because a technical drawing must not swim.
   */
  skyShift: number;
  farShift: number;
  nearShift: number;
};

/** What the scene gives the camera once it is mounted. */
export type MountainSceneHandle = {
  draw: (vars: MultiplaneCameraVars) => void;
};

/**
 * The still shown when motion is reduced (and on short windows, where the
 * stage is not pinned): the runner on the final climb, past both
 * checkpoints, with the pass ahead and the sun up.
 */
export const POSTER_JOURNEY = 0.76;
export const POSTER_DAWN = 0.85;

/** Largest drift of each plane, in px, at the end of the journey. */
export const PLANE_DRIFT = {
  wide: { sky: 2, far: 6, near: 12 },
  compact: { sky: 1, far: 3, near: 6 },
} as const;

/** Windows this short do not pin the stage: the plate is shown as a still. */
export const SHORT_VIEWPORT_QUERY = "(max-height: 520px)";

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

function smoothstep(start: number, end: number, value: number): number {
  const progress = clamp((value - start) / (end - start), 0, 1);
  return progress * progress * (3 - 2 * progress);
}

export const computeCameraProgress = computeCinematicProgress;

export function computeMultiplaneVars(
  progress: number,
  compactLayout: boolean,
  poster = false,
): MultiplaneCameraVars {
  if (poster) {
    return {
      progress: 0,
      journey: POSTER_JOURNEY,
      dawn: POSTER_DAWN,
      skyShift: 0,
      farShift: 0,
      nearShift: 0,
    };
  }

  const p = Number.isFinite(progress) ? clamp(progress, 0, 1) : 0;
  const drift = compactLayout ? PLANE_DRIFT.compact : PLANE_DRIFT.wide;

  return {
    progress: p,
    // Mostly linear, so the runner answers the first pixel of scroll, with a
    // little ease at both ends.
    journey: 0.7 * p + 0.3 * smoothstep(0, 1, p),
    dawn: smoothstep(0, 0.85, p),
    skyShift: drift.sky * p,
    farShift: drift.far * p,
    nearShift: drift.near * p,
  };
}

// ---------------------------------------------------------------- hook

function matchesShortViewport(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia(SHORT_VIEWPORT_QUERY).matches
  );
}

/**
 * Drives the Trail plate from the scroll of its shell. The scene registers
 * itself with `attach` (its `onReady`); every frame of scroll then computes
 * one set of camera values and hands it to the scene, which only writes.
 */
export function useMultiplaneCamera({
  shellRef,
  stageRef,
  enabled,
  isReducedMotion,
  compactLayout,
}: UseMultiplaneCameraOptions) {
  const sceneRef = useRef<MountainSceneHandle | null>(null);
  const lastVarsRef = useRef<MultiplaneCameraVars | null>(null);
  const [isShortViewport, setIsShortViewport] = useState(matchesShortViewport);

  useEffect(() => {
    if (!enabled || typeof window.matchMedia !== "function") {
      return;
    }

    const media = window.matchMedia(SHORT_VIEWPORT_QUERY);
    const handleChange = (event: MediaQueryListEvent) => {
      setIsShortViewport(event.matches);
    };
    setIsShortViewport(media.matches);
    media.addEventListener("change", handleChange);
    return () => {
      media.removeEventListener("change", handleChange);
    };
  }, [enabled]);

  // Reduced motion and short windows both show the still: the stage is not
  // pinned, so there is no scroll to follow.
  const showPoster = isReducedMotion || isShortViewport;

  const renderProgress = useCallback<CinematicProgressRenderer>(
    (_stage, progress, reducedMotion) => {
      const vars = computeMultiplaneVars(progress, compactLayout, reducedMotion);
      lastVarsRef.current = vars;
      sceneRef.current?.draw(vars);
    },
    [compactLayout],
  );

  useCinematicScroll({
    shellRef,
    stageRef,
    enabled,
    isReducedMotion: showPoster,
    renderProgress,
  });

  /**
   * The scene's `onReady`: registers it (or unregisters it with null) and
   * draws it at once, so its first paint already shows the right moment.
   */
  const attach = useCallback(
    (scene: MountainSceneHandle | null) => {
      sceneRef.current = scene;
      if (!scene) {
        return;
      }

      const vars =
        lastVarsRef.current ??
        computeMultiplaneVars(0, compactLayout, showPoster);
      lastVarsRef.current = vars;
      scene.draw(vars);
    },
    [compactLayout, showPoster],
  );

  return { attach, showPoster };
}
