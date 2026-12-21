import { useCallback, useEffect, useRef, useState } from "react";
import type { PlayerRef } from "@remotion/player";
import type { TransportStatus } from "./SceneRoute";

/**
 * Drives a figure's transport from its Remotion player: the fill of the time
 * line (a transform written on each frame, nothing else re-renders), the step
 * being told (`stepAt` maps a frame to it; changes only at a boundary) and the
 * state of the control. `remount` is whatever remounts the player (its key),
 * so the listeners follow the new instance. `stepAt` must be stable.
 */
export function useSceneTransport({ last, stepAt, remount }: {
  last: number;
  stepAt: (frame: number) => number;
  remount: unknown;
}) {
  const playerRef = useRef<PlayerRef>(null);
  const fillRef = useRef<HTMLSpanElement>(null);
  const [step, setStep] = useState(0);
  const [status, setStatus] = useState<TransportStatus>("paused");

  useEffect(() => {
    const player = playerRef.current;
    if (!player) return;
    const show = (frame: number) => {
      fillRef.current?.style.setProperty("transform", `scaleX(${Math.min(1, frame / Math.max(1, last))})`);
      setStep(stepAt(frame));
    };
    const onFrame = ({ detail }: { detail: { frame: number } }) => show(detail.frame);
    const onPlay = () => setStatus("playing");
    const onPause = () => setStatus(player.getCurrentFrame() >= last ? "ended" : "paused");
    const onEnded = () => setStatus("ended");
    player.addEventListener("frameupdate", onFrame);
    player.addEventListener("play", onPlay);
    player.addEventListener("pause", onPause);
    player.addEventListener("ended", onEnded);
    // The player may have started (autoplay) before these listeners were set.
    show(player.getCurrentFrame());
    setStatus(player.isPlaying() ? "playing" : player.getCurrentFrame() >= last ? "ended" : "paused");
    return () => {
      player.removeEventListener("frameupdate", onFrame);
      player.removeEventListener("play", onPlay);
      player.removeEventListener("pause", onPause);
      player.removeEventListener("ended", onEnded);
    };
  }, [remount, last, stepAt]);

  const toggle = useCallback(() => {
    const player = playerRef.current;
    if (!player) return;
    // play() at the last frame starts again from the first one.
    if (player.isPlaying()) player.pause();
    else player.play();
  }, []);

  return { playerRef, fillRef, step, status, toggle };
}
