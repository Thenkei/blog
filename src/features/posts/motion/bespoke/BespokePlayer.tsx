import { useEffect, useRef, useState, type RefObject } from "react";
import { Player, type PlayerRef } from "@remotion/player";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import type { PostLocale } from "../../content/types";
import { SceneControls } from "../SceneControls";
import { COMPACT, SCENE_FPS, WIDE } from "./primitives";
import { useSceneLayout } from "./sceneLayout";
import { SceneNarration, SceneShell } from "./SceneShell";
import { SceneViewport } from "./SceneViewport";
import type { BespokeScene } from "./types";

type CompositionProps = { scene: BespokeScene; compact: boolean; locale: PostLocale; narration: boolean };

function BespokeComposition({ scene, compact, locale, narration }: CompositionProps) {
  const frame = useCurrentFrame();
  return <AbsoluteFill className="bespoke-scene-composition">
    <SceneShell scene={scene} frame={frame} compact={compact} locale={locale} showNarration={narration} />
  </AbsoluteFill>;
}

/**
 * The narration under the compact stage, at the page's size, following the
 * player frame by frame.
 */
function PageNarration({ scene, locale, playerRef, playerKey }: {
  scene: BespokeScene;
  locale: PostLocale;
  playerRef: RefObject<PlayerRef | null>;
  playerKey: string;
}) {
  const [frame, setFrame] = useState(0);

  useEffect(() => {
    const player = playerRef.current;
    if (!player) return;
    const onFrame = ({ detail }: { detail: { frame: number } }) => setFrame(detail.frame);
    setFrame(player.getCurrentFrame());
    player.addEventListener("frameupdate", onFrame);
    player.addEventListener("seeked", onFrame);
    return () => {
      player.removeEventListener("frameupdate", onFrame);
      player.removeEventListener("seeked", onFrame);
    };
  }, [playerRef, playerKey]);

  return <div className="bespoke-scene-page-narration">
    <SceneNarration scene={scene} frame={frame} locale={locale} reserve />
  </div>;
}

export default function BespokePlayer({ scene, locale }: { scene: BespokeScene; locale: PostLocale }) {
  const { compact, top } = useSceneLayout();
  const [fullscreen, setFullscreen] = useState(false);
  const playerRef = useRef<PlayerRef>(null);

  const size = compact ? COMPACT : WIDE;
  const playerKey = compact ? "compact" : "wide";

  useEffect(() => {
    const player = playerRef.current;
    if (!player) return;
    const onChange = ({ detail }: { detail: { isFullscreen: boolean } }) => setFullscreen(detail.isFullscreen);
    player.addEventListener("fullscreenchange", onChange);
    return () => player.removeEventListener("fullscreenchange", onChange);
  }, [playerKey]);

  // The compact stage is shown alone, at a readable size (SceneViewport), so
  // the narration is told under it at the page's size (PageNarration); the
  // composition keeps it for full screen.
  const narration = !compact || fullscreen;
  // The player draws no overlay of its own: SceneControls is the control row.
  return <>
    <SceneViewport compact={compact} top={top}>
      <Player
        key={playerKey}
        ref={playerRef}
        component={BespokeComposition}
        inputProps={{ scene, compact, locale, narration }}
        durationInFrames={scene.durationInFrames}
        fps={SCENE_FPS}
        compositionWidth={size.width}
        compositionHeight={size.height}
        autoPlay
        controls={false}
        loop={false}
        moveToBeginningWhenEnded={false}
        showVolumeControls={false}
        // The scenes are silent: no audio context to start (the browser
        // refuses it before a gesture and logs a warning), no audio tags.
        initiallyMuted
        numberOfSharedAudioTags={0}
        // With the shortcut on, the player focuses its play button each time
        // playback starts or stops, which pulls the reader's focus out of the
        // page when a scene scrolls into view. The button still answers Space.
        spaceKeyToPlayOrPause={false}
        allowFullscreen
        style={{ width: "100%", aspectRatio: `${size.width} / ${size.height}` }}
      />
    </SceneViewport>
    {compact ? <PageNarration scene={scene} locale={locale} playerRef={playerRef} playerKey={playerKey} /> : null}
    <SceneControls playerRef={playerRef} playerKey={playerKey} durationInFrames={scene.durationInFrames} fps={SCENE_FPS} />
  </>;
}
