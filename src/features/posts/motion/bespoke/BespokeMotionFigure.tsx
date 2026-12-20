import { lazy, Suspense, use, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { normalizeLocale } from "../../../../shared/routing";
import type { PostLocale } from "../../content/types";
import { FigureCaption } from "../FigureCaption";
import { FigureErrorBoundary } from "../InlineMotionFigure";
import { useMotionGate } from "../useMotionGate";
import { loadBespokeScene } from "./registry";
import { beatMarks, SceneSteps, SceneTransportPlaceholder } from "./SceneRoute";
import { SceneShell } from "./SceneShell";
import type { BespokeScene } from "./types";
import { useCompactStage } from "./useCompactStage";

const BespokePlayer = lazy(() => import("./BespokePlayer"));

type Props = {
  id: string;
  /** Article-provided caption (MDX children); falls back to the scene's own caption. */
  caption?: ReactNode;
};

/**
 * The still figure: the drawing at its poster frame and the steps listed in
 * order. "waiting" keeps the transport's line for the player that is about to
 * replace it, so nothing moves when it arrives; "still" (reduced motion, print,
 * a player that failed) has no transport.
 */
function PosterMedia({ scene, locale, mode }: { scene: BespokeScene; locale: PostLocale; mode: "still" | "waiting" }) {
  const compact = useCompactStage();

  return <>
    <div className="bespoke-scene-plate bespoke-scene-poster">
      <SceneShell scene={scene} frame={scene.posterFrame} compact={compact} locale={locale} />
    </div>
    {mode === "waiting" ? <SceneTransportPlaceholder marks={beatMarks(scene)} /> : null}
    <SceneSteps scene={scene} locale={locale} />
  </>;
}

export function BespokePoster({ scene, locale, caption }: { scene: BespokeScene; locale: PostLocale; caption?: ReactNode }) {
  return <figure className="post-visual bespoke-scene-figure" aria-label={scene.title[locale]}>
    <PosterMedia scene={scene} locale={locale} mode="still" />
    <FigureCaption title={scene.title[locale]} caption={caption ?? scene.caption[locale]} />
  </figure>;
}

// One <figure> for the whole life of the scene: only its media swaps (poster →
// player, or back to the poster if the player fails). Replacing the figure
// itself would drop a screen reader's reading position right as the reader
// scrolls in, and detach any reference held to it.
function LoadedFigure({ id, caption, locale, animate, still }: Props & { locale: PostLocale; animate: boolean; still: boolean }) {
  const scene = use(loadBespokeScene(id));
  return <>
    <figure className={`post-visual bespoke-scene-figure${animate ? " inline-motion-figure" : ""}`} aria-label={scene.title[locale]}>
      {animate
        ? <FigureErrorBoundary key={id} fallback={<PosterMedia scene={scene} locale={locale} mode="still" />} id={id}>
          <Suspense fallback={<PosterMedia scene={scene} locale={locale} mode="waiting" />}>
            <BespokePlayer scene={scene} locale={locale} />
          </Suspense>
        </FigureErrorBoundary>
        : <PosterMedia scene={scene} locale={locale} mode={still ? "still" : "waiting"} />}
      <FigureCaption title={scene.title[locale]} caption={caption ?? scene.caption[locale]} />
    </figure>
    {/* Print hides the player figure and shows this static copy instead. */}
    {animate ? <div className="inline-motion-print" aria-hidden="true"><BespokePoster scene={scene} locale={locale} caption={caption} /></div> : null}
  </>;
}

/** What stands in for the scene while its drawing loads ("waiting") or if it fails to ("still"). */
type RenderFallback = (mode: "still" | "waiting") => ReactNode;

const placeholder: RenderFallback = () => <div className="bespoke-scene-loading" aria-busy="true" />;

export function BespokeMotionFigure({ id, caption, renderFallback = placeholder }: Props & { renderFallback?: RenderFallback }) {
  const { i18n } = useTranslation();
  const locale = normalizeLocale(i18n.resolvedLanguage ?? i18n.language);
  const { ref, animate, reduceMotion } = useMotionGate(id);

  // Wide: the drawing is made at 960 units and reads at its size only past the
  // measure (article grid, NOTES "article": the text and the margin column).
  return <div ref={ref} className="inline-motion-root article-wide" data-inline-motion={id} data-motion-scene="bespoke">
    <FigureErrorBoundary key={id} fallback={renderFallback("still")} id={`${id}:load`}>
      <Suspense fallback={renderFallback(reduceMotion ? "still" : "waiting")}>
        <LoadedFigure id={id} caption={caption} locale={locale} animate={animate} still={reduceMotion} />
      </Suspense>
    </FigureErrorBoundary>
  </div>;
}
