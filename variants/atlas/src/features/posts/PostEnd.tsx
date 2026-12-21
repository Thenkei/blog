import { useId } from "react";
import { Link } from "react-router-dom";
import { ArrowIcon } from "../../shared/components/ArrowIcon";
import { useLocaleTranslation } from "../../shared/components/useLocaleTranslation";
import { formatPostDate } from "../../shared/formatPostDate";
import type { PostLocale, PostSummary } from "./content";
import { getPostPrimaryTopic } from "./content/discovery";
import { PostCover, PostReadMore, PostTagList } from "./PostEntry";
import { formatTransmissionNumber } from "./postIndex";
import { typesetText } from "./typesetText";

/**
 * The end of an article, after the closing rule: the post to read next, the
 * other related posts, and the previous and next posts in order of
 * publication. Each list is set in the row language of the home index: its
 * label in the left columns, entries whose title is their only link
 * (home.css, "Entries"), hairlines between them, a strong rule above each
 * list (article.css).
 */

// "Jun 2022", "juin 2022": a related post may be from any year, so its row
// names the month and the year, where a row of the index names the day.
const monthYearFormatters: Record<PostLocale, Intl.DateTimeFormat> = {
  en: new Intl.DateTimeFormat("en-US", {
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }),
  fr: new Intl.DateTimeFormat("fr-FR", {
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }),
};

function formatPostMonthYear(date: string, locale: PostLocale): string {
  return monthYearFormatters[locale].format(new Date(`${date}T00:00:00.000Z`));
}

type PostEndProps = {
  locale: PostLocale;
  recommended: PostSummary | undefined;
  moreRelated: readonly PostSummary[];
  previous: PostSummary | null;
  next: PostSummary | null;
  /** The number of each public post ("No. 44"), by slug. */
  postNumbers: ReadonlyMap<string, number>;
};

function EntryLabel({
  locale,
  post,
  postNumbers,
}: {
  locale: PostLocale;
  post: PostSummary;
  postNumbers: ReadonlyMap<string, number>;
}) {
  const { t } = useLocaleTranslation(locale);

  // A Space transmission is numbered in its own series, under the Logbook.
  if (post.visibility === "rocket") {
    return (
      <p className="post-card-label meta-inline">
        <span>
          <b>{t("ui.rocketLogbook")}</b>
        </span>
        <span>
          {t("ui.rocketTransmission", {
            count: formatTransmissionNumber(post.seriesOrder),
          })}
        </span>
      </p>
    );
  }

  const topic = getPostPrimaryTopic(post.tags);
  const number = postNumbers.get(post.slug);

  return (
    <p className="post-card-label meta-inline">
      {topic ? (
        <span>
          <b>{topic.title[locale]}</b>
        </span>
      ) : null}
      {number === undefined ? null : (
        <span>{t("ui.postNumber", { number })}</span>
      )}
    </p>
  );
}

export function PostEnd({
  locale,
  recommended,
  moreRelated,
  previous,
  next,
  postNumbers,
}: PostEndProps) {
  const { t } = useLocaleTranslation(locale);
  const nextId = useId();
  const relatedId = useId();

  if (!recommended && moreRelated.length === 0 && !previous && !next) {
    return null;
  }

  return (
    <div className="post-end post-list">
      {recommended ? (
        <section className="next-recommended" aria-labelledby={nextId}>
          <div className="post-end-head">
            <h2 className="post-end-title" id={nextId}>
              {t("ui.nextRecommended")}
            </h2>
            <p className="post-end-note">{t("ui.recommendedBecause")}</p>
          </div>
          <div className="post-card post-card-next">
            <PostCover locale={locale} post={recommended} />
            <div className="post-card-body">
              <EntryLabel
                locale={locale}
                post={recommended}
                postNumbers={postNumbers}
              />
              <h3>
                <Link
                  className="post-card-title-link"
                  to={`/${locale}/posts/${recommended.slug}`}
                >
                  {typesetText(recommended.title, locale)}
                </Link>
              </h3>
              <p className="post-subtitle">
                {typesetText(recommended.subtitle, locale)}
              </p>
              <p className="meta meta-inline post-card-meta">
                <span>
                  <time dateTime={recommended.publishedAt}>
                    {formatPostDate(recommended.publishedAt, locale)}
                  </time>
                </span>
                <span>
                  {t("ui.readTime", { count: recommended.readTimeMinutes })}
                </span>
              </p>
              <PostTagList tags={recommended.tags} limit={4} />
              <PostReadMore locale={locale} />
            </div>
          </div>
        </section>
      ) : null}

      {moreRelated.length > 0 ? (
        <section
          className="related-posts post-ledger-group"
          aria-labelledby={relatedId}
        >
          <div className="post-end-head">
            <h2 className="post-end-title" id={relatedId}>
              {t("ui.moreRelatedPosts")}
            </h2>
            <p className="post-end-note">
              {t("ui.resultCount", { count: moreRelated.length })}
            </p>
          </div>
          <div className="post-ledger-rows">
            {moreRelated.map((post) => {
              const topic = getPostPrimaryTopic(post.tags);

              return (
                <div key={post.slug} className="post-card post-card-row">
                  <PostCover locale={locale} post={post} />
                  <p className="post-card-date">
                    <time dateTime={post.publishedAt}>
                      {formatPostMonthYear(post.publishedAt, locale)}
                    </time>
                  </p>
                  <div className="post-card-body">
                    <h3>
                      <Link
                        className="post-card-title-link"
                        to={`/${locale}/posts/${post.slug}`}
                      >
                        {typesetText(post.title, locale)}
                      </Link>
                    </h3>
                    <p className="post-subtitle">
                      {typesetText(post.subtitle, locale)}
                    </p>
                    <div className="meta meta-inline post-card-meta">
                      {post.visibility === "rocket" ? (
                        <span>{t("ui.rocketLogbook")}</span>
                      ) : topic ? (
                        <span>{topic.title[locale]}</span>
                      ) : null}
                      <span>
                        {t("ui.readTime", { count: post.readTimeMinutes })}
                      </span>
                      <PostTagList tags={post.tags} limit={3} />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      ) : null}

      {previous || next ? (
        // One link a side, which says which way it leads before the title.
        <nav className="post-nav" aria-label={t("ui.seriesNavigation")}>
          {previous ? (
            <Link
              className="post-nav-link post-nav-previous"
              to={`/${locale}/posts/${previous.slug}`}
            >
              <span className="post-nav-label">
                <ArrowIcon className="post-nav-arrow" />
                {t("ui.previousPost")}
              </span>
              <span className="post-nav-title">
                {typesetText(previous.title, locale)}
              </span>
            </Link>
          ) : null}
          {next ? (
            <Link
              className="post-nav-link post-nav-next"
              to={`/${locale}/posts/${next.slug}`}
            >
              <span className="post-nav-label">
                {t("ui.nextPost")}
                <ArrowIcon className="post-nav-arrow" />
              </span>
              <span className="post-nav-title">
                {typesetText(next.title, locale)}
              </span>
            </Link>
          ) : null}
        </nav>
      ) : null}
    </div>
  );
}
