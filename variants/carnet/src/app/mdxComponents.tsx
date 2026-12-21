import {
  lazy,
  useLayoutEffect,
  useRef,
  useState,
  type ComponentProps,
  type RefObject,
} from "react";
import { useTranslation } from "react-i18next";
import { Link, useParams } from "react-router-dom";
import { normalizeLocale } from "../shared/routing";
import { getPostLinkState } from "../features/posts/content";
import { useTheme } from "./providers/ThemeProvider";

// Article figures bring the diagram system and the motion runtime with them,
// several hundred kilobytes that only an article with a figure needs. Loading
// them on demand keeps them out of the home, topic and about pages. They
// suspend into the boundary PostPage already has around the article body, so
// an article still appears in one piece.
const figureModules = {
  postVisual: () => import("../shared/components/PostVisual"),
  articleMedia: () => import("../shared/components/ArticleMedia"),
  inlineArticleDiagram: () => import("../shared/components/InlineArticleDiagram"),
  imageMotionFigure: () => import("../shared/components/ImageMotionFigure"),
  conceptMotionFigure: () => import("../shared/components/ConceptMotionFigure"),
  motionScene: () => import("../shared/components/MotionScene"),
  articleVideo: () => import("../shared/components/ArticleVideo"),
  articleGame: () => import("../shared/components/ArticleGame"),
};

const ArticleDiagram = lazy(() =>
  figureModules.postVisual().then((module) => ({ default: module.ArticleDiagram })),
);
const ArticleMedia = lazy(() =>
  figureModules.articleMedia().then((module) => ({ default: module.ArticleMedia })),
);
const InlineArticleDiagram = lazy(() =>
  figureModules
    .inlineArticleDiagram()
    .then((module) => ({ default: module.InlineArticleDiagram })),
);
const ImageMotionFigure = lazy(() =>
  figureModules
    .imageMotionFigure()
    .then((module) => ({ default: module.ImageMotionFigure })),
);
const ConceptMotionFigure = lazy(() =>
  figureModules
    .conceptMotionFigure()
    .then((module) => ({ default: module.ConceptMotionFigure })),
);
const MotionScene = lazy(() =>
  figureModules.motionScene().then((module) => ({ default: module.MotionScene })),
);

const ArticleVideo = lazy(() =>
  figureModules.articleVideo().then((module) => ({ default: module.ArticleVideo })),
);

const ArticleGame = lazy(() =>
  figureModules.articleGame().then((module) => ({ default: module.ArticleGame })),
);

/** Fetches every figure module ahead of the first article render. */
export function preloadArticleFigures(): Promise<unknown> {
  return Promise.all(Object.values(figureModules).map((load) => load()));
}

const EXTERNAL_LINK_PATTERN = /^(?:[a-z][a-z\d+.-]*:|\/\/)/i;
// Posts reference each other as "../posts/<slug>" or "/posts/<slug>". Neither
// form knows the active locale, and the absolute one escapes the "/blog/" base.
const POST_LINK_PATTERN = /^(?:\.\.?\/|\/)?posts\/([a-z0-9-]+)\/?(#.*)?$/i;

/**
 * Resolves an in-article link to the route it should open inside the app, or
 * `null` when the browser should handle it (external URL, in-page anchor).
 */
export function resolveArticleLink(
  href: string | undefined,
  locale: string,
): string | null {
  if (!href || href.startsWith("#") || EXTERNAL_LINK_PATTERN.test(href)) {
    return null;
  }

  const postLink = POST_LINK_PATTERN.exec(href);
  if (!postLink) {
    return null;
  }

  const [, slug, hash = ""] = postLink;
  return `/${locale}/posts/${slug}${hash}`;
}

function ArticleLink({ href, children, ...props }: ComponentProps<"a">) {
  const params = useParams();
  const { t } = useTranslation();
  const { appliedTheme } = useTheme();
  const locale = normalizeLocale(params.locale);
  const internalRoute = resolveArticleLink(href, locale);

  if (internalRoute) {
    const slug = POST_LINK_PATTERN.exec(href ?? "")?.[1] ?? "";
    const state = getPostLinkState(
      locale,
      slug,
      appliedTheme === "rocket" ? "rocket" : "public",
    );

    // Not published yet, or not visible from this theme: following the link
    // would land on "Page not found". The text stays, without the link.
    if (state !== "available") {
      return (
        <span className="article-link-pending" data-post-link={state}>
          {children}
          {state === "scheduled" ? (
            <span className="article-link-pending-note">
              {" "}
              ({t("ui.comingSoon")})
            </span>
          ) : null}
        </span>
      );
    }

    return (
      <Link {...props} to={internalRoute}>
        {children}
      </Link>
    );
  }

  const isExternal = Boolean(href && /^(?:https?:)?\/\//i.test(href));
  return (
    <a
      {...props}
      href={href}
      {...(isExternal ? { target: "_blank", rel: "noopener noreferrer" } : {})}
    >
      {children}
    </a>
  );
}

/**
 * How a table sits in its wrapper, kept up to date: `wide` while its narrowest
 * layout (min-content) is wider than the text measure (`.post-document`), so
 * the wrapper asks for the wide measure of a figure; `scrolls` while it is
 * still wider than the wrapper. `wide` does not depend on the wrapper's own
 * width, so taking the wide measure never undoes itself.
 */
function useTableFit(ref: RefObject<HTMLElement | null>): {
  scrolls: boolean;
  wide: boolean;
} {
  const [scrolls, setScrolls] = useState(false);
  const [wide, setWide] = useState(false);

  useLayoutEffect(() => {
    const box = ref.current;
    if (!box) {
      return;
    }
    const measure = () => {
      const table = box.firstElementChild;
      const column = box.closest(".post-document");
      if (table instanceof HTMLElement && column) {
        const width = table.style.width;
        table.style.width = "min-content";
        const need = table.getBoundingClientRect().width;
        table.style.width = width;
        setWide(need > column.clientWidth + 1);
      }
      setScrolls(box.scrollWidth > box.clientWidth + 1);
    };
    measure();
    if (typeof ResizeObserver === "undefined") {
      return;
    }
    // The box follows the window; the table, its fonts and its content.
    const observer = new ResizeObserver(measure);
    observer.observe(box);
    if (box.firstElementChild) {
      observer.observe(box.firstElementChild);
    }
    return () => observer.disconnect();
  }, [ref]);

  return { scrolls, wide };
}

/**
 * A table sizes itself to its content, so a few long cells push the whole page
 * sideways on a phone. The wrapper scrolls instead. While the table is wider
 * than it, the wrapper is a focusable, named group, so the overflow is
 * reachable from the keyboard; a table that fits adds no tab stop, as for
 * code (enhanceCodeBlocks.ts). A group and not a region: an article with
 * several tables would otherwise expose as many landmarks with the same name.
 * A table that cannot fit the text measure takes the class of a wide figure
 * (`article-wide`): above 760px it reaches over the margin (article.css).
 */
function ArticleTable(props: ComponentProps<"table">) {
  const { t } = useTranslation();
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const { scrolls, wide } = useTableFit(wrapRef);

  return (
    <div
      ref={wrapRef}
      className={wide ? "article-table-wrap article-wide" : "article-table-wrap"}
      {...(scrolls
        ? { role: "group", "aria-label": t("ui.scrollableTable"), tabIndex: 0 }
        : {})}
    >
      <table {...props} />
    </div>
  );
}

export const mdxComponents = {
  a: ArticleLink,
  table: ArticleTable,
  img: (props: ComponentProps<"img">) => (
    <img loading="lazy" decoding="async" {...props} />
  ),
  picture: (props: ComponentProps<"picture">) => <picture {...props} />,
  ArticleDiagram,
  ArticleMedia,
  InlineArticleDiagram,
  ImageMotionFigure,
  ConceptMotionFigure,
  MotionScene,
  ArticleVideo,
  ArticleGame,
};
