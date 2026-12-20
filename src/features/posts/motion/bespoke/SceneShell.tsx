import type { PostLocale } from "../../content/types";
import { bindFrenchPunctuation } from "../../postIndex";
import { Backdrop } from "./Backdrop";
import { COMPACT, easeOut, StillFrame, WIDE } from "./primitives";
import type { BespokeScene } from "./types";

export function activeBeatIndex(scene: BespokeScene, frame: number) {
  let index = 0;
  scene.beats.forEach((beat, beatIndex) => {
    if (frame >= beat.at) index = beatIndex;
  });
  return index;
}

const BEAT_FADE = 16;

/**
 * The narration of a scene at one frame: the beats as a ruled line of
 * segments (the one being told grows in the signal), then the beat's number
 * and its sentence, the previous one fading out. Drawn inside the
 * composition, and on a phone under the stage at the page's own size
 * (BespokePlayer.tsx). `reserve` keeps every sentence in the box, unseen, so
 * its height is the longest one's and the page under it never moves.
 */
export function SceneNarration({ scene, frame, locale, reserve = false }: {
  scene: BespokeScene;
  frame: number;
  locale: PostLocale;
  reserve?: boolean;
}) {
  const beatIndex = activeBeatIndex(scene, frame);
  const beat = scene.beats[beatIndex]!;
  const previous = beatIndex > 0 ? scene.beats[beatIndex - 1] : undefined;
  const beatIn = easeOut(frame, beat.at, beat.at + BEAT_FADE);

  return <div className="bespoke-scene-narration">
    <div className="bespoke-scene-segments" aria-hidden="true">
      {scene.beats.map((item, index) => {
        const end = scene.beats[index + 1]?.at ?? scene.durationInFrames;
        const fill = Math.max(0, Math.min(1, (frame - item.at) / Math.max(1, end - item.at)));
        return <span key={item.at} className={index === beatIndex ? "is-active" : undefined}><i style={{ transform: `scaleX(${fill})` }} /></span>;
      })}
    </div>
    <div className="bespoke-scene-caption">
      <span className="bespoke-scene-beat-index">{String(beatIndex + 1).padStart(2, "0")}</span>
      <div className="bespoke-scene-lines">
        {reserve ? scene.beats.map((item) => <p key={item.at} className="bespoke-scene-line-reserve" aria-hidden="true">{bindFrenchPunctuation(item.text[locale], locale)}</p>) : null}
        {previous && beatIn < 1 ? <p aria-hidden="true" style={{ opacity: 1 - beatIn, transform: `translateY(${-10 * beatIn}px)` }}>{bindFrenchPunctuation(previous.text[locale], locale)}</p> : null}
        <p style={{ opacity: previous ? beatIn : 1, transform: `translateY(${previous ? 12 * (1 - beatIn) : 0}px)` }}>{bindFrenchPunctuation(beat.text[locale], locale)}</p>
      </div>
    </div>
  </div>;
}

// Pure frame → picture. Used by the Remotion composition and, at `posterFrame`,
// by the static poster, so both render the exact same drawing (`still` only
// leaves out the marks that need motion to read, such as pulse rings).
export function SceneShell({ scene, frame, compact, locale, showNarration = true, still = false }: {
  scene: BespokeScene;
  frame: number;
  compact: boolean;
  locale: PostLocale;
  showNarration?: boolean;
  still?: boolean;
}) {
  const size = compact ? COMPACT : WIDE;
  const beatIndex = activeBeatIndex(scene, frame);
  const { Stage } = scene;

  return <div className={`bespoke-scene${compact ? " bespoke-scene-compact" : ""}`} data-beat={beatIndex}>
    <svg className="bespoke-scene-stage" viewBox={`0 0 ${size.width} ${size.stageHeight}`} role="presentation" aria-hidden="true">
      <Backdrop frame={frame} width={size.width} height={size.stageHeight} />
      <StillFrame value={still}>
        <Stage frame={frame} compact={compact} locale={locale} width={size.width} height={size.stageHeight} />
      </StillFrame>
    </svg>
    <div className="bespoke-scene-kicker"><i aria-hidden="true" />{bindFrenchPunctuation(scene.title[locale], locale)}</div>
    {showNarration ? <SceneNarration scene={scene} frame={frame} locale={locale} /> : null}
  </div>;
}
