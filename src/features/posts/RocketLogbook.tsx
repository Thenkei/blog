import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { LazyPostVisual as PostVisual } from "../../shared/components/LazyPostVisual";
import { PostEditorialArt, hasPostEditorialArt } from "../../shared/components/PostEditorialArt";
import {
  isPostDiagramVisualId,
  type PostLocale,
  type PostSummary,
} from "./content";

type RocketLogbookProps = {
  locale: PostLocale;
  posts: PostSummary[];
};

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
      <div className="rocket-logbook-header">
        <div>
          <p className="section-eyebrow">{t("ui.rocketLogbookEyebrow")}</p>
          <h2 id="rocket-logbook-title">{t("ui.rocketLogbook")}</h2>
        </div>
        <p className="rocket-logbook-intro">{t("ui.rocketLogbookIntro")}</p>
      </div>

      <div className="rocket-logbook-grid">
        {posts.map((post) => {
          const transmissionLabel = t("ui.rocketTransmission", {
            count: String(post.seriesOrder ?? 0).padStart(3, "0"),
          });

          return (
            <div key={post.slug} className="post-card rocket-logbook-card">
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
                    isPostDiagramVisualId(post.visualId)
                      ? post.visualId
                      : undefined
                  }
                />
              )}
              <div className="post-card-body">
                <div className="rocket-logbook-meta">
                  <span>{transmissionLabel}</span>
                  <span aria-hidden="true">·</span>
                  <span>{t("ui.rocketOnly")}</span>
                </div>
                <h3>
                  <Link
                    className="post-card-title-link"
                    to={`/${locale}/posts/${post.slug}`}
                  >
                    {post.title}{" "}
                    <span className="visually-hidden">
                      {`- ${transmissionLabel} - ${t("ui.rocketOnly")} - ${t("ui.readPost")}`}
                    </span>
                  </Link>
                </h3>
                <p className="post-subtitle">{post.subtitle}</p>
                <span className="post-card-link" aria-hidden="true">
                  {t("ui.readPost")} →
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
