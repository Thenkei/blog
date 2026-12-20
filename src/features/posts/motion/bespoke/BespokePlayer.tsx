import { useEffect, useRef, type RefObject } from "react";
import { Player, type PlayerRef } from "@remotion/player";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import type { PostLocale } from "../../content/types";
import { COMPACT, SCENE_FPS, WIDE } from "./primitives";
import { SceneControls } from "../SceneControls";
import { useMediaQuery } from "../../../reading/useMediaQuery";
import { COMPACT_SCENE_QUERY } from "../sceneMedia";
import { BEAT_FADE, SceneShell } from "./SceneShell";
import type { BespokeScene } from "./types";

type CompositionProps = { scene: BespokeScene; compact: boolean; locale: PostLocale };

function BespokeComposition({ scene, compact, locale }: CompositionProps) {
  const frame = useCurrentFrame();
  return <AbsoluteFill className="bespoke-scene-composition">
    <SceneShell scene={scene} frame={frame} compact={compact} locale={locale} />
  </AbsoluteFill>;
}

export default function BespokePlayer({ scene, locale, player: external, onReady }: {
  scene: BespokeScene;
  locale: PostLocale;
  /** Given by a figure that draws the controls itself (BespokeMotionFigure). */
  player?: RefObject<PlayerRef | null>;
  /** Called once a player is behind `player`: on mount, and after a resize swaps the composition. */
  onReady?: () => void;
}) {
  // Read on the first render, as the still does: on a phone the player never
  // mounts wide and then remounts compact.
  const compact = useMediaQuery(COMPACT_SCENE_QUERY);
  const size = compact ? COMPACT : WIDE;
  const own = useRef<PlayerRef>(null);
  const player = external ?? own;

  useEffect(() => {
    onReady?.();
  }, [compact, onReady]);

  // The player's own overlay is off: SceneControls draws the controls under
  // the drawing, in the figure's language (here only when no figure draws
  // them). A click on the drawing still plays or pauses it.
  return <>
    <Player
      ref={player}
      key={compact ? "compact" : "wide"}
      component={BespokeComposition}
      inputProps={{ scene, compact, locale }}
      durationInFrames={scene.durationInFrames}
      fps={SCENE_FPS}
      compositionWidth={size.width}
      compositionHeight={size.height}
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
      style={{ width: "100%", aspectRatio: `${size.width} / ${size.height}` }}
    />
    {external ? null : <SceneControls key={compact ? "compact-controls" : "wide-controls"} player={player} settle={BEAT_FADE} stops={scene.beats.map((beat) => beat.at)} durationInFrames={scene.durationInFrames} />}
  </>;
}
