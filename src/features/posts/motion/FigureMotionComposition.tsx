import { AbsoluteFill, useCurrentFrame } from "remotion";
import type { FigureScene } from "./figureScenes";
import { SceneArtwork, STORYBOARD_FRAMES } from "./SceneArtwork";

export const FIGURE_FPS = 30;
export const FIGURE_DURATION = STORYBOARD_FRAMES;

// The drawing only: the steps and the transport are HTML under it
// (FigureMotionPlayer), as for a scene.
export function FigureMotionComposition({ scene, compact, imageSrc }: {
  scene: FigureScene;
  compact: boolean;
  imageSrc?: string | undefined;
}) {
  const frame = useCurrentFrame();

  return <AbsoluteFill className="native-scene-composition">
    <SceneArtwork scene={scene} frame={frame} compact={compact} imageSrc={imageSrc} />
  </AbsoluteFill>;
}
