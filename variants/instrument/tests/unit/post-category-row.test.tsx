import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { HelmetProvider } from "react-helmet-async";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import "../../src/i18n/config";
import { ThemeProvider } from "../../src/app/providers/ThemeProvider";
import { PostListPage } from "../../src/features/posts/PostListPage";

// A phone's row of categories, laid out by hand (jsdom has no layout): the
// row runs from the screen's edge (0) to the Filters button (302) and
// scrolls sideways; its first category stands on the column's edge (16).
// Each category is 100px wide and 18px from the next, in the page's order:
// All posts, Engineering, Data, AI, Trail running, Career.
const ROW_END = 302;
const COLUMN_EDGE = 16;
const STEP = 118;
const WIDTH = 100;

let rowScroll = 0;
let rowOverflows = true;
let reducedMotion = false;
const rowScrollTo = vi.fn(function (this: Element, options: ScrollToOptions) {
  rowScroll = options.left ?? rowScroll;
});
// The page's own scrolling: neither may move.
const pageScrollTo = vi.fn();
const scrollIntoView = vi.fn();

const isRow = (element: Element) =>
  element.classList.contains("post-categories");

function rect(left: number, width: number): DOMRect {
  return {
    x: left,
    y: 0,
    left,
    top: 0,
    right: left + width,
    bottom: 48,
    width,
    height: 48,
    toJSON: () => ({}),
  };
}

function renderPostList(path: string) {
  return render(
    <HelmetProvider>
      <ThemeProvider>
        <MemoryRouter initialEntries={[path]}>
          <PostListPage locale="en" />
        </MemoryRouter>
      </ThemeProvider>
    </HelmetProvider>,
  );
}

const row = () => document.querySelector(".post-categories");

beforeEach(() => {
  localStorage.clear();
  document.documentElement.removeAttribute("data-theme");
  rowScroll = 0;
  rowOverflows = true;
  reducedMotion = false;
  rowScrollTo.mockClear();
  pageScrollTo.mockClear();
  scrollIntoView.mockClear();
  window.scrollTo = pageScrollTo;
  HTMLElement.prototype.scrollIntoView = scrollIntoView;

  vi.spyOn(Element.prototype, "scrollWidth", "get").mockImplementation(
    function (this: Element) {
      if (!isRow(this)) return 0;
      return rowOverflows
        ? COLUMN_EDGE + this.children.length * STEP - 18 + 16
        : ROW_END;
    },
  );
  vi.spyOn(Element.prototype, "clientWidth", "get").mockImplementation(
    function (this: Element) {
      return isRow(this) ? ROW_END : 0;
    },
  );
  vi.spyOn(Element.prototype, "scrollLeft", "get").mockImplementation(
    function (this: Element) {
      return isRow(this) ? rowScroll : 0;
    },
  );
  vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(
    function (this: Element) {
      if (isRow(this)) return rect(0, ROW_END);
      const parent = this.parentElement;
      if (parent && isRow(parent)) {
        const index = [...parent.children].indexOf(this);
        return rect(COLUMN_EDGE + index * STEP - rowScroll, WIDTH);
      }
      return rect(0, 0);
    },
  );
  Object.defineProperty(Element.prototype, "scrollTo", {
    configurable: true,
    writable: true,
    value: rowScrollTo,
  });
  const matchMedia = window.matchMedia.bind(window);
  vi.spyOn(window, "matchMedia").mockImplementation((query: string) => ({
    ...matchMedia(query),
    matches: query.includes("prefers-reduced-motion")
      ? reducedMotion
      : matchMedia(query).matches,
  }));
});

afterEach(() => {
  vi.restoreAllMocks();
  Reflect.deleteProperty(Element.prototype, "scrollTo");
});

describe("the phone's row of categories", () => {
  it("brings a category set by the address into view at once, flush with the column, without moving the page", async () => {
    renderPostList("/en?category=running");
    await screen.findByRole("button", { name: "Trail running", pressed: true });

    // Trail running stands at 16 + 4 x 118 = 488, past the row's end.
    expect(rowScrollTo).toHaveBeenCalledTimes(1);
    expect(rowScrollTo).toHaveBeenCalledWith({ left: 472, behavior: "auto" });
    expect(rowScrollTo.mock.contexts[0]).toBe(row());
    expect(pageScrollTo).not.toHaveBeenCalled();
    expect(scrollIntoView).not.toHaveBeenCalled();
  });

  it("scrolls smoothly to a tapped category cut by the row's end, and leaves one in full view where it is", async () => {
    renderPostList("/en");
    await screen.findByRole("button", { name: "All posts", pressed: true });
    expect(rowScrollTo).not.toHaveBeenCalled();

    const user = userEvent.setup();
    // Data runs from 252 to 352: cut by the Filters button at 302.
    await user.click(screen.getByRole("button", { name: "Data" }));
    await screen.findByRole("button", { name: "Data", pressed: true });
    expect(rowScrollTo).toHaveBeenCalledTimes(1);
    expect(rowScrollTo).toHaveBeenCalledWith({ left: 236, behavior: "smooth" });
    expect(rowScrollTo.mock.contexts[0]).toBe(row());

    // AI now runs from 134 to 234, in full view.
    await user.click(screen.getByRole("button", { name: "AI" }));
    await screen.findByRole("button", { name: "AI", pressed: true });
    expect(rowScrollTo).toHaveBeenCalledTimes(1);
    expect(pageScrollTo).not.toHaveBeenCalled();
    expect(scrollIntoView).not.toHaveBeenCalled();
  });

  it("does not animate the row when the reader asks for reduced motion", async () => {
    reducedMotion = true;
    renderPostList("/en");
    await screen.findByRole("button", { name: "All posts", pressed: true });

    const user = userEvent.setup();
    await user.click(screen.getByRole("button", { name: "Data" }));
    await screen.findByRole("button", { name: "Data", pressed: true });
    expect(rowScrollTo).toHaveBeenCalledTimes(1);
    expect(rowScrollTo).toHaveBeenCalledWith({ left: 236, behavior: "auto" });
  });

  it("leaves a row that does not scroll alone (wider windows)", async () => {
    rowOverflows = false;
    renderPostList("/en?category=running");
    await screen.findByRole("button", { name: "Trail running", pressed: true });

    expect(rowScrollTo).not.toHaveBeenCalled();
  });
});
