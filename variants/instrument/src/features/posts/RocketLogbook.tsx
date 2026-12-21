import { Trans, useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { LazyPostVisual as PostVisual } from "../../shared/components/LazyPostVisual";
import { PostEditorialArt, hasPostEditorialArt } from "../../shared/components/PostEditorialArt";
import {
  isPostDiagramVisualId,
  type PostLocale,
  type PostSummary,
} from "./content";
import { bindFrenchPunctuation, formatShortPostDate } from "./postIndex";

type RocketLogbookProps = {
  locale: PostLocale;
  posts: PostSummary[];
  // Registers each title link with the j / k navigation of the page, in the
  // order of the entries.
  linkRef?: ((index: number, element: HTMLAnchorElement | null) => void) | undefined;
};

// The Space theme's personal channel: three numbered transmissions above the
// lead story. Mounted only in that theme (PostListPage passes no posts
// elsewhere).
export function RocketLogbook({ locale, posts, linkRef }: RocketLogbookProps) {
  const { t } = useTranslation();

  if (posts.length === 0) {
    return null;
  }

  return (
    <section
      className="rocket-logbook"
      id="rocket-logbook"
      aria-labelledby="rocket-logbook-title"
    >
      <div className="rocket-logbook-head">
        <div className="rocket-logbook-heading">
          <p className="rocket-logbook-eyebrow">{t("ui.rocketLogbookEyebrow")}</p>
          <h2 id="rocket-logbook-title">{t("ui.rocketLogbook")}</h2>
        </div>
        <p className="rocket-logbook-intro">{t("ui.rocketLogbookIntro")}</p>
        <p className="rocket-logbook-signal">
          <Trans
            i18nKey="home.logbookSignal"
            values={{ count: posts.length }}
            components={{ count: <b className="rocket-logbook-signal-count" /> }}
          />
          <br />
          {t("home.logbookVisibility")}
        </p>
      </div>

      <div className="rocket-logbook-list">
        {posts.map((post, index) => {
          const number = String(post.seriesOrder ?? index + 1).padStart(3, "0");
          const tags = post.tags.slice(0, 3);

          return (
            <div key={post.slug} className="post-card rocket-logbook-entry">
              <div className="rocket-logbook-entry-head">
                <span className="rocket-logbook-numeral" aria-hidden="true">
                  {number}
                </span>
                <p className="rocket-logbook-entry-label">
                  <span className="visually-hidden">
                    {t("ui.rocketTransmission", { count: number })}
                  </span>
                  <span aria-hidden="true">{t("home.logbookTransmission")}</span>
                  <span className="rocket-logbook-entry-separator" aria-hidden="true">
                    {" · "}
                  </span>
                  <time dateTime={post.publishedAt}>
                    {formatShortPostDate(post.publishedAt, locale)}
                  </time>
                </p>
              </div>
              <div className="rocket-logbook-cover">
                {hasPostEditorialArt(post.slug) ? (
                  <PostEditorialArt
                    locale={locale}
                    slug={post.slug}
                    variant="logbook"
                    decorative
                  />
                ) : (
                  <PostVisual
                    locale={locale}
                    slug={post.slug}
                    variant="card"
                    visualId={
                      isPostDiagramVisualId(post.visualId)
                        ? post.visualId
                        : undefined
                    }
                  />
                )}
              </div>
              <div className="post-card-body rocket-logbook-body">
                <h3 className="rocket-logbook-title">
                  <Link
                    className="post-card-title-link"
                    to={`/${locale}/posts/${post.slug}`}
                    ref={linkRef ? (element) => linkRef(index, element) : undefined}
                  >
                    {bindFrenchPunctuation(post.title, locale)}
                  </Link>
                </h3>
                <p className="rocket-logbook-summary">
                  {bindFrenchPunctuation(post.subtitle, locale)}
                </p>
                <div className="rocket-logbook-meta">
                  <span className="rocket-logbook-time">
                    {t("home.readTimeShort", { count: post.readTimeMinutes })}
                  </span>
                  {tags.length > 0 ? (
                    <ul className="rocket-logbook-tags" aria-label={t("ui.tags")}>
                      {tags.map((tag) => (
                        <li key={tag}>{tag}</li>
                      ))}
                    </ul>
                  ) : null}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
