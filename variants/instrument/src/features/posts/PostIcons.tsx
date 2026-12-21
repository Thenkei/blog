// The interface marks of the home page's controls. Drawn, never typed: the
// two web fonts have no such glyphs, so a character would fall back to a
// system font. Stroked in currentColor; sized by the stylesheet. The arrows
// are the shared ArrowIcon (shared/components/ArrowIcon.tsx).

export function ChevronDownIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 10 10" aria-hidden="true" focusable="false">
      <path d="M1 3l4 4 4-4" />
    </svg>
  );
}

export function SearchIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 16 16" aria-hidden="true" focusable="false">
      <circle cx="7" cy="7" r="5" />
      <path d="M11 11l4 4" />
    </svg>
  );
}
