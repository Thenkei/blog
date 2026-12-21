import type { PostLocale } from "../../content/types";
import { Backdrop } from "./Backdrop";
import { COMPACT, WIDE } from "./primitives";
import type { BespokeScene } from "./types";

export function activeBeatIndex(scene: BespokeScene, frame: number) {
  let index = 0;
  scene.beats.forEach((beat, beatIndex) => {
    if (frame >= beat.at) index = beatIndex;
  });
  return index;
}

// Pure frame → picture. Used by the Remotion composition and, at `posterFrame`,
// by the static poster, so both render the exact same drawing. The title and
// the narration are HTML around it (BespokeMotionFigure, SceneRoute): the
// caption names the figure, the steps under the drawing tell it.
export function SceneShell({ scene, frame, compact, locale }: {
  scene: BespokeScene;
  frame: number;
  compact: boolean;
  locale: PostLocale;
}) {
  const size = compact ? COMPACT : WIDE;
  const { Stage } = scene;

  return <div className={`bespoke-scene${compact ? " bespoke-scene-compact" : ""}`} data-beat={activeBeatIndex(scene, frame)}>
    <svg className="bespoke-scene-stage" viewBox={`0 0 ${size.width} ${size.stageHeight}`} role="presentation" aria-hidden="true">
      <Backdrop width={size.width} height={size.stageHeight} />
      <Stage frame={frame} compact={compact} locale={locale} width={size.width} height={size.stageHeight} />
    </svg>
  </div>;
}
