import { useEffect, useState, type RefObject } from "react";
import { useTranslation } from "react-i18next";
import type { PlayerRef } from "@remotion/player";

type PlaybackState = "playing" | "paused" | "ended";

/**
 * The one control of a motion figure (figures.css, "Motion player"): an open
 * ring under the plate, on the caption's first line, that pauses, plays and,
 * once the animation has ended, plays it again from the start. It replaces
 * the player's own control bar, so it follows the player's events rather than
 * its own clicks: autoplay, the end of the animation and a remount all show.
 */
export function MotionPlayerToggle({ playerRef, durationInFrames }: {
  playerRef: RefObject<PlayerRef | null>;
  durationInFrames: number;
}) {
  const { t } = useTranslation();
  const [state, setState] = useState<PlaybackState>("paused");

  useEffect(() => {
    const player = playerRef.current;
    if (!player) return;
    const settle = () => setState(player.getCurrentFrame() >= durationInFrames - 1 ? "ended" : "paused");
    const onPlay = () => setState("playing");
    const onEnded = () => setState("ended");
    player.addEventListener("play", onPlay);
    player.addEventListener("pause", settle);
    player.addEventListener("ended", onEnded);
    if (player.isPlaying()) onPlay();
    return () => {
      player.removeEventListener("play", onPlay);
      player.removeEventListener("pause", settle);
      player.removeEventListener("ended", onEnded);
    };
  }, [playerRef, durationInFrames]);

  const label = t(state === "playing" ? "ui.pauseAnimation" : state === "ended" ? "ui.replayAnimation" : "ui.playAnimation");

  const toggle = () => {
    const player = playerRef.current;
    if (!player) return;
    if (state === "ended") {
      player.seekTo(0);
      player.play();
      return;
    }
    if (state === "playing") player.pause();
    else player.play();
  };

  return (
    <button type="button" className="motion-player-toggle" aria-label={label} title={label} onClick={toggle}>
      <svg viewBox="0 0 28 28" aria-hidden="true" focusable="false">
        <circle cx="14" cy="14" r="13.5" />
        {state === "playing" ? <>
          <rect x="10" y="9" width="2.25" height="10" />
          <rect x="15.75" y="9" width="2.25" height="10" />
        </> : state === "ended" ? (
          <>
            <path className="motion-player-glyph-line" d="M19.2 15.6a5.6 5.6 0 1 1-1.6-5.2" />
            <path d="M19.9 7.4v4.6h-4.6z" />
          </>
        ) : (
          <path d="M11 8.6 19.4 14 11 19.4z" />
        )}
      </svg>
    </button>
  );
}
