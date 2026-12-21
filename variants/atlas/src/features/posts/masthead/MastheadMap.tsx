import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { getLoadedMastheadMap, loadMastheadMap } from "./loadMastheadMap";

/**
 * The plate of the Light and Dark masthead. The box is laid out at once and
 * the drawing arrives in it: held in state rather than behind `lazy` +
 * Suspense, so a chunk that is already there shows on the first paint.
 */
export function MastheadMap() {
  const { t } = useTranslation();
  const [Artwork, setArtwork] = useState(getLoadedMastheadMap);

  useEffect(() => {
    if (Artwork) {
      return;
    }

    let cancelled = false;
    loadMastheadMap().then(
      (artwork) => {
        if (!cancelled) {
          setArtwork(() => artwork);
        }
      },
      () => {
        // The masthead stands without its map; the chunk failure itself is
        // handled by the preload-error recovery.
      },
    );

    return () => {
      cancelled = true;
    };
  }, [Artwork]);

  return (
    <div className="masthead-map">
      {Artwork ? (
        <Artwork label={t("hero.mapLabel")} passLabel={t("hero.pass")} />
      ) : null}
    </div>
  );
}
