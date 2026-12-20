/**
 * Text set on the page takes the typographic apostrophe (Morgan’s, s’est).
 * The locale strings and the posts' titles keep the plain one: they also
 * feed the document title, the feeds and the tests, where it is expected as
 * is. Only an apostrophe between two letters is set: a straight quote around
 * code (`'if/else'`) stays as written.
 */
export function typeset(text: string): string {
  return text.replace(/(?<=\p{L})'(?=\p{L})/gu, "\u2019");
}
