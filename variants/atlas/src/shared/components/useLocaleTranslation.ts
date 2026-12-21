import { useTranslation } from "react-i18next";
import { useParams } from "react-router-dom";
import type { PostLocale } from "../../features/posts/content";
import { normalizeLocale } from "../routing";

// One options object per locale, so that the hook is given the same one on
// every render.
const IN_LOCALE: Record<PostLocale, { lng: PostLocale }> = {
  en: { lng: "en" },
  fr: { lng: "fr" },
};

/**
 * Translations in the language of the address, for the frame of the page.
 *
 * The header and the footer are drawn with the first render, before the
 * router has told i18next which language the address asks for (it does so in
 * an effect). A French address opened in a browser set to English would show
 * them in English for a frame or two, then redraw them. Reading the language
 * from the address itself, they are right the first time. The pages are
 * loaded later, when i18next has already followed.
 *
 * A component given its locale (an article, its header and its end) passes
 * it: it speaks the language of the article it shows, and an outgoing
 * article is not relabelled in the incoming language while i18next follows
 * the address.
 */
export function useLocaleTranslation(given?: PostLocale) {
  const params = useParams();
  const locale = given ?? normalizeLocale(params.locale);
  const { t, i18n } = useTranslation(undefined, IN_LOCALE[locale]);

  return { t, i18n, locale };
}
