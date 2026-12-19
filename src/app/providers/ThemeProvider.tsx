import {
  createContext,
  useCallback,
  useContext,
  useEffect,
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
  light: "#f6f9ff",
  dark: "#0b1221",
  mountain: "#0b1c1a",
  rocket: "#040710",
};

const SYSTEM_DARK_QUERY = "(prefers-color-scheme: dark)";

function getSystemTheme(): "dark" | "light" {
  if (
    typeof window !== "undefined" &&
    window.matchMedia &&
    window.matchMedia(SYSTEM_DARK_QUERY).matches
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

type ThemeState = {
  mode: ThemeMode;
  /** Picked by the reader. Otherwise the theme follows the system setting. */
  chosen: boolean;
};

// Only a theme the reader picked is stored. Until then the system setting
// decides, on every visit and while the page is open, so a reader whose
// device turns dark in the evening is not held to what it was on day one.
function getInitialTheme(): ThemeState {
  if (typeof window === "undefined") {
    return { mode: "light", chosen: false };
  }

  const savedMode = readStored("themeMode");
  if (isThemeMode(savedMode)) {
    return { mode: savedMode, chosen: true };
  }

  // Older versions stored "system" for what is now the absence of a choice.
  if (savedMode === "system") {
    removeStored("themeMode");
    return { mode: getSystemTheme(), chosen: false };
  }

  const oldTheme = readStored("theme");
  if (isThemeMode(oldTheme)) {
    writeStored("themeMode", oldTheme);
    removeStored("theme");
    return { mode: oldTheme, chosen: true };
  }

  return { mode: getSystemTheme(), chosen: false };
}

export function ThemeProvider({ children }: PropsWithChildren) {
  const [{ mode: themeMode, chosen }, setTheme] = useState<ThemeState>(getInitialTheme);

  const setThemeMode = useCallback((mode: ThemeMode) => {
    setTheme({ mode, chosen: true });
    writeStored("themeMode", mode);
  }, []);

  useEffect(() => {
    if (chosen || typeof window.matchMedia !== "function") {
      return;
    }

    const systemDark = window.matchMedia(SYSTEM_DARK_QUERY);
    const followSystem = (event: MediaQueryListEvent) => {
      setTheme((current) =>
        current.chosen ? current : { mode: event.matches ? "dark" : "light", chosen: false },
      );
    };

    systemDark.addEventListener("change", followSystem);
    return () => {
      systemDark.removeEventListener("change", followSystem);
    };
  }, [chosen]);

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
