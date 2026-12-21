import {
  createContext,
  useCallback,
  useContext,
  useLayoutEffect,
  useMemo,
  useState,
  type PropsWithChildren,
} from "react";

export type ThemeMode = "light" | "dark" | "mountain" | "rocket";
export type AppliedTheme = ThemeMode;

type ThemeContextValue = {
  themeMode: ThemeMode;
  appliedTheme: AppliedTheme;
  setThemeMode: (mode: ThemeMode) => void;
};

const ThemeContext = createContext<ThemeContextValue | null>(null);

/** `--bg-color` of each theme. Keep in sync with tokens.css and index.html. */
const THEME_COLORS: Record<ThemeMode, string> = {
  light: "#f4f4f1",
  dark: "#0e1826",
  mountain: "#0d2126",
  rocket: "#0a0b1d",
};

function getSystemTheme(): "dark" | "light" {
  if (
    typeof window !== "undefined" &&
    window.matchMedia &&
    window.matchMedia("(prefers-color-scheme: dark)").matches
  ) {
    return "dark";
  }

  return "light";
}

const THEME_MODES: readonly ThemeMode[] = ["light", "dark", "mountain", "rocket"];

function isThemeMode(value: string | null): value is ThemeMode {
  return THEME_MODES.includes(value as ThemeMode);
}

// Storage throws when the browser blocks it (cookies disabled, some private
// modes, a full quota). The theme then lasts for the visit instead of taking
// the whole app down: nothing here is worth failing a render for.
function readStored(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeStored(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // The choice still applies to this page.
  }
}

function removeStored(key: string): void {
  try {
    window.localStorage.removeItem(key);
  } catch {
    // Nothing to clean up when storage is unavailable.
  }
}

function getInitialThemeMode(): ThemeMode {
  if (typeof window === "undefined") {
    return "light";
  }

  const savedMode = readStored("themeMode");
  if (isThemeMode(savedMode)) {
    return savedMode;
  }

  if (savedMode === "system") {
    const migratedMode = getSystemTheme();
    writeStored("themeMode", migratedMode);
    return migratedMode;
  }

  const oldTheme = readStored("theme");
  if (isThemeMode(oldTheme)) {
    writeStored("themeMode", oldTheme);
    removeStored("theme");
    return oldTheme;
  }

  const inferredMode = getSystemTheme();
  writeStored("themeMode", inferredMode);
  return inferredMode;
}

export function ThemeProvider({ children }: PropsWithChildren) {
  const [themeMode, setThemeModeState] = useState<ThemeMode>(getInitialThemeMode);

  const setThemeMode = useCallback((mode: ThemeMode) => {
    setThemeModeState(mode);
    writeStored("themeMode", mode);
  }, []);

  useLayoutEffect(() => {
    document.documentElement.setAttribute("data-theme", themeMode);
    // Browser chrome (mobile address bar, PWA title bar) follows the theme.
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute("content", THEME_COLORS[themeMode]);
  }, [themeMode]);

  const value = useMemo(
    () => ({
      themeMode,
      appliedTheme: themeMode,
      setThemeMode,
    }),
    [setThemeMode, themeMode],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeContextValue {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error("useTheme must be used inside ThemeProvider");
  }
  return context;
}
