import { useId } from "react";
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

/**
 * The four themes as one inline radio group: four labelled positions, each
 * with a small ring that fills with the signal colour when it is current.
 *
 * Native radio inputs carry the whole interaction: one tab stop, arrow keys to
 * move, the checked state announced, no popover to open or dismiss. The inputs
 * stay in the accessibility tree and are only hidden visually; the face next to
 * each one (ring and name) shows its state and its keyboard focus.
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
            <span className="theme-switcher-ring" aria-hidden="true" />
            {/* data-label lets the stylesheet reserve the width of the
                current (heavier) weight, so the positions never shift. */}
            <span className="theme-switcher-label" data-label={option.label}>
              {option.label}
            </span>
          </span>
        </label>
      ))}
    </div>
  );
}
