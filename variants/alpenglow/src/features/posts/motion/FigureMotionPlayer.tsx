import { useEffect, useRef, useState } from "react";
import { Player, type PlayerRef } from "@remotion/player";
import { FigureMotionComposition, FIGURE_DURATION, FIGURE_FPS } from "./FigureMotionComposition";
import type { FigureScene } from "./figureScenes";
import { MotionPlayerToggle } from "./MotionPlayerToggle";

export default function FigureMotionPlayer({ imageSrc, scene }: {
  imageSrc?: string | undefined;
  scene: FigureScene;
}) {
  const [compact, setCompact] = useState(false);
  const playerRef = useRef<PlayerRef>(null);

  useEffect(() => {
    const query = window.matchMedia?.("(max-width: 650px)");
    if (!query) return;
    const update = () => setCompact(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);

  return (
    <div className="motion-player" key={compact ? "compact" : "wide"}>
      <Player
        ref={playerRef}
        className="motion-player-stage"
        component={FigureMotionComposition}
        inputProps={{ imageSrc, scene, compact }}
        durationInFrames={FIGURE_DURATION}
        fps={FIGURE_FPS}
        compositionWidth={compact ? 390 : 900}
        compositionHeight={compact ? 590 : 600}
        autoPlay
        controls={false}
        clickToPlay={false}
        loop={false}
        moveToBeginningWhenEnded={false}
        // Off, so that the player never moves the focus to a control of its
        // own: with its control bar on, it focuses its play button each time
        // playback starts or stops. The toggle below is the one control.
        spaceKeyToPlayOrPause={false}
        style={{ width: "100%", aspectRatio: compact ? "39 / 59" : "3 / 2" }}
      />
      <MotionPlayerToggle playerRef={playerRef} durationInFrames={FIGURE_DURATION} />
    </div>
  );
}
