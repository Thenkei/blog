import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { isPostDiagramVisualId, type PostLocale, type PostSummary } from "./content";
import { getPostTagLabel, getPostTopic } from "./content/discovery";
import {
  formatShortPostDate,
  getLeadTitleSize,
  splitUnbreakableRuns,
} from "./homeEntries";
import { formatPostDate } from "../../shared/formatPostDate";
import { typeset } from "../../shared/typeset";
import { LazyPostVisual as PostVisual } from "../../shared/components/LazyPostVisual";
import {
  PostEditorialArt,
  hasPostEditorialArt,
} from "../../shared/components/PostEditorialArt";

// The entry forms of the post lists (home page, topic pages): the lead story,
// the cover card and the index row. Each one is a plain block whose only link
// is its title, in an h3; the stylesheet (home.css) stretches that link over
// the whole entry, so a click anywhere opens the post and the link's name is
// the bare title.

type EntryProps = {
  post: PostSummary;
  locale: PostLocale;
  /** Registers the title link for `j` / `k` (usePostKeyboardNavigation). */
  linkRef?: (element: HTMLAnchorElement | null) => void;
};

const MAX_VISIBLE_TAGS = 3;

function postPath(post: PostSummary, locale: PostLocale): string {
  return `/${locale}/posts/${post.slug}`;
}

/**
 * A post's title, subtitle or summary as set in an entry. A hyphenated
 * compound is never split over two lines and, in French, no line starts with
 * a colon or a question mark (splitUnbreakableRuns). The apostrophe between
 * two letters is set typographic, as in the interface's own strings
 * (typeset); every other character is the post's own.
 */
export function EntryText({ text: written, locale }: { text: string; locale: PostLocale }) {
  const text = typeset(written);
  const runs = splitUnbreakableRuns(text, locale);
  if (runs.every((run) => !run.together)) {
    return text;
  }
  return (
    <>
      {runs.map((run, index) =>
        run.together ? (
          <span key={index} className="text-together">
            {run.text}
          </span>
        ) : (
          run.text
        ),
      )}
    </>
  );
}

export function ArrowGlyph() {
  return (
    <svg
      className="entry-arrow"
      viewBox="0 0 20 12"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.3"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <path d="M1 6h17M13.5 1.5 18 6l-4.5 4.5" />
    </svg>
  );
}

function EntryCover({
  post,
  locale,
  featured = false,
  priority = false,
}: {
  post: PostSummary;
  locale: PostLocale;
  featured?: boolean;
  priority?: boolean;
}) {
  return (
    <div className="post-card-cover">
      {hasPostEditorialArt(post.slug) ? (
        <PostEditorialArt
          locale={locale}
          slug={post.slug}
          variant="card"
          featured={featured}
          priority={priority}
          decorative
        />
      ) : (
        <PostVisual
          locale={locale}
          slug={post.slug}
          variant="card"
          visualId={
            isPostDiagramVisualId(post.visualId) ? post.visualId : undefined
          }
        />
      )}
    </div>
  );
}

/** Up to three tags in words, then "+n" for the others. The count rides in
 * the last tag's item, so a narrow column never wraps it onto a line of its
 * own: it goes to the next line with that tag. */
export function EntryTags({
  tags,
  locale,
}: {
  tags: readonly string[];
  locale: PostLocale;
}) {
  const { t } = useTranslation();
  const visibleTags = tags.slice(0, MAX_VISIBLE_TAGS);
  const hiddenTagCount = tags.length - visibleTags.length;

  if (tags.length === 0) {
    return null;
  }

  return (
    <ul className="post-tag-list" aria-label={t("ui.tags")}>
      {visibleTags.map((tag, index) => (
        <li key={tag} className="post-tag-item">
          {getPostTagLabel(tag, locale)}
          {hiddenTagCount > 0 && index === visibleTags.length - 1 ? (
            <span className="post-tag-more">
              <span aria-hidden="true">+{hiddenTagCount}</span>
              <span className="visually-hidden">
                {`, ${t("ui.moreTags", { count: hiddenTagCount })}`}
              </span>
            </span>
          ) : null}
        </li>
      ))}
    </ul>
  );
}

function EntryMeta({ post, locale }: { post: PostSummary; locale: PostLocale }) {
  const { t } = useTranslation();
  return (
    <p className="meta meta-inline post-card-meta">
      <span>
        <time dateTime={post.publishedAt}>
          {formatPostDate(post.publishedAt, locale)}
        </time>
      </span>
      <span>{t("ui.readTime", { count: post.readTimeMinutes })}</span>
    </p>
  );
}

/**
 * The fixed lead story above the controls: cover on eight columns, the text
 * on four, its first line on the cover's top edge and its date on the
 * cover's bottom edge. `priority`: its picture is the largest paint of the
 * first screen (light and dark), and loads first.
 */
export function LeadStory({
  post,
  locale,
  linkRef,
  priority = false,
}: EntryProps & { priority?: boolean }) {
  const { t } = useTranslation();
  const titleSize = getLeadTitleSize(post.title);

  return (
    <div
      className={`post-card post-card-featured lead-story${titleSize === "long" ? " lead-story-long-title" : ""}`}
    >
      <EntryCover post={post} locale={locale} featured priority={priority} />
      <div className="post-card-body lead-story-copy">
        <div className="lead-story-text">
          <h2 className="lead-story-label">{t("ui.featuredPost")}</h2>
          <h3 className="post-card-title lead-story-title">
            <Link
              ref={linkRef}
              className="post-card-title-link"
              to={postPath(post, locale)}
            >
              <EntryText text={post.title} locale={locale} />
            </Link>
          </h3>
          <p className="post-subtitle lead-story-subtitle">
            <EntryText text={post.subtitle} locale={locale} />
          </p>
          <p className="lead-story-summary">
            <EntryText text={post.summary} locale={locale} />
          </p>
          <EntryTags tags={post.tags} locale={locale} />
        </div>
        <div className="lead-story-foot">
          <EntryMeta post={post} locale={locale} />
          <span className="post-card-link" aria-hidden="true">
            <span>{typeset(t("ui.readPost"))}</span>
            <ArrowGlyph />
          </span>
        </div>
      </div>
    </div>
  );
}

/** A cover card: the two-column grid under the controls. */
export function PostCoverCard({ post, locale, linkRef }: EntryProps) {
  return (
    <div className="post-card post-card-cover-entry">
      <EntryCover post={post} locale={locale} />
      <div className="post-card-body">
        <EntryMeta post={post} locale={locale} />
        <h3 className="post-card-title">
          <Link
            ref={linkRef}
            className="post-card-title-link"
            to={postPath(post, locale)}
          >
            <EntryText text={post.title} locale={locale} />
          </Link>
        </h3>
        <p className="post-subtitle">
          <EntryText text={post.subtitle} locale={locale} />
        </p>
        <EntryTags tags={post.tags} locale={locale} />
      </div>
    </div>
  );
}

/**
 * An index row: date, title and subtitle, topic, read time on one baseline.
 * `showTopic` is off where every row shares the topic (a topic page).
 */
export function PostIndexRow({
  post,
  locale,
  linkRef,
  showTopic = true,
}: EntryProps & { showTopic?: boolean }) {
  const { t } = useTranslation();
  const topic = showTopic ? getPostTopic(post.tags) : null;

  return (
    <div className={`post-card post-row${showTopic ? "" : " post-row-no-topic"}`}>
      <div className="post-card-body post-row-body">
        <p className="post-row-date">
          <time dateTime={post.publishedAt}>
            {formatShortPostDate(post.publishedAt, locale)}
          </time>
        </p>
        <div className="post-row-main">
          <h3 className="post-card-title post-row-title">
            <Link
              ref={linkRef}
              className="post-card-title-link"
              to={postPath(post, locale)}
            >
              <EntryText text={post.title} locale={locale} />
            </Link>
          </h3>
          <p className="post-subtitle post-row-subtitle">
            <EntryText text={post.subtitle} locale={locale} />
          </p>
        </div>
        {topic ? <p className="post-row-topic">{topic.title[locale]}</p> : null}
        <p className="post-row-time">
          {t("ui.readTimeShort", { count: post.readTimeMinutes })}
        </p>
      </div>
    </div>
  );
}
