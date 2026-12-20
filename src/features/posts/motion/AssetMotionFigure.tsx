import { Children, isValidElement, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { normalizeLocale } from "../../../shared/routing";
import { BespokeMotionFigure } from "./bespoke/BespokeMotionFigure";
import { hasBespokeScene } from "./bespoke/registry";
import { GenericMotionFigure } from "./InlineMotionFigure";
import { getAssetScene, type AssetSceneId } from "./figureScenes";
import { NativeScenePoster } from "./NativeScenePoster";

type Props = {
  assetId: AssetSceneId;
  src?: string | undefined;
  children: ReactNode;
};

export function AssetMotionFigure({ assetId, src, children }: Props) {
  const { i18n } = useTranslation();
  const locale = normalizeLocale(i18n.resolvedLanguage ?? i18n.language);
  const scene = getAssetScene(assetId, locale);
  // toArray clones with fresh keys on every call: take one snapshot and compare within it.
  const parts = Children.toArray(children);
  const caption = parts.find((child) => isValidElement(child) && child.type === "figcaption");

  if (hasBespokeScene(assetId)) {
    // Keep the article's own media (e.g. a <picture>): the scene explains it, it doesn't replace it.
    const media = caption ? parts.filter((child) => child !== caption) : [];
    return <>
      {media.length > 0 ? <div className="bespoke-scene-media article-wide">{media}</div> : null}
      <BespokeMotionFigure
        id={assetId}
        caption={caption ?? children}
        renderFallback={(mode) => <NativeScenePoster scene={scene} caption={caption ?? children} imageSrc={src} mode={mode} />}
      />
    </>;
  }

  return <GenericMotionFigure id={assetId} scene={scene} caption={caption ?? children} imageSrc={src} />;
}
