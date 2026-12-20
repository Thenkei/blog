import { useRef } from "react";
import { Player, type PlayerRef } from "@remotion/player";
import { FigureMotionComposition, FIGURE_DURATION, FIGURE_FPS, STAGE_FRAMES } from "./FigureMotionComposition";
import type { FigureScene } from "./figureScenes";
import { SceneControls } from "./SceneControls";
import { useMediaQuery } from "../../reading/useMediaQuery";
import { COMPACT_SCENE_QUERY } from "./sceneMedia";

const STOPS = [0, STAGE_FRAMES, STAGE_FRAMES * 2];

export default function FigureMotionPlayer({ imageSrc, scene }: {
  imageSrc?: string | undefined;
  scene: FigureScene;
}) {
  const compact = useMediaQuery(COMPACT_SCENE_QUERY);
  const player = useRef<PlayerRef>(null);
  // As in BespokePlayer: the controls are drawn under the composition.
  return <>
    <Player
      ref={player}
      key={compact ? "compact" : "wide"}
      component={FigureMotionComposition}
      inputProps={{ imageSrc, scene, compact }}
      durationInFrames={FIGURE_DURATION}
      fps={FIGURE_FPS}
      compositionWidth={compact ? 390 : 900}
      compositionHeight={compact ? 590 : 600}
      autoPlay
      controls={false}
      clickToPlay
      loop={false}
      moveToBeginningWhenEnded={false}
      showVolumeControls={false}
      // With the shortcut on, the player focuses its play button each time
      // playback starts or stops, which pulls the reader's focus out of the
      // page when a scene scrolls into view. The button still answers Space.
      spaceKeyToPlayOrPause={false}
      allowFullscreen
      style={{ width: "100%", aspectRatio: compact ? "39 / 59" : "3 / 2" }}
    />
    <SceneControls key={compact ? "compact-controls" : "wide-controls"} player={player} stops={STOPS} durationInFrames={FIGURE_DURATION} />
  </>;
}
