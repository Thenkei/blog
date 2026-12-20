import type { ReactNode, RefObject } from "react";
import type { ThemeMode } from "../../../app/providers/ThemeProvider";

/**
 * The stage of each scene: the shell that gives the journey its scroll, the
 * sticky stage pinned under the header, the hero copy (its title block on a
 * wide plate, on the page above the plate when compact), and the notes that
 * follow a compact plate. No scene code here: the plate and the camera come
 * with TrailHero and SpaceHero, each its own chunk, and until one has
 * arrived ParallaxHero sets the same stage without its plate, so the page
 * does not move when it does.
 */
type SceneStageProps = {
  compact: boolean;
  themeMode: ThemeMode;
  heroContent: ReactNode;
  shellRef?: RefObject<HTMLElement | null>;
  stageRef?: RefObject<HTMLElement | null>;
  /** The plate (TrailPlate, SpacePlate), once its chunk is there. */
  plate?: ReactNode;
  /** After a compact plate: the legend in words. */
  notes?: ReactNode;
};

/**
 * Trail: a printed plate pinned under the header while the camera walks the
 * route. Wide, the copy is the plate's title block and the caption and
 * legend are set on the sheet; compact, the copy stands on the page above
 * the plate, the caption and the profile are pinned under it, and the rest
 * of the legend follows the scene as plain text.
 */
export function TrailStage({ compact, themeMode, heroContent, shellRef, stageRef, plate, notes }: SceneStageProps) {
  return (
    <>
      {compact ? <div className="mountain-hero-head">{heroContent}</div> : null}
      <section className="mountain-camera-shell" data-layout={compact ? "compact" : "wide"} ref={shellRef}>
        <div className="mountain-camera-sticky">
          <section
            key="mountain-camera"
            className="parallax-container mountain-camera-stage"
            data-hero-theme={themeMode}
            ref={stageRef}
          >
            {compact ? null : heroContent}
            {plate}
          </section>
        </div>
      </section>
      {compact && notes ? <div className="mountain-plate-notes">{notes}</div> : null}
    </>
  );
}

/**
 * Space: Chart II pinned under the header while the camera flies the course
 * past the Logbook's three fixes to periapsis. Wide, the copy is the chart's
 * title block and the caption and legend are set on the sheet; compact, the
 * copy stands on the page above the plate, the caption is pinned under it,
 * and the legend's key follows the scene.
 */
export function SpaceStage({ compact, themeMode, heroContent, shellRef, stageRef, plate, notes }: SceneStageProps) {
  return (
    <>
      {compact ? <div className="rocket-hero-head">{heroContent}</div> : null}
      <section className="rocket-camera-shell" data-layout={compact ? "compact" : "wide"} ref={shellRef}>
        <div className="rocket-camera-sticky">
          <section
            key="rocket-camera"
            className="parallax-container rocket-camera-stage"
            data-hero-theme={themeMode}
            ref={stageRef}
          >
            {compact ? null : heroContent}
            {plate}
          </section>
        </div>
      </section>
      {compact && notes ? <div className="rocket-plate-notes">{notes}</div> : null}
    </>
  );
}
