import { Fragment, type ReactNode } from "react";

/*
 * French sets a space before : ; ! ? and » and after «. The texts of the
 * blog carry an ordinary space there, where a line may break, so a line of a
 * French title could start with its colon. These two helpers keep each of
 * those marks on the line of the word it belongs to. What the text says does
 * not change: a screen reader reads it as before.
 */

/**
 * A word and the marks after its space, « with the word after it, or a
 * compound word ("au-delà", "Server-Sent").
 */
const PUNCTUATION_GROUP = /(«\s\S+(?:\s[:;!?»]+)?|\S+\s[:;!?»]+|\S+-\S+)/;

/**
 * A text set by React: a title, a subtitle, a caption, an entry of the
 * contents. Each group is held on one line by a span that does not wrap
 * (`.keep-together`, base.css), so a title never breaks inside a compound
 * word either. The words and the spaces stay as they are, so the text and
 * the accessible name are unchanged.
 */
export function KeepPunctuation({ children }: { children: string }): ReactNode {
  const parts = children.split(PUNCTUATION_GROUP);
  if (parts.length === 1) {
    return children;
  }

  return parts.map((part, index) =>
    index % 2 === 1 ? (
      <span key={index} className="keep-together">
        {part}
      </span>
    ) : (
      <Fragment key={index}>{part}</Fragment>
    ),
  );
}

/** Text that is code, or not prose. */
const NOT_PROSE = "pre, code, kbd, samp, script, style, svg, textarea";

/**
 * A text already in the page (the body of a French article): the space
 * before : ; ! ? » and after « becomes a no-break space. Code is left alone.
 * Running it twice changes nothing more.
 */
export function keepFrenchPunctuation(root: Element): void {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
    acceptNode: (node) =>
      node.parentElement?.closest(NOT_PROSE)
        ? NodeFilter.FILTER_REJECT
        : NodeFilter.FILTER_ACCEPT,
  });

  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const text = node.nodeValue ?? "";
    const next = text
      .replace(/ (?=[:;!?»])/g, "\u00a0")
      .replace(/« /g, "«\u00a0");
    if (next !== text) {
      node.nodeValue = next;
    }
  }
}
