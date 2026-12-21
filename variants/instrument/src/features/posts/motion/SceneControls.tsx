import { useEffect, useState, type RefObject, type SyntheticEvent } from "react";
import type { PlayerRef } from "@remotion/player";
import { useTranslation } from "react-i18next";

type PlayState = "playing" | "paused" | "ended";

const formatTime = (seconds: number) => {
  const whole = Math.max(0, Math.floor(seconds));
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, "0")}`;
};

function canGoFullscreen() {
  if (typeof document === "undefined") return false;
  const doc = document as Document & { webkitFullscreenEnabled?: boolean };
  return Boolean(doc.fullscreenEnabled ?? doc.webkitFullscreenEnabled);
}

/**
 * The control row under an animated figure, in place of the player's own
 * overlay: play, pause or replay, the time in mono, and full screen where the
 * browser allows it. Native buttons, 44px tall, never focused by script: a
 * reader's focus stays where the reader put it.
 */
export function SceneControls({ playerRef, playerKey, durationInFrames, fps }: {
  playerRef: RefObject<PlayerRef | null>;
  /** Changes when the player is replaced (wide ↔ compact): subscribe again. */
  playerKey: string;
  durationInFrames: number;
  fps: number;
}) {
  const { t } = useTranslation();
  const [state, setState] = useState<PlayState>("paused");
  const [second, setSecond] = useState(0);
  const [fullscreen] = useState(canGoFullscreen);

  useEffect(() => {
    const player = playerRef.current;
    if (!player) return;
    const last = durationInFrames - 1;
    const sync = () => setState(player.isPlaying() ? "playing" : player.getCurrentFrame() >= last ? "ended" : "paused");
    const onFrame = ({ detail }: { detail: { frame: number } }) => setSecond(Math.floor(detail.frame / fps));
    const onEnded = () => setState("ended");
    sync();
    setSecond(Math.floor(player.getCurrentFrame() / fps));
    player.addEventListener("play", sync);
    player.addEventListener("pause", sync);
    player.addEventListener("ended", onEnded);
    player.addEventListener("seeked", onFrame);
    player.addEventListener("frameupdate", onFrame);
    return () => {
      player.removeEventListener("play", sync);
      player.removeEventListener("pause", sync);
      player.removeEventListener("ended", onEnded);
      player.removeEventListener("seeked", onFrame);
      player.removeEventListener("frameupdate", onFrame);
    };
  }, [playerRef, playerKey, durationInFrames, fps]);

  const toggle = (event: SyntheticEvent) => {
    const player = playerRef.current;
    if (!player) return;
    if (state === "ended") {
      player.seekTo(0);
      player.play(event);
    } else if (player.isPlaying()) {
      player.pause();
    } else {
      player.play(event);
    }
  };

  const action = state === "playing" ? "pause" : state === "ended" ? "replay" : "play";
  const label = { pause: t("ui.figurePause"), replay: t("ui.figureReplay"), play: t("ui.figurePlay") }[action];
  const word = { pause: t("ui.figurePauseShort"), replay: t("ui.figureReplayShort"), play: t("ui.figurePlayShort") }[action];

  return <div className="scene-controls">
    <button type="button" className="scene-control scene-control-play" data-action={action} aria-label={label} onClick={toggle}>
      <ControlIcon action={action} />
      <span aria-hidden="true">{word}</span>
    </button>
    <span className="scene-controls-time" aria-hidden="true">
      {formatTime(second)}<span className="scene-controls-sep">/</span>{formatTime(durationInFrames / fps)}
    </span>
    {fullscreen ? <button type="button" className="scene-control scene-control-fullscreen" aria-label={t("ui.figureFullscreen")} onClick={() => playerRef.current?.requestFullscreen()}>
      <ControlIcon action="fullscreen" />
      <span aria-hidden="true">{t("ui.figureFullscreenShort")}</span>
    </button> : null}
  </div>;
}

function ControlIcon({ action }: { action: "play" | "pause" | "replay" | "fullscreen" }) {
  return <svg className="scene-control-icon" viewBox="0 0 14 14" aria-hidden="true" focusable="false">
    {action === "play" ? <path d="M3.5 2v10l8.5-5z" fill="currentColor" /> : null}
    {action === "pause" ? <path d="M3.5 2.5h2.5v9H3.5zM8 2.5h2.5v9H8z" fill="currentColor" /> : null}
    {action === "replay" ? <>
      <path d="M2.5 7a4.5 4.5 0 1 0 1.32-3.18" fill="none" stroke="currentColor" strokeWidth="1.5" />
      <path d="M2 1.5v3.5h3.5" fill="none" stroke="currentColor" strokeWidth="1.5" />
    </> : null}
    {action === "fullscreen" ? <path d="M1.75 5V1.75H5M9 1.75h3.25V5M12.25 9v3.25H9M5 12.25H1.75V9" fill="none" stroke="currentColor" strokeWidth="1.5" /> : null}
  </svg>;
}
