import {
  createElement,
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ComponentType,
} from "react";

import { useTranslation } from "react-i18next";
import { Navigate } from "react-router-dom";
import {
  getAdjacentPosts,
  getAvailableTags,
  getPost,
  getPostSummaries,
  getRelatedPosts,
  hasPostSlug,
  loadPostComponent,
  type PostAccessScope,
  type PostLocale,
} from "./content";
import {
  MoreRelatedPosts,
  NextRecommended,
  PostFiledUnder,
  PostSeriesNav,
} from "./PostEnd";
import { chronologicalPosition, formatLogNumber } from "./postIndex";
import { useTheme } from "../../app/providers/ThemeProvider";
import { PostHeader } from "../../shared/components/PostHeader";
import { keepFrenchPunctuation } from "../../shared/components/FrenchPunctuation";
import { getPostEditorialArt } from "../../shared/components/PostEditorialArt";
import { PageMeta } from "../../shared/seo/PageMeta";
import { formatPostDate } from "../../shared/formatPostDate";
import { ReadingLine, ReadingRoute } from "../reading/ReadingProgressBar";
import { useReadingProgress } from "../reading/useReadingProgress";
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

/** The next recommended post and the related ones after it. */
const RELATED_POST_COUNT = 4;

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


export function PostPage({ locale, slug }: PostPageProps) {
  const articleRef = useRef<HTMLElement | null>(null);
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
  // The end of the article offers distinct ways on: the previous and next
  // entries already have their row, so the next recommended post and the
  // related ones are others, unless nothing else is related.
  const related = useMemo(() => {
    const candidates = getRelatedPosts(
      locale,
      slug,
      postAccess,
      RELATED_POST_COUNT + 2,
    ).filter((item) => themeAccess === "rocket" || item.visibility === "public");
    const adjacentSlugs = new Set(
      [adjacent.previous?.slug, adjacent.next?.slug].filter(Boolean),
    );
    const others = candidates.filter((item) => !adjacentSlugs.has(item.slug));
    return (others.length > 0 ? others : candidates).slice(0, RELATED_POST_COUNT);
  }, [adjacent, locale, postAccess, slug, themeAccess]);
  // The tag filter of the home page lists public posts only. A tag that no
  // public post carries (the Space-only articles have some) would open an
  // empty list, so it is shown as text.
  const listedTags = useMemo(
    () => new Set(getAvailableTags(locale, "public")),
    [locale],
  );
  // "Entry 6 of 58": public posts in the order they were published. A
  // Space-only post has its Logbook number instead.
  const entryPosition = useMemo(
    () =>
      post?.visibility === "public"
        ? chronologicalPosition(getPostSummaries(locale, "public"), slug)
        : null,
    [locale, post?.visibility, slug],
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

  // In a French text, no line starts with the colon, the question mark or
  // the closing guillemet that the space before it belongs to.
  useEffect(() => {
    const body = articleRef.current?.querySelector(
      ".post-document:not(.post-load-error)",
    );
    if (!body || !isContentReady || locale !== "fr") {
      return;
    }

    keepFrenchPunctuation(body);
  }, [isContentReady, locale, post]);

  const markContentReady = useCallback(() => {
    setReadyContentKey(postKey);
  }, [postKey]);

  const contentKey = `${locale}:${slug}:${isContentReady ? "ready" : "loading"}`;
  // The reading progress: the line under the header and the route card's
  // head and device draw from it (ReadingProgressBar.tsx).
  const reading = useReadingProgress(articleRef, contentKey);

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
  const [recommended, ...moreRelated] = related;
  const homeHref = `/${locale}`;
  const position =
    post.visibility === "rocket" ? (
      <p className="label post-hero-position rocket-post-badge">
        <span className="ring" aria-hidden="true">
          {post.seriesOrder ?? 1}
        </span>
        <span>
          {t("home.logNumber", { number: formatLogNumber(post.seriesOrder) })}
        </span>
      </p>
    ) : entryPosition ? (
      <p className="label post-hero-position">
        {t("article.entryOf", entryPosition)}
      </p>
    ) : null;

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
        <div className="container">
          <ReadingLine source={reading} />
          {/* One grid (article.css): the margin, the text column and the
              aside, then the end of the article across the page. */}
          <article ref={articleRef} className="post-article">
            <PostHeader
              backToHomeLabel={t("ui.backToHome")}
              title={post.title}
              subtitle={post.subtitle}
              tags={post.tags}
              listedTags={listedTags}
              locale={locale}
              slug={post.slug}
              visualId={post.visualId}
              position={position}
              metaInfo={
                <>
                  <span>
                    <time dateTime={post.publishedAt}>
                      {formatPostDate(post.publishedAt, locale)}
                    </time>
                  </span>
                  <span>{t("ui.readTime", { count: post.readTimeMinutes })}</span>
                </>
              }
              homeHref={homeHref}
            />
            {/* The aside: one card pinned under the header, the route card:
                the reading progress (with the Trail or Space device), then
                the contents. */}
            <div className="post-aside">
              <div className="post-route">
                <ReadingRoute source={reading} />
                <TableOfContents articleRef={articleRef} contentKey={contentKey} />
              </div>
            </div>
            <CopyLinkButtons articleRef={articleRef} contentKey={contentKey} />
            <div className="post-body">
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
              <PostFiledUnder
                tags={post.tags}
                listedTags={listedTags}
                homeHref={homeHref}
              />
              <PostSeriesNav
                locale={locale}
                previous={adjacent.previous}
                next={adjacent.next}
              />
            </div>
            {recommended ? (
              <NextRecommended locale={locale} post={recommended} />
            ) : null}
            {moreRelated.length > 0 ? (
              <MoreRelatedPosts locale={locale} posts={moreRelated} />
            ) : null}
          </article>
        </div>
      </main>
    </>
  );
}
