import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import type {
  PostLocale,
  PostVisualId,
} from "../../features/posts/content";
import {
  canonicalPostTag,
  isPostDiagramVisualId,
} from "../../features/posts/content";
import { typesetText } from "../../features/posts/typesetText";
import { POST_LIST_ANCHOR } from "../routing";
import { ArrowIcon } from "./ArrowIcon";
import { LazyPostVisual as PostVisual } from "./LazyPostVisual";
import { PostEditorialArt, hasPostEditorialArt } from "./PostEditorialArt";
import { useLocaleTranslation } from "./useLocaleTranslation";

type PostHeaderTopic = {
  slug: string;
  title: string;
};

type PostHeaderProps = {
  title: string;
  subtitle: string;
  tags: readonly string[];
  /** Canonical tags the post list can filter on; any other tag is text. */
  listedTags: ReadonlySet<string>;
  locale: PostLocale;
  slug: string;
  visualId?: PostVisualId | undefined;
  /** The line above the title: the topic and the post's number. */
  label: ReactNode;
  /** Date and reading time, one `span` each (the stylesheet sets the dots). */
  metaInfo: ReactNode;
  homeHref: string;
  /** The topic the post is filed under, for the way back; none for a few. */
  topic: PostHeaderTopic | null;
};

/**
 * The title page of an article: the way back, the label, the title, the
 * subtitle, date and reading time, the tags, and the cover beside them. A
 * strong rule closes it (article.css).
 */
export function PostHeader({
  title,
  subtitle,
  tags,
  listedTags,
  locale,
  slug,
  visualId,
  label,
  metaInfo,
  homeHref,
  topic,
}: PostHeaderProps) {
  // The header speaks the language of the article it introduces.
  const { t } = useLocaleTranslation(locale);

  return (
    <header className="post-header">
      <nav className="post-crumbs" aria-label={t("ui.breadcrumb")}>
        <Link className="post-crumb post-crumb-home" to={homeHref}>
          <ArrowIcon className="post-crumb-arrow" />
          <span className="post-crumb-text">
            {typesetText(t("ui.backToHome"), locale)}
          </span>
        </Link>
        {topic ? (
          <>
            <span
              className="post-crumb-separator post-crumb-optional"
              aria-hidden="true"
            >
              /
            </span>
            <Link
              className="post-crumb post-crumb-optional"
              to={`/${locale}/topics`}
            >
              <span className="post-crumb-text">{t("ui.topics")}</span>
            </Link>
            <span className="post-crumb-separator" aria-hidden="true">
              /
            </span>
            <Link className="post-crumb" to={`/${locale}/topics/${topic.slug}`}>
              <span className="post-crumb-text">
                {typesetText(topic.title, locale)}
              </span>
            </Link>
          </>
        ) : null}
      </nav>

      <div className="post-title-page">
        <div className="post-title-text">
          <p className="post-label meta-inline">{label}</p>
          <h1 className="post-hero-title">{typesetText(title, locale)}</h1>
          <p className="post-hero-subtitle">{typesetText(subtitle, locale)}</p>
          <div className="post-hero-meta meta-inline">{metaInfo}</div>
          {tags.length > 0 ? (
            // Each tag opens the post list filtered on it. The filter works
            // on canonical tags, so the link carries that form, and the
            // list's anchor, so the reader lands on the results and not on
            // the hero above them. A tag the list does not know would open
            // an empty page: it stays text. The commas between the tags are
            // drawn by the stylesheet, so each item reads as its tag alone.
            <ul className="post-hero-tags" aria-label={t("ui.tags")}>
              {tags.map((tag) => {
                const canonical = canonicalPostTag(tag);
                return (
                  <li key={tag}>
                    {listedTags.has(canonical) ? (
                      <Link
                        className="post-hero-tag"
                        to={{
                          pathname: homeHref,
                          search: `?tag=${encodeURIComponent(canonical)}`,
                          hash: `#${POST_LIST_ANCHOR}`,
                        }}
                      >
                        {tag}
                      </Link>
                    ) : (
                      <span className="post-hero-tag post-hero-tag-plain">
                        {tag}
                      </span>
                    )}
                  </li>
                );
              })}
            </ul>
          ) : null}
        </div>
        <div className="post-hero-cover">
          {hasPostEditorialArt(slug) ? (
            <PostEditorialArt locale={locale} slug={slug} variant="header" />
          ) : (
            <PostVisual
              locale={locale}
              slug={slug}
              variant="header"
              visualId={
                visualId && isPostDiagramVisualId(visualId)
                  ? visualId
                  : undefined
              }
            />
          )}
        </div>
      </div>
    </header>
  );
}
