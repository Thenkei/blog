import type { PostLocale } from "../features/posts/content";

/**
 * `id` of the post list on the home page, controls included. A link that
 * carries it as its hash opens the list instead of the hero above it.
 */
export const POST_LIST_ANCHOR = "posts";

export function isLocale(value: string | undefined): value is PostLocale {
  return value === "en" || value === "fr";
}

export function normalizeLocale(value: string | undefined): PostLocale {
  return value === "fr" ? "fr" : "en";
}

export function withLocale(pathname: string, locale: PostLocale): string {
  const segments = pathname.split("/").filter(Boolean);
  if (segments.length === 0) {
    return `/${locale}`;
  }

  if (segments[0] === "en" || segments[0] === "fr") {
    segments[0] = locale;
    return `/${segments.join("/")}`;
  }

  return `/${locale}/${segments.join("/")}`;
}
