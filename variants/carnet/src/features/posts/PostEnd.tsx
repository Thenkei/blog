import { useId } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { getPostTagLabel, type PostLocale, type PostSummary } from "./content";
import { IndexIcon } from "./IndexIcons";
import { EntryArt } from "./PostIndexList";
import { formatShortPostDate } from "./postIndex";
import { formatPostDate } from "../../shared/formatPostDate";
import { KeepPunctuation } from "../../shared/components/FrenchPunctuation";
import { PostTagList } from "../../shared/components/PostHeader";

/** At most this many tags over an entry; they hold one line. */
const ENTRY_TAG_LIMIT = 4;
/** The next recommended post has the room for one more. */
const NEXT_TAG_LIMIT = 5;

function postHref(locale: PostLocale, post: PostSummary): string {
  return `/${locale}/posts/${post.slug}`;
}

/**
 * The row that closes the text of an article: an ink rule, then its tags,
 * each with the reach of a finger.
 */
export function PostFiledUnder({
  tags,
  listedTags,
  homeHref,
}: {
  tags: readonly string[];
  listedTags: ReadonlySet<string>;
  homeHref: string;
}) {
  const { t } = useTranslation();
  const labelId = useId();

  if (tags.length === 0) {
    return null;
  }

  return (
    <div className="post-filed">
      <p className="label post-filed-label" id={labelId}>
        {t("article.filedUnder")}
      </p>
      <PostTagList
        tags={tags}
        listedTags={listedTags}
        homeHref={homeHref}
        className="post-filed-tags"
        tagClassName="post-filed-tag"
        aria-labelledby={labelId}
      />
    </div>
  );
}

/**
 * The entries on either side of this one, in the order of the notebook: the
 * older one on the left, the newer one on the right. Each link says which
 * way it goes before it gives the title.
 */
export function PostSeriesNav({
  locale,
  previous,
  next,
}: {
  locale: PostLocale;
  previous: PostSummary | null;
  next: PostSummary | null;
}) {
  const { t } = useTranslation();

  if (!previous && !next) {
    return null;
  }

  return (
    <nav className="post-nav" aria-label={t("ui.seriesNavigation")}>
      {previous ? (
        <Link
          className="post-nav-link post-nav-previous"
          to={postHref(locale, previous)}
          rel="prev"
        >
          <span className="label post-nav-label">
            <IndexIcon name="arrow-left" />
            {t("article.previousEntry")}
          </span>
          <span className="post-nav-title">
            <KeepPunctuation>{previous.title}</KeepPunctuation>
          </span>
        </Link>
      ) : null}
      {next ? (
        <Link
          className="post-nav-link post-nav-next"
          to={postHref(locale, next)}
          rel="next"
        >
          <span className="label post-nav-label">
            {t("article.nextEntry")}
            <IndexIcon name="arrow-right" />
          </span>
          <span className="post-nav-title">
            <KeepPunctuation>{next.title}</KeepPunctuation>
          </span>
        </Link>
      ) : null}
    </nav>
  );
}

/** Small labels of an entry, separated by a middle dot the stylesheet draws. */
function EntryTags({
  locale,
  tags,
  limit,
  className,
}: {
  locale: PostLocale;
  tags: readonly string[];
  limit: number;
  className: string;
}) {
  const { t } = useTranslation();

  return (
    <ul className={className} aria-label={t("ui.tags")}>
      {tags.slice(0, limit).map((tag) => (
        <li key={tag}>{getPostTagLabel(tag, locale)}</li>
      ))}
    </ul>
  );
}

/**
 * The post the tags lead to, as a spread: the label in the margin, then a
 * plate beside the title. The whole entry opens the post; its title is the
 * one link.
 */
export function NextRecommended({
  locale,
  post,
}: {
  locale: PostLocale;
  post: PostSummary;
}) {
  const { t } = useTranslation();
  const headingId = useId();

  return (
    <section className="next-recommended" aria-labelledby={headingId}>
      <div className="spread post-end-spread">
        <div className="post-end-margin">
          <h2 className="label post-end-label" id={headingId}>
            {t("ui.nextRecommended")}
          </h2>
          <p className="note">{t("ui.recommendedBecause")}</p>
        </div>
        <div className="post-card next-recommended-entry">
          <div className="post-plate next-recommended-plate">
            <EntryArt locale={locale} post={post} size="next" />
          </div>
          <div className="post-card-body next-recommended-body">
            <EntryTags
              locale={locale}
              tags={post.tags}
              limit={NEXT_TAG_LIMIT}
              className="next-recommended-tags"
            />
            <h3 className="next-recommended-title">
              <Link className="post-card-title-link" to={postHref(locale, post)}>
                <KeepPunctuation>{post.title}</KeepPunctuation>
              </Link>
            </h3>
            <p className="next-recommended-subtitle">
              <KeepPunctuation>{post.subtitle}</KeepPunctuation>
            </p>
            <p className="next-recommended-facts">
              <time dateTime={post.publishedAt}>
                {formatPostDate(post.publishedAt, locale)}
              </time>
              <span>{t("ui.readTime", { count: post.readTimeMinutes })}</span>
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}

/**
 * One related post, in the row language of the home index without its day
 * numeral: title, italic subtitle, tags and date in small labels, a matted
 * thumbnail. On phones the date becomes a note line over the title.
 */
function RelatedEntry({
  locale,
  post,
}: {
  locale: PostLocale;
  post: PostSummary;
}) {
  const { t } = useTranslation();
  const minutes = t("home.minutes", { count: post.readTimeMinutes });

  return (
    <div className="post-card related-entry">
      <p className="related-entry-when">
        <time dateTime={post.publishedAt}>
          {formatPostDate(post.publishedAt, locale)}
        </time>
        <span>{minutes}</span>
      </p>
      <div className="post-card-body related-entry-body">
        <h3 className="post-index-title">
          <Link className="post-card-title-link" to={postHref(locale, post)}>
            <KeepPunctuation>{post.title}</KeepPunctuation>
          </Link>
        </h3>
        <p className="post-index-subtitle">
          <KeepPunctuation>{post.subtitle}</KeepPunctuation>
        </p>
        <div className="post-index-meta">
          <EntryTags
            locale={locale}
            tags={post.tags}
            limit={ENTRY_TAG_LIMIT}
            className="post-index-tags"
          />
          <p className="post-index-time related-entry-time">
            <time dateTime={post.publishedAt}>
              {formatShortPostDate(post.publishedAt, locale)}
            </time>
            <span>{minutes}</span>
          </p>
        </div>
      </div>
      <div className="post-index-thumb">
        <EntryArt locale={locale} post={post} size="thumb" />
      </div>
    </div>
  );
}

export function MoreRelatedPosts({
  locale,
  posts,
}: {
  locale: PostLocale;
  posts: readonly PostSummary[];
}) {
  const { t } = useTranslation();
  const headingId = useId();

  return (
    <section className="related-posts" aria-labelledby={headingId}>
      <div className="spread post-end-spread">
        <h2 className="label post-end-label" id={headingId}>
          {t("ui.moreRelatedPosts")}
        </h2>
        <ol className="post-index-entries related-post-list">
          {posts.map((post) => (
            <li key={post.slug} className="post-index-item">
              <RelatedEntry locale={locale} post={post} />
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
