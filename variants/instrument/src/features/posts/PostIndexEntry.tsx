import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { isPostDiagramVisualId, type PostLocale, type PostSummary } from "./content";
import { getPostTopicLabel } from "./content/discovery";
import { bindFrenchPunctuation, getPostDateParts } from "./postIndex";
import { LazyPostVisual as PostVisual } from "../../shared/components/LazyPostVisual";
import {
  PostEditorialArt,
  hasPostEditorialArt,
} from "../../shared/components/PostEditorialArt";

type PostIndexEntryProps = {
  post: PostSummary;
  locale: PostLocale;
  // Registers the title link with the j / k navigation of the page.
  linkRef?: ((element: HTMLAnchorElement | null) => void) | undefined;
};

// The columns of the index, in the order of an entry's cells. The page
// prints them once above the rows (`PostIndexHead`).
export function PostIndexHead() {
  const { t } = useTranslation();

  return (
    <div className="post-index-head" aria-hidden="true">
      <span className="post-index-head-date">{t("home.columnDate")}</span>
      <span className="post-index-head-title">{t("home.columnTitle")}</span>
      <span className="post-index-head-topic">{t("ui.topic")}</span>
      <span className="post-index-head-time">{t("home.columnRead")}</span>
      <span className="post-index-head-cover">{t("home.columnCover")}</span>
    </div>
  );
}

// One row of the index: day and month, title and subtitle, derived topic and
// the first two tags, reading time, a 16:9 thumbnail. The title is the only
// link; the stylesheet stretches it over the row.
export function PostIndexEntry({ post, locale, linkRef }: PostIndexEntryProps) {
  const { t } = useTranslation();
  const date = getPostDateParts(post.publishedAt, locale);
  const topic = getPostTopicLabel(post.tags, locale);
  const tags = post.tags.slice(0, 2);

  return (
    <div className="post-card post-entry">
      <div className="post-entry-facts">
        <p className="post-entry-date">
          <time dateTime={post.publishedAt}>
            <span className="post-entry-day">{date.day}</span>{" "}
            <span className="post-entry-month">
              {date.month} {date.year}
            </span>
          </time>
        </p>
        <p className="post-entry-time">
          {t("home.readTimeShort", { count: post.readTimeMinutes })}
        </p>
      </div>
      <div className="post-card-body post-entry-main">
        <h3 className="post-entry-title">
          <Link
            className="post-card-title-link"
            to={`/${locale}/posts/${post.slug}`}
            ref={linkRef}
          >
            {bindFrenchPunctuation(post.title, locale)}
          </Link>
        </h3>
        <p className="post-entry-summary">
          {bindFrenchPunctuation(post.subtitle, locale)}
        </p>
      </div>
      <div className="post-entry-topic">
        {topic ? <span className="post-entry-topic-name">{topic}</span> : null}
        {tags.length > 0 ? (
          <ul className="post-entry-tags" aria-label={t("ui.tags")}>
            {tags.map((tag) => (
              <li key={tag}>{tag}</li>
            ))}
          </ul>
        ) : null}
      </div>
      <div className="post-entry-thumb">
        {hasPostEditorialArt(post.slug) ? (
          <PostEditorialArt
            locale={locale}
            slug={post.slug}
            variant="card"
            decorative
          />
        ) : (
          <PostVisual
            locale={locale}
            slug={post.slug}
            variant="card"
            visualId={
              isPostDiagramVisualId(post.visualId) ? post.visualId : undefined
            }
          />
        )}
      </div>
    </div>
  );
}
