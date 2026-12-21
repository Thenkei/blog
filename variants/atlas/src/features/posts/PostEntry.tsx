import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { ArrowIcon } from "../../shared/components/ArrowIcon";
import { LazyPostVisual as PostVisual } from "../../shared/components/LazyPostVisual";
import {
  PostEditorialArt,
  hasPostEditorialArt,
} from "../../shared/components/PostEditorialArt";
import {
  isPostDiagramVisualId,
  type PostLocale,
  type PostSummary,
} from "./content";
import { getPostPrimaryTopic } from "./content/discovery";
import { formatPostDay } from "./postIndex";
import { typesetText } from "./typesetText";

/**
 * The pieces every entry of an index is made of. An entry is a plain
 * `div.post-card` whose title is its only link: the stylesheet stretches that
 * link over the whole entry (home.css), so the cover, the tags and the
 * "Read post" line are not links themselves.
 */

type PostCoverProps = {
  locale: PostLocale;
  post: PostSummary;
  /** The large cover of the featured story. */
  featured?: boolean;
};

/** The cover of an entry. It repeats the title beside it: decorative. */
export function PostCover({ locale, post, featured = false }: PostCoverProps) {
  if (hasPostEditorialArt(post.slug)) {
    return (
      <PostEditorialArt
        locale={locale}
        slug={post.slug}
        variant="card"
        featured={featured}
        decorative
      />
    );
  }

  return (
    <PostVisual
      locale={locale}
      slug={post.slug}
      variant="card"
      visualId={
        isPostDiagramVisualId(post.visualId) ? post.visualId : undefined
      }
    />
  );
}

type PostTagListProps = {
  tags: readonly string[];
  /** An index shows the first tags only; the article lists them all. */
  limit: number;
};

export function PostTagList({ tags, limit }: PostTagListProps) {
  const { t } = useTranslation();

  return (
    <ul className="post-tag-list" aria-label={t("ui.tags")}>
      {tags.slice(0, limit).map((tag) => (
        <li key={tag} className="post-tag-item">
          {tag}
        </li>
      ))}
    </ul>
  );
}

/** "Read post" and its arrow: an echo of the title link, hidden from it. */
export function PostReadMore({ locale }: { locale: PostLocale }) {
  const { t } = useTranslation();

  return (
    <span className="post-card-link" aria-hidden="true">
      <span className="post-card-link-text">
        {typesetText(t("ui.readPost"), locale)}
      </span>
      <ArrowIcon />
    </span>
  );
}

type PostRowProps = {
  locale: PostLocale;
  post: PostSummary;
  /** Off where the page already names the topic. */
  showTopic?: boolean;
  linkRef?: (element: HTMLAnchorElement | null) => void;
};

/**
 * The compact entry of a ledger: its date, title and subtitle, one line of
 * metadata and a small cover. It sits in a group that already names the month
 * or the year, so the date is the day alone.
 */
export function PostRow({ locale, post, showTopic = true, linkRef }: PostRowProps) {
  const { t } = useTranslation();
  const topic = showTopic ? getPostPrimaryTopic(post.tags) : null;

  return (
    <div className="post-card post-card-row">
      <PostCover locale={locale} post={post} />
      <p className="post-card-date">
        <time dateTime={post.publishedAt}>
          {formatPostDay(post.publishedAt, locale)}
        </time>
      </p>
      <div className="post-card-body">
        <h3>
          <Link
            className="post-card-title-link"
            to={`/${locale}/posts/${post.slug}`}
            ref={linkRef}
          >
            {typesetText(post.title, locale)}
          </Link>
        </h3>
        <p className="post-subtitle">
          {typesetText(post.subtitle, locale)}
        </p>
        <div className="meta meta-inline post-card-meta">
          {topic ? <span>{topic.title[locale]}</span> : null}
          <span>{t("ui.readTime", { count: post.readTimeMinutes })}</span>
          <PostTagList tags={post.tags} limit={3} />
        </div>
      </div>
    </div>
  );
}
