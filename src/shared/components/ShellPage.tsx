import type { ReactNode } from "react";

// Pieces shared by the shell's own pages (about, not found, load error).
// Their classes live in shell.css.

/** The arrow of a text link (`.shell-link`): it points where the link goes. */
export function LinkArrow() {
  return (
    <svg viewBox="0 0 20 12" aria-hidden="true" focusable="false">
      <path d="M1 6h17M13.5 1.5 18 6l-4.5 4.5" />
    </svg>
  );
}

/** The arrow of a text link that leaves the site (it opens a new tab). */
export function ExternalArrow() {
  return (
    <svg className="shell-link-external" viewBox="0 0 12 12" aria-hidden="true" focusable="false">
      <path d="M1.5 10.5 10.5 1.5M4 1.5h6.5V8" />
    </svg>
  );
}

/** The glyph of a text link that does the same thing again (reload). */
export function ReloadGlyph() {
  return (
    <svg className="shell-link-reload" viewBox="0 0 16 16" aria-hidden="true" focusable="false">
      <path d="M13.4 9.6A5.6 5.6 0 1 1 12.2 4" />
      <path d="M12.9 1.2v3.3H9.6" />
    </svg>
  );
}

/**
 * The way that stops, in the line language of the scenes: the warm trace
 * walked so far, an open ring where it ends, the dotted ghost of what is not
 * there. Decoration only.
 */
export function ShellTrace() {
  return (
    <svg className="shell-trace" aria-hidden="true" focusable="false">
      <line className="shell-trace-done" x1="0" y1="4.5" x2="64" y2="4.5" />
      <circle className="shell-trace-ring" cx="68.5" cy="4.5" r="4" />
      <line className="shell-trace-ahead" x1="81" y1="4.5" x2="100%" y2="4.5" />
    </svg>
  );
}

type ShellPageHeadProps = {
  /** The small label in the margin, if the page has one. */
  label?: ReactNode;
  title: ReactNode;
  lead: ReactNode;
  /** What follows the lead in the same column (trace, actions). */
  children?: ReactNode;
};

/** The head of a shell page: the article's first screen. */
export function ShellPageHead({ label, title, lead, children }: ShellPageHeadProps) {
  return (
    <div className="shell-page-head">
      {label ? <p className="section-eyebrow shell-page-label">{label}</p> : null}
      <div className="shell-page-heading">
        <h1 className="shell-page-title">{title}</h1>
        <p className="shell-page-lead">{lead}</p>
        {children}
      </div>
    </div>
  );
}
