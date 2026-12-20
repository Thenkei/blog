import { useEffect, useRef, useState } from "react";
import { Player, type PlayerRef } from "@remotion/player";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import type { PostLocale } from "../../content/types";
import { MotionPlayerToggle } from "../MotionPlayerToggle";
import { COMPACT, COMPACT_SCENE_QUERY, SCENE_FPS, WIDE } from "./primitives";
import { SceneShell } from "./SceneShell";
import type { BespokeScene } from "./types";

type CompositionProps = { scene: BespokeScene; compact: boolean; locale: PostLocale };

function BespokeComposition({ scene, compact, locale }: CompositionProps) {
  const frame = useCurrentFrame();
  return <AbsoluteFill className="bespoke-scene-composition">
    <SceneShell scene={scene} frame={frame} compact={compact} locale={locale} />
  </AbsoluteFill>;
}

export default function BespokePlayer({ scene, locale }: { scene: BespokeScene; locale: PostLocale }) {
  // Known from the first render, like its stand-in's (BespokeMotionFigure):
  // the player does not start wide on a phone and remount a moment later.
  const [compact, setCompact] = useState(() => window.matchMedia?.(COMPACT_SCENE_QUERY)?.matches === true);
  const playerRef = useRef<PlayerRef>(null);

  useEffect(() => {
    const query = window.matchMedia?.(COMPACT_SCENE_QUERY);
    if (!query) return;
    const update = () => setCompact(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);

  const size = compact ? COMPACT : WIDE;
  // The narration strip shows the progress; the toggle is the only control
  // (figures.css, "Motion player"). The key remounts both on a change of
  // composition, so the toggle follows the new player.
  return (
    <div className="motion-player" key={compact ? "compact" : "wide"}>
      <Player
        ref={playerRef}
        className="motion-player-stage"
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
        // Off, so that the player never moves the focus to a control of its
        // own: with its control bar on, it focuses its play button each time
        // playback starts or stops. The toggle below is the one control.
        spaceKeyToPlayOrPause={false}
        style={{ width: "100%", aspectRatio: `${size.width} / ${size.height}` }}
      />
      <MotionPlayerToggle playerRef={playerRef} durationInFrames={scene.durationInFrames} />
    </div>
  );
}
