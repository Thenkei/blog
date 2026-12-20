import { isValidElement, lazy, type ComponentProps, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Link, useParams } from "react-router-dom";
import { normalizeLocale } from "../shared/routing";
import { getPostLinkState } from "../features/posts/content";
import { splitUnbreakableRuns } from "../features/posts/homeEntries";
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
 * A table sizes itself to its content, so a few long cells push the whole page
 * sideways on a phone. The wrapper scrolls instead; it is a focusable, named
 * group so the overflow is reachable from the keyboard. A group and not a
 * region: an article with several tables would otherwise expose as many
 * landmarks with the same name. The empty edge after the table is drawn
 * (article.css) only while there is more of the table to the right.
 */
function ArticleTable(props: ComponentProps<"table">) {
  const { t } = useTranslation();

  return (
    <div
      className="article-table-wrap"
      role="group"
      aria-label={t("ui.scrollableTable")}
      tabIndex={0}
    >
      <table {...props} />
      <span className="article-table-edge" aria-hidden="true" />
    </div>
  );
}

/** How a fence's language is named above its code block. */
const CODE_LANGUAGE_NAMES: Record<string, string> = {
  bash: "Bash",
  css: "CSS",
  handlebars: "Handlebars",
  hbs: "Handlebars",
  hcl: "HCL",
  html: "HTML",
  http: "HTTP",
  javascript: "JavaScript",
  js: "JavaScript",
  json: "JSON",
  jsx: "JSX",
  py: "Python",
  python: "Python",
  sh: "Shell",
  shell: "Shell",
  sql: "SQL",
  svg: "SVG",
  terraform: "Terraform",
  tf: "Terraform",
  ts: "TypeScript",
  tsx: "TSX",
  typescript: "TypeScript",
  xml: "XML",
  yaml: "YAML",
  yml: "YAML",
};

function codeLanguageName(children: ReactNode): string | undefined {
  if (!isValidElement<{ className?: unknown }>(children)) {
    return undefined;
  }
  const { className } = children.props;
  const language =
    typeof className === "string"
      ? /(?:^|\s)language-([\w-]+)/.exec(className)?.[1]
      : undefined;
  return language ? CODE_LANGUAGE_NAMES[language.toLowerCase()] : undefined;
}

/**
 * A fenced code block. Its language, when it has a name worth printing
 * (plain text has none), is set as `data-code-language`: the stylesheet
 * prints it at the head of the block, out of what "Copy code" copies.
 */
function ArticlePre({ children, ...props }: ComponentProps<"pre">) {
  return (
    <pre {...props} data-code-language={codeLanguageName(children)}>
      {children}
    </pre>
  );
}

/** The longest run a heading keeps on one line: it fits a 320px window. */
const MAX_HEADING_RUN_LENGTH = 16;

/**
 * The words of a heading, set like the titles of the post lists: a short
 * hyphenated compound ("time-frame") is not split over two lines and, in
 * French, no line starts with a colon or a question mark. The characters are
 * the post's own (splitUnbreakableRuns, base.css `.text-together`).
 */
function HeadingText({ text }: { text: string }) {
  const params = useParams();
  const runs = splitUnbreakableRuns(text, normalizeLocale(params.locale));
  const isTogether = (run: { text: string; together: boolean }) =>
    run.together && run.text.length <= MAX_HEADING_RUN_LENGTH;
  if (!runs.some(isTogether)) {
    return text;
  }

  return (
    <>
      {runs.map((run, index) =>
        isTogether(run) ? (
          <span key={index} className="text-together">
            {run.text}
          </span>
        ) : (
          run.text
        ),
      )}
    </>
  );
}

function ArticleHeading2({ children, ...props }: ComponentProps<"h2">) {
  return (
    <h2 {...props}>
      {typeof children === "string" ? <HeadingText text={children} /> : children}
    </h2>
  );
}

const STEP_NUMBER_PATTERN = /^(\d{1,2}[.)])\s+(\S[\s\S]*)$/;

/**
 * An `h3` that opens with its step number ("2. The thundering herd") sets
 * that number apart, so the stylesheet can hang it in the accent. The text
 * is the post's own, character for character.
 */
function ArticleHeading3({ children, ...props }: ComponentProps<"h3">) {
  if (typeof children !== "string") {
    return <h3 {...props}>{children}</h3>;
  }

  const step = STEP_NUMBER_PATTERN.exec(children);
  if (!step) {
    return (
      <h3 {...props}>
        <HeadingText text={children} />
      </h3>
    );
  }

  const [, number = "", title = ""] = step;
  return (
    <h3 {...props}>
      <span className="post-step-number">{number}</span>{" "}
      <HeadingText text={title} />
    </h3>
  );
}

export const mdxComponents = {
  a: ArticleLink,
  table: ArticleTable,
  pre: ArticlePre,
  h2: ArticleHeading2,
  h3: ArticleHeading3,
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
