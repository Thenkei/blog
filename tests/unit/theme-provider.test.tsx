import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ThemeProvider, useTheme } from "../../src/app/providers/ThemeProvider";

type SchemeListener = (event: MediaQueryListEvent) => void;

// Returns a function that changes the system setting afterwards, the way a
// device does when it switches to dark in the evening.
function setMatchMediaPrefersDark(prefersDark: boolean) {
  const listeners = new Set<SchemeListener>();
  let dark = prefersDark;

  Object.defineProperty(window, "matchMedia", {
    writable: true,
    value: vi.fn().mockImplementation((query: string) => {
      const isScheme = query.includes("prefers-color-scheme");
      return {
        get matches() {
          return isScheme ? dark : false;
        },
        media: query,
        onchange: null,
        addEventListener: (_: string, listener: SchemeListener) => {
          if (isScheme) listeners.add(listener);
        },
        removeEventListener: (_: string, listener: SchemeListener) => {
          listeners.delete(listener);
        },
        addListener: () => {},
        removeListener: () => {},
        dispatchEvent: () => false,
      };
    }),
  });

  return {
    change(nextDark: boolean) {
      dark = nextDark;
      act(() => {
        for (const listener of listeners) {
          listener({ matches: nextDark } as MediaQueryListEvent);
        }
      });
    },
    listenerCount: () => listeners.size,
  };
}

function ThemeProbe() {
  const { themeMode, appliedTheme, setThemeMode } = useTheme();

  return (
    <div>
      <span data-testid="theme-mode">{themeMode}</span>
      <span data-testid="applied-theme">{appliedTheme}</span>
      <button onClick={() => setThemeMode("mountain")} type="button">
        mountain
      </button>
    </div>
  );
}

describe("ThemeProvider", () => {
  beforeEach(() => {
    localStorage.clear();
    document.documentElement.removeAttribute("data-theme");
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("follows the system setting on a first visit without storing it", () => {
    setMatchMediaPrefersDark(true);

    render(
      <ThemeProvider>
        <ThemeProbe />
      </ThemeProvider>,
    );

    expect(screen.getByTestId("theme-mode")).toHaveTextContent("dark");
    expect(screen.getByTestId("applied-theme")).toHaveTextContent("dark");
    expect(document.documentElement).toHaveAttribute("data-theme", "dark");
    // Only a pick is remembered: the next visit asks the system again.
    expect(localStorage.getItem("themeMode")).toBeNull();
  });

  it("keeps following the system while the page is open", () => {
    const system = setMatchMediaPrefersDark(false);

    render(
      <ThemeProvider>
        <ThemeProbe />
      </ThemeProvider>,
    );
    expect(screen.getByTestId("theme-mode")).toHaveTextContent("light");

    system.change(true);

    expect(screen.getByTestId("theme-mode")).toHaveTextContent("dark");
    expect(document.documentElement).toHaveAttribute("data-theme", "dark");
    expect(localStorage.getItem("themeMode")).toBeNull();
  });

  it("stops following the system once the reader has picked a theme", () => {
    const system = setMatchMediaPrefersDark(false);

    render(
      <ThemeProvider>
        <ThemeProbe />
      </ThemeProvider>,
    );
    fireEvent.click(screen.getByRole("button", { name: "mountain" }));

    system.change(true);

    expect(screen.getByTestId("theme-mode")).toHaveTextContent("mountain");
    expect(system.listenerCount()).toBe(0);
  });

  it("does not let the system override a theme picked on an earlier visit", () => {
    localStorage.setItem("themeMode", "light");
    const system = setMatchMediaPrefersDark(true);

    render(
      <ThemeProvider>
        <ThemeProbe />
      </ThemeProvider>,
    );
    system.change(true);

    expect(screen.getByTestId("theme-mode")).toHaveTextContent("light");
    expect(localStorage.getItem("themeMode")).toBe("light");
  });

  it("reads the legacy system mode as no pick at all", () => {
    localStorage.setItem("themeMode", "system");
    setMatchMediaPrefersDark(false);

    render(
      <ThemeProvider>
        <ThemeProbe />
      </ThemeProvider>,
    );

    expect(screen.getByTestId("theme-mode")).toHaveTextContent("light");
    expect(localStorage.getItem("themeMode")).toBeNull();
    expect(document.documentElement).toHaveAttribute("data-theme", "light");
  });

  it("migrates legacy theme key into themeMode", () => {
    localStorage.setItem("theme", "rocket");
    setMatchMediaPrefersDark(false);

    render(
      <ThemeProvider>
        <ThemeProbe />
      </ThemeProvider>,
    );

    expect(screen.getByTestId("theme-mode")).toHaveTextContent("rocket");
    expect(localStorage.getItem("themeMode")).toBe("rocket");
    expect(localStorage.getItem("theme")).toBeNull();
  });

  it("persists explicit theme updates", () => {
    setMatchMediaPrefersDark(false);

    render(
      <ThemeProvider>
        <ThemeProbe />
      </ThemeProvider>,
    );

    fireEvent.click(screen.getByRole("button", { name: "mountain" }));

    expect(screen.getByTestId("theme-mode")).toHaveTextContent("mountain");
    expect(localStorage.getItem("themeMode")).toBe("mountain");
    expect(document.documentElement).toHaveAttribute("data-theme", "mountain");
  });

  it.each([
    ["reading", "getItem"],
    ["writing", "setItem"],
  ] as const)("still renders and switches theme when %s storage throws", (_, method) => {
    setMatchMediaPrefersDark(true);
    vi.spyOn(Storage.prototype, method).mockImplementation(() => {
      throw new DOMException("The operation is insecure.", "SecurityError");
    });

    render(
      <ThemeProvider>
        <ThemeProbe />
      </ThemeProvider>,
    );

    expect(screen.getByTestId("theme-mode")).toHaveTextContent("dark");

    fireEvent.click(screen.getByRole("button", { name: "mountain" }));

    expect(screen.getByTestId("theme-mode")).toHaveTextContent("mountain");
    expect(document.documentElement).toHaveAttribute("data-theme", "mountain");
  });
});
