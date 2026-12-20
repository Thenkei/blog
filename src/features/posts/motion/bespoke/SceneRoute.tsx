import type { Ref } from "react";
import { useTranslation } from "react-i18next";
import type { PostLocale } from "../../content/types";
import type { BespokeScene } from "./types";

// The apparatus under a scene's drawing, shared by the still poster and the
// player so the figure keeps its height when one replaces the other:
//   - the transport, a line with the play control on it as a ring (the mark of
//     the site), the time running along it, a tick where each step begins;
//   - the steps, the scene's narration as an ordered list. While the film runs
//     the current step is in ink and marked aria-current="step".
// Under reduced motion there is no transport: the drawing is the poster frame
// and every step is listed.

const pad = (value: number) => String(value).padStart(2, "0");

export function SceneSteps({ scene, locale, current }: {
  scene: BespokeScene;
  locale: PostLocale;
  /** Index of the step being played; absent on the still poster. */
  current?: number | undefined;
}) {
  const live = current !== undefined;
  return <ol className="bespoke-scene-beats">
    {scene.beats.map((beat, index) => <li
      key={beat.at}
      data-state={live ? (index < current ? "passed" : index === current ? "current" : "ahead") : undefined}
      aria-current={live && index === current ? "step" : undefined}
    >
      <span className="bespoke-scene-beat-index">{pad(index + 1)}</span>
      <p>{beat.text[locale]}</p>
    </li>)}
  </ol>;
}

/** Where each step after the first begins, as a share of the film (0 to 1). */
export function beatMarks(scene: BespokeScene) {
  const last = Math.max(1, scene.durationInFrames - 1);
  return scene.beats.slice(1).map((beat) => beat.at / last);
}

/** The time line of a scene: where each step begins, and how far the film has run. */
export function SceneTimeline({ marks, fillRef }: { marks: readonly number[]; fillRef?: Ref<HTMLSpanElement> | undefined }) {
  return <span className="bespoke-scene-timeline" aria-hidden="true">
    {marks.map((mark) => <span key={mark} className="bespoke-scene-tick" style={{ left: `${mark * 100}%` }} />)}
    <span ref={fillRef} className="bespoke-scene-timeline-fill" />
  </span>;
}

/** The transport's place while the player loads: same line, no control yet. */
export function SceneTransportPlaceholder({ marks }: { marks: readonly number[] }) {
  return <div className="bespoke-scene-transport is-waiting" aria-hidden="true">
    <span className="bespoke-scene-toggle" />
    <SceneTimeline marks={marks} />
  </div>;
}

export type TransportStatus = "playing" | "paused" | "ended";

/** The transport of a playing figure: the control, then the time line. */
export function SceneTransport({ title, status, onToggle, marks, fillRef }: {
  /** The figure's title, for the control's name. */
  title: string;
  status: TransportStatus;
  onToggle: () => void;
  marks: readonly number[];
  fillRef: Ref<HTMLSpanElement>;
}) {
  const { t } = useTranslation();
  const label = status === "playing"
    ? t("ui.figurePause", { title })
    : status === "ended" ? t("ui.figureReplay", { title }) : t("ui.figurePlay", { title });

  return <div className="bespoke-scene-transport" data-status={status}>
    <button type="button" className="bespoke-scene-toggle" aria-label={label} onClick={onToggle}>
      <TransportGlyph status={status} />
    </button>
    <SceneTimeline marks={marks} fillRef={fillRef} />
  </div>;
}

/** The glyph inside the ring: pause while playing, play when paused, replay at the end. */
export function TransportGlyph({ status }: { status: TransportStatus }) {
  return <svg className="bespoke-scene-glyph" viewBox="0 0 20 20" aria-hidden="true" focusable="false">
    {status === "playing"
      ? <path d="M6.6 5.6h2.3v8.8H6.6zM11.1 5.6h2.3v8.8h-2.3z" />
      : status === "paused"
        ? <path d="M7.4 5.3v9.4l7.3-4.7z" />
        : <>
          <path className="bespoke-scene-glyph-line" d="M5.3 7.4A5.3 5.3 0 1 1 4.7 10.2" />
          <path d="M3.4 4.6l.9 4.1 4-1.2z" />
        </>}
  </svg>;
}
