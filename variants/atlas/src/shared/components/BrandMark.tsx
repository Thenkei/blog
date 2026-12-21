type BrandMarkProps = {
  className?: string;
};

/**
 * The publication's mark: a ringed checkpoint on its line, the one ornament
 * of the design. It is decoration: the name set next to it carries the
 * meaning. Its inks come from the theme (shell.css, `.brand-mark-*`).
 */
export function BrandMark({ className }: BrandMarkProps) {
  return (
    <svg
      className={className ? `brand-mark ${className}` : "brand-mark"}
      viewBox="0 0 30 16"
      aria-hidden="true"
      focusable="false"
    >
      <path className="brand-mark-line" d="M0 8h8.2M21.8 8H30" />
      <circle className="brand-mark-ring" cx="15" cy="8" r="6.3" />
      <circle className="brand-mark-core" cx="15" cy="8" r="2.3" />
    </svg>
  );
}
