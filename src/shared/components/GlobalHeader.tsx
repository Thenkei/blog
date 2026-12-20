import { useLayoutEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import { Link, NavLink, useLocation, useParams } from "react-router-dom";
import { useTheme } from "../../app/providers/ThemeProvider";
import { normalizeLocale } from "../routing";
import { BrandMark } from "./BrandMark";
import { LanguageSwitcher } from "./LanguageSwitcher";
import { ThemeSwitcher } from "./ThemeSwitcher";

export function GlobalHeader() {
  const { t } = useTranslation();
  const { themeMode, setThemeMode } = useTheme();
  const params = useParams();
  const { pathname } = useLocation();
  const locale = normalizeLocale(params.locale);
  const headerRef = useRef<HTMLElement | null>(null);

  // The header is sticky and has two rows on phones. Anything pinned below it
  // (the hero stages, reading progress, the contents list) reads its real
  // height from this token instead of guessing, so it can never end up hidden
  // behind the header. tokens.css holds the designed height as the fallback.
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

  const sections = [
    { to: `/${locale}/topics`, label: t("ui.topics") },
    { to: `/${locale}/about`, label: t("ui.about") },
  ];

  return (
    <header className="global-header" ref={headerRef}>
      <div className="global-header-inner container">
        {/* The wrapper takes the brand's columns; the link stays the size of
            what it shows. */}
        <div className="global-header-brand">
          <Link
            to={`/${locale}`}
            className="global-header-title"
            onClick={() => {
              // Already on the home page: the title acts as "back to top".
              // Arriving from another page is handled by useScrollManagement.
              if (pathname === `/${locale}`) {
                window.scrollTo(0, 0);
              }
            }}
          >
            <BrandMark className="global-header-mark" />
            <span className="global-header-name">{t("header.title")}</span>
          </Link>
        </div>

        {/* NavLink sets aria-current="page" on the section being viewed.
            data-label lets the stylesheet reserve the width of the current
            (heavier) weight, so the links never shift. */}
        <nav className="global-header-nav" aria-label={t("ui.primaryNavigation")}>
          {sections.map((section) => (
            <NavLink
              key={section.to}
              className="global-header-link"
              to={section.to}
              data-label={section.label}
            >
              {section.label}
            </NavLink>
          ))}
        </nav>

        <div className="global-header-actions">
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
          <LanguageSwitcher />
        </div>
      </div>
    </header>
  );
}
