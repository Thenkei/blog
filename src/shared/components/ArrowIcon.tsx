// The text faces have no arrows: an arrow of the interface is drawn.
const ARROW_PATHS = {
  right: "M1 7h11.5M8.5 3l4 4-4 4",
  left: "M13 7H1.5M5.5 3l-4 4 4 4",
  down: "M7 1v11.5M3 8.5l4 4 4-4",
} as const;

type ArrowIconProps = {
  direction: keyof typeof ARROW_PATHS;
  className?: string;
};

/**
 * A 14px arrow drawn with the current text colour (`.arrow-icon` in
 * shell.css). Decorative: the link or button it sits in carries the words.
 */
export function ArrowIcon({ direction, className }: ArrowIconProps) {
  return (
    <svg
      className={className ? `arrow-icon ${className}` : "arrow-icon"}
      viewBox="0 0 14 14"
      aria-hidden="true"
      focusable="false"
    >
      <path d={ARROW_PATHS[direction]} />
    </svg>
  );
}
