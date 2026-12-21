import { useRef, type CSSProperties, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { ArrowIcon } from "../../../../shared/components/ArrowIcon";
import { useOverflowsSideways } from "../../../reading/useOverflowsSideways";

/**
 * The stage of a scene in an article, around the player or the poster.
 *
 * The figure's width chooses the composition (sceneLayout.ts). The compact
 * one (540 units) never drops under 1.1px a unit, so its labels stay at 11px
 * and up: in a column narrower than 594px (a phone) the stage is then wider
 * than the screen and scrolls sideways inside the figure, like a listing.
 * While it does, the element that scrolls is a named, focusable group, so
 * the keyboard can scroll it too, and the figure's head says so at its right
 * for the eye, as a table's does. The crop shows the stage alone in the
 * compact composition: the narration is told under it at the page's size
 * (BespokePlayer.tsx), and full screen shows the whole composition again.
 *
 * `top` is the part of the stage's top band that the scene never draws in
 * (sceneTopInsets.ts), in stage units: the crop leaves it out, so the
 * drawing sits under the figure's head instead of a band of air below it.
 *
 * The outer box draws the focus ring over the stage (article-scenes.css):
 * the player's layers would paint over a ring drawn on the scroller itself.
 */
export function SceneViewport({ compact, top = 0, children }: { compact: boolean; top?: number; children: ReactNode }) {
  const { t } = useTranslation();
  const ref = useRef<HTMLDivElement>(null);
  const overflows = useOverflowsSideways(ref);
  const style = top > 0 ? ({ "--scene-top": top } as CSSProperties) : undefined;

  return <>
    {overflows ? <span className="scene-scroll-note" aria-hidden="true">
      {t("ui.figureScrolls")}
      <ArrowIcon direction="right" />
    </span> : null}
    <div className={`bespoke-scene-viewport${compact ? " is-compact" : ""}`} style={style}>
      <div
        ref={ref}
        className="bespoke-scene-scroll"
        {...(overflows ? { role: "group", "aria-label": t("ui.scrollableFigure"), tabIndex: 0 } : {})}
      >
        <div className="bespoke-scene-crop">{children}</div>
      </div>
    </div>
  </>;
}
