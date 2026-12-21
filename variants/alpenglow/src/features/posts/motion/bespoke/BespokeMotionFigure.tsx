import { isValidElement, lazy, Suspense, use, useEffect, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { normalizeLocale } from "../../../../shared/routing";
import type { PostLocale } from "../../content/types";
import { FigureErrorBoundary } from "../InlineMotionFigure";
import { useMotionGate } from "../useMotionGate";
import { COMPACT_SCENE_QUERY } from "./primitives";
import { loadBespokeScene } from "./registry";
import { SceneShell } from "./SceneShell";
import type { BespokeScene } from "./types";

const BespokePlayer = lazy(() => import("./BespokePlayer"));

type Props = {
  id: string;
  /** Article-provided caption (MDX children); falls back to the scene's own caption. */
  caption?: ReactNode;
};

/** The compact composition below 650px, as the player chooses it. Known from
 * the first render, so a plate never starts in the wide shape on a phone. */
function useCompactScene() {
  const [compact, setCompact] = useState(() => window.matchMedia?.(COMPACT_SCENE_QUERY)?.matches === true);

  useEffect(() => {
    const query = window.matchMedia?.(COMPACT_SCENE_QUERY);
    if (!query) return;
    const update = () => setCompact(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);

  return compact;
}

/** The narration as an ordered text alternative. */
function Beats({ scene, locale, hidden = false }: { scene: BespokeScene; locale: PostLocale; hidden?: boolean }) {
  return <ol className={hidden ? "bespoke-scene-beats visually-hidden" : "bespoke-scene-beats"}>
    {scene.beats.map((beat, index) => <li key={beat.at}>
      <span>{String(index + 1).padStart(2, "0")}</span>
      <p>{beat.text[locale]}</p>
    </li>)}
  </ol>;
}

/** Static drawing plus the narration as an ordered text alternative. */
function PosterMedia({ scene, locale }: { scene: BespokeScene; locale: PostLocale }) {
  const compact = useCompactScene();

  return <div className="bespoke-scene-poster">
    <SceneShell scene={scene} frame={scene.posterFrame} compact={compact} locale={locale} showNarration={false} />
    <Beats scene={scene} locale={locale} />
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

/**
 * The player's stand-in: the stage at the player's first frame, on a plate of
 * the player's shape (article-scenes.css). When the player is to come, it
 * holds the figure's place from the start and while the player's code loads,
 * so nothing moves and the page keeps its length when the player takes over.
 * With `beats`, the narration list stays for screen readers, off screen,
 * until the player's strip replaces it.
 */
function LoadingMedia({ scene, locale, beats = false }: { scene: BespokeScene; locale: PostLocale; beats?: boolean }) {
  const compact = useCompactScene();

  return <div className="bespoke-scene-poster bespoke-scene-poster-loading">
    <SceneShell scene={scene} frame={0} compact={compact} locale={locale} showNarration={false} />
    {beats ? <Beats scene={scene} locale={locale} hidden /> : null}
  </div>;
}

// One <figure> for the whole life of the scene: only its media swaps (stand-in
// → player, or to the poster if the player fails). Replacing the figure itself
// would drop a screen reader's reading position right as the reader scrolls
// in, and detach any reference held to it. Under reduced motion the poster
// stays, with its list on screen; otherwise the figure has the player's shape
// and its caption the player's measure from the first render.
function LoadedFigure({ id, caption, locale, animate, reduceMotion }: Props & {
  locale: PostLocale;
  animate: boolean;
  reduceMotion: boolean;
}) {
  const scene = use(loadBespokeScene(id));
  const poster = <PosterMedia scene={scene} locale={locale} />;
  const standIn = <LoadingMedia scene={scene} locale={locale} beats />;
  return <>
    <figure className={`post-visual bespoke-scene-figure${reduceMotion ? "" : " inline-motion-figure"}`} aria-label={scene.title[locale]}>
      {animate
        ? <FigureErrorBoundary key={id} fallback={poster} id={id}>
          <Suspense fallback={standIn}>
            <BespokePlayer scene={scene} locale={locale} />
          </Suspense>
        </FigureErrorBoundary>
        : reduceMotion ? poster : standIn}
      <Caption scene={scene} locale={locale} caption={caption} />
    </figure>
    {/* Print hides the player figure and shows this static copy instead. */}
    {reduceMotion ? null : <div className="inline-motion-print" aria-hidden="true"><BespokePoster scene={scene} locale={locale} caption={caption} /></div>}
  </>;
}

export function BespokeMotionFigure({ id, caption, fallback }: Props & { fallback: ReactNode }) {
  const { i18n } = useTranslation();
  const locale = normalizeLocale(i18n.resolvedLanguage ?? i18n.language);
  const { ref, animate, reduceMotion } = useMotionGate(id);

  return <div ref={ref} className="inline-motion-root" data-inline-motion={id} data-motion-scene="bespoke">
    {/* The generic storyboard doubles as loading state and chunk-failure fallback. */}
    <FigureErrorBoundary key={id} fallback={fallback} id={`${id}:load`}>
      <Suspense fallback={fallback}>
        <LoadedFigure id={id} caption={caption} locale={locale} animate={animate} reduceMotion={reduceMotion} />
      </Suspense>
    </FigureErrorBoundary>
  </div>;
}
