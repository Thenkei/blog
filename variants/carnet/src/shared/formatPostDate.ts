import type { PostLocale } from "../features/posts/content/types";

// The day first in both languages, as the notebook writes it: "18 December
// 2026", "18 décembre 2026".
const formatters: Record<PostLocale, Intl.DateTimeFormat> = {
  en: new Intl.DateTimeFormat("en-GB", {
    year: "numeric",
    month: "long",
    day: "numeric",
    timeZone: "UTC",
  }),
  fr: new Intl.DateTimeFormat("fr-FR", {
    year: "numeric",
    month: "long",
    day: "numeric",
    timeZone: "UTC",
  }),
};

/**
 * Formats a `publishedAt` date (YYYY-MM-DD) for display.
 *
 * A publication date is a calendar day, not an instant. It is parsed as UTC
 * midnight, so it must also be formatted in UTC: in the reader's own time zone
 * anyone west of Greenwich would see the day before.
 */
export function formatPostDate(date: string, locale: PostLocale): string {
  return formatters[locale].format(new Date(`${date}T00:00:00.000Z`));
}
