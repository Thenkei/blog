import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import type { PostLocale, PostSummary } from "./content";
import { PostCover } from "./PostEntry";
import { formatTransmissionNumber } from "./postIndex";
import { typesetDisplayText, typesetText } from "./typesetText";

type RocketLogbookProps = {
  locale: PostLocale;
  posts: PostSummary[];
};

/**
 * The personal posts of the Space theme: a band of its own between the scene
 * and the index, mounted only in that theme. Each entry is a transmission,
 * numbered by its place in the series.
 */
export function RocketLogbook({ locale, posts }: RocketLogbookProps) {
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
      <div className="container rocket-logbook-inner">
        <div className="rocket-logbook-header">
          {/* The parts of the label are set apart by the stylesheet, so a
              narrow column never leaves the dot at the end of a line. */}
          <p className="section-eyebrow meta-inline">
            {t("ui.rocketLogbookEyebrow")
              .split(" · ")
              .map((part) => (
                <span key={part}>{part}</span>
              ))}
          </p>
          <h2 id="rocket-logbook-title">{t("ui.rocketLogbook")}</h2>
          <p className="rocket-logbook-intro">
            {typesetDisplayText(t("ui.rocketLogbookIntro"), locale)}
          </p>
          <p className="rocket-logbook-note">{t("ui.rocketLogbookNote")}</p>
        </div>

        <div className="rocket-logbook-grid">
          {posts.map((post) => (
            <div key={post.slug} className="post-card rocket-logbook-card">
              <PostCover locale={locale} post={post} />
              <div className="post-card-body">
                <p className="post-card-label meta-inline">
                  <span>
                    {t("ui.rocketTransmission", {
                      count: formatTransmissionNumber(post.seriesOrder),
                    })}
                  </span>
                  <span>
                    {t("ui.readTime", { count: post.readTimeMinutes })}
                  </span>
                </p>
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
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
