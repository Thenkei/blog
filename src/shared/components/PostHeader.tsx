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
import { IndexIcon } from "../../features/posts/IndexIcons";
import { POST_LIST_ANCHOR } from "../routing";
import { KeepPunctuation } from "./FrenchPunctuation";
import { LazyPostVisual as PostVisual } from "./LazyPostVisual";
import {
  PostEditorialArt,
  getPostEditorialArt,
  hasPostEditorialArt,
} from "./PostEditorialArt";

type PostTagListProps = {
  tags: readonly string[];
  /** Canonical tags the post list can filter on; any other tag is text. */
  listedTags: ReadonlySet<string>;
  homeHref: string;
  /** Class of the list; each tag gets `tagClassName`, plus `-plain` as text. */
  className: string;
  tagClassName: string;
  "aria-label"?: string | undefined;
  "aria-labelledby"?: string | undefined;
};

/**
 * The tags of a post. Each tag opens the post list filtered on it. The filter
 * works on canonical tags, so the link carries that form, and the list's
 * anchor, so the reader lands on the results and not on the hero above them.
 * A tag the list does not know would open an empty page: it stays text. The
 * head of an article and its closing row both use it, so a tag link is built
 * in one place.
 */
export function PostTagList({
  tags,
  listedTags,
  homeHref,
  className,
  tagClassName,
  ...labelling
}: PostTagListProps) {
  return (
    <ul className={className} {...labelling}>
      {tags.map((tag) => {
        const canonical = canonicalPostTag(tag);
        return (
          <li key={tag}>
            {listedTags.has(canonical) ? (
              <Link
                className={tagClassName}
                to={{
                  pathname: homeHref,
                  search: `?tag=${encodeURIComponent(canonical)}`,
                  hash: `#${POST_LIST_ANCHOR}`,
                }}
              >
                {tag}
              </Link>
            ) : (
              <span className={`${tagClassName} ${tagClassName}-plain`}>
                {tag}
              </span>
            )}
          </li>
        );
      })}
    </ul>
  );
}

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
  /** Where the post stands: "Entry 6 of 58", or the badge of a Space-only post. */
  position: ReactNode;
  /** The date and the reading time, one element each. */
  metaInfo: ReactNode;
  homeHref: string;
};

/**
 * The head of an article, laid on the article grid (article.css): the margin
 * holds the way back, the facts about the post and the caption of its plate;
 * the text column holds the title, the subtitle and the plate. The header
 * draws no box of its own: the grid of the article places its parts.
 */
export function PostHeader({
  backToHomeLabel,
  title,
  subtitle,
  tags,
  listedTags,
  locale,
  slug,
  visualId,
  position,
  metaInfo,
  homeHref,
}: PostHeaderProps) {
  const { t } = useTranslation();
  const caption = getPostEditorialArt(slug)?.alt[locale];

  return (
    <header className="post-header">
      <div className="post-header-margin">
        <Link className="post-back" to={homeHref}>
          <IndexIcon name="arrow-left" />
          <span className="post-back-label">{backToHomeLabel}</span>
        </Link>

        <div className="post-hero-facts">
          {position}
          <div className="post-hero-meta">{metaInfo}</div>
          {tags.length > 0 ? (
            <PostTagList
              tags={tags}
              listedTags={listedTags}
              homeHref={homeHref}
              className="post-hero-tags"
              tagClassName="post-hero-tag"
              aria-label={t("ui.tags")}
            />
          ) : null}
        </div>

        {caption ? (
          // The caption repeats the plate's text alternative for the eye;
          // assistive technology already reads it on the image.
          <p className="plate-caption post-header-caption" aria-hidden="true">
            <b>{t("home.plate")}</b> <KeepPunctuation>{caption}</KeepPunctuation>
          </p>
        ) : null}
      </div>

      <div className="post-header-main">
        <h1 className="post-hero-title">
          <KeepPunctuation>{title}</KeepPunctuation>
        </h1>
        <p className="post-hero-subtitle">
          <KeepPunctuation>{subtitle}</KeepPunctuation>
        </p>
      </div>

      <div className="post-header-plate">
        <div className="post-plate">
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
