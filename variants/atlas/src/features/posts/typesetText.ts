import type { PostLocale } from "./content";

const LETTER = /\p{L}/u;
const LETTER_OR_DIGIT = /[\p{L}\p{N}]/u;
// What may stand before an opening double quotation mark: nothing, a space,
// an opening bracket or a dash.
const BEFORE_OPENING = /[\s([{\u2013\u2014/-]/u;
const NO_BREAK_SPACE = "\u00a0";

/**
 * Sets a text the way a compositor would, at the moment it is drawn:
 *
 * - the typewriter apostrophe becomes the typographic one, and a pair of
 *   them around a phrase becomes single quotation marks;
 * - the typewriter double quotes around a phrase become quotation marks:
 *   “ and ” in English, guillemets held to their words by no-break spaces in
 *   French (« ainsi »);
 * - in French, the space before a colon, a semicolon, a question mark or an
 *   exclamation mark, and the spaces inside guillemets, become no-break
 *   spaces, so a line never starts with a colon or ends on an open guillemet.
 *
 * Posts and locale files are written with the typewriter apostrophe and
 * plain spaces. The stored text is not changed: search, page titles,
 * descriptions and feeds keep it as written.
 */
export function typesetText(text: string, locale: PostLocale): string {
  const quoted = text.replace(/['"]/g, (match, index: number) => {
    const before = text[index - 1];
    const after = text[index + 1];

    if (match === '"') {
      // Opens after nothing, a space, a bracket or a dash, before something
      // that is not a space; closes everywhere else.
      const opens =
        (before === undefined || BEFORE_OPENING.test(before)) &&
        after !== undefined &&
        !/\s/u.test(after);
      if (locale === "fr") {
        return opens ? `\u00ab${NO_BREAK_SPACE}` : `${NO_BREAK_SPACE}\u00bb`;
      }
      return opens ? "\u201c" : "\u201d";
    }

    // After a letter or a digit it is an apostrophe or the end of a
    // quotation, and both are the same sign. Before a word, with nothing
    // of a word in front, it opens a quotation.
    const opensQuotation =
      (before === undefined || !LETTER_OR_DIGIT.test(before)) &&
      after !== undefined &&
      LETTER.test(after);

    return opensQuotation ? "\u2018" : "\u2019";
  });

  if (locale !== "fr") {
    return quoted;
  }

  return quoted
    .replace(/ ([:;!?\u00bb])/g, `${NO_BREAK_SPACE}$1`)
    .replace(/\u00ab /g, `\u00ab${NO_BREAK_SPACE}`);
}

const WORD_JOINER = "\u2060";
// The closing words tied together make at least this many characters: about
// a third of the line of a phone at the size of an introduction.
const CLOSING_LENGTH = 14;

/**
 * Sets a paragraph of display copy, such as the introduction of the
 * masthead, on top of `typesetText`:
 *
 * - a compound word is not broken at its hyphen ("AI-" never ends a line): a
 *   word joiner, which has no width and no glyph, follows the hyphen;
 * - the paragraph does not end on a single short word: its closing words are
 *   tied with no-break spaces until they make a line of their own.
 *
 * For a few lines of large type whose every break shows; running text, and
 * titles that must fit a narrow column, keep their breaks.
 */
export function typesetDisplayText(text: string, locale: PostLocale): string {
  const words = typesetText(text, locale)
    .replace(/(\p{L})-(?=\p{L})/gu, `$1-${WORD_JOINER}`)
    .split(" ");
  let closing = words.pop() ?? "";

  while (
    words.length > 0 &&
    closing.replaceAll(WORD_JOINER, "").length < CLOSING_LENGTH
  ) {
    closing = `${words.pop()}${NO_BREAK_SPACE}${closing}`;
  }

  return [...words, closing].join(" ");
}
