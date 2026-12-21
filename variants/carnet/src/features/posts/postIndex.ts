import {
  matchesPostCategory,
  postCategories,
  type PostCategory,
  type PostLocale,
} from "./content";

/**
 * Figures derived from the post data for the index pages: months, days,
 * counts and positions. Nothing here is written by hand; every number a
 * reader sees on the home page or a topic page comes from these functions.
 */

type DatedPost = { slug: string; publishedAt: string };
type TaggedPost = { tags: readonly string[] };

/** "2026-12" for a post published on "2026-12-21". */
export function postMonthKey(publishedAt: string): string {
  return publishedAt.slice(0, 7);
}

export type PostMonthGroup<Post> = {
  /** "YYYY-MM" */
  key: string;
  posts: Post[];
};

/**
 * The posts of each month, in the order the list gives them: newest first
 * gives months newest first, oldest first gives them oldest first. A month
 * with no post is never produced, so a filtered list shows only the months
 * it has entries in.
 */
export function groupPostsByMonth<Post extends Pick<DatedPost, "publishedAt">>(
  posts: readonly Post[],
): PostMonthGroup<Post>[] {
  const groups = new Map<string, Post[]>();
  for (const post of posts) {
    const key = postMonthKey(post.publishedAt);
    const group = groups.get(key);
    if (group) {
      group.push(post);
    } else {
      groups.set(key, [post]);
    }
  }
  return [...groups].map(([key, monthPosts]) => ({ key, posts: monthPosts }));
}

// A publication date is a calendar day: parse and format it in UTC, as
// formatPostDate does, or a reader west of Greenwich sees the day before.
function utcDate(day: string): Date {
  return new Date(`${day}T00:00:00.000Z`);
}

const monthFormatters: Record<PostLocale, Intl.DateTimeFormat> = {
  en: new Intl.DateTimeFormat("en-US", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }),
  fr: new Intl.DateTimeFormat("fr-FR", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }),
};

/** "December 2026", "décembre 2026", from "2026-12" or "2026-12-21". */
export function formatPostMonth(monthOrDate: string, locale: PostLocale): string {
  return monthFormatters[locale].format(utcDate(`${monthOrDate.slice(0, 7)}-01`));
}

/** The day of the month on two figures: "08" for "2026-12-08". */
export function formatPostDay(publishedAt: string): string {
  return publishedAt.slice(8, 10).padStart(2, "0");
}

// The day first in both languages, as formatPostDate writes it.
const shortDateFormatters: Record<PostLocale, Intl.DateTimeFormat> = {
  en: new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }),
  fr: new Intl.DateTimeFormat("fr-FR", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }),
};

/** "10 Aug 2026", "10 août 2026": a date set in a label. */
export function formatShortPostDate(publishedAt: string, locale: PostLocale): string {
  return shortDateFormatters[locale].format(utcDate(publishedAt));
}

/** "001" for the first post of a series (the Logbook numbers its entries). */
export function formatLogNumber(order: number | undefined): string {
  return String(order ?? 0).padStart(3, "0");
}

/** The first publication date of a list of posts, or null for an empty list. */
export function firstPublication(
  posts: readonly Pick<DatedPost, "publishedAt">[],
): string | null {
  let first: string | null = null;
  for (const post of posts) {
    if (first === null || post.publishedAt < first) {
      first = post.publishedAt;
    }
  }
  return first;
}

export type CategoryCounts = {
  all: number;
  bySlug: Record<PostCategory["slug"], number>;
};

/**
 * How many posts each category of the filter holds. A post counts once in
 * every category it belongs to, so the categories add up to more than
 * "all" when posts sit in two of them.
 */
export function countPostsByCategory(posts: readonly TaggedPost[]): CategoryCounts {
  const bySlug = Object.fromEntries(
    postCategories.map((category) => [
      category.slug,
      posts.filter((post) => matchesPostCategory(post.tags, category)).length,
    ]),
  ) as CategoryCounts["bySlug"];

  return { all: posts.length, bySlug };
}

/**
 * Where a post stands in the order of publication: the oldest post is 1.
 * Posts of the same day are ordered by slug, so the numbering is stable.
 * Null when the post is not in the list.
 */
export function chronologicalPosition(
  posts: readonly DatedPost[],
  slug: string,
): { position: number; total: number } | null {
  const ordered = [...posts].sort(
    (a, b) =>
      a.publishedAt.localeCompare(b.publishedAt) || a.slug.localeCompare(b.slug),
  );
  const index = ordered.findIndex((post) => post.slug === slug);
  return index === -1 ? null : { position: index + 1, total: ordered.length };
}

export type CategoryGroup<Item> = {
  category: PostCategory;
  items: Item[];
};

/**
 * Items (topics) under the category of the filter they belong to, in the
 * order of the filter. A category with no item does not appear.
 */
export function groupByCategory<Item extends { category: PostCategory["slug"] }>(
  items: readonly Item[],
): CategoryGroup<Item>[] {
  return postCategories
    .map((category) => ({
      category,
      items: items.filter((item) => item.category === category.slug),
    }))
    .filter((group) => group.items.length > 0);
}

/**
 * The home page sets the newest post apart as its lead story, above the
 * index and its controls, and keeps it there whatever the filters are: the
 * controls never move. The index below holds every other post while the list
 * is untouched, and every match once the reader filters or reverses the
 * order (the lead post may then come back in it as an ordinary entry).
 *
 * `posts` is every public post, newest first; `matches` is what the filters
 * let through, in the order they ask for.
 */
export function splitLeadPost<Post extends Pick<DatedPost, "slug">>(
  posts: readonly Post[],
  matches: readonly Post[],
  isUntouched: boolean,
): { lead: Post | null; entries: Post[] } {
  const lead = posts[0] ?? null;
  if (!lead || !isUntouched) {
    return { lead, entries: [...matches] };
  }
  return {
    lead,
    entries: matches.filter((post) => post.slug !== lead.slug),
  };
}
