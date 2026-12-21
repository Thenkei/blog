import {
  createElement,
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type ComponentType,
} from "react";

import { useTranslation } from "react-i18next";
import { Link, Navigate } from "react-router-dom";
import {
  getAdjacentPosts,
  getAvailableTags,
  getPost,
  getRelatedPosts,
  hasPostSlug,
  isPostDiagramVisualId,
  loadPostComponent,
  type PostAccessScope,
  type PostLocale,
  type PostSummary,
} from "./content";
import { EntryText } from "./PostEntries";
import { useTheme } from "../../app/providers/ThemeProvider";
import { PostHeader } from "../../shared/components/PostHeader";
import {
  PostEditorialArt,
  getPostEditorialArt,
  hasPostEditorialArt,
} from "../../shared/components/PostEditorialArt";
import { LazyPostVisual as PostVisual } from "../../shared/components/LazyPostVisual";
import { PageMeta } from "../../shared/seo/PageMeta";
import { formatPostDate } from "../../shared/formatPostDate";
import { typeset } from "../../shared/typeset";
import { ReadingProgressBar } from "../reading/ReadingProgressBar";
import { TableOfContents } from "../reading/TableOfContents";
import { CopyLinkButtons } from "../reading/CopyLinkButtons";
import { enhanceCodeBlocks } from "../reading/enhanceCodeBlocks";
import { NotFoundPage } from "../not-found/NotFoundPage";
import { ArticleLoadError, LoadErrorBoundary } from "../../app/LoadErrorBoundary";

type PostPageProps = {
  locale: PostLocale;
  slug: string;
};

type LoadedPostContentProps = {
  onReady: () => void;
};

const postContentComponents = new Map<
  string,
  ComponentType<LoadedPostContentProps>
>();

function getPostContentComponent(
  locale: PostLocale,
  slug: string,
  access: PostAccessScope,
) {
  const key = `${access}:${locale}:${slug}`;
  const existing = postContentComponents.get(key);
  if (existing) {
    return existing;
  }

  const PostContent = lazy(async () => {
    const MdxContent = await loadPostComponent({ locale, slug }, access);

    function LoadedPostContent({ onReady }: LoadedPostContentProps) {
      useEffect(() => {
        onReady();
      }, [onReady]);

      return createElement(MdxContent);
    }

    return { default: LoadedPostContent };
  });

  postContentComponents.set(key, PostContent);
  return PostContent;
}

/**
 * The cover of an entry at the end of the article: decoration, its title says
 * it all. The artwork's sizes for each placement are PostEditorialArt's
 * (ARTWORK_SIZES).
 */
function PostEndCover({
  post,
  locale,
  placement,
}: {
  post: PostSummary;
  locale: PostLocale;
  placement: "next" | "related" | "related-row";
}) {
  return (
    <div className="post-end-cover">
      {hasPostEditorialArt(post.slug) ? (
        <PostEditorialArt locale={locale} slug={post.slug} variant={placement} decorative />
      ) : (
        <PostVisual
          locale={locale}
          slug={post.slug}
          variant="card"
          visualId={isPostDiagramVisualId(post.visualId) ? post.visualId : undefined}
        />
      )}
    </div>
  );
}

function ArrowGlyph({ direction }: { direction: "back" | "forward" }) {
  return (
    <svg
      className="post-end-arrow"
      viewBox="0 0 20 12"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.3"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <path
        d={
          direction === "forward"
            ? "M1 6h17M13.5 1.5 18 6l-4.5 4.5"
            : "M19 6H2M6.5 1.5 2 6l4.5 4.5"
        }
      />
    </svg>
  );
}

/** Date and read time of a post, as the post lists print them. */
function PostEndMeta({ post, locale }: { post: PostSummary; locale: PostLocale }) {
  const { t } = useTranslation();

  return (
    <p className="meta meta-inline post-end-meta">
      <span>
        <time dateTime={post.publishedAt}>
          {formatPostDate(post.publishedAt, locale)}
        </time>
      </span>
      <span>{t("ui.readTime", { count: post.readTimeMinutes })}</span>
    </p>
  );
}

export function PostPage({ locale, slug }: PostPageProps) {
  const articleRef = useRef<HTMLElement | null>(null);
  const recommendationsTitleId = useId();
  const { t, i18n } = useTranslation();
  const { appliedTheme } = useTheme();
  const themeAccess: PostAccessScope =
    appliedTheme === "rocket" ? "rocket" : "public";
  // A Space-only article is opened from the Space theme. Once it is on
  // screen it stays there when the reader moves to another theme: the theme
  // control is a group of radios, which select on arrow keys, and unloading
  // the page under a navigation key would be a change of context on input.
  // Access is therefore decided when the article is opened, per slug.
  const [openedInSpaceSlug, setOpenedInSpaceSlug] = useState<string | null>(
    themeAccess === "rocket" ? slug : null,
  );
  if (themeAccess === "rocket" && openedInSpaceSlug !== slug) {
    setOpenedInSpaceSlug(slug);
  }
  const postAccess: PostAccessScope =
    themeAccess === "rocket" || openedInSpaceSlug === slug
      ? "rocket"
      : "public";
  const [readyContentKey, setReadyContentKey] = useState<string | null>(null);
  const postKey = `${locale}:${slug}`;
  const isContentReady = readyContentKey === postKey;

  const post = useMemo(
    () => getPost(locale, slug, postAccess),
    [locale, postAccess, slug],
  );
  // What the article links to follows the theme on screen, not the access the
  // article itself was opened with: outside Space, nothing points to another
  // Space-only article.
  const adjacent = useMemo(
    () => {
      const { previous, next } = getAdjacentPosts(locale, slug, postAccess);
      const reachable = (item: typeof previous) =>
        item && (themeAccess === "rocket" || item.visibility === "public")
          ? item
          : null;
      return { previous: reachable(previous), next: reachable(next) };
    },
    [locale, postAccess, slug, themeAccess],
  );
  // The way on: the next recommended post and up to three more, each offered
  // once. The previous and next posts are already offered just above, so
  // they are not offered again; the candidates are taken in the order of
  // getRelatedPosts until four are left.
  const related = useMemo(() => {
    const offered = new Set([adjacent.previous?.slug, adjacent.next?.slug]);
    return getRelatedPosts(locale, slug, postAccess, Number.POSITIVE_INFINITY)
      .filter(
        (item) =>
          (themeAccess === "rocket" || item.visibility === "public") &&
          !offered.has(item.slug),
      )
      .slice(0, 4);
  }, [adjacent, locale, postAccess, slug, themeAccess]);
  // The tag filter of the home page lists public posts only. A tag that no
  // public post carries (the Space-only articles have some) would open an
  // empty list, so it is shown as text.
  const listedTags = useMemo(
    () => new Set(getAvailableTags(locale, "public")),
    [locale],
  );

  // Named in the language of the route, not of the i18n instance: the
  // instance changes language a moment before the route does, and running the
  // effect below at that moment would highlight the outgoing article again.
  const scrollRegionLabel = i18n.getFixedT(locale)("ui.scrollableCode");

  useEffect(() => {
    if (!articleRef.current || !post || !isContentReady) {
      return;
    }

    return enhanceCodeBlocks(articleRef.current, { scrollRegionLabel });
  }, [isContentReady, post, scrollRegionLabel]);

  const markContentReady = useCallback(() => {
    setReadyContentKey(postKey);
  }, [postKey]);

  if (!post) {
    // A Rocket transmission opened outside Rocket goes back to the listing
    // without hinting that it exists. Anything else is a broken address.
    return hasPostSlug(slug, "rocket") ? (
      <Navigate to={`/${locale}`} replace />
    ) : (
      <NotFoundPage locale={locale} path={`/${locale}/posts/${slug}`} />
    );
  }

  // Keyed by the article's own visibility, not by the theme on screen: a
  // public article must stay the same component when the reader passes
  // through Space, or it would be mounted again without its enhancements.
  const PostContent = getPostContentComponent(
    locale,
    slug,
    post.visibility === "rocket" ? "rocket" : "public",
  );
  const contentKey = `${locale}:${slug}:${isContentReady ? "ready" : "loading"}`;
  const [recommended, ...moreRelated] = related;
  const postPath = (item: PostSummary) => `/${locale}/posts/${item.slug}`;

  return (
    <>
      <PageMeta
        title={post.title}
        description={post.summary}
        path={`/${locale}/posts/${post.slug}`}
        indexable={post.visibility === "public"}
        image={getPostEditorialArt(post.slug)?.fallback}
      />

      <main className="blog-content post-page" id="main-content" tabIndex={-1}>
        <article className="post-article" ref={articleRef}>
          {/* First in the article: the Trail and Space rails ride a track
              that ends with the article, so they stop with it, before the
              recommendations and the footer. */}
          <ReadingProgressBar articleRef={articleRef} contentKey={contentKey} />
          <PostHeader
            backToHomeLabel={t("ui.backToHome")}
            title={post.title}
            subtitle={post.subtitle}
            tags={post.tags}
            listedTags={listedTags}
            locale={locale}
            slug={post.slug}
            visualId={post.visualId}
            publishedAt={post.publishedAt}
            publishedLabel={formatPostDate(post.publishedAt, locale)}
            readTimeLabel={t("ui.readTime", { count: post.readTimeMinutes })}
            badge={
              post.visibility === "rocket"
                ? t("ui.rocketTransmission", {
                    count: String(post.seriesOrder ?? 0).padStart(3, "0"),
                  })
                : undefined
            }
            homeHref={`/${locale}`}
          />

          <div className="post-body container">
            <TableOfContents articleRef={articleRef} contentKey={contentKey} />
            <CopyLinkButtons articleRef={articleRef} contentKey={contentKey} />
            <div className="post-main">
              <LoadErrorBoundary
                resetKey={`${locale}:${slug}`}
                fallback={<ArticleLoadError />}
              >
                <Suspense
                  key={`${locale}:${slug}`}
                  fallback={<div className="post-document-fallback" aria-busy="true" />}
                >
                  <div className="post-document">
                    {createElement(PostContent, { onReady: markContentReady })}
                  </div>
                </Suspense>
              </LoadErrorBoundary>

              <div className="post-end">
                <div className="trail-line post-end-line" aria-hidden="true" />
                {adjacent.previous || adjacent.next ? (
                  <nav className="post-nav" aria-label={t("ui.seriesNavigation")}>
                    {adjacent.previous ? (
                      <Link
                        className="post-nav-link post-nav-previous"
                        to={postPath(adjacent.previous)}
                      >
                        <span className="post-nav-label">
                          <ArrowGlyph direction="back" />
                          {t("ui.previousPost")}
                        </span>
                        <span className="post-nav-title">
                          <EntryText text={adjacent.previous.title} locale={locale} />
                        </span>
                      </Link>
                    ) : null}
                    {adjacent.next ? (
                      <Link
                        className="post-nav-link post-nav-next"
                        to={postPath(adjacent.next)}
                      >
                        <span className="post-nav-label">
                          {t("ui.nextPost")}
                          <ArrowGlyph direction="forward" />
                        </span>
                        <span className="post-nav-title">
                          <EntryText text={adjacent.next.title} locale={locale} />
                        </span>
                      </Link>
                    ) : null}
                  </nav>
                ) : null}
              </div>
            </div>
          </div>
        </article>

        {recommended ? (
          <section
            className="post-recommendations container"
            aria-labelledby={recommendationsTitleId}
          >
            <div className="post-recommendations-head">
              <p className="section-eyebrow">{typeset(t("ui.recommendedBecause"))}</p>
              <h2 className="post-recommendations-title" id={recommendationsTitleId}>
                {t("ui.nextRecommended")}
              </h2>
            </div>

            <div className="next-recommended post-end-entry">
              <PostEndCover post={recommended} locale={locale} placement="next" />
              <div className="next-recommended-copy">
                <PostEndMeta post={recommended} locale={locale} />
                <h3 className="next-recommended-title">
                  <Link className="post-end-link" to={postPath(recommended)}>
                    <EntryText text={recommended.title} locale={locale} />
                  </Link>
                </h3>
                <p className="post-end-subtitle">
                  <EntryText text={recommended.subtitle} locale={locale} />
                </p>
                {/* The whole entry is the title's link; this only says so. */}
                <span className="post-end-read" aria-hidden="true">
                  <span>{typeset(t("ui.readPost"))}</span>
                  <ArrowGlyph direction="forward" />
                </span>
              </div>
            </div>

            {moreRelated.length > 0 ? (
              <div className="related-posts">
                <h2 className="visually-hidden">{t("ui.moreRelatedPosts")}</h2>
                {/* Three side by side; fewer are set as rows, so they never
                    leave a row of three half empty. */}
                <ul
                  className="related-post-list"
                  data-layout={moreRelated.length < 3 ? "rows" : "columns"}
                >
                  {moreRelated.map((item) => (
                    <li className="related-post post-end-entry" key={item.slug}>
                      <PostEndCover
                        post={item}
                        locale={locale}
                        placement={moreRelated.length < 3 ? "related-row" : "related"}
                      />
                      <div className="related-post-copy">
                        <PostEndMeta post={item} locale={locale} />
                        <h3 className="related-post-title">
                          <Link className="post-end-link" to={postPath(item)}>
                            <EntryText text={item.title} locale={locale} />
                          </Link>
                        </h3>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </section>
        ) : null}
      </main>
    </>
  );
}
