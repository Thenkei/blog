import { useCallback, useMemo } from "react";
import { Player } from "@remotion/player";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import type { PostLocale } from "../../content/types";
import { COMPACT, SCENE_FPS, WIDE } from "./primitives";
import { beatMarks, SceneSteps, SceneTransport } from "./SceneRoute";
import { activeBeatIndex, SceneShell } from "./SceneShell";
import type { BespokeScene } from "./types";
import { useCompactStage } from "./useCompactStage";
import { useSceneTransport } from "./useSceneTransport";

type CompositionProps = { scene: BespokeScene; compact: boolean; locale: PostLocale };

function BespokeComposition({ scene, compact, locale }: CompositionProps) {
  const frame = useCurrentFrame();
  return <AbsoluteFill className="bespoke-scene-composition">
    <SceneShell scene={scene} frame={frame} compact={compact} locale={locale} />
  </AbsoluteFill>;
}

/**
 * The playing figure: the drawing in a Remotion player without its own
 * controls, then the transport and the steps (SceneRoute), driven by the
 * player's events. Only the fill of the time line is written on each frame
 * (a transform); the step and the control change at their boundaries.
 */
export default function BespokePlayer({ scene, locale }: { scene: BespokeScene; locale: PostLocale }) {
  const compact = useCompactStage();
  const stepAt = useCallback((frame: number) => activeBeatIndex(scene, frame), [scene]);
  const { playerRef, fillRef, step, status, toggle } = useSceneTransport({
    last: scene.durationInFrames - 1,
    stepAt,
    remount: compact,
  });
  const marks = useMemo(() => beatMarks(scene), [scene]);
  const size = compact ? COMPACT : WIDE;

  return <>
    <div className="bespoke-scene-plate">
      <Player
        key={compact ? "compact" : "wide"}
        ref={playerRef}
        component={BespokeComposition}
        inputProps={{ scene, compact, locale }}
        durationInFrames={scene.durationInFrames}
        fps={SCENE_FPS}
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
    <SceneTransport title={scene.title[locale]} status={status} onToggle={toggle} marks={marks} fillRef={fillRef} />
    <SceneSteps scene={scene} locale={locale} current={step} />
  </>;
}
