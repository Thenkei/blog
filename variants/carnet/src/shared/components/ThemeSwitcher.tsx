import { useId, type ReactNode } from "react";
import type { ThemeMode } from "../../app/providers/ThemeProvider";

type ThemeSwitcherProps = {
  themeMode: ThemeMode;
  onThemeChange: (mode: ThemeMode) => void;
  labels: {
    appearance: string;
    lightTheme: string;
    darkTheme: string;
    mountainTheme: string;
    rocketTheme: string;
  };
};

// One glyph per theme, drawn on the same 18px grid with the stroke of the
// line icons, so the four options read as one family. They are decoration:
// the option's name comes from its text label.
const THEME_GLYPHS: Record<ThemeMode, ReactNode> = {
  light: (
    <>
      <circle cx="9" cy="9" r="3.1" />
      <path d="M9 1.6v2.1M9 14.3v2.1M1.6 9h2.1M14.3 9h2.1M3.8 3.8l1.5 1.5M12.7 12.7l1.5 1.5M3.8 14.2l1.5-1.5M12.7 5.3l1.5-1.5" />
    </>
  ),
  dark: <path d="M14.8 10.8A6.3 6.3 0 0 1 7.2 3.2a6.3 6.3 0 1 0 7.6 7.6Z" />,
  mountain: (
    <>
      <path d="M1.5 14.7 6.8 5.2l2.7 4.4 2-2.9 5 8Z" />
      <path d="M6.8 5.2v-3l2.3.9-2.3.9" />
    </>
  ),
  rocket: (
    <>
      <circle cx="9" cy="9" r="3.5" />
      <ellipse cx="9" cy="9" rx="8" ry="2.5" transform="rotate(-24 9 9)" />
    </>
  ),
};

/**
 * The four themes as one inline radio group.
 *
 * Native radio inputs carry the whole interaction: one tab stop, arrow keys to
 * move, the checked state announced, no popover to open or dismiss. The inputs
 * stay in the accessibility tree and are only hidden visually, so the visible
 * face of each option is free to be a glyph, a word, or both.
 *
 * A pointer selects a theme without taking the focus. With the focus left on
 * the radio, the next arrow key the reader presses to scroll the page would
 * select the neighbouring theme instead. From the keyboard the radios keep
 * the focus, as any radio group does.
 */
export function ThemeSwitcher({ themeMode, onThemeChange, labels }: ThemeSwitcherProps) {
  const groupName = useId();
  const themeOptions: ReadonlyArray<{ mode: ThemeMode; label: string }> = [
    { mode: "light", label: labels.lightTheme },
    { mode: "dark", label: labels.darkTheme },
    { mode: "mountain", label: labels.mountainTheme },
    { mode: "rocket", label: labels.rocketTheme },
  ];

  return (
    <div
      className="theme-switcher"
      role="radiogroup"
      aria-label={labels.appearance}
      data-theme-current={themeMode}
    >
      {/* The current theme's name, in front of the glyphs. All four names are
          set in the same cell and only the current one is shown, so the
          control keeps one width whichever theme is chosen. The radios
          already announce the name: this copy is for sighted readers. */}
      <span className="theme-switcher-current" aria-hidden="true">
        {themeOptions.map((option) => (
          <span key={option.mode} data-current={option.mode === themeMode ? "" : undefined}>
            {option.label}
          </span>
        ))}
      </span>
      {themeOptions.map((option) => (
        <label
          key={option.mode}
          className="theme-switcher-option"
          data-theme-option={option.mode}
          title={option.label}
          // The default action of mousedown is to focus; the click that
          // follows still selects the radio.
          onMouseDown={(event) => {
            event.preventDefault();
          }}
        >
          <input
            className="theme-switcher-input"
            type="radio"
            name={groupName}
            value={option.mode}
            checked={option.mode === themeMode}
            onChange={() => onThemeChange(option.mode)}
          />
          <span className="theme-switcher-face">
            <svg
              className="theme-switcher-glyph"
              viewBox="0 0 18 18"
              aria-hidden="true"
              focusable="false"
            >
              {THEME_GLYPHS[option.mode]}
            </svg>
          </span>
          <span className="theme-switcher-label">{option.label}</span>
        </label>
      ))}
    </div>
  );
}
