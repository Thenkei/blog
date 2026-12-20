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
import { Link, Navigate } from "react-router-dom";
import {
  getAdjacentPosts,
  getAvailableTags,
  getPost,
  getRelatedPosts,
  hasPostSlug,
  loadPostComponent,
  type PostAccessScope,
  type PostLocale,
} from "./content";
import { useTheme } from "../../app/providers/ThemeProvider";
import { PostHeader } from "../../shared/components/PostHeader";
import { getPostEditorialArt } from "../../shared/components/PostEditorialArt";
import { PageMeta } from "../../shared/seo/PageMeta";
import { formatPostDate } from "../../shared/formatPostDate";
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
  const related = useMemo(
    () =>
      getRelatedPosts(locale, slug, postAccess, 4).filter(
        (item) => themeAccess === "rocket" || item.visibility === "public",
      ),
    [locale, postAccess, slug, themeAccess],
  );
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
  const headerPadRem = Math.min(
    3.5,
    1.5 + Math.max(0, (post.title.length - 40) * 0.02),
  );

  return (
    <>
      <PageMeta
        title={post.title}
        description={post.summary}
        path={`/${locale}/posts/${post.slug}`}
        indexable={post.visibility === "public"}
        image={getPostEditorialArt(post.slug)?.fallback}
      />

      <PostHeader
        backToHomeLabel={`${t("ui.backToHome")} / ${t("header.title")}`}
        title={post.title}
        subtitle={post.subtitle}
        tags={post.tags}
        listedTags={listedTags}
        locale={locale}
        slug={post.slug}
        visualId={post.visualId}
        metaInfo={
          <>
            {post.visibility === "rocket" ? (
              <>
                <span className="rocket-post-badge">
                  {t("ui.rocketTransmission", {
                    count: String(post.seriesOrder ?? 0).padStart(3, "0"),
                  })}
                </span>
                <span>•</span>
              </>
            ) : null}
            <span>{formatPostDate(post.publishedAt, locale)}</span>
            <span>•</span>
            <span>{t("ui.readTime", { count: post.readTimeMinutes })}</span>
          </>
        }
        homeHref={`/${locale}`}
        headerPadRem={headerPadRem}
      />

      <main className="blog-content" id="main-content" tabIndex={-1}>
        <div className="container">
          <ReadingProgressBar articleRef={articleRef} contentKey={contentKey} />
          <article ref={articleRef}>
            <TableOfContents articleRef={articleRef} contentKey={contentKey} />
            <CopyLinkButtons articleRef={articleRef} contentKey={contentKey} />
            {post ? (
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
            ) : null}
            <div className="trail-line article-end-line" />
            <section className="post-nav" aria-label={t("ui.seriesNavigation")}>
              {adjacent.previous ? (
                <Link
                  className="post-nav-link"
                  to={`/${locale}/posts/${adjacent.previous.slug}`}
                >
                  ← {adjacent.previous.title}
                </Link>
              ) : (
                <span className="post-nav-placeholder" />
              )}
              {adjacent.next ? (
                <Link
                  className="post-nav-link"
                  to={`/${locale}/posts/${adjacent.next.slug}`}
                >
                  {adjacent.next.title} →
                </Link>
              ) : (
                <span className="post-nav-placeholder" />
              )}
            </section>
            {recommended ? (
              <section className="next-recommended" aria-label={t("ui.nextRecommended")}>
                <p className="section-eyebrow">{t("ui.recommendedBecause")}</p>
                <h2>{t("ui.nextRecommended")}</h2>
                <Link className="next-recommended-link" to={`/${locale}/posts/${recommended.slug}`}>{recommended.title} →</Link>
              </section>
            ) : null}
            {moreRelated.length > 0 ? (
              <section
                className="related-posts"
                aria-label={t("ui.moreRelatedPosts")}
              >
                <h2>{t("ui.moreRelatedPosts")}</h2>
                <ul className="related-post-list">
                  {moreRelated.map((item) => (
                    <li key={item.slug}>
                      <Link
                        className="related-post-link"
                        to={`/${locale}/posts/${item.slug}`}
                      >
                        {item.title}
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}
          </article>
        </div>
      </main>
    </>
  );
}
