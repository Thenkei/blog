import {
  createElement,
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ComponentType,
  type CSSProperties,
  type ReactNode,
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
import {
  getPostCategory,
  getPostTopic,
  getPostTopicLabel,
} from "./content/discovery";
import { bindFrenchPunctuation, formatShortPostDate } from "./postIndex";
import { PostIndexEntry, PostIndexHead } from "./PostIndexEntry";
import { useTheme } from "../../app/providers/ThemeProvider";
import { ArrowIcon } from "../../shared/components/ArrowIcon";
import { PostHeader, type PostHeaderFact } from "../../shared/components/PostHeader";
import { getPostEditorialArt } from "../../shared/components/PostEditorialArt";
import { PageMeta } from "../../shared/seo/PageMeta";
import { ReadingProgressBar } from "../reading/ReadingProgressBar";
import { createReadingStore } from "../reading/readingStore";
import { TableOfContents } from "../reading/TableOfContents";
import { CopyLinkButtons } from "../reading/CopyLinkButtons";
import { enhanceCodeBlocks } from "../reading/enhanceCodeBlocks";
import { markArticleOutline } from "../reading/articleOutline";
import { ReadingPlaceKeeper } from "../reading/ReadingPlaceKeeper";
import {
  registerLocalePreloader,
  usePendingLocale,
} from "../../shared/components/languageSwitch";
import { NotFoundPage } from "../not-found/NotFoundPage";
import { ArticleLoadError, LoadErrorBoundary } from "../../app/LoadErrorBoundary";

type PostPageProps = {
  locale: PostLocale;
  slug: string;
};

type LoadedPostContentProps = {
  /** The exhibit labels of the interface, for the stylesheet. */
  style: CSSProperties;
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

    function LoadedPostContent({ style, onReady }: LoadedPostContentProps) {
      const documentRef = useRef<HTMLDivElement | null>(null);

      // The outline of the text (author's numbering, set-apart notes) is
      // marked before the body is first painted, so nothing is numbered
      // twice, not even for a frame.
      useLayoutEffect(() => {
        if (documentRef.current) {
          markArticleOutline(documentRef.current);
        }
      }, []);

      // Before the first paint of the body: the page measures it (the
      // contents, the instrument, the reader's place after a change of
      // language) in the same frame, so it is never shown unmeasured.
      useLayoutEffect(() => {
        onReady();
      }, [onReady]);

      return (
        <div className="post-document" style={style} ref={documentRef}>
          {createElement(MdxContent)}
        </div>
      );
    }

    return { default: LoadedPostContent };
  });

  postContentComponents.set(key, PostContent);
  return PostContent;
}

// A word of the interface handed to the stylesheet, which prints it before
// the counter of an exhibit ("Listing 2", "Table 1").
function cssString(value: string): string {
  return `"${value.replace(/["\\]/g, "\\$&")}"`;
}

export function PostPage({ locale, slug }: PostPageProps) {
  const articleRef = useRef<HTMLElement | null>(null);
  // The reading position, written by the reading instrument and read by the
  // contents list: one value, and the page does not re-render as it moves.
  const [readingStore] = useState(createReadingStore);
  const recommendedHeadingId = useId();
  const relatedHeadingId = useId();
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

  // The other language's text starts loading as soon as the reader reaches
  // for the language control (LanguageSwitcher.tsx), so the switch is
  // nearly always immediate. While it is not, the article says it is busy
  // (aria-busy) and the departing text stays as it is, at full contrast: the
  // one visible cue is the dotted underline of the chosen language (shell.css).
  const contentAccess: PostAccessScope =
    post?.visibility === "rocket" ? "rocket" : "public";
  useEffect(
    () =>
      registerLocalePreloader((target) => {
        if (target !== locale) {
          loadPostComponent({ locale: target, slug }, contentAccess).catch(() => {});
        }
      }),
    [contentAccess, locale, slug],
  );
  const pendingLocale = usePendingLocale();
  const switchingLocale = pendingLocale !== null && pendingLocale !== locale;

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
  const PostContent = getPostContentComponent(locale, slug, contentAccess);
  const contentKey = `${locale}:${slug}:${isContentReady ? "ready" : "loading"}`;
  const [recommended, ...moreRelated] = related;
  const readTime = t("article.readTime", { count: post.readTimeMinutes });

  // The kicker names where the article is filed: its topic, then the
  // broader category when the topic is only a part of it (Architecture,
  // Engineering; not Data, Data). A Space transmission leads with its number.
  const topic = getPostTopic(post.tags);
  const topicLabel = getPostTopicLabel(post.tags, locale);
  const category =
    topic && topic.category !== topic.slug ? getPostCategory(topic.category) : null;
  const kicker: ReactNode[] = [];
  if (post.visibility === "rocket") {
    kicker.push(
      <span className="rocket-post-badge">
        {t("ui.rocketTransmission", {
          count: String(post.seriesOrder ?? 0).padStart(3, "0"),
        })}
      </span>,
    );
  }
  if (topicLabel) {
    kicker.push(topicLabel);
  }
  if (category) {
    kicker.push(category.title[locale]);
  }

  // Measured values are set in mono inside the line of the words beside
  // them (post-fact-data), so the four cells share one baseline.
  const facts: PostHeaderFact[] = [
    {
      key: "date",
      label: t("article.published"),
      value: (
        <time className="post-fact-data" dateTime={post.publishedAt}>
          {formatShortPostDate(post.publishedAt, locale)}
        </time>
      ),
    },
    {
      key: "time",
      label: t("article.readingTime"),
      value: <span className="post-fact-data">{readTime}</span>,
    },
  ];
  // A topic, when one is derived from the tags; otherwise the first tag
  // already stands in the kicker and in the tags.
  if (topic) {
    facts.push({ key: "topic", label: t("ui.topic"), value: topic.title[locale] });
  }

  const exhibitLabels = {
    "--exhibit-listing": cssString(t("article.listing")),
    "--exhibit-table": cssString(t("article.table")),
    "--exhibit-figure": cssString(t("article.figure")),
  } as CSSProperties;

  return (
    <>
      <PageMeta
        title={post.title}
        description={post.summary}
        path={`/${locale}/posts/${post.slug}`}
        indexable={post.visibility === "public"}
        image={getPostEditorialArt(post.slug)?.fallback}
      />

      <main className="blog-content" id="main-content" tabIndex={-1}>
        {/* Before the page's container: the Trail and Space bands run the
            width of the window under the header (the ruler of the other
            themes is drawn in the header itself). */}
        <ReadingProgressBar
          articleRef={articleRef}
          contentKey={contentKey}
          store={readingStore}
          locale={locale}
        />
        <div className="container">
          <article
            className="post-article"
            ref={articleRef}
            aria-busy={switchingLocale || undefined}
          >
            <PostHeader
              backToHomeLabel={t("ui.backToHome")}
              kicker={kicker}
              title={bindFrenchPunctuation(post.title, locale)}
              subtitle={bindFrenchPunctuation(post.subtitle, locale)}
              facts={facts}
              tags={post.tags}
              listedTags={listedTags}
              locale={locale}
              slug={post.slug}
              visualId={post.visualId}
              homeHref={`/${locale}`}
            />

            <div className="post-body">
              <TableOfContents
                articleRef={articleRef}
                contentKey={contentKey}
                store={readingStore}
                readTime={readTime}
                locale={locale}
              />
              <CopyLinkButtons articleRef={articleRef} contentKey={contentKey} />
              <ReadingPlaceKeeper
                articleRef={articleRef}
                locale={locale}
                slug={slug}
                ready={isContentReady}
              >
                <LoadErrorBoundary
                  resetKey={`${locale}:${slug}`}
                  fallback={<ArticleLoadError />}
                >
                  {/* Keyed by the article, not its language: a change of
                      language is a transition of the router, so the departing
                      body stays on screen until the other one is ready,
                      instead of giving way to the fallback and back. */}
                  <Suspense
                    key={slug}
                    fallback={
                      <div className="post-document-fallback" aria-busy="true">
                        <p className="post-document-loading">{t("article.loading")}</p>
                      </div>
                    }
                  >
                    {createElement(PostContent, {
                      style: exhibitLabels,
                      onReady: markContentReady,
                    })}
                  </Suspense>
                </LoadErrorBoundary>
              </ReadingPlaceKeeper>
            </div>

            <div className="post-end">
              {adjacent.previous || adjacent.next ? (
                <nav className="post-nav" aria-label={t("ui.seriesNavigation")}>
                  {adjacent.previous ? (
                    <Link
                      className="post-nav-link post-nav-previous"
                      to={`/${locale}/posts/${adjacent.previous.slug}`}
                    >
                      <span className="post-nav-label">
                        <ArrowIcon direction="left" />
                        {t("article.previous")}
                      </span>
                      <span className="post-nav-title">
                        {bindFrenchPunctuation(adjacent.previous.title, locale)}
                      </span>
                    </Link>
                  ) : (
                    <span className="post-nav-placeholder" />
                  )}
                  {adjacent.next ? (
                    <Link
                      className="post-nav-link post-nav-next"
                      to={`/${locale}/posts/${adjacent.next.slug}`}
                    >
                      <span className="post-nav-label">
                        {t("article.next")}
                        <ArrowIcon direction="right" />
                      </span>
                      <span className="post-nav-title">
                        {bindFrenchPunctuation(adjacent.next.title, locale)}
                      </span>
                    </Link>
                  ) : (
                    <span className="post-nav-placeholder" />
                  )}
                </nav>
              ) : null}
              {recommended ? (
                <section
                  className="next-recommended"
                  aria-labelledby={recommendedHeadingId}
                >
                  <div className="post-end-head">
                    <h2 id={recommendedHeadingId}>{t("ui.nextRecommended")}</h2>
                    <p className="post-end-reason">{t("ui.recommendedBecause")}</p>
                  </div>
                  <PostIndexHead />
                  <PostIndexEntry post={recommended} locale={locale} />
                </section>
              ) : null}
              {moreRelated.length > 0 ? (
                <section
                  className="related-posts"
                  aria-labelledby={relatedHeadingId}
                >
                  <h2 className="post-end-subhead" id={relatedHeadingId}>
                    {t("ui.moreRelatedPosts")}
                  </h2>
                  {moreRelated.map((item) => (
                    <PostIndexEntry key={item.slug} post={item} locale={locale} />
                  ))}
                </section>
              ) : null}
            </div>
          </article>
        </div>
      </main>
    </>
  );
}
