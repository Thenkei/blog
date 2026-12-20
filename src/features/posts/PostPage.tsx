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
import { getPostPrimaryTopic } from "./content/discovery";
import { PostEnd } from "./PostEnd";
import { formatTransmissionNumber, rankPostsByPublication } from "./postIndex";
import { typesetText } from "./typesetText";
import { useTheme } from "../../app/providers/ThemeProvider";
import { PostHeader } from "../../shared/components/PostHeader";
import { useLocaleTranslation } from "../../shared/components/useLocaleTranslation";
import { getPostEditorialArt } from "../../shared/components/PostEditorialArt";
import { PageMeta } from "../../shared/seo/PageMeta";
import { formatPostDate } from "../../shared/formatPostDate";
import { ReadingProgressBar } from "../reading/ReadingProgressBar";
import { TableOfContents } from "../reading/TableOfContents";
import { CopyLinkButtons } from "../reading/CopyLinkButtons";
import { enhanceCodeBlocks } from "../reading/enhanceCodeBlocks";
import { enhanceTables } from "../reading/enhanceTables";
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
  // What the reading progress measures: the rail and the text, from the
  // first line of the abstract to the last of the article; not the title
  // page above, nor the lists that follow.
  const readingRef = useRef<HTMLDivElement | null>(null);
  // The page speaks the language of its address. i18next follows the
  // address a moment later, and the outgoing article must not be relabelled
  // in the incoming language meanwhile.
  const { t } = useLocaleTranslation(locale);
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
  // "No. 6": the rank of each public post in order of publication, as on
  // the home page (variant decision 4).
  const postNumbers = useMemo(
    () => rankPostsByPublication(getPostSummaries(locale, "public")),
    [locale],
  );

  // Named in the language of the route, not of the i18n instance: the
  // instance changes language a moment before the route does, and running the
  // effect below at that moment would highlight the outgoing article again.
  const scrollRegionLabel = t("ui.scrollableCode");

  useEffect(() => {
    if (!articleRef.current || !post || !isContentReady) {
      return;
    }

    // A listing whose lines are wider than the measure takes the wide
    // width of the text (article.css, `.article-wide`) before it scrolls.
    const stopCode = enhanceCodeBlocks(articleRef.current, {
      scrollRegionLabel,
      wideClass: "article-wide",
    });
    // A table that scrolls marks its edges as a listing does.
    const stopTables = enhanceTables(articleRef.current);
    return () => {
      stopCode();
      stopTables();
    };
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
  const topic = getPostPrimaryTopic(post.tags);
  const postNumber = postNumbers.get(post.slug);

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
          <article ref={articleRef} className="post-article">
            <PostHeader
              title={post.title}
              subtitle={post.subtitle}
              tags={post.tags}
              listedTags={listedTags}
              locale={locale}
              slug={post.slug}
              visualId={post.visualId}
              topic={
                topic ? { slug: topic.slug, title: topic.title[locale] } : null
              }
              label={
                post.visibility === "rocket" ? (
                  // The Space transmissions are numbered in their own
                  // series, under the Logbook that lists them.
                  <>
                    <span>
                      <b>{t("ui.rocketLogbook")}</b>
                    </span>
                    <span className="rocket-post-badge">
                      {t("ui.rocketTransmission", {
                        count: formatTransmissionNumber(post.seriesOrder),
                      })}
                    </span>
                  </>
                ) : (
                  <>
                    {topic ? (
                      <span>
                        <b>{topic.title[locale]}</b>
                      </span>
                    ) : null}
                    {postNumber === undefined ? null : (
                      <span>{t("ui.postNumber", { number: postNumber })}</span>
                    )}
                  </>
                )
              }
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
              homeHref={`/${locale}`}
            />

            <div className="post-body" ref={readingRef}>
              {/* The rail: the reading course, then the contents. Sticky
                  beside the text from 1041px; below that, the contents fold
                  above the text and the progress becomes a line under the
                  header. */}
              <div className="post-rail">
                <div className="post-rail-device">
                  <ReadingProgressBar
                    articleRef={readingRef}
                    contentKey={contentKey}
                    readingMinutes={post.readTimeMinutes}
                  />
                </div>
                <TableOfContents
                  articleRef={articleRef}
                  readingRef={readingRef}
                  contentKey={contentKey}
                />
              </div>

              <div className="post-text">
                {/* The summary opens the text as its abstract (variant
                    decision 6). */}
                <p className="post-abstract">{typesetText(post.summary, locale)}</p>
                <LoadErrorBoundary
                  resetKey={`${locale}:${slug}`}
                  fallback={<ArticleLoadError />}
                >
                  <Suspense
                    key={`${locale}:${slug}`}
                    fallback={
                      <div className="post-document-fallback" aria-busy="true" />
                    }
                  >
                    <div className="post-document">
                      {createElement(PostContent, { onReady: markContentReady })}
                    </div>
                  </Suspense>
                </LoadErrorBoundary>
              </div>
            </div>

            <CopyLinkButtons articleRef={articleRef} contentKey={contentKey} />

            <PostEnd
              locale={locale}
              recommended={recommended}
              moreRelated={moreRelated}
              previous={adjacent.previous}
              next={adjacent.next}
              postNumbers={postNumbers}
            />
          </article>
        </div>
      </main>
    </>
  );
}
