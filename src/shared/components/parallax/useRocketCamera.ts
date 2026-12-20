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
import { SHORT_VIEWPORT_QUERY } from "./useMultiplaneCamera";

type UseRocketCameraOptions = {
  shellRef: RefObject<HTMLElement | null>;
  stageRef: RefObject<HTMLElement | null>;
  enabled: boolean;
  isReducedMotion: boolean;
  compactLayout: boolean;
};

/**
 * The state of the Space plate for one scroll position. The scene turns it
 * into transforms, opacities and the two readouts; nothing here reads or
 * writes the DOM.
 */
export type RocketCameraVars = {
  /** Scroll through the pinned stage, 0 to 1. */
  progress: number;
  /**
   * Share of the flight window flown (the scene maps it to hours: from the
   * window's start to its end). Rises from the first pixel of scroll and
   * reaches 1 exactly when the stage lets go: no dead scroll at either end.
   */
  journey: number;
  /** The still: the scene shows its poster moment instead of the journey. */
  poster: boolean;
  /**
   * Drift of the star field, in px. The planet, its rings and the course stay
   * registered on the plate; only the stars behind them move, a few pixels,
   * because a technical drawing must not swim.
   */
  starShiftX: number;
  starShiftY: number;
};

/** What the scene gives the camera once it is mounted. */
export type SpaceSceneHandle = {
  draw: (vars: RocketCameraVars) => void;
};

/** Largest drift of the star field, in px, at the end of the journey. */
export const STAR_DRIFT = {
  wide: { x: -10, y: 4 },
  compact: { x: -5, y: 2 },
} as const;

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

function smoothstep(start: number, end: number, value: number): number {
  const progress = clamp((value - start) / (end - start), 0, 1);
  return progress * progress * (3 - 2 * progress);
}

export const computeRocketProgress = computeCinematicProgress;

export function computeRocketVars(
  progress: number,
  compactLayout: boolean,
  poster = false,
): RocketCameraVars {
  if (poster) {
    return {
      progress: 0,
      journey: 1,
      poster: true,
      starShiftX: 0,
      starShiftY: 0,
    };
  }

  const p = Number.isFinite(progress) ? clamp(progress, 0, 1) : 0;
  const drift = compactLayout ? STAR_DRIFT.compact : STAR_DRIFT.wide;

  return {
    progress: p,
    // Mostly linear, so the ship answers the first pixel of scroll, with a
    // little ease at both ends.
    journey: 0.7 * p + 0.3 * smoothstep(0, 1, p),
    poster: false,
    // `|| 0`: at rest the shift is 0, never -0.
    starShiftX: drift.x * p || 0,
    starShiftY: drift.y * p || 0,
  };
}

function matchesShortViewport(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia(SHORT_VIEWPORT_QUERY).matches
  );
}

/**
 * Drives the Space plate from the scroll of its shell. The scene registers
 * itself with `attach` (its `onReady`); every frame of scroll then computes
 * one set of camera values and hands it to the scene, which only writes.
 */
export function useRocketCamera({
  shellRef,
  stageRef,
  enabled,
  isReducedMotion,
  compactLayout,
}: UseRocketCameraOptions) {
  const sceneRef = useRef<SpaceSceneHandle | null>(null);
  const lastVarsRef = useRef<RocketCameraVars | null>(null);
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
      const vars = computeRocketVars(progress, compactLayout, reducedMotion);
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
    (scene: SpaceSceneHandle | null) => {
      sceneRef.current = scene;
      if (!scene) {
        return;
      }

      const vars =
        lastVarsRef.current ?? computeRocketVars(0, compactLayout, showPoster);
      lastVarsRef.current = vars;
      scene.draw(vars);
    },
    [compactLayout, showPoster],
  );

  return { attach, showPoster };
}
