type ArrowIconProps = {
  className?: string;
};

/**
 * A hairline arrow pointing right, drawn rather than typed: the text faces
 * have no arrow, so a "→" character would come from a system font. It is
 * decoration next to a link's own words (shell.css, `.arrow-icon`).
 */
export function ArrowIcon({ className }: ArrowIconProps) {
  return (
    <svg
      className={className ? `arrow-icon ${className}` : "arrow-icon"}
      viewBox="0 0 20 20"
      aria-hidden="true"
      focusable="false"
    >
      <path d="M3 10h13M11.5 5.5 16 10l-4.5 4.5" />
    </svg>
  );
}
