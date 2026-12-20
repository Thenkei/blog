import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from "react";
import { useTranslation } from "react-i18next";
import { Link, NavLink, useLocation, useParams } from "react-router-dom";
import { useTheme } from "../../app/providers/ThemeProvider";
import { normalizeLocale } from "../routing";
import { typeset } from "../typeset";
import { LanguageSwitcher } from "./LanguageSwitcher";
import { ThemeSwitcher } from "./ThemeSwitcher";

/** The scroll shells of the two hero scenes (ParallaxHero). */
const SCENE_SHELL_SELECTOR = ".mountain-camera-shell, .rocket-camera-shell";
/** The stage a scene's shell holds: pinned to the window while the camera runs. */
const SCENE_STAGE_SELECTOR = ".mountain-camera-sticky, .rocket-camera-sticky";
/** The site title set large at the top of the home page (ParallaxHero). */
const HERO_TITLE_SELECTOR = ".hero-title";
const HERO_SELECTOR = `${SCENE_SHELL_SELECTOR}, ${HERO_TITLE_SELECTOR}`;
/** The share of the stage in the window below which the scene is moving away. */
const STAGE_AT_REST = 0.99;

/** Whether the whole stage is in the window: at the top of the page, or pinned. */
function stageIsAtRest(stage: Element) {
  const { top, bottom, height } = stage.getBoundingClientRect();
  const visible = Math.min(bottom, window.innerHeight) - Math.max(top, 0);
  return height > 0 && visible / height >= STAGE_AT_REST;
}

type GlobalHeaderProps = {
  /** The wrapper of the routed page, watched for the hero it starts with. */
  pageRef: RefObject<HTMLElement | null>;
};

/** Whether a mutation added or removed a hero, or something holding one. */
function touchesHero(nodes: NodeList) {
  for (const node of nodes) {
    if (node instanceof Element && (node.matches(HERO_SELECTOR) || node.querySelector(HERO_SELECTOR))) {
      return true;
    }
  }
  return false;
}

/**
 * Keeps three attributes of the header in step with the page, from observers
 * only: nothing here runs on scroll.
 *
 * - `data-scrolled`: the page has moved under the header, so the header's
 *   hairline shows.
 * - `data-scene-passed`: the hero scene's stage is no longer whole in the
 *   window, so what runs under the header is a moving picture, then the page.
 *   Until then (at the top of the page, and while the camera holds the stage
 *   pinned) the stylesheet keeps the header transparent over the scene's sky.
 *   With reduced motion the stage is a still picture that scrolls with the
 *   page, so the header turns solid as soon as the page moves.
 * - `data-title-passed`: the hero title has scrolled out from under the
 *   header. Until then the brand stays quiet, so the site's name is not set
 *   twice in the first screen.
 *
 * The stylesheet reads the last two only on a page that has a scene or a hero
 * title (`:has()`), so every other page gets the solid header from its first
 * frame, whatever this script has done.
 */
function useHeaderStates(
  headerRef: RefObject<HTMLElement | null>,
  sentinelRef: RefObject<HTMLElement | null>,
  pageRef: RefObject<HTMLElement | null>,
  headerHeight: number,
) {
  useEffect(() => {
    const header = headerRef.current;
    const sentinel = sentinelRef.current;
    const page = pageRef.current;
    if (!header || !sentinel || !page || headerHeight <= 0) {
      return;
    }

    if (
      typeof IntersectionObserver === "undefined" ||
      typeof MutationObserver === "undefined"
    ) {
      // Without observers the header cannot follow the page: the solid header
      // with its rule and its brand is the state that is never wrong.
      header.setAttribute("data-scrolled", "");
      header.setAttribute("data-scene-passed", "");
      header.setAttribute("data-title-passed", "");
      return;
    }

    const scrollObserver = new IntersectionObserver(([entry]) => {
      if (entry) {
        header.toggleAttribute("data-scrolled", !entry.isIntersecting);
      }
    });
    scrollObserver.observe(sentinel);

    const watched = new Map<Element, { attribute: string; observer: IntersectionObserver }>();
    const settle = (target: Element, passed: boolean) => {
      const watch = watched.get(target);
      if (watch) {
        header.toggleAttribute(watch.attribute, passed);
      }
    };

    // The root is the window less the band the header covers: a title that
    // stops intersecting it above that band has gone up under the header.
    const titleObserver = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const rootTop = entry.rootBounds?.top ?? headerHeight;
          settle(entry.target, !entry.isIntersecting && entry.boundingClientRect.top < rootTop);
        }
      },
      { rootMargin: `-${headerHeight}px 0px 0px 0px` },
    );

    const stageObserver = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          settle(entry.target, entry.intersectionRatio < STAGE_AT_REST);
        }
      },
      { threshold: STAGE_AT_REST },
    );

    const watch = (
      attribute: string,
      target: Element | null,
      observer: IntersectionObserver,
      passedNow: (target: Element) => boolean,
    ) => {
      for (const [element, current] of watched) {
        if (current.attribute === attribute && element !== target) {
          current.observer.unobserve(element);
          watched.delete(element);
        }
      }
      if (!target) {
        header.removeAttribute(attribute);
        return;
      }
      if (watched.has(target)) {
        return;
      }
      watched.set(target, { attribute, observer });
      // Settled now, before the new page is painted (a page restored halfway
      // down must not show the transparent header for a frame); the observer
      // keeps it up to date from here.
      header.toggleAttribute(attribute, passedNow(target));
      observer.observe(target);
    };

    const track = () => {
      const shell = page.querySelector(SCENE_SHELL_SELECTOR);
      // Without its stage, the shell itself: taller than the window, it never
      // counts as at rest, and the header stays solid.
      const stage = shell?.querySelector(SCENE_STAGE_SELECTOR) ?? shell ?? null;
      watch("data-scene-passed", stage, stageObserver, (target) => !stageIsAtRest(target));
      watch(
        "data-title-passed",
        page.querySelector(HERO_TITLE_SELECTOR),
        titleObserver,
        (target) => target.getBoundingClientRect().bottom <= headerHeight,
      );
    };
    track();

    // Route changes, theme changes and lazy pages replace what the page
    // wrapper holds: that is when a hero can appear or go.
    const pageObserver = new MutationObserver((records) => {
      if (records.some((record) => touchesHero(record.addedNodes) || touchesHero(record.removedNodes))) {
        track();
      }
    });
    pageObserver.observe(page, { childList: true, subtree: true });

    return () => {
      pageObserver.disconnect();
      stageObserver.disconnect();
      titleObserver.disconnect();
      scrollObserver.disconnect();
    };
  }, [headerRef, sentinelRef, pageRef, headerHeight]);
}

export function GlobalHeader({ pageRef }: GlobalHeaderProps) {
  const { t } = useTranslation();
  const { themeMode, setThemeMode } = useTheme();
  const params = useParams();
  const { pathname } = useLocation();
  const locale = normalizeLocale(params.locale);
  // The home page opens on its hero. While its code is still loading (a first
  // visit, a hard reload) the stylesheet reads this to give the header the
  // state it will have over that hero, so the brand and the solid bar do not
  // show for a moment and then fade away.
  const isHomeRoute = pathname.replace(/\/+$/, "") === `/${locale}`;
  const headerRef = useRef<HTMLElement | null>(null);
  const sentinelRef = useRef<HTMLSpanElement | null>(null);
  const [headerHeight, setHeaderHeight] = useState(0);

  // The header is sticky and its height changes with the width (one, two or
  // three rows). Anything pinned below it (reading progress, anchor targets)
  // reads its real height from this token instead of guessing, so it can
  // never end up hidden behind the header.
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
        setHeaderHeight(Math.round(height));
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

  useHeaderStates(headerRef, sentinelRef, pageRef, headerHeight);

  // A theme change swaps the bar's ground and its inks in one cut (see
  // shell.css): the mark is set in the commit that changes the theme and
  // lifted once that frame has been painted, when nothing is left to
  // transition.
  const shownTheme = useRef(themeMode);
  useLayoutEffect(() => {
    const header = headerRef.current;
    if (!header || shownTheme.current === themeMode) {
      return;
    }
    shownTheme.current = themeMode;
    header.setAttribute("data-theme-swap", "");
    let frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(() => header.removeAttribute("data-theme-swap"));
    });
    return () => {
      cancelAnimationFrame(frame);
      header.removeAttribute("data-theme-swap");
    };
  }, [themeMode]);

  return (
    <>
      {/* Marks the top of the document: once it has left the window, the page
          has scrolled under the header. */}
      <span className="global-header-sentinel" ref={sentinelRef} aria-hidden="true" />
      <header
        className="global-header"
        ref={headerRef}
        data-home-route={isHomeRoute ? "" : undefined}
      >
        <div className="container global-header-inner">
          <Link
            to={`/${locale}`}
            className="global-header-title"
            onClick={() => {
              // Already on the home page: the title acts as "back to top".
              // Arriving from another page is handled by useScrollManagement.
              if (isHomeRoute) {
                window.scrollTo(0, 0);
              }
            }}
          >
            {typeset(t("header.title"))}
          </Link>

          {/* NavLink sets aria-current="page" on the section being viewed. */}
          <nav className="global-header-nav" aria-label={t("ui.primaryNavigation")}>
            <NavLink to={`/${locale}/topics`}>{t("ui.topics")}</NavLink>
            <NavLink to={`/${locale}/about`}>{t("ui.about")}</NavLink>
          </nav>

          <span className="global-header-rule" aria-hidden="true" />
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
          <span className="global-header-rule" aria-hidden="true" />
          <LanguageSwitcher />
        </div>
      </header>
    </>
  );
}
