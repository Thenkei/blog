/**
 * The line icons of the index pages, drawn on a 16px grid and stroked with
 * the colour of the text around them (`.post-icon` in home.css). Each one
 * stands beside a word that already says what it does, so assistive
 * technology skips it.
 */

type IconName =
  | "arrow-right"
  | "arrow-left"
  | "arrow-down"
  | "search"
  | "chevron-down"
  | "sliders";

const ICON_PATHS: Record<IconName, string> = {
  "arrow-right": "M2.5 8h10.5M9 4l4 4-4 4",
  "arrow-left": "M13.5 8H3M7 4 3 8l4 4",
  "arrow-down": "M8 2.5V13M4 9l4 4 4-4",
  search: "M7 12.25a5.25 5.25 0 1 0 0-10.5 5.25 5.25 0 0 0 0 10.5ZM10.75 10.75l3.5 3.5",
  "chevron-down": "M3.5 6 8 10.5 12.5 6",
  sliders: "M2 4.5h12M2 11.5h12M10 2.5v4M6 9.5v4",
};

export function IndexIcon({
  name,
  className,
}: {
  name: IconName;
  className?: string;
}) {
  return (
    <svg
      className={className ? `post-icon ${className}` : "post-icon"}
      viewBox="0 0 16 16"
      aria-hidden="true"
      focusable="false"
    >
      <path d={ICON_PATHS[name]} />
    </svg>
  );
}
