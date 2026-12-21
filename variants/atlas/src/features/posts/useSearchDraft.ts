import { useState } from "react";

type SearchDraft = {
  /** What the reader has typed. */
  text: string;
  /** The values the address may show while it catches up: the one the draft
      started from, then each one the draft wrote. */
  known: readonly string[];
};

type SearchDraftField = {
  /** The text the field shows. */
  value: string;
  /** The reader typed: show it at once, then write it to the address. */
  change: (text: string) => void;
  /** Drop what was typed and follow the address again. */
  clear: () => void;
};

/**
 * The text of the search field while the reader types.
 *
 * The address holds the filters, and the router commits a change of address
 * as a transition. A field bound to the address alone is set back to the
 * previous text until that commit, and the keys typed in between are lost.
 * So the field shows what was typed until the address has caught up, and
 * follows the address again from then on: back, forward, a reset, a link.
 *
 * @param committed the search text the address holds
 * @param commit    writes a search text to the address
 */
export function useSearchDraft(
  committed: string,
  commit: (text: string) => void,
): SearchDraftField {
  const [draft, setDraft] = useState<SearchDraft | null>(null);

  // The draft stands while the address is still on its way to it. Once the
  // address shows the draft, or a value the draft never wrote, the address
  // leads again.
  const stands =
    draft !== null &&
    draft.text !== committed &&
    draft.known.includes(committed);

  if (draft !== null && !stands) {
    setDraft(null);
  }

  return {
    value: stands ? draft.text : committed,
    change: (text) => {
      setDraft({
        text,
        known: [...(stands ? draft.known : [committed]), text],
      });
      commit(text);
    },
    clear: () => setDraft(null),
  };
}
