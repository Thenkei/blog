import type { PostLocale } from "@core/posts/types";

/**
 * Derived data of the post index: the numbers, groups and short dates the
 * lists print. Pure functions, so the pages only lay them out.
 */

type DatedPost = {
  slug: string;
  publishedAt: string;
};

/**
 * The number of each post ("No. 58"): its rank in order of publication among
 * the given posts, the oldest being 1. The order is the exact reverse of the
 * list (newest first, then by slug for two posts of the same day), so the
 * numbers count down along the list and never depend on the order of the
 * input.
 *
 * Pass the public posts only: the Space transmissions carry their own
 * numbers (`seriesOrder`).
 */
export function rankPostsByPublication(
  posts: readonly DatedPost[],
): Map<string, number> {
  const chronological = [...posts].sort(
    (a, b) =>
      a.publishedAt.localeCompare(b.publishedAt) ||
      b.slug.localeCompare(a.slug),
  );

  return new Map(chronological.map((post, index) => [post.slug, index + 1]));
}

export type PostGroup<Post> = {
  /** `YYYY-MM` for a month, `YYYY` for a year. */
  key: string;
  posts: Post[];
};

function groupPostsByDatePrefix<Post extends DatedPost>(
  posts: readonly Post[],
  length: number,
): PostGroup<Post>[] {
  const groups: PostGroup<Post>[] = [];

  for (const post of posts) {
    const key = post.publishedAt.slice(0, length);
    const last = groups[groups.length - 1];
    if (last && last.key === key) {
      last.posts.push(post);
    } else {
      groups.push({ key, posts: [post] });
    }
  }

  return groups;
}

/**
 * Splits a list sorted by date into one group per month, in the order of the
 * list (newest or oldest first). A month without a post has no group, so a
 * filtered list regroups by itself.
 */
export function groupPostsByMonth<Post extends DatedPost>(
  posts: readonly Post[],
): PostGroup<Post>[] {
  return groupPostsByDatePrefix(posts, "YYYY-MM".length);
}

/** The same by year, for the shorter list of a topic. */
export function groupPostsByYear<Post extends DatedPost>(
  posts: readonly Post[],
): PostGroup<Post>[] {
  return groupPostsByDatePrefix(posts, "YYYY".length);
}

const INTL_LOCALES: Record<PostLocale, string> = {
  en: "en-US",
  fr: "fr-FR",
};

// A publication date is a calendar day: it is parsed and printed in UTC, as
// in formatPostDate, so no reader sees the day before.
const monthFormatters: Record<PostLocale, Intl.DateTimeFormat> = {
  en: new Intl.DateTimeFormat(INTL_LOCALES.en, {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }),
  fr: new Intl.DateTimeFormat(INTL_LOCALES.fr, {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }),
};

const dayFormatters: Record<PostLocale, Intl.DateTimeFormat> = {
  en: new Intl.DateTimeFormat(INTL_LOCALES.en, {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  }),
  fr: new Intl.DateTimeFormat(INTL_LOCALES.fr, {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  }),
};

/** The label of a month group: "December 2026", "décembre 2026". */
export function formatPostMonth(month: string, locale: PostLocale): string {
  return monthFormatters[locale].format(new Date(`${month}-01T00:00:00.000Z`));
}

/**
 * The date of an entry inside a group that already names the month or the
 * year: "Dec 14", "14 déc.". Same order as the long dates of each language.
 */
export function formatPostDay(date: string, locale: PostLocale): string {
  return dayFormatters[locale].format(new Date(`${date}T00:00:00.000Z`));
}

/** "001": the number of a Space transmission, from its place in the series. */
export function formatTransmissionNumber(seriesOrder: number | undefined): string {
  return String(seriesOrder ?? 0).padStart(3, "0");
}
