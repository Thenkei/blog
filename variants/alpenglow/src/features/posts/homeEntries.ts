import type { PostLocale } from "@core/posts/types";

// Small pure helpers behind the home page and the topic pages: which post
// takes which form, and the figures printed next to the lists. Everything
// here is derived from the post data; nothing is written by hand.

/** Posts set as two-column cover cards after the lead story; the rest are index rows. */
export const HOME_CARD_COUNT = 6;

/** Cover cards at the top of a topic page before its index rows. */
export const TOPIC_CARD_COUNT = 2;

export type HomeEntries<Post> = {
  /** The newest post, the fixed lead story above the controls (null when there is no post). */
  lead: Post | null;
  /** The first entries of the list under the controls, as cover cards. */
  cards: Post[];
  /** Every remaining entry of that list, as index rows. */
  rows: Post[];
  /**
   * Position of the first index row among the results, counting the lead
   * story while it stands for the first result (the default state).
   */
  firstRowPosition: number;
  /** Number of posts that match the filters: the figure of the result count. */
  total: number;
};

/**
 * Splits the home page into its three forms.
 *
 * `posts` is every public post, newest first; `matches` the posts that match
 * the filters, in the chosen order. In the default state (`leadStandsFirst`)
 * the lead story is the first result and the list starts after it, so the
 * featured post appears once. Once a filter or another order applies, the
 * lead stays where it is (the controls never move) and the list holds every
 * match, the lead included when it matches.
 */
export function splitHomeEntries<Post extends { slug: string }>({
  posts,
  matches,
  leadStandsFirst,
  cardCount = HOME_CARD_COUNT,
}: {
  posts: readonly Post[];
  matches: readonly Post[];
  leadStandsFirst: boolean;
  cardCount?: number;
}): HomeEntries<Post> {
  const lead = posts[0] ?? null;
  const excludesLead =
    leadStandsFirst &&
    lead !== null &&
    matches.some((post) => post.slug === lead.slug);
  const list = excludesLead
    ? matches.filter((post) => post.slug !== lead.slug)
    : [...matches];
  const cards = list.slice(0, cardCount);
  const rows = list.slice(cardCount);

  return {
    lead,
    cards,
    rows,
    firstRowPosition: (excludesLead ? 1 : 0) + cards.length + 1,
    total: matches.length,
  };
}

/**
 * The lead story's title is set large; a long one takes a smaller size so it
 * keeps to about four lines beside its cover.
 */
export const LONG_LEAD_TITLE_LENGTH = 52;

export function getLeadTitleSize(title: string): "default" | "long" {
  return title.trim().length > LONG_LEAD_TITLE_LENGTH ? "long" : "default";
}

const shortDateFormatters: Record<PostLocale, Intl.DateTimeFormat> = {
  en: new Intl.DateTimeFormat("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  }),
  fr: new Intl.DateTimeFormat("fr-FR", {
    year: "numeric",
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  }),
};

const monthFormatters: Record<PostLocale, Intl.DateTimeFormat> = {
  en: new Intl.DateTimeFormat("en-US", {
    year: "numeric",
    month: "long",
    timeZone: "UTC",
  }),
  fr: new Intl.DateTimeFormat("fr-FR", {
    year: "numeric",
    month: "long",
    timeZone: "UTC",
  }),
};

// A publication date is a calendar day (YYYY-MM-DD), read and written in UTC
// like formatPostDate, so no reader sees the day before.
function toUtcDate(date: string): Date {
  return new Date(`${date}T00:00:00.000Z`);
}

/** The date of an index row: "Dec 4, 2026", "4 déc. 2026". */
export function formatShortPostDate(date: string, locale: PostLocale): string {
  return shortDateFormatters[locale].format(toUtcDate(date));
}

/** A month and year: "May 2021", "mai 2021". */
export function formatPublicationMonth(date: string, locale: PostLocale): string {
  return monthFormatters[locale].format(toUtcDate(date));
}

/** The earliest `publishedAt` of a set of posts, or null for none. */
export function getFirstPublicationDate(
  posts: readonly { publishedAt: string }[],
): string | null {
  let first: string | null = null;
  for (const post of posts) {
    if (first === null || post.publishedAt < first) {
      first = post.publishedAt;
    }
  }
  return first;
}

/** Newest first, the order of the home page's default state. */
export function sortNewestFirst<Post extends { publishedAt: string; slug: string }>(
  posts: readonly Post[],
): Post[] {
  return [...posts].sort(
    (a, b) =>
      b.publishedAt.localeCompare(a.publishedAt) || a.slug.localeCompare(b.slug),
  );
}

/**
 * The search field and the URL. The router applies a new URL in a React
 * transition, so the query it hands back trails the keyboard: a field whose
 * value is bound to it drops the letters typed in the meantime. The field is
 * left to the browser and keeps the queries it wrote and the URL has not
 * answered yet. When the URL's query changes, this returns what the field
 * holds next: an answer to one of its writes changes nothing, any other
 * query (a reset, a link to the bare list) replaces the text.
 */
export type SearchField = {
  /** The text in the field. */
  text: string;
  /** Queries the field wrote that the URL has not answered yet, oldest first. */
  pending: readonly string[];
};

export function reconcileSearchField(field: SearchField, query: string): SearchField {
  if (query === field.text) {
    return { text: field.text, pending: [] };
  }
  const answered = field.pending.indexOf(query);
  if (answered !== -1) {
    return { text: field.text, pending: field.pending.slice(answered + 1) };
  }
  return { text: query, pending: [] };
}

/**
 * On a phone the home's categories scroll sideways, and a page opened with a
 * category already pressed (a shared link, a reload, Back from an article)
 * starts the strip at its beginning, which can leave the pressed label past
 * the right edge. This returns the strip's scroll offset that shows a label
 * whole and clear of the strip's scroll padding at both ends (the fade and
 * chevron at the right edge): the current offset when it already is, else
 * the nearest one that is. A label wider than the room keeps its start in
 * view. All values are CSS pixels along the strip's content; the browser
 * clamps the result to the strip's scroll range.
 */
export type StripLabel = {
  /** The strip's current scroll offset. */
  scrollLeft: number;
  /** The strip's visible width. */
  width: number;
  /** The strip's scroll padding at its start and its end. */
  paddingStart: number;
  paddingEnd: number;
  /** Where the label starts and ends in the strip's content. */
  labelStart: number;
  labelEnd: number;
};

export function revealStripLabel(strip: StripLabel): number {
  const toStart = strip.labelStart - strip.paddingStart;
  if (toStart < strip.scrollLeft) {
    return toStart;
  }
  const toEnd = strip.labelEnd + strip.paddingEnd - strip.width;
  if (toEnd > strip.scrollLeft) {
    return Math.min(toEnd, toStart);
  }
  return strip.scrollLeft;
}

/**
 * Two line breaks a browser allows look wrong in a title. French sets a space
 * before : ; ? ! and » and after «, and a line may break at that space, so a
 * line would start with a colon. A line may also break after a hyphen, which
 * splits "Server-Sent" or "Saint-Jacques" over two lines. And a line that
 * ends on a word of one letter, or a French subject pronoun, leaves it
 * hanging ("in 2026: I / Am a Nerd", "en 2026 : je / suis un nerd"). This
 * cuts a text into runs and marks the ones that must stay on one line: each
 * French mark with the word next to it, each hyphenated compound whole, each
 * short word with the word after it. The text itself is left as it is (no
 * character is changed); the page sets the marked runs `nowrap`. The longest
 * compound in the posts is 16 characters, the longest short-word run of a
 * title or subtitle 14 ("A Deliberately"): both fit the narrowest column.
 */
export type TextRun = { text: string; together: boolean };

const HYPHENATED_COMPOUND = String.raw`[^\s-]+(?:-[^\s-]+)+`;
// "« mot »" is one run; "« deux mots »" two, each guillemet with its word.
const FRENCH_SPACED_MARK = String.raw`« \S+(?: [:;?!»]+)?|\S+ [:;?!»]+`;
// A word of one letter ("I", "a", "à", "y") or a French subject pronoun,
// with the word after it (and that word's French mark, if it has one).
const SHORT_WORD: Record<PostLocale, string> = {
  en: String.raw`(?<!\S)\p{L} \S+`,
  fr: String.raw`(?<!\S)(?:\p{L}|[Jj]e|[Tt]u|[Ii]l|[Oo]n) \S+(?: [:;?!»]+)?`,
};
const UNBREAKABLE_RUN: Record<PostLocale, RegExp> = {
  en: new RegExp(`${SHORT_WORD.en}|${HYPHENATED_COMPOUND}`, "gu"),
  fr: new RegExp(`${FRENCH_SPACED_MARK}|${SHORT_WORD.fr}|${HYPHENATED_COMPOUND}`, "gu"),
};

export function splitUnbreakableRuns(text: string, locale: PostLocale): TextRun[] {
  const runs: TextRun[] = [];
  let index = 0;
  for (const match of text.matchAll(UNBREAKABLE_RUN[locale])) {
    if (match.index > index) {
      runs.push({ text: text.slice(index, match.index), together: false });
    }
    runs.push({ text: match[0], together: true });
    index = match.index + match[0].length;
  }
  if (index < text.length) {
    runs.push({ text: text.slice(index), together: false });
  }
  return runs;
}
