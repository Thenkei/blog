import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import { normalizeLocale, withLocale } from "../routing";
import type { PostLocale } from "../../features/posts/content";
import type { ScrollNavigationState } from "../../app/useScrollManagement";
import { preloadLocale, setPendingLocale, usePendingLocale } from "./languageSwitch";

// Each language is named in itself: that is the name its readers look for.
const LANGUAGES: ReadonlyArray<{ locale: PostLocale; code: string; name: string }> = [
  { locale: "en", code: "EN", name: "English" },
  { locale: "fr", code: "FR", name: "Français" },
];

export function LanguageSwitcher() {
  const { i18n, t } = useTranslation();
  const location = useLocation();
  const navigate = useNavigate();
  const params = useParams();
  const currentLocale = normalizeLocale(params.locale);
  // The language asked for, until the page shows it: an article keeps its
  // text on screen while the other language loads (PostPage.tsx), and the
  // control answers the tap at once with the reader's choice.
  const pendingLocale = usePendingLocale();
  const chosenLocale = pendingLocale ?? currentLocale;

  // The page on screen is the one asked for, or another one the reader went
  // to meanwhile: either way nothing is pending any more.
  useEffect(() => {
    setPendingLocale(null);
  }, [location]);

  const switchLocale = (locale: PostLocale) => {
    if (locale === chosenLocale) {
      return;
    }

    setPendingLocale(locale === currentLocale ? null : locale);
    void i18n.changeLanguage(locale);
    const nextPath = withLocale(location.pathname, locale);
    // Same page, other language: the reader keeps their place in it.
    const state: ScrollNavigationState = { preserveScroll: true };
    void navigate(
      { pathname: nextPath, search: location.search, hash: location.hash },
      { replace: true, state },
    );
  };

  return (
    <div className="lang-switcher-container" role="group" aria-label={t("ui.language")}>
      {LANGUAGES.map((language, index) => (
        <span className="lang-switcher-item" key={language.locale}>
          {index > 0 ? (
            <span className="lang-separator" aria-hidden="true">
              /
            </span>
          ) : null}
          <button
            className="lang-btn"
            onClick={() => switchLocale(language.locale)}
            // A pointer on its way or the keyboard on the button: the other
            // language's text starts loading before the click.
            onPointerEnter={() => preloadLocale(language.locale)}
            onPointerDown={() => preloadLocale(language.locale)}
            onFocus={() => preloadLocale(language.locale)}
            type="button"
            lang={language.locale}
            aria-pressed={chosenLocale === language.locale}
            data-pending={pendingLocale === language.locale ? "true" : undefined}
          >
            {/* The button's name is the language's own name, as real content.
                The header shows the code, its abbreviation; the stylesheet
                keeps the name out of sight, not out of the button. */}
            <span className="lang-code" aria-hidden="true" data-label={language.code}>
              {language.code}
            </span>
            <span className="lang-name">{language.name}</span>
          </button>
        </span>
      ))}
    </div>
  );
}
