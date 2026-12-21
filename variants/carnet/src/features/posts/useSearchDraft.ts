import { useState } from "react";

type Draft = {
  /** What the reader has typed. */
  text: string;
  /** The values the address may still show while it catches up: the one the
      draft started from, then each one the field has written since. */
  written: readonly string[];
};

export type SearchDraftField = {
  /** The text the field shows. */
  value: string;
  /** The reader typed: show the text at once, then write it to the address. */
  change: (text: string) => void;
  /** Drop what was typed and follow the address again (a reset). */
  clear: () => void;
};

/**
 * The text of the search field while the reader types.
 *
 * The address (`?q=`) stays the record of the search, but the router commits
 * a new address inside a React transition, and a field cannot be updated
 * inside a transition: bound to the address alone, it is set back to its
 * previous text after every key until that commit lands, and the keys typed
 * in between are lost. So the field shows what was typed for as long as the
 * address is still on its way to it, and follows the address again once the
 * address shows that text, or a value the field never wrote: back and
 * forward, a tag link, a reset.
 *
 * @param committed the search text the address holds
 * @param commit    writes a search text to the address
 */
export function useSearchDraft(
  committed: string,
  commit: (text: string) => void,
): SearchDraftField {
  const [draft, setDraft] = useState<Draft | null>(null);

  const stands =
    draft !== null &&
    draft.text !== committed &&
    draft.written.includes(committed);

  // The address has caught up, or moved somewhere of its own: it leads again.
  // (Setting state while rendering: React re-renders at once, before paint.)
  if (draft !== null && !stands) {
    setDraft(null);
  }

  return {
    value: stands ? draft.text : committed,
    change: (text) => {
      setDraft({
        text,
        written: [...(stands ? draft.written : [committed]), text],
      });
      commit(text);
    },
    clear: () => {
      setDraft(null);
    },
  };
}
