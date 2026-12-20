import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { isPostDiagramVisualId, type PostLocale, type PostSummary } from "./content";
import { getPostTopicLabel } from "./content/discovery";
import { bindFrenchPunctuation, formatShortPostDate } from "./postIndex";
import { ArrowIcon } from "../../shared/components/ArrowIcon";
import { LazyPostVisual as PostVisual } from "../../shared/components/LazyPostVisual";
import {
  PostEditorialArt,
  hasPostEditorialArt,
} from "../../shared/components/PostEditorialArt";

type PostLeadStoryProps = {
  post: PostSummary;
  locale: PostLocale;
  // Registers the title link with the j / k navigation of the page.
  linkRef?: ((element: HTMLAnchorElement | null) => void) | undefined;
};

// The newest post as an editorial spread above the controls. It stays in
// place whatever the filters are, so the controls never move while the
// reader types; the list below decides whether it appears there again.
export function PostLeadStory({ post, locale, linkRef }: PostLeadStoryProps) {
  const { t } = useTranslation();
  const topic = getPostTopicLabel(post.tags, locale);
  const tags = post.tags.slice(0, 2);

  return (
    <div className="post-lead">
      <div className="post-card post-card-featured post-lead-card">
        <div className="post-card-body post-lead-text">
          <div className="post-lead-kicker">
            <h2 className="post-lead-label">{t("ui.featuredPost")}</h2>
            <time className="post-lead-date" dateTime={post.publishedAt}>
              {formatShortPostDate(post.publishedAt, locale)}
            </time>
          </div>
          <h3 className="post-lead-title">
            <Link
              className="post-card-title-link"
              to={`/${locale}/posts/${post.slug}`}
              ref={linkRef}
            >
              {bindFrenchPunctuation(post.title, locale)}
            </Link>
          </h3>
          <p className="post-lead-deck">
            {bindFrenchPunctuation(post.subtitle, locale)}
          </p>
          <dl className="post-lead-spec">
            {topic ? (
              <div>
                <dt>{t("ui.topic")}</dt>
                <dd>{topic}</dd>
              </div>
            ) : null}
            <div>
              <dt>{t("home.readingTime")}</dt>
              <dd className="post-lead-data">
                {t("home.readTimeShort", { count: post.readTimeMinutes })}
              </dd>
            </div>
            {tags.length > 0 ? (
              <div>
                <dt>{t("ui.tags")}</dt>
                <dd>
                  <ul className="post-lead-tags" aria-label={t("ui.tags")}>
                    {tags.map((tag) => (
                      <li key={tag}>{tag}</li>
                    ))}
                  </ul>
                </dd>
              </div>
            ) : null}
          </dl>
          <span className="post-lead-cta" aria-hidden="true">
            {t("ui.readPost")}
            <ArrowIcon direction="right" />
          </span>
        </div>
        <div className="post-lead-media">
          {hasPostEditorialArt(post.slug) ? (
            <PostEditorialArt
              locale={locale}
              slug={post.slug}
              variant="card"
              featured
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
    </div>
  );
}
