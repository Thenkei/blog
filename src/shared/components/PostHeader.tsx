import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import type {
  PostLocale,
  PostVisualId,
} from "../../features/posts/content";
import {
  canonicalPostTag,
  isPostDiagramVisualId,
} from "../../features/posts/content";
import { EntryText } from "../../features/posts/PostEntries";
import { POST_LIST_ANCHOR } from "../routing";
import { typeset } from "../typeset";
import { LazyPostVisual as PostVisual } from "./LazyPostVisual";
import { PostEditorialArt, hasPostEditorialArt } from "./PostEditorialArt";

/**
 * Past this many characters a title takes the smaller size of the article
 * title (article.css, `[data-title-length="long"]`): at the full size it
 * would run to four lines on a wide screen and five on a phone.
 */
const LONG_TITLE_LENGTH = 64;

type PostHeaderProps = {
  backToHomeLabel: string;
  title: string;
  subtitle: string;
  tags: readonly string[];
  /** Canonical tags the post list can filter on; any other tag is text. */
  listedTags: ReadonlySet<string>;
  locale: PostLocale;
  slug: string;
  visualId?: PostVisualId | undefined;
  /** The publication day (YYYY-MM-DD) and how it reads. */
  publishedAt: string;
  publishedLabel: string;
  readTimeLabel: string;
  /** The label of a Space-only transmission, above the date. */
  badge?: ReactNode;
  homeHref: string;
};

function BackArrow() {
  return (
    <svg
      viewBox="0 0 20 12"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.3"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <path d="M19 6H2M6.5 1.5 2 6l4.5 4.5" />
    </svg>
  );
}

/**
 * The article's first screen. From 1180px wide: the margin (the way back,
 * date, read time, tags) in columns 1 and 2, the title and subtitle in
 * columns 3 to 10, the cover under them. Narrower: one column, the margin as
 * a line above the title.
 */
export function PostHeader({
  backToHomeLabel,
  title,
  subtitle,
  tags,
  listedTags,
  locale,
  slug,
  visualId,
  publishedAt,
  publishedLabel,
  readTimeLabel,
  badge,
  homeHref,
}: PostHeaderProps) {
  const { t } = useTranslation();
  const titleLength =
    title.trim().length > LONG_TITLE_LENGTH ? "long" : "default";

  return (
    <header className="post-header container">
      <div className="post-header-margin">
        <nav className="post-back" aria-label={t("ui.breadcrumb")}>
          <Link className="post-back-link" to={homeHref}>
            <BackArrow />
            <span>{typeset(backToHomeLabel)}</span>
          </Link>
        </nav>

        <div className="post-hero-meta">
          {badge ? <p className="rocket-post-badge">{badge}</p> : null}
          <p className="post-hero-facts">
            <time dateTime={publishedAt}>{publishedLabel}</time>
            <span>{readTimeLabel}</span>
          </p>
        </div>

        {tags.length > 0 ? (
          // Each tag opens the post list filtered on it. The filter works
          // on canonical tags, so the link carries that form, and the list's
          // anchor, so the reader lands on the results and not on the hero
          // above them. A tag the list does not know would open an empty
          // page: it stays text.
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

      <div className="post-header-heading">
        <h1 className="post-hero-title" data-title-length={titleLength}>
          <EntryText text={title} locale={locale} />
        </h1>
        <p className="post-hero-subtitle">
          <EntryText text={subtitle} locale={locale} />
        </p>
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
    </header>
  );
}
