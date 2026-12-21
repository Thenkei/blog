/**
 * The line icons of the frame's pages (about, not found, not loaded), drawn
 * on the 16px grid of the index icons and stroked in the spot colour
 * (`.shell-icon` in shell.css). Each one follows a word that already says
 * what it does, so assistive technology skips it.
 */

type ShellIconName = "arrow-right" | "external" | "reload";

const SHELL_ICON_PATHS: Record<ShellIconName, string> = {
  "arrow-right": "M2.5 8h10.5M9 4l4 4-4 4",
  // Leaves the site: up and to the right.
  external: "M4.5 11.5l7-7M6 4.5h5.5V10",
  // Starts again: an open circle and its arrowhead.
  reload: "M13 8a5 5 0 1 1-1.5-3.6M12 1.9v2.8H9.2",
};

export function ShellIcon({ name }: { name: ShellIconName }) {
  return (
    <svg className="shell-icon" viewBox="0 0 16 16" aria-hidden="true" focusable="false">
      <path d={SHELL_ICON_PATHS[name]} />
    </svg>
  );
}
