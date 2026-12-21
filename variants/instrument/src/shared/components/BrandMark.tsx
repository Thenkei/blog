type BrandMarkProps = {
  className?: string;
};

/**
 * The blog's mark: an M drawn as two peaks on a baseline, with the signal dot
 * on the second summit. The same drawing as public/favicon.svg. It is always
 * set next to the blog's name, so it is decoration for assistive technology.
 */
export function BrandMark({ className }: BrandMarkProps) {
  return (
    <svg
      className={className ? `brand-mark ${className}` : "brand-mark"}
      viewBox="0 0 30 22"
      aria-hidden="true"
      focusable="false"
    >
      <path className="brand-mark-base" d="M0.5 20.5h29" />
      <path className="brand-mark-peaks" d="M2.5 20L9.5 6l5.5 9l5.5-9l7 14" />
      <circle className="brand-mark-dot" cx="20.5" cy="6" r="2.6" />
    </svg>
  );
}
