import { Player } from "@remotion/player";
import { SceneTransport } from "./bespoke/SceneRoute";
import { useCompactStage } from "./bespoke/useCompactStage";
import { useSceneTransport } from "./bespoke/useSceneTransport";
import { FigureMotionComposition, FIGURE_DURATION, FIGURE_FPS } from "./FigureMotionComposition";
import type { FigureScene } from "./figureScenes";
import { StoryboardSteps } from "./NativeScenePoster";
import { STORYBOARD_COMPACT, STORYBOARD_MARKS, STORYBOARD_WIDE, stationAt } from "./SceneArtwork";

/** The storyboard playing: the drawing, the transport, the three steps. */
export default function FigureMotionPlayer({ imageSrc, scene }: {
  imageSrc?: string | undefined;
  scene: FigureScene;
}) {
  const compact = useCompactStage();
  const { playerRef, fillRef, step, status, toggle } = useSceneTransport({
    last: FIGURE_DURATION - 1,
    stepAt: stationAt,
    remount: compact,
  });
  const size = compact ? STORYBOARD_COMPACT : STORYBOARD_WIDE;

  return <>
    <div className="bespoke-scene-plate native-scene-plate">
      <Player
        key={compact ? "compact" : "wide"}
        ref={playerRef}
        component={FigureMotionComposition}
        inputProps={{ imageSrc, scene, compact }}
        durationInFrames={FIGURE_DURATION}
        fps={FIGURE_FPS}
        compositionWidth={size.width}
        compositionHeight={size.height}
        autoPlay
        controls={false}
        clickToPlay={false}
        loop={false}
        moveToBeginningWhenEnded={false}
        // With the shortcut on, the player focuses itself each time playback
        // starts or stops, which pulls the reader's focus out of the page when
        // a scene scrolls into view. The control under the drawing plays and
        // pauses.
        spaceKeyToPlayOrPause={false}
        style={{ width: "100%", aspectRatio: `${size.width} / ${size.height}` }}
      />
    </div>
    <SceneTransport title={scene.title} status={status} onToggle={toggle} marks={STORYBOARD_MARKS} fillRef={fillRef} />
    <StoryboardSteps scene={scene} current={step} />
  </>;
}
