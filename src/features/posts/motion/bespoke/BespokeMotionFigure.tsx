import { isValidElement, lazy, Suspense, use, useCallback, useRef, useState, type ReactNode } from "react";
import type { PlayerRef } from "@remotion/player";
import { useTranslation } from "react-i18next";
import { normalizeLocale } from "../../../../shared/routing";
import type { PostLocale } from "../../content/types";
import { FigureErrorBoundary } from "../InlineMotionFigure";
import { SceneControls } from "../SceneControls";
import { useMotionGate } from "../useMotionGate";
import { useMediaQuery } from "../../../reading/useMediaQuery";
import { COMPACT_SCENE_QUERY } from "../sceneMedia";
import { loadBespokeScene } from "./registry";
import { BEAT_FADE, SceneShell } from "./SceneShell";
import type { BespokeScene } from "./types";

const BespokePlayer = lazy(() => import("./BespokePlayer"));

type Props = {
  id: string;
  /** Article-provided caption (MDX children); falls back to the scene's own caption. */
  caption?: ReactNode;
};

/**
 * The player's box before the player: the drawing and its narration strip at
 * the poster frame, in the proportions of the composition. With the controls
 * under it, nothing below moves when the player takes its place, so a jump
 * through the contents lands where it aimed. Assistive technology reads the
 * beats, as in the poster.
 */
function SceneStill({ scene, locale }: { scene: BespokeScene; locale: PostLocale }) {
  const compact = useMediaQuery(COMPACT_SCENE_QUERY);

  return <div className="bespoke-scene-still">
    <div className={`bespoke-scene-still-frame${compact ? " bespoke-scene-still-compact" : ""}`} aria-hidden="true">
      <SceneShell scene={scene} frame={scene.posterFrame} compact={compact} locale={locale} />
    </div>
    <ol className="bespoke-scene-beats visually-hidden">
      {scene.beats.map((beat) => <li key={beat.at}>{beat.text[locale]}</li>)}
    </ol>
  </div>;
}

/** Static drawing plus the narration as an ordered text alternative. */
function PosterMedia({ scene, locale }: { scene: BespokeScene; locale: PostLocale }) {
  const compact = useMediaQuery(COMPACT_SCENE_QUERY);

  return <div className="bespoke-scene-poster">
    <SceneShell scene={scene} frame={scene.posterFrame} compact={compact} locale={locale} showNarration={false} />
    <ol className="bespoke-scene-beats">
      {scene.beats.map((beat, index) => <li key={beat.at}>
        <span>{index + 1}</span>
        <p>{beat.text[locale]}</p>
      </li>)}
    </ol>
  </div>;
}

export function BespokePoster({ scene, locale, caption }: { scene: BespokeScene; locale: PostLocale; caption?: ReactNode }) {
  return <figure className="post-visual bespoke-scene-figure" aria-label={scene.title[locale]}>
    <PosterMedia scene={scene} locale={locale} />
    <Caption scene={scene} locale={locale} caption={caption} />
  </figure>;
}

function Caption({ scene, locale, caption }: { scene: BespokeScene; locale: PostLocale; caption?: ReactNode }) {
  if (isValidElement(caption) && caption.type === "figcaption") return caption;
  return <figcaption>{caption ?? scene.caption[locale]}</figcaption>;
}

// One <figure> for the whole life of the scene: only its media swaps (still →
// player, or to the poster if the player fails). Replacing the figure itself
// would drop a screen reader's reading position right as the reader scrolls
// in, and detach any reference held to it. With reduced motion the poster is
// the figure for good.
//
// The controls are the figure's, not the player's: they are there before the
// player and stay the same elements when it mounts, so a keyboard reader can
// reach them before the scene has scrolled into view, and keeps the focus on
// them while the player arrives. Focusing them, or pressing one, mounts the
// player.
function LoadedFigure({ id, caption, locale, animate, reduceMotion, reveal }: Props & {
  locale: PostLocale;
  animate: boolean;
  reduceMotion: boolean;
  reveal: () => void;
}) {
  const scene = use(loadBespokeScene(id));
  const player = useRef<PlayerRef>(null);
  const [playerVersion, setPlayerVersion] = useState(0);
  const onPlayerReady = useCallback(() => setPlayerVersion((version) => version + 1), []);
  const poster = <PosterMedia scene={scene} locale={locale} />;
  const still = <SceneStill scene={scene} locale={locale} />;
  return <>
    <figure className={`post-visual bespoke-scene-figure${reduceMotion ? "" : " inline-motion-figure"}`} aria-label={scene.title[locale]}>
      {reduceMotion
        ? poster
        : <FigureErrorBoundary key={id} fallback={poster} id={id}>
          {animate
            ? <Suspense fallback={still}>
              <BespokePlayer scene={scene} locale={locale} player={player} onReady={onPlayerReady} />
            </Suspense>
            : still}
          <SceneControls
            player={player}
            version={playerVersion}
            onRequest={reveal}
            idleFrame={scene.posterFrame}
            settle={BEAT_FADE}
            stops={scene.beats.map((beat) => beat.at)}
            durationInFrames={scene.durationInFrames}
          />
        </FigureErrorBoundary>}
      <Caption scene={scene} locale={locale} caption={caption} />
    </figure>
    {/* Print hides the still or the player and shows this static copy instead. */}
    {reduceMotion ? null : <div className="inline-motion-print" aria-hidden="true"><BespokePoster scene={scene} locale={locale} caption={caption} /></div>}
  </>;
}

export function BespokeMotionFigure({ id, caption, fallback }: Props & { fallback: ReactNode }) {
  const { i18n } = useTranslation();
  const locale = normalizeLocale(i18n.resolvedLanguage ?? i18n.language);
  const { ref, animate, reduceMotion, reveal } = useMotionGate(id);

  // `article-wide`: in an article the figure reaches over the margin column
  // (article.css), so a 960px scene is drawn at 0.9 of its size, not 0.68.
  return <div ref={ref} className="inline-motion-root article-wide" data-inline-motion={id} data-motion-scene="bespoke">
    {/* The generic storyboard doubles as loading state and chunk-failure fallback. */}
    <FigureErrorBoundary key={id} fallback={fallback} id={`${id}:load`}>
      <Suspense fallback={fallback}>
        <LoadedFigure id={id} caption={caption} locale={locale} animate={animate} reduceMotion={reduceMotion} reveal={reveal} />
      </Suspense>
    </FigureErrorBoundary>
  </div>;
}
