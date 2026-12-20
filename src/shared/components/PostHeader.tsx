import type { CSSProperties, ReactNode } from "react";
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
import { POST_LIST_ANCHOR } from "../routing";
import { LazyPostVisual as PostVisual } from "./LazyPostVisual";
import { PostEditorialArt, hasPostEditorialArt } from "./PostEditorialArt";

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
  metaInfo: ReactNode;
  homeHref: string;
  headerPadRem: number;
};

export function PostHeader({
  backToHomeLabel,
  title,
  subtitle,
  tags,
  listedTags,
  locale,
  slug,
  visualId,
  metaInfo,
  homeHref,
  headerPadRem,
}: PostHeaderProps) {
  const { t } = useTranslation();

  return (
    <header
      className="post-header"
      style={{ "--post-header-pad": `${headerPadRem}rem` } as CSSProperties}
    >
      <div className="post-header-inner">
        <nav className="breadcrumb" aria-label={t("ui.breadcrumb")}>
          <Link className="breadcrumb-link" to={homeHref}>
            ← {backToHomeLabel}
          </Link>
        </nav>

        <div className="post-header-grid">
          <div className="post-header-title">
            <h1 className="post-hero-title">{title}</h1>
            <p className="post-hero-subtitle">{subtitle}</p>
            <div className="post-hero-meta">{metaInfo}</div>
            {tags.length > 0 ? (
              // Each tag opens the post list filtered on it. The filter works
              // on canonical tags, so the link carries that form, and the
              // list's anchor, so the reader lands on the results and not on
              // the hero above them. A tag the list does not know would open
              // an empty page: it stays text.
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
      </div>
    </header>
  );
}
