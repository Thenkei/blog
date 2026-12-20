import type { ReactNode } from "react";
import { SceneTransportPlaceholder } from "./bespoke/SceneRoute";
import { useCompactStage } from "./bespoke/useCompactStage";
import { FigureCaption } from "./FigureCaption";
import type { FigureScene } from "./figureScenes";
import { SceneArtwork, STORYBOARD_MARKS, STORYBOARD_POSTER_FRAME } from "./SceneArtwork";

// The storyboard: a scene told in three stations, for a figure that has no
// drawing of its own, and in place of a scene whose drawing is loading or
// failed to load. Same apparatus as a scene: the plate, the transport's line
// while the player loads, the steps, the caption.

const pad = (value: number) => String(value).padStart(2, "0");

export function StoryboardSteps({ scene, current }: {
  scene: FigureScene;
  /** Index of the station being played; absent on the still poster. */
  current?: number | undefined;
}) {
  const live = current !== undefined;
  return <ol className="native-scene-poster-steps">
    {scene.stages.map((stage, index) => <li
      key={`${index}-${stage.heading}`}
      data-state={live ? (index < current ? "passed" : index === current ? "current" : "ahead") : undefined}
      aria-current={live && index === current ? "step" : undefined}
    >
      <span>{pad(index + 1)}</span>
      <strong>{stage.heading}</strong>
      <small>{stage.detail}</small>
    </li>)}
  </ol>;
}

/**
 * "still" (reduced motion, print, a failure): the three stations reached.
 * "waiting": the first frame of the film about to play, at the size the
 * player will have, with the transport's line, so nothing moves when it lands.
 */
export function NativeSceneMedia({ scene, imageSrc, mode }: {
  scene: FigureScene;
  imageSrc?: string | undefined;
  mode: "still" | "waiting";
}) {
  // The drawing keeps the player's proportions (figures.css): 900×430, or
  // 540×520 on a phone while it waits to play.
  const compact = useCompactStage() && mode === "waiting";

  return <>
    <div className="bespoke-scene-plate native-scene-plate">
      <SceneArtwork scene={scene} frame={mode === "waiting" ? 0 : STORYBOARD_POSTER_FRAME} compact={compact} imageSrc={imageSrc} />
    </div>
    {mode === "waiting" ? <SceneTransportPlaceholder marks={STORYBOARD_MARKS} /> : null}
    <StoryboardSteps scene={scene} />
  </>;
}

export function NativeScenePoster({ scene, caption, imageSrc, mode = "still" }: {
  scene: FigureScene;
  caption: ReactNode;
  imageSrc?: string | undefined;
  mode?: "still" | "waiting";
}) {
  return <figure className="post-visual native-scene-poster" aria-label={scene.title}>
    <NativeSceneMedia scene={scene} imageSrc={imageSrc} mode={mode} />
    <FigureCaption title={scene.title} caption={caption} />
  </figure>;
}
