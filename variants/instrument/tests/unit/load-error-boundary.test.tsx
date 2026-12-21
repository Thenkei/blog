import { render, screen, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import i18n from "../../src/i18n/config";
import { LoadErrorBoundary, PageLoadError } from "../../src/app/LoadErrorBoundary";

function Broken(): never {
  throw new TypeError("Failed to fetch dynamically imported module");
}

describe("LoadErrorBoundary", () => {
  beforeEach(() => {
    // React and the boundary both report the caught error.
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("shows the fallback instead of unmounting the page when content fails to load", () => {
    render(
      <div>
        <p>header</p>
        <LoadErrorBoundary resetKey="/en/posts/a" fallback={<p>could not load</p>}>
          <Broken />
        </LoadErrorBoundary>
      </div>,
    );

    expect(screen.getByText("header")).toBeInTheDocument();
    expect(screen.getByText("could not load")).toBeInTheDocument();
  });

  it("gives the next page a fresh attempt", () => {
    const { rerender } = render(
      <LoadErrorBoundary resetKey="/en/posts/a" fallback={<p>could not load</p>}>
        <Broken />
      </LoadErrorBoundary>,
    );
    expect(screen.getByText("could not load")).toBeInTheDocument();

    rerender(
      <LoadErrorBoundary resetKey="/en/posts/b" fallback={<p>could not load</p>}>
        <p>next page</p>
      </LoadErrorBoundary>,
    );

    expect(screen.getByText("next page")).toBeInTheDocument();
    expect(screen.queryByText("could not load")).not.toBeInTheDocument();
  });

  it("stands in for a page that did not load with an alert, a reload and the way home", async () => {
    await i18n.changeLanguage("en");
    render(
      <MemoryRouter initialEntries={["/en/about"]}>
        <Routes>
          <Route
            path="/:locale/*"
            element={
              <LoadErrorBoundary resetKey="/en/about" fallback={<PageLoadError />}>
                <Broken />
              </LoadErrorBoundary>
            }
          />
        </Routes>
      </MemoryRouter>,
    );

    // The page is replaced, not emptied: the skip link still has a target.
    expect(screen.getByRole("main")).toHaveAttribute("id", "main-content");
    const alert = screen.getByRole("alert");
    expect(
      within(alert).getByRole("heading", { level: 1, name: "This page did not load" }),
    ).toBeInTheDocument();
    expect(within(alert).getByRole("button", { name: "Reload the page" })).toBeInTheDocument();
    expect(within(alert).getByRole("link", { name: "See all posts" })).toHaveAttribute(
      "href",
      "/en",
    );
  });
});
