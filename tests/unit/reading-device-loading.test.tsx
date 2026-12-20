import { render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useRef } from "react";
import "../../src/i18n/config";
import { ThemeProvider, type ThemeMode } from "../../src/app/providers/ThemeProvider";
import { ReadingRoute } from "../../src/features/reading/ReadingProgressBar";
import { useReadingProgress } from "../../src/features/reading/useReadingProgress";

// Which device modules the page has fetched: each counts its first import.
const fetched = vi.hoisted(() => ({ trail: 0, space: 0 }));

vi.mock("../../src/features/reading/TrailReadingDevice", async (importOriginal) => {
  fetched.trail += 1;
  return importOriginal();
});

vi.mock("../../src/features/reading/SpaceReadingDevice", async (importOriginal) => {
  fetched.space += 1;
  return importOriginal();
});

/** jsdom has no layout: the text gets a box, 2400px tall at 500px. */
function measuredText(element: HTMLElement | null) {
  if (!element) return;
  element.getBoundingClientRect = () =>
    ({ top: 500, bottom: 2900, height: 2400, left: 0, right: 648, width: 648 }) as DOMRect;
}

function Article() {
  const articleRef = useRef<HTMLElement | null>(null);
  const source = useReadingProgress(articleRef, "post:test");
  return (
    <article ref={articleRef} className="post-article">
      <div className="post-route">
        <ReadingRoute source={source} />
      </div>
      <div className="post-document" ref={measuredText}>
        <h2>Section 1</h2>
      </div>
    </article>
  );
}

function renderArticle(theme: ThemeMode) {
  localStorage.setItem("themeMode", theme);
  return render(
    <ThemeProvider>
      <Article />
    </ThemeProvider>,
  );
}

/** A window that matches the given queries, and no other. */
function stubMedia(matching: (query: string) => boolean) {
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: matching(query),
    media: query,
    onchange: null,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
    dispatchEvent: () => false,
  }));
}

describe("reading device modules", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    localStorage.clear();
  });

  // In order: the module cache is the page's, shared by the cases below.
  it("are not fetched by a Light or Dark reader, nor by a Trail reader on a phone", () => {
    stubMedia(() => false);
    renderArticle("light").unmount();
    renderArticle("dark").unmount();
    stubMedia((query) => query.includes("max-width: 900px"));
    const { container } = renderArticle("mountain");

    expect(screen.getByRole("progressbar", { name: "Reading" })).toBeInTheDocument();
    expect(container.querySelector(".reading-device")).toBeNull();
    expect(fetched).toEqual({ trail: 0, space: 0 });
  });

  it("fetch only the theme's own device on a wide screen, and draw it once it is there", async () => {
    stubMedia(() => false);
    const { container } = renderArticle("mountain");

    await waitFor(() => {
      expect(container.querySelector(".reading-device-trail")).toBeTruthy();
    });
    expect(fetched).toEqual({ trail: 1, space: 0 });
  });
});
