import { countPostTopics } from "./content/discovery";
import type { PostLocale } from "@core/posts/types";

// Pure helpers behind the home page's index: the figures of the masthead, the
// parts of an entry's date and the span of years a list covers.

const shortMonthFormatters: Record<PostLocale, Intl.DateTimeFormat> = {
  en: new Intl.DateTimeFormat("en-US", { month: "short", timeZone: "UTC" }),
  fr: new Intl.DateTimeFormat("fr-FR", { month: "short", timeZone: "UTC" }),
};

// A publishedAt value is a calendar day (YYYY-MM-DD). It is read as UTC
// midnight and formatted in UTC, as formatPostDate does, so no reader sees
// the day before.
function toUtcDay(date: string): Date {
  return new Date(`${date}T00:00:00.000Z`);
}

export type PostDateParts = {
  // Two digits, so the day numerals of a column align: "08".
  day: string;
  // Short month in the reader's language: "Dec", "déc.".
  month: string;
  year: string;
};

export function getPostDateParts(
  date: string,
  locale: PostLocale,
): PostDateParts {
  const day = toUtcDay(date);
  return {
    day: String(day.getUTCDate()).padStart(2, "0"),
    month: shortMonthFormatters[locale].format(day),
    year: String(day.getUTCFullYear()),
  };
}

// The compact date of a kicker or an annotation: "31 Dec 2026",
// "31 déc. 2026". The day is not padded outside a column.
export function formatShortPostDate(date: string, locale: PostLocale): string {
  const { day, month, year } = getPostDateParts(date, locale);
  return `${Number(day)} ${month} ${year}`;
}

// The years a list covers, oldest first: "2021–2026", or one year. Null for
// an empty list.
export function formatPublicationYears(
  posts: readonly { publishedAt: string }[],
): string | null {
  if (posts.length === 0) {
    return null;
  }

  const years = posts.map((post) => post.publishedAt.slice(0, 4)).sort();
  const first = years[0]!;
  const last = years[years.length - 1]!;
  return first === last ? first : `${first}\u2013${last}`;
}

// French sets a space before : ; ! ? » and after «, and a line never breaks
// there. The posts are written with ordinary spaces; shown in French, those
// spaces become no-break spaces, so no line of a title starts with ":".
export function bindFrenchPunctuation(text: string, locale: PostLocale): string {
  if (locale !== "fr") {
    return text;
  }

  return text.replace(/ ([:;!?»])/g, "\u00a0$1").replace(/« /g, "«\u00a0");
}

export type MastheadFigures = {
  posts: number;
  topics: number;
  languages: number;
};

// The three numerals of the Light and Dark masthead, counted on the posts the
// list shows and the languages the site is written in.
export function getMastheadFigures(
  posts: readonly { tags: readonly string[] }[],
  languages: readonly string[],
): MastheadFigures {
  return {
    posts: posts.length,
    topics: countPostTopics(posts),
    languages: new Set(languages).size,
  };
}
