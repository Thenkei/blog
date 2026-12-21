import { useRef } from "react";
import { Player, type PlayerRef } from "@remotion/player";
import { FigureMotionComposition, FIGURE_DURATION, FIGURE_FPS } from "./FigureMotionComposition";
import type { FigureScene } from "./figureScenes";
import { SceneControls } from "./SceneControls";
import { COMPACT_QUERY } from "./bespoke/primitives";
import { useMediaQuery } from "../../reading/useMediaQuery";

export default function FigureMotionPlayer({ imageSrc, scene }: {
  imageSrc?: string | undefined;
  scene: FigureScene;
}) {
  const compact = useMediaQuery(COMPACT_QUERY);
  const playerRef = useRef<PlayerRef>(null);

  const playerKey = compact ? "compact" : "wide";
  // The player draws no overlay of its own: SceneControls is the control row.
  return <>
    <Player
      key={playerKey}
      ref={playerRef}
      component={FigureMotionComposition}
      inputProps={{ imageSrc, scene, compact }}
      durationInFrames={FIGURE_DURATION}
      fps={FIGURE_FPS}
      compositionWidth={compact ? 390 : 900}
      compositionHeight={compact ? 590 : 600}
      autoPlay
      controls={false}
      loop={false}
      moveToBeginningWhenEnded={false}
      showVolumeControls={false}
      // The storyboards are silent: no audio context to start (the browser
      // refuses it before a gesture and logs a warning), no audio tags.
      initiallyMuted
      numberOfSharedAudioTags={0}
      // With the shortcut on, the player focuses its play button each time
      // playback starts or stops, which pulls the reader's focus out of the
      // page when a scene scrolls into view. The button still answers Space.
      spaceKeyToPlayOrPause={false}
      allowFullscreen
      style={{ width: "100%", aspectRatio: compact ? "39 / 59" : "3 / 2" }}
    />
    <SceneControls playerRef={playerRef} playerKey={playerKey} durationInFrames={FIGURE_DURATION} fps={FIGURE_FPS} />
  </>;
}
