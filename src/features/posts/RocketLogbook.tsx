import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import type { PostLocale, PostSummary } from "./content";
import { EntryArt, type RegisterEntry } from "./PostIndexList";
import { KeepPunctuation } from "../../shared/components/FrenchPunctuation";
import { formatLogNumber, formatShortPostDate } from "./postIndex";

type RocketLogbookProps = {
  locale: PostLocale;
  posts: PostSummary[];
  /** Position of the first entry in the page's `j` / `k` order. */
  firstIndex?: number;
  registerEntry?: RegisterEntry | undefined;
};

/**
 * The three Space-only posts, mounted only in the Space theme: the fixes of
 * the course plotted on the chart above, numbered as the log numbers them.
 */
export function RocketLogbook({
  locale,
  posts,
  firstIndex = 0,
  registerEntry,
}: RocketLogbookProps) {
  const { t } = useTranslation();

  if (posts.length === 0) {
    return null;
  }

  return (
    <section
      className="home-section rocket-logbook"
      id="rocket-logbook"
      aria-labelledby="rocket-logbook-title"
    >
      <div className="home-section-spread spread">
        <div className="home-section-margin">
          <h2 className="label" id="rocket-logbook-title">
            {t("ui.rocketLogbook")}
          </h2>
          <p className="note">{t("home.logbookNote")}</p>
        </div>
        <div className="rocket-logbook-main">
          <p className="rocket-logbook-lede">{t("ui.rocketLogbookIntro")}</p>
          <ol className="rocket-logbook-entries">
            {posts.map((post, index) => (
              <li key={post.slug} className="rocket-logbook-item">
                <div className="post-card rocket-logbook-card">
                  <div className="post-plate">
                    <EntryArt locale={locale} post={post} size="logbook" />
                  </div>
                  <div className="post-card-body">
                    <p className="rocket-logbook-meta">
                      <span className="ring" aria-hidden="true">
                        {post.seriesOrder ?? index + 1}
                      </span>
                      <span className="label meta-inline">
                        <span>
                          {t("home.logNumber", {
                            number: formatLogNumber(post.seriesOrder),
                          })}
                        </span>
                        <span>
                          <time dateTime={post.publishedAt}>
                            {formatShortPostDate(post.publishedAt, locale)}
                          </time>
                        </span>
                        <span>
                          {t("home.minutes", { count: post.readTimeMinutes })}
                        </span>
                      </span>
                    </p>
                    <h3 className="rocket-logbook-title">
                      <Link
                        className="post-card-title-link"
                        to={`/${locale}/posts/${post.slug}`}
                        ref={
                          registerEntry
                            ? (element) => {
                                registerEntry(firstIndex + index, element);
                              }
                            : undefined
                        }
                      >
                        <KeepPunctuation>{post.title}</KeepPunctuation>
                      </Link>
                    </h3>
                    <p className="rocket-logbook-subtitle">
                      <KeepPunctuation>{post.subtitle}</KeepPunctuation>
                    </p>
                  </div>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}
