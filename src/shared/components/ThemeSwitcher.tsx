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

// One line glyph per theme (sun, moon, peak, ringed planet), drawn on the same
// 20px grid with the same stroke, so the four options read as one family.
// They are decoration: the option's name comes from its text label.
const THEME_GLYPHS: Record<ThemeMode, ReactNode> = {
  light: (
    <>
      <circle cx="10" cy="10" r="3.3" />
      <path d="M10 2.6v1.8M10 15.6v1.8M2.6 10h1.8M15.6 10h1.8M4.77 4.77l1.27 1.27M13.96 13.96l1.27 1.27M4.77 15.23l1.27-1.27M13.96 6.04l1.27-1.27" />
    </>
  ),
  dark: <path d="M15.9 12.1A6.5 6.5 0 0 1 7.9 4.1a6.5 6.5 0 1 0 8 8Z" />,
  mountain: <path d="M2.2 15.6 7.9 6.2l3.1 5 2.3-3.4 4.5 7.8Z" />,
  rocket: (
    <>
      <circle cx="10" cy="10" r="3.4" />
      <path d="M6.9 11.5C4.2 12.9 2.5 13.9 2.8 14.4c.4.8 4-.5 8-2.7s7-4.7 6.5-5.5c-.3-.5-2.2-.1-4.6.8" />
    </>
  ),
};

/**
 * The four themes as one inline radio group.
 *
 * Native radio inputs carry the whole interaction: one tab stop, arrow keys to
 * move, the checked state announced, no popover to open or dismiss. The inputs
 * stay in the accessibility tree and are only hidden visually, so the visible
 * face of each option is its glyph, marked when checked.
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
              viewBox="0 0 20 20"
              aria-hidden="true"
              focusable="false"
            >
              {THEME_GLYPHS[option.mode]}
            </svg>
            <span className="theme-switcher-label">{option.label}</span>
          </span>
        </label>
      ))}
      {/* The current theme's name beside the glyphs. The radios already
          announce it, so this copy is for sighted readers only. Every name is
          set in the same place and only the current one is shown: the group
          keeps the width of the longest name, so the controls after it do not
          move when the theme changes. */}
      <span className="theme-switcher-current" aria-hidden="true">
        {themeOptions.map((option) => (
          <span key={option.mode} data-current={option.mode === themeMode ? "" : undefined}>
            {option.label}
          </span>
        ))}
      </span>
    </div>
  );
}
