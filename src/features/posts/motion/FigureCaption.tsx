import { cloneElement, isValidElement, type ReactNode } from "react";

/** A title used as the run-in head of a caption ends on a full stop. */
export function withStop(title: string) {
  return /[.!?…]$/.test(title) ? title : `${title}.`;
}

/**
 * The caption of a scene as the comp sets it: the number (a CSS counter,
 * figures.css), the title in italics as a run-in head, then the sentence. The
 * title is already the figure's accessible name, so it is not read twice.
 * `caption` is the article's own (MDX children, possibly a <figcaption>) or
 * the scene's sentence.
 */
export function FigureCaption({ title, caption }: { title: string; caption: ReactNode }) {
  const head = <i className="post-visual-title" aria-hidden="true">{withStop(title)}</i>;
  if (isValidElement<{ children?: ReactNode }>(caption) && caption.type === "figcaption") {
    return cloneElement(caption, undefined, <>{head} <span className="post-visual-caption">{caption.props.children}</span></>);
  }
  return <figcaption>{head} <span className="post-visual-caption">{caption}</span></figcaption>;
}
