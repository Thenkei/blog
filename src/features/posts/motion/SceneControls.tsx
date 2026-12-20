import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from "react";
import type { PlayerRef } from "@remotion/player";
import { useTranslation } from "react-i18next";

type Props = {
  player: RefObject<PlayerRef | null>;
  /** First frame of each step (beat or stage), in order, the first at 0. */
  stops: readonly number[];
  durationInFrames: number;
  /**
   * For controls drawn before their player exists (BespokeMotionFigure):
   * changes each time a player mounts behind `player`, so the controls follow
   * it without being remounted (a remount would drop the reader's focus).
   */
  version?: number;
  /** Asked for when there is no player yet: the figure mounts it, and it plays. */
  onRequest?: () => void;
  /** The frame the figure shows until its player is there (the still's poster frame): the step read out. */
  idleFrame?: number;
  /**
   * Frames from the start of each step (after the first) during which the
   * picture dissolves from one sentence to the next. Pause lands after them,
   * so a paused scene never holds two sentences half drawn.
   */
  settle?: number;
};

type Icon = "play" | "pause" | "replay" | "previous" | "next" | "fullscreen";

// Line icons on the 16px grid of the notebook (tokens.css, "Line icons").
const ICONS: Record<Icon, string> = {
  play: "M4.5 2.8v10.4L13 8z",
  pause: "M5 3v10M11 3v10",
  replay: "M3.2 8a4.8 4.8 0 1 0 1.4-3.4M3 2.6v2.6h2.6",
  previous: "M10 3.5L5.5 8l4.5 4.5",
  next: "M6 3.5L10.5 8L6 12.5",
  fullscreen: "M2.5 6V2.5H6M10 2.5h3.5V6M13.5 10v3.5H10M6 13.5H2.5V10",
};

function SceneIcon({ name }: { name: Icon }) {
  return <svg className="scene-control-icon" viewBox="0 0 16 16" aria-hidden="true" focusable="false">
    <path d={ICONS[name]} />
  </svg>;
}

const ACTION_LABEL = { play: "ui.scenePlay", pause: "ui.scenePause", replay: "ui.sceneReplay" } as const;

function stepAt(stops: readonly number[], frame: number) {
  let index = 0;
  stops.forEach((stop, stopIndex) => {
    if (frame >= stop) index = stopIndex;
  });
  return index;
}

/**
 * The controls of a scene, under its drawing: play, pause or replay, the step
 * being told with the steps on either side, and full screen where the browser
 * offers it. They replace the player's own overlay: words and line icons in
 * the notebook's inks, 44px targets, the focus outline of the page. Nothing
 * here moves the focus, and a step reached from the keyboard always plays.
 * Pause never stops in the middle of a dissolve between two sentences.
 * Before the player is there they read out the frame the figure shows (its
 * step; play, or replay at the very end), and taking the focus or a press
 * brings the player, which starts from the top.
 */
export function SceneControls({ player, stops, durationInFrames, version = 0, onRequest, idleFrame = 0, settle = 0 }: Props) {
  const { t } = useTranslation();
  const [playing, setPlaying] = useState(false);
  // What the controls read out, not the frame itself: a playing scene sends
  // a frame 30 times a second, and the controls change only with the step
  // or at the very end. Equal values let React skip the render.
  const [step, setStep] = useState(() => stepAt(stops, idleFrame));
  const [atEnd, setAtEnd] = useState(() => idleFrame >= durationInFrames - 1);
  const [canFullscreen, setCanFullscreen] = useState(false);
  const timeline = useRef({ stops, durationInFrames });
  useLayoutEffect(() => {
    timeline.current = { stops, durationInFrames };
  });

  useEffect(() => {
    setCanFullscreen(Boolean(document.fullscreenEnabled));
    const current = player.current;
    if (!current) return;
    const readOut = (frame: number) => {
      setStep(stepAt(timeline.current.stops, frame));
      setAtEnd(frame >= timeline.current.durationInFrames - 1);
    };
    const onPlay = () => setPlaying(true);
    const onPause = () => setPlaying(false);
    const onFrame = ({ detail }: { detail: { frame: number } }) => readOut(detail.frame);
    current.addEventListener("play", onPlay);
    current.addEventListener("pause", onPause);
    current.addEventListener("ended", onPause);
    current.addEventListener("frameupdate", onFrame);
    current.addEventListener("seeked", onFrame);
    setPlaying(current.isPlaying());
    readOut(current.getCurrentFrame());
    return () => {
      current.removeEventListener("play", onPlay);
      current.removeEventListener("pause", onPause);
      current.removeEventListener("ended", onPause);
      current.removeEventListener("frameupdate", onFrame);
      current.removeEventListener("seeked", onFrame);
    };
  }, [player, version]);

  const ended = !playing && atEnd;
  const action = playing ? "pause" : ended ? "replay" : "play";

  const toggle = () => {
    const current = player.current;
    if (!current) {
      onRequest?.();
      return;
    }
    if (playing) {
      current.pause();
      // Inside a dissolve, move on to where the new sentence is whole. Once
      // paused, the player seeks without resuming.
      const now = current.getCurrentFrame();
      const index = stepAt(stops, now);
      const from = stops[index] ?? 0;
      if (settle > 0 && index > 0 && now < from + settle) current.seekTo(Math.min(from + settle, durationInFrames - 1));
    } else {
      if (ended) current.seekTo(0);
      current.play();
    }
  };

  const go = (target: number) => {
    const current = player.current;
    const at = stops[target];
    if (!current) {
      onRequest?.();
      return;
    }
    if (at === undefined) return;
    // While playing, seekTo pauses and resumes by itself; a play() of ours on
    // top of that would leave the player's resume pending, and the scene
    // would start again from the top once it ends. Paused or ended, play
    // from the step.
    const wasPlaying = current.isPlaying();
    current.seekTo(at);
    if (!wasPlaying) current.play();
  };

  const total = stops.length;
  const atFirst = step === 0;
  const atLast = step === total - 1;

  // A keyboard reader can reach the controls before the scene has scrolled
  // into view: their focus brings the player, which keeps it.
  const onFocus = () => {
    if (!player.current) onRequest?.();
  };

  return <div className="scene-controls" role="group" aria-label={t("ui.sceneControls")} onFocus={onFocus}>
    <button type="button" className="scene-control scene-control-play" onClick={toggle}>
      <SceneIcon name={action} />
      <span className="scene-control-label">{t(ACTION_LABEL[action])}</span>
    </button>
    <div className="scene-steps">
      <button
        type="button"
        className="scene-control scene-control-step"
        aria-label={t("ui.scenePreviousStep")}
        aria-disabled={atFirst || undefined}
        onClick={() => { if (!atFirst) go(step - 1); }}
      >
        <SceneIcon name="previous" />
      </button>
      <p className="scene-step-readout">
        <span className="visually-hidden">{t("ui.sceneStep", { step: step + 1, total })}</span>
        <span aria-hidden="true">{step + 1}<span className="scene-step-total"> / {total}</span></span>
      </p>
      <button
        type="button"
        className="scene-control scene-control-step"
        aria-label={t("ui.sceneNextStep")}
        aria-disabled={atLast || undefined}
        onClick={() => { if (!atLast) go(step + 1); }}
      >
        <SceneIcon name="next" />
      </button>
    </div>
    {canFullscreen ? <button type="button" className="scene-control scene-control-fullscreen" onClick={() => (player.current ? player.current.requestFullscreen() : onRequest?.())}>
      <SceneIcon name="fullscreen" />
      <span className="scene-control-label">{t("ui.sceneFullscreen")}</span>
    </button> : null}
  </div>;
}
