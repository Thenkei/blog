import { useState, useSyncExternalStore, type RefObject } from "react";
import { useTranslation } from "react-i18next";
import { useTheme } from "../../app/providers/ThemeProvider";
import type { PostLocale } from "../posts/content";
import { MountainReadingProgress } from "./MountainReadingProgress";
import { ReadingRuler } from "./ReadingRuler";
import { RocketReadingProgress } from "./RocketReadingProgress";
import { createReadingStore, type ReadingStore } from "./readingStore";
import { useMediaQuery } from "./useMediaQuery";
import { useReadingEngine } from "./useReadingEngine";

type ReadingProgressBarProps = {
  articleRef: RefObject<HTMLElement | null>;
  contentKey: string;
  /** Shared with the contents list; one of its own when none is given. */
  store?: ReadingStore | undefined;
  locale?: PostLocale | undefined;
};

/**
 * Phones, in portrait or landscape, and short windows. The Trail and Space
 * bands take 64px of height under the header for the whole reading time, and
 * from 761px to 900px their columns are too narrow for the profile and its
 * readout: there they are not rendered at all, and every theme has the
 * ruler on the header's rule.
 */
export const COMPACT_READING_QUERY = "(max-width: 900px), (max-height: 520px)";

/**
 * The reading instrument of an article: one progress value and the positions
 * of the sections (`useReadingEngine`), three renderers. Light and Dark, and
 * every theme under `COMPACT_READING_QUERY`: the ruler on the header's rule.
 * Trail and Space: their band under the header.
 */
export function ReadingProgressBar({
  articleRef,
  contentKey,
  store: sharedStore,
  locale = "en",
}: ReadingProgressBarProps) {
  const [ownStore] = useState(createReadingStore);
  const store = sharedStore ?? ownStore;
  const { appliedTheme } = useTheme();
  const { t } = useTranslation();
  const isCompact = useMediaQuery(COMPACT_READING_QUERY);
  const device =
    isCompact || (appliedTheme !== "mountain" && appliedTheme !== "rocket")
      ? "ruler"
      : appliedTheme;
  // The band moves the text down and the line where sections open: a change
  // of instrument is a change of layout.
  useReadingEngine(store, articleRef, contentKey, device);

  const rounded = useSyncExternalStore(
    store.subscribe,
    () => store.getSnapshot().rounded,
  );
  const label = t("ui.readingProgress", { progress: rounded });

  if (device === "rocket") {
    return (
      <RocketReadingProgress key={contentKey} store={store} label={label} locale={locale} />
    );
  }

  if (device === "mountain") {
    return <MountainReadingProgress store={store} label={label} locale={locale} />;
  }

  return <ReadingRuler store={store} theme={appliedTheme} label={label} />;
}
