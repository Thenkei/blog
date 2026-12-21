import type { ReactNode } from "react";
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
import { ArrowIcon } from "./ArrowIcon";
import { LazyPostVisual as PostVisual } from "./LazyPostVisual";
import { PostEditorialArt, hasPostEditorialArt } from "./PostEditorialArt";

export type PostHeaderFact = {
  /** Modifier of the cell (`post-fact-<key>`) and React key. */
  key: string;
  label: string;
  value: ReactNode;
};

type PostHeaderProps = {
  backToHomeLabel: string;
  /** Labels above the title, first one in ink. */
  kicker: readonly ReactNode[];
  title: string;
  subtitle: string;
  /** The title block under the ink rule, before the tags. */
  facts: readonly PostHeaderFact[];
  tags: readonly string[];
  /** Canonical tags the post list can filter on; any other tag is text. */
  listedTags: ReadonlySet<string>;
  locale: PostLocale;
  slug: string;
  visualId?: PostVisualId | undefined;
  homeHref: string;
};

/**
 * The head of an article: the way back, the kicker, the title and its
 * subtitle beside the cover, then the title block (when, how long, what
 * about, filed under which tags) between an ink rule and a hairline.
 */
export function PostHeader({
  backToHomeLabel,
  kicker,
  title,
  subtitle,
  facts,
  tags,
  listedTags,
  locale,
  slug,
  visualId,
  homeHref,
}: PostHeaderProps) {
  const { t } = useTranslation();

  return (
    <header className="post-header">
      <Link className="post-back" to={homeHref}>
        <ArrowIcon direction="left" />
        {backToHomeLabel}
      </Link>

      <div className="post-header-grid">
        <div className="post-header-title">
          {kicker.length > 0 ? (
            <p className="post-kicker">
              {kicker.map((item, index) => (
                <span className="post-kicker-item" key={index}>
                  {item}
                </span>
              ))}
            </p>
          ) : null}
          <h1 className="post-hero-title">{title}</h1>
          <p className="post-hero-subtitle">{subtitle}</p>
        </div>
        <div className="post-header-cover">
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

      <div className="post-hero-meta">
        <dl className="post-facts">
          {facts.map((fact) => (
            <div className={`post-fact post-fact-${fact.key}`} key={fact.key}>
              <dt>{fact.label}</dt>
              <dd>{fact.value}</dd>
            </div>
          ))}
          {tags.length > 0 ? (
            <div className="post-fact post-fact-tags">
              <dt>{t("ui.tags")}</dt>
              <dd>
                {/* Each tag opens the post list filtered on it. The filter
                    works on canonical tags, so the link carries that form,
                    and the list's anchor, so the reader lands on the results
                    and not on the hero above them. A tag the list does not
                    know would open an empty page: it stays text. */}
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
              </dd>
            </div>
          ) : null}
        </dl>
      </div>
    </header>
  );
}
