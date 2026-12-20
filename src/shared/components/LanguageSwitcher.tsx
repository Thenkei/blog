import { useLocation, useNavigate } from "react-router-dom";
import { withLocale } from "../routing";
import type { PostLocale } from "../../features/posts/content";
import type { ScrollNavigationState } from "../../app/useScrollManagement";
import { useLocaleTranslation } from "./useLocaleTranslation";

// Each language is named in itself: that is the name its readers look for.
const LANGUAGES: ReadonlyArray<{ locale: PostLocale; code: string; name: string }> = [
  { locale: "en", code: "EN", name: "English" },
  { locale: "fr", code: "FR", name: "Français" },
];

// The reader taking over ends the wait, as it ends the router's restoration.
const INTERRUPTING_EVENTS = ["wheel", "touchstart", "keydown", "mousedown"] as const;
const TEXT_TIMEOUT_MS = 4000;

/**
 * Keeps the reader of an article at their height while its text changes
 * language.
 *
 * The text of an article is a chunk of its own: when the page changes
 * language, a placeholder (`.post-document-fallback`, PostPage) holds its
 * place until the chunk arrives. The router restores the reader's height at
 * once, over the departing text. A placeholder shorter than that text would
 * then shorten the page under them, and when the new text came in, the
 * browser's scroll anchoring would hold the end of the article or the footer
 * where it was and carry the reader down to it. So the placeholder is given
 * the height of the departing text (article.css), and once the new text is
 * in, the reader is given their height back, once, before it is painted. A
 * text already loaded comes without a placeholder, and nothing moves.
 */
function keepPlaceInArticle(top: number) {
  const main = document.getElementById("main-content");
  const text = main?.querySelector(".post-document");
  if (!main || !text) {
    return;
  }

  const root = document.documentElement;
  root.style.setProperty(
    "--post-text-departing",
    `${Math.round(text.getBoundingClientRect().height)}px`,
  );
  let placeholderSeen = false;
  const observer = new MutationObserver(() => {
    const placeholder = main.querySelector(".post-document-fallback");
    if (placeholder) {
      placeholderSeen = true;
      return;
    }
    if (!placeholderSeen || !main.querySelector(".post-document")) {
      return;
    }

    stop();
    const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
    window.scrollTo(0, Math.max(0, Math.min(top, maxScroll)));
  });

  const timeout = window.setTimeout(() => stop(), TEXT_TIMEOUT_MS);
  function stop() {
    observer.disconnect();
    window.clearTimeout(timeout);
    root.style.removeProperty("--post-text-departing");
    INTERRUPTING_EVENTS.forEach((type) => window.removeEventListener(type, stop));
  }

  observer.observe(main, { childList: true, subtree: true });
  INTERRUPTING_EVENTS.forEach((type) =>
    window.addEventListener(type, stop, { passive: true }),
  );
}

export function LanguageSwitcher() {
  const { i18n, t, locale: currentLocale } = useLocaleTranslation();
  const location = useLocation();
  const navigate = useNavigate();

  const switchLocale = (locale: PostLocale) => {
    if (locale === currentLocale) {
      return;
    }

    keepPlaceInArticle(window.scrollY);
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
    <div className="lang-switcher" role="group" aria-label={t("ui.language")}>
      {LANGUAGES.map((language) => (
        <button
          key={language.locale}
          className="lang-btn"
          onClick={() => switchLocale(language.locale)}
          type="button"
          lang={language.locale}
          aria-pressed={currentLocale === language.locale}
        >
          {/* The button's name is the language's own name, as real content.
              The code is its abbreviation, the only part the header shows;
              the pressed one is underlined. The code is two boxes, like the
              brand: the line it stands on, and its letters (shell.css). */}
          <span className="lang-code" aria-hidden="true">
            <span className="lang-code-letters">{language.code}</span>
          </span>
          <span className="lang-name">{language.name}</span>
        </button>
      ))}
    </div>
  );
}
