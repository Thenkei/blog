import { Component, lazy, Suspense, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import type { PostDiagramVisualId } from "@core/posts/types";
import type { ArticleMediaId } from "../../../shared/components/ArticleMedia";
import { normalizeLocale } from "../../../shared/routing";
import { BespokeMotionFigure } from "./bespoke/BespokeMotionFigure";
import { hasBespokeScene } from "./bespoke/registry";
import { FigureCaption } from "./FigureCaption";
import { getDiagramScene, getMediaScene, type FigureScene } from "./figureScenes";
import { NativeSceneMedia, NativeScenePoster } from "./NativeScenePoster";
import { useMotionGate } from "./useMotionGate";

const FigureMotionPlayer = lazy(() => import("./FigureMotionPlayer"));

type Props = { visualId: PostDiagramVisualId; mediaId?: never } | { mediaId: ArticleMediaId; visualId?: never };

export class FigureErrorBoundary extends Component<{ children: ReactNode; fallback: ReactNode; id: string }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error: Error) {
    console.error("Inline motion failed", { figureId: this.props.id, error });
  }

  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

export function InlineMotionFigure(props: Props) {
  const { i18n } = useTranslation();
  const locale = normalizeLocale(i18n.resolvedLanguage ?? i18n.language);
  const id = props.visualId ?? props.mediaId;
  const scene: FigureScene = props.visualId
    ? getDiagramScene(props.visualId, locale)
    : getMediaScene(props.mediaId, locale);

  // Bespoke scenes carry their own caption, written for the mechanism they
  // show; the storyboard stands in while one loads, or if it fails to.
  if (hasBespokeScene(id)) {
    return <BespokeMotionFigure
      id={id}
      renderFallback={(mode) => <NativeScenePoster scene={scene} caption={scene.caption} mode={mode} />}
    />;
  }
  return <GenericMotionFigure id={id} scene={scene} caption={scene.caption} />;
}

/**
 * A storyboard figure. One <figure> for its whole life, as for a scene: only
 * its media swaps (the waiting first frame, then the player; the still poster
 * under reduced motion or if the player fails).
 */
export function GenericMotionFigure({ id, scene, caption, imageSrc }: {
  id: string;
  scene: FigureScene;
  caption: ReactNode;
  imageSrc?: string | undefined;
}) {
  const { ref, animate, reduceMotion } = useMotionGate(id);
  const still = <NativeSceneMedia scene={scene} imageSrc={imageSrc} mode="still" />;

  // Wide, as a scene: the stations carry words.
  return (
    <div ref={ref} className="inline-motion-root article-wide" data-inline-motion={id}>
      <figure className={`post-visual native-scene-figure${animate ? " inline-motion-figure" : ""}`} aria-label={scene.title}>
        {animate ? (
          <FigureErrorBoundary key={id} fallback={still} id={id}>
            <Suspense fallback={<NativeSceneMedia scene={scene} imageSrc={imageSrc} mode="waiting" />}>
              <FigureMotionPlayer imageSrc={imageSrc} scene={scene} />
            </Suspense>
          </FigureErrorBoundary>
        ) : reduceMotion ? still : <NativeSceneMedia scene={scene} imageSrc={imageSrc} mode="waiting" />}
        <FigureCaption title={scene.title} caption={caption} />
      </figure>
      {/* Print hides the player figure and shows this static copy instead. */}
      {animate ? (
        <div className="inline-motion-print" aria-hidden="true">
          <NativeScenePoster scene={scene} caption={caption} imageSrc={imageSrc} />
        </div>
      ) : null}
    </div>
  );
}
