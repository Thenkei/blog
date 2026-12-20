import { useLayoutEffect, useRef } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import { useTheme } from "../../app/providers/ThemeProvider";
import { BrandMark } from "./BrandMark";
import { LanguageSwitcher } from "./LanguageSwitcher";
import { ThemeSwitcher } from "./ThemeSwitcher";
import { typesetText } from "../../features/posts/typesetText";
import { useLocaleTranslation } from "./useLocaleTranslation";

export function GlobalHeader() {
  const { t, locale } = useLocaleTranslation();
  const { themeMode, setThemeMode } = useTheme();
  const { pathname } = useLocation();
  const headerRef = useRef<HTMLElement | null>(null);

  // The header is sticky: one bar on wide screens, two rows below 820px.
  // Anything pinned below it (reading progress, the stage of a hero scene)
  // reads its real height from this token instead of guessing, so it can
  // never end up hidden behind the header. Until this effect has run, the
  // token falls back to --header-h, the designed height at each width.
  useLayoutEffect(() => {
    const header = headerRef.current;
    if (!header) {
      return;
    }

    const root = document.documentElement;
    const publishHeight = () => {
      const { height } = header.getBoundingClientRect();
      if (height > 0) {
        root.style.setProperty("--global-header-height", `${height}px`);
      }
    };

    publishHeight();
    if (typeof ResizeObserver === "undefined") {
      return () => {
        root.style.removeProperty("--global-header-height");
      };
    }

    const observer = new ResizeObserver(publishHeight);
    observer.observe(header);

    return () => {
      observer.disconnect();
      root.style.removeProperty("--global-header-height");
    };
  }, []);

  return (
    <header className="global-header" ref={headerRef}>
      <div className="container global-header-inner">
        <div className="global-header-lead">
          {/* The first stop of the keyboard on every page. It is drawn only
              while it has the focus, in the place of the brand (shell.css). */}
          <a
            className="skip-link"
            href="#main-content"
            onClick={(event) => {
              // Move focus without leaving "#main-content" in the address bar.
              event.preventDefault();
              const main = document.getElementById("main-content");
              main?.focus({ preventScroll: true });
              main?.scrollIntoView({ block: "start" });
            }}
          >
            {t("ui.skipToContent")}
          </a>
          <Link
            to={`/${locale}`}
            className="global-header-brand"
            onClick={() => {
              // Already on the home page: the title acts as "back to top".
              // Arriving from another page is handled by useScrollManagement.
              if (pathname === `/${locale}`) {
                window.scrollTo(0, 0);
              }
            }}
          >
            <BrandMark />
            {/* Two boxes: a line of the navigation's size, and in it the
                name in its own size. The words of the bar share one
                baseline that way (shell.css). */}
            <span className="global-header-brand-line">
              <span className="global-header-brand-name">{typesetText(t("header.title"), locale)}</span>
            </span>
          </Link>
        </div>

        {/* Navigation and themes share the second row of the narrow layout;
            on one bar this wrapper is `display: contents` and its two
            children sit between the brand and the languages. */}
        <div className="global-header-menu">
          {/* NavLink sets aria-current="page" on the section being viewed. */}
          <nav className="global-header-nav" aria-label={t("ui.primaryNavigation")}>
            <NavLink to={`/${locale}/topics`}>{t("ui.topics")}</NavLink>
            {/* The space between the two links, as an element: it is the
                first thing to give way when a narrow screen runs short. */}
            <span className="global-header-nav-gap" aria-hidden="true" />
            <NavLink to={`/${locale}/about`}>{t("ui.about")}</NavLink>
          </nav>

          <ThemeSwitcher
            themeMode={themeMode}
            onThemeChange={setThemeMode}
            labels={{
              appearance: t("ui.appearance"),
              lightTheme: t("ui.lightTheme"),
              darkTheme: t("ui.darkTheme"),
              mountainTheme: t("ui.mountainTheme"),
              rocketTheme: t("ui.rocketTheme"),
            }}
          />
        </div>

        <LanguageSwitcher />
      </div>
    </header>
  );
}
