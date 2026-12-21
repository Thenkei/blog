import { createContext, use, useLayoutEffect, useState, type RefObject } from "react";
import { useMediaQuery } from "../../../reading/useMediaQuery";
import { COMPACT_QUERY } from "./primitives";
import { SCENE_TOP_INSETS, type SceneTopInset } from "./sceneTopInsets";

/**
 * The width of a figure from which the wide composition (960 units) is
 * drawn: there it shows at 0.94px a unit or more, so its smallest labels
 * stay within 7% of their designed size. Narrower, the compact composition
 * (540 units) is drawn instead, at the text width (article-scenes.css): from
 * 594px up it fills the figure at 1.1px a unit or more, and under that it
 * keeps 1.1px a unit and scrolls sideways (SceneViewport.tsx).
 *
 * The figure's own width decides, not the window's: between 761 and 1376px
 * the column the figure sits in is narrower than the window by a margin, or
 * by the contents list, and the wide stage shrank there to 0.74px a unit.
 */
export const WIDE_SCENE_MIN_WIDTH = 900;

export function isCompactSceneWidth(width: number): boolean {
  return width < WIDE_SCENE_MIN_WIDTH;
}

type SceneLayoutValue = {
  /** Measured from the figure's width; null until it has a width. */
  compact: boolean | null;
  inset: SceneTopInset;
};

const NO_INSET: SceneTopInset = { wide: 0, compact: 0 };

export const SceneLayoutContext = createContext<SceneLayoutValue | null>(null);

export function sceneTopInset(id: string): SceneTopInset {
  return SCENE_TOP_INSETS[id] ?? NO_INSET;
}

/**
 * The composition a scene draws and how much of the stage's empty top band
 * its frame leaves out. Inside an article figure (BespokeMotionFigure) both
 * come from the figure; elsewhere (the scene lab, a player on its own) the
 * composition follows the window, as it always did, and nothing is cropped.
 */
export function useSceneLayout(): { compact: boolean; top: number } {
  const value = use(SceneLayoutContext);
  const viewportCompact = useMediaQuery(COMPACT_QUERY);
  const compact = value?.compact ?? viewportCompact;
  return { compact, top: value ? value.inset[compact ? "compact" : "wide"] : 0 };
}

/**
 * Whether the figure held by `ref` is narrower than the wide stage needs.
 * Measured before the first paint and again whenever its width changes, so
 * a figure is never painted in one composition and swapped for the other a
 * frame later. Null while the element has no width (nothing laid out).
 */
export function useCompactSceneWidth(ref: RefObject<HTMLElement | null>): boolean | null {
  const [compact, setCompact] = useState<boolean | null>(null);

  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) {
      return;
    }
    const measure = () => {
      const width = element.clientWidth;
      setCompact(width > 0 ? isCompactSceneWidth(width) : null);
    };
    measure();
    const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(measure);
    observer?.observe(element);
    return () => observer?.disconnect();
  }, [ref]);

  return compact;
}
