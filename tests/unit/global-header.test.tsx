import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import "../../src/i18n/config";
import { ThemeProvider } from "../../src/app/providers/ThemeProvider";
import {
  GlobalHeader,
  NARROWEST_HEADER_QUERY,
  PHONE_HEADER_QUERY,
} from "../../src/shared/components/GlobalHeader";

/** A window whose width matches the given header queries. */
function stubWidth(matching: readonly string[]) {
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: matching.includes(query),
    media: query,
    onchange: null,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
    dispatchEvent: () => false,
  }));
}

/** The header's controls in source order: the order of Tab and of a screen reader. */
function sourceOrder() {
  render(
    <ThemeProvider>
      <MemoryRouter initialEntries={["/en/about"]}>
        <Routes>
          <Route path=":locale/*" element={<GlobalHeader />} />
        </Routes>
      </MemoryRouter>
    </ThemeProvider>,
  );
  const controls = [
    ["name", screen.getByRole("link", { name: /Morgan/ })],
    ["sections", screen.getByRole("navigation", { name: "Primary navigation" })],
    ["theme", screen.getByRole("radiogroup", { name: "Appearance" })],
    ["language", screen.getByRole("group", { name: "Language" })],
  ] as const;
  return [...controls]
    .sort(([, a], [, b]) =>
      a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1,
    )
    .map(([name]) => name);
}

describe("GlobalHeader", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("keeps the controls in the order of its one row above 760px", () => {
    stubWidth([]);
    expect(sourceOrder()).toEqual(["name", "sections", "theme", "language"]);
  });

  it("puts the language after the name on phones, where it shares the first row", () => {
    stubWidth([PHONE_HEADER_QUERY]);
    expect(sourceOrder()).toEqual(["name", "language", "sections", "theme"]);
  });

  it("puts the language after the sections under 360px, where it shares their row", () => {
    stubWidth([PHONE_HEADER_QUERY, NARROWEST_HEADER_QUERY]);
    expect(sourceOrder()).toEqual(["name", "sections", "language", "theme"]);
  });
});
