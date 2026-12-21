import { useId } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import {
  getPostTagLabel,
  isPostDiagramVisualId,
  type PostLocale,
  type PostSummary,
} from "./content";
import { formatPostDay, formatPostMonth, groupPostsByMonth } from "./postIndex";
import { formatPostDate } from "../../shared/formatPostDate";
import { LazyPostVisual as PostVisual } from "../../shared/components/LazyPostVisual";
import { KeepPunctuation } from "../../shared/components/FrenchPunctuation";
import {
  PostEditorialArt,
  hasPostEditorialArt,
  type PostEditorialArtPlacement,
} from "../../shared/components/PostEditorialArt";

/**
 * Hands the title link of the entry at `index` (in reading order) to the
 * `j` / `k` navigation of the page.
 */
export type RegisterEntry = (index: number, element: HTMLElement | null) => void;

/** At most this many tags under an entry; they hold one line. */
const ENTRY_TAG_LIMIT = 4;

/**
 * The cover of an entry: its editorial artwork, or the technical drawing when
 * a post has none. Always decorative: the entry's title says the same.
 * `size` names where the cover sits, so that the browser downloads the file
 * that fits it: `thumb` the index thumbnail, `featured` the lead story,
 * `logbook` a Logbook plate, `next` the next-entry plate at the end of an
 * article.
 */
export function EntryArt({
  locale,
  post,
  size,
}: {
  locale: PostLocale;
  post: PostSummary;
  size: "thumb" | PostEditorialArtPlacement;
}) {
  if (hasPostEditorialArt(post.slug)) {
    return (
      <PostEditorialArt
        locale={locale}
        slug={post.slug}
        variant="card"
        placement={size === "thumb" ? undefined : size}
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

/**
 * One dated row of the index: the day in large figures, the title, the
 * subtitle in italic, the first tags and the reading time, a matted
 * thumbnail. The row is a plain block and its title is the one link: the
 * stylesheet stretches that link over the whole row.
 */
export function PostIndexEntry({
  locale,
  post,
  entryRef,
}: {
  locale: PostLocale;
  post: PostSummary;
  entryRef?: ((element: HTMLAnchorElement | null) => void) | undefined;
}) {
  const { t } = useTranslation();
  const minutes = t("home.minutes", { count: post.readTimeMinutes });

  return (
    <div className="post-card post-index-entry">
      <p className="post-index-when">
        <time dateTime={post.publishedAt}>
          <span className="post-index-day" aria-hidden="true">
            {formatPostDay(post.publishedAt)}
          </span>
          <span className="post-index-date">
            {formatPostDate(post.publishedAt, locale)}
          </span>
        </time>
        <span className="post-index-when-time">{minutes}</span>
      </p>
      <div className="post-card-body post-index-body">
        <h3 className="post-index-title">
          <Link
            className="post-card-title-link"
            to={`/${locale}/posts/${post.slug}`}
            ref={entryRef}
          >
            <KeepPunctuation>{post.title}</KeepPunctuation>
          </Link>
        </h3>
        <p className="post-index-subtitle">
          <KeepPunctuation>{post.subtitle}</KeepPunctuation>
        </p>
        <div className="post-index-meta">
          <ul className="post-index-tags" aria-label={t("ui.tags")}>
            {post.tags.slice(0, ENTRY_TAG_LIMIT).map((tag) => (
              <li key={tag}>{getPostTagLabel(tag, locale)}</li>
            ))}
          </ul>
          <p className="post-index-time">{minutes}</p>
        </div>
      </div>
      <div className="post-index-thumb">
        <EntryArt locale={locale} post={post} size="thumb" />
      </div>
    </div>
  );
}

/**
 * The index: entries grouped by month, the month in the margin. The months
 * follow the order of `posts` (newest first or oldest first) and a month
 * with no entry does not appear. `firstIndex` is the reading-order position
 * of the first entry, for the `j` / `k` navigation of the page.
 */
export function PostIndexMonths({
  locale,
  posts,
  firstIndex = 0,
  registerEntry,
}: {
  locale: PostLocale;
  posts: readonly PostSummary[];
  firstIndex?: number;
  registerEntry?: RegisterEntry | undefined;
}) {
  const baseId = useId();
  const groups = groupPostsByMonth(posts);
  const offsets = groups.map((_, groupIndex) =>
    groups
      .slice(0, groupIndex)
      .reduce((total, group) => total + group.posts.length, firstIndex),
  );

  return (
    <div className="post-index">
      {groups.map((group, groupIndex) => {
        const labelId = `${baseId}-${group.key}`;
        const offset = offsets[groupIndex] ?? firstIndex;

        return (
          <div key={group.key} className="post-index-month">
            <p className="post-index-month-label" id={labelId}>
              <time dateTime={group.key}>
                {formatPostMonth(group.key, locale)}
              </time>
            </p>
            <ol className="post-index-entries" aria-labelledby={labelId}>
              {group.posts.map((post, postIndex) => (
                <li key={post.slug} className="post-index-item">
                  <PostIndexEntry
                    locale={locale}
                    post={post}
                    entryRef={
                      registerEntry
                        ? (element) => {
                            registerEntry(offset + postIndex, element);
                          }
                        : undefined
                    }
                  />
                </li>
              ))}
            </ol>
          </div>
        );
      })}
    </div>
  );
}
