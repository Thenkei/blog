import { useLayoutEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import { Link, NavLink, useLocation, useParams } from "react-router-dom";
import { useTheme } from "../../app/providers/ThemeProvider";
import { useMediaQuery } from "../../features/reading/useMediaQuery";
import { normalizeLocale } from "../routing";
import { LanguageSwitcher } from "./LanguageSwitcher";
import { ThemeSwitcher } from "./ThemeSwitcher";

// The hero scenes of the Trail and Space home pages. Each is a plate with a
// frame of its own, pinned right under the header while it plays.
const SCENE_SELECTOR = ".mountain-camera-shell, .rocket-camera-shell";

// The header's rows on phones (shell.css): the name and the language over
// the sections and the theme; under 360px the name, then the sections and
// the language, then the theme.
export const PHONE_HEADER_QUERY = "(max-width: 760px)";
export const NARROWEST_HEADER_QUERY = "(max-width: 359px)";

/** The site's mark: the notebook's ring, drawn in the ink of the name. */
function RingMark() {
  return (
    <svg className="global-header-mark" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <circle cx="12" cy="12" r="10.6" />
      <circle cx="13.3" cy="10.9" r="6.7" />
      <circle className="global-header-mark-dot" cx="14.3" cy="10" r="2.3" />
    </svg>
  );
}

export function GlobalHeader() {
  const { t } = useTranslation();
  const { themeMode, setThemeMode } = useTheme();
  const params = useParams();
  const { pathname } = useLocation();
  const locale = normalizeLocale(params.locale);
  const headerRef = useRef<HTMLElement | null>(null);
  const sentinelRef = useRef<HTMLSpanElement | null>(null);
  // The language comes in the source where its row puts it, so the Tab key
  // and a screen reader meet the controls in the order they are drawn, in
  // every browser: last on one row, second on two, third on three.
  const phone = useMediaQuery(PHONE_HEADER_QUERY);
  const narrowest = useMediaQuery(NARROWEST_HEADER_QUERY);
  const languageSlot = !phone ? "end" : narrowest ? "afterNav" : "afterTitle";

  useLayoutEffect(() => {
    const header = headerRef.current;
    const sentinel = sentinelRef.current;
    if (!header) {
      return;
    }

    // 1. The height. The header is sticky: anything pinned below it (scene
    //    stages, reading devices, anchors) reads its real height from this
    //    token instead of guessing. On the narrowest phones it is not sticky
    //    and covers nothing once the page scrolls, so it publishes 0.
    const root = document.documentElement;
    let height = 0;
    const publishHeight = (measured: number) => {
      // Not laid out (a hidden document, the test DOM): the CSS value holds.
      if (measured <= 0) {
        return false;
      }
      const changed = measured !== height;
      height = measured;
      const pinned = getComputedStyle(header).position === "sticky";
      root.style.setProperty("--global-header-height", pinned ? `${measured}px` : "0px");
      return changed;
    };
    publishHeight(header.getBoundingClientRect().height);

    // 2. The edge. Once the page has scrolled, a hairline under the header
    //    separates it from the text passing beneath; not while a scene's
    //    plate is pinned there, which has a frame of its own. Both states come
    //    from intersection observers: nothing is measured while scrolling.
    let scrolled = false;
    let overScene = false;
    const drawEdge = () => header.toggleAttribute("data-edge", scrolled && !overScene);

    const canObserve =
      sentinel !== null &&
      typeof IntersectionObserver !== "undefined" &&
      typeof MutationObserver !== "undefined";
    const topObserver = canObserve
      ? new IntersectionObserver((entries) => {
          const entry = entries[entries.length - 1];
          if (entry) {
            scrolled = !entry.isIntersecting;
            drawEdge();
          }
        })
      : undefined;
    if (topObserver && sentinel) {
      topObserver.observe(sentinel);
    }

    // The plate counts while any of it is still below the header's bottom
    // edge: the scene is always the first thing under the header. A plate
    // that only touches that edge shows nothing below it (an anchor set just
    // under the scene lands there), so it counts only with an area; the
    // second threshold reports the change between touching and showing.
    let scene: Element | null = null;
    let sceneObserver: IntersectionObserver | undefined;
    const observeScene = () => {
      sceneObserver?.disconnect();
      sceneObserver = undefined;
      overScene = false;
      if (scene && canObserve) {
        sceneObserver = new IntersectionObserver(
          (entries) => {
            const entry = entries[entries.length - 1];
            if (entry) {
              overScene = entry.isIntersecting && entry.intersectionRatio > 0;
              drawEdge();
            }
          },
          { rootMargin: `${-Math.ceil(height)}px 0px 0px 0px`, threshold: [0, 1e-6] },
        );
        sceneObserver.observe(scene);
      }
      drawEdge();
    };
    // Scenes come and go with the route and the theme, inside lazy chunks.
    // The home page's hero sets its scene at the top of the page's view (the
    // header's sibling): only that list of children is watched, not the
    // readouts and players below that rewrite their text on every frame.
    const view = header.parentElement?.querySelector(":scope > .view-transition") ?? null;
    const findScene = () => {
      if (scene?.isConnected) {
        return;
      }
      const next = view?.querySelector(`:scope > :is(${SCENE_SELECTOR})`) ?? null;
      if (next !== scene) {
        scene = next;
        observeScene();
      }
    };
    const mutationObserver = canObserve && view ? new MutationObserver(findScene) : undefined;
    if (mutationObserver && view) {
      findScene();
      mutationObserver.observe(view, { childList: true });
    }

    const resizeObserver =
      typeof ResizeObserver === "undefined"
        ? undefined
        : new ResizeObserver((entries) => {
            const box = entries[entries.length - 1]?.borderBoxSize?.[0];
            const changed = publishHeight(box ? box.blockSize : header.getBoundingClientRect().height);
            // The band under the header moved with its height.
            if (changed && scene) {
              observeScene();
            }
          });
    resizeObserver?.observe(header);

    return () => {
      resizeObserver?.disconnect();
      mutationObserver?.disconnect();
      sceneObserver?.disconnect();
      topObserver?.disconnect();
      header.removeAttribute("data-edge");
      root.style.removeProperty("--global-header-height");
    };
  }, []);

  return (
    <>
      {/* Marks the top of the page: out of view means the page has scrolled. */}
      <span className="global-header-sentinel" ref={sentinelRef} aria-hidden="true" />
      <header className="global-header" ref={headerRef}>
        <div className="global-header-inner">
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
            <RingMark />
            {/* Set with a typographic apostrophe, as on the home masthead. */}
            {t("header.title").replaceAll("'", "\u2019")}
          </Link>
          {languageSlot === "afterTitle" ? <LanguageSwitcher /> : null}

          {/* NavLink sets aria-current="page" on the section being viewed. */}
          <nav className="global-header-nav" aria-label={t("ui.primaryNavigation")}>
            <NavLink to={`/${locale}/topics`}>{t("ui.topics")}</NavLink>
            <NavLink to={`/${locale}/about`}>{t("ui.about")}</NavLink>
          </nav>
          {languageSlot === "afterNav" ? <LanguageSwitcher /> : null}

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
          {languageSlot === "end" ? <LanguageSwitcher /> : null}
        </div>
      </header>
    </>
  );
}
