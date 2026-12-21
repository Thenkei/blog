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

// One hairline glyph per theme, drawn on the same 20px grid with the same
// stroke as every interface icon: a sun, a moon, a peak with its flag, a
// ringed planet. They are decoration: the option's name comes from its text
// label, which is also its tooltip.
const THEME_GLYPHS: Record<ThemeMode, ReactNode> = {
  light: (
    <>
      <circle cx="10" cy="10" r="3.4" />
      <path d="M10 2v2.2M10 15.8V18M2 10h2.2M15.8 10H18M4.3 4.3l1.6 1.6M14.1 14.1l1.6 1.6M4.3 15.7l1.6-1.6M14.1 5.9l1.6-1.6" />
    </>
  ),
  dark: <path d="M16.2 11.9A6.8 6.8 0 0 1 8.1 3.8a6.8 6.8 0 1 0 8.1 8.1Z" />,
  mountain: (
    <>
      <path d="M1.5 16.5 7.4 7.2l2.8 4.2 2.4-3.6 5.9 8.7" />
      <path d="M12.6 7.8V3M12.6 3l2.9 1.1-2.9 1.1" />
    </>
  ),
  rocket: (
    <>
      <circle cx="10" cy="10" r="3.4" />
      <path
        transform="rotate(-22 10 10) translate(10 10)"
        d="M-8.6 0A8.6 2.7 0 0 1-2.18-2.61M2.18-2.61A8.6 2.7 0 0 1 8.6 0 8.6 2.7 0 0 1-8.6 0"
      />
    </>
  ),
};

/**
 * The four themes as one inline radio group.
 *
 * Native radio inputs carry the whole interaction: one tab stop, arrow keys to
 * move, the checked state announced, no popover to open or dismiss. The inputs
 * stay in the accessibility tree and are only hidden visually, so the visible
 * face of each option is free to be a glyph: the selected one is underlined in
 * the accent, and each keeps its name for assistive technology and as a
 * tooltip.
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
    </div>
  );
}
