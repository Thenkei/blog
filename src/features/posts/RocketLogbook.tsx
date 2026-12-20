import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { LazyPostVisual as PostVisual } from "../../shared/components/LazyPostVisual";
import { PostEditorialArt, hasPostEditorialArt } from "../../shared/components/PostEditorialArt";
import {
  isPostDiagramVisualId,
  type PostLocale,
  type PostSummary,
} from "./content";
import { typeset } from "../../shared/typeset";
import { EntryText } from "./PostEntries";

type RocketLogbookProps = {
  locale: PostLocale;
  posts: PostSummary[];
  /** Registers each title link for `j` / `k`, in the order shown. */
  linkRef?: (index: number, element: HTMLAnchorElement | null) => void;
};

// The Space theme's personal channel: three numbered transmissions. React
// mounts it only in that theme (PostListPage), never hides it with CSS.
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
      <div className="container rocket-logbook-inner">
        <div className="rocket-logbook-intro">
          <div className="rocket-logbook-heading">
            <p className="section-eyebrow">{t("ui.rocketLogbookEyebrow")}</p>
            <h2 id="rocket-logbook-title" className="rocket-logbook-title">
              {t("ui.rocketLogbook")}
            </h2>
            <p className="rocket-logbook-text">
              {typeset(t("ui.rocketLogbookIntro"))}
            </p>
          </div>
          {/* The channel's trajectory, from its title down to the note. */}
          <span className="rocket-logbook-path" aria-hidden="true" />
          <p className="rocket-logbook-note">
            <svg viewBox="0 0 14 14" aria-hidden="true" focusable="false">
              <circle cx="7" cy="7" r="5" />
            </svg>
            <span>{t("ui.rocketOnly")}</span>
          </p>
        </div>

        <ol className="rocket-logbook-list">
          {posts.map((post, index) => {
            const number = String(post.seriesOrder ?? index + 1).padStart(3, "0");

            return (
              <li key={post.slug} className="rocket-logbook-item">
                <div className="post-card rocket-logbook-entry">
                  <p className="rocket-logbook-number">
                    <span aria-hidden="true">{number}</span>
                    <span className="visually-hidden">
                      {t("ui.rocketTransmission", { count: number })}
                    </span>
                  </p>
                  <div className="post-card-cover rocket-logbook-cover">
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
                  </div>
                  <div className="post-card-body rocket-logbook-copy">
                    <h3 className="post-card-title rocket-logbook-entry-title">
                      <Link
                        ref={(element) => linkRef?.(index, element)}
                        className="post-card-title-link"
                        to={`/${locale}/posts/${post.slug}`}
                      >
                        <EntryText text={post.title} locale={locale} />
                      </Link>
                    </h3>
                    <p className="post-subtitle">
                      <EntryText text={post.subtitle} locale={locale} />
                    </p>
                    <p className="meta">
                      {t("ui.readTime", { count: post.readTimeMinutes })}
                    </p>
                  </div>
                </div>
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}
