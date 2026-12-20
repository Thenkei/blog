import { afterEach, describe, expect, it, vi } from "vitest";
import { enhanceTables } from "../../src/features/reading/enhanceTables";

// jsdom lays nothing out: give the element that scrolls the geometry a real
// browser would report.
function layOut(element: HTMLElement, scrollWidth: number, clientWidth: number) {
  Object.defineProperty(element, "scrollWidth", { configurable: true, value: scrollWidth });
  Object.defineProperty(element, "clientWidth", { configurable: true, value: clientWidth });
}

function scrollTo(element: HTMLElement, left: number) {
  element.scrollLeft = left;
  element.dispatchEvent(new Event("scroll"));
}

/** The markup `mdxComponents` renders for a table, inside an article. */
function buildTable(): { article: HTMLElement; wrap: HTMLElement; table: HTMLTableElement } {
  const article = document.createElement("article");
  const wrap = document.createElement("div");
  wrap.className = "article-table-wrap";
  wrap.setAttribute("role", "group");
  wrap.setAttribute("aria-label", "Table, scrolls sideways");
  wrap.tabIndex = 0;
  const table = document.createElement("table");
  table.innerHTML =
    "<thead><tr><th>Fixture</th><th>Pages</th><th>WeasyPrint 69</th></tr></thead>" +
    "<tbody><tr><td>Bulletin</td><td>1</td><td>20.5 ms</td></tr></tbody>";
  wrap.append(table);
  article.append(wrap);
  document.body.append(article);
  return { article, wrap, table };
}

describe("tables that scroll sideways", () => {
  afterEach(() => {
    document.body.replaceChildren();
    vi.unstubAllGlobals();
  });

  it("marks the edges that have columns past them, as the table scrolls", () => {
    const { article, wrap } = buildTable();
    layOut(wrap, 700, 320);

    const stop = enhanceTables(article);

    // At rest the table goes on past the right edge only.
    expect(wrap).toHaveAttribute("data-more", "end");
    scrollTo(wrap, 190);
    expect(wrap).toHaveAttribute("data-more", "both");
    // 700 - 320: the last column is in view.
    scrollTo(wrap, 380);
    expect(wrap).toHaveAttribute("data-more", "start");
    scrollTo(wrap, 0);
    expect(wrap).toHaveAttribute("data-more", "end");

    // Stopped: no mark is left, and a late scroll adds none. The group the
    // wrapper is for keyboard users is untouched.
    stop();
    expect(wrap).not.toHaveAttribute("data-more");
    scrollTo(wrap, 190);
    expect(wrap).not.toHaveAttribute("data-more");
    expect(wrap).toHaveAttribute("role", "group");
    expect(wrap).toHaveAttribute("tabindex", "0");
  });

  it("marks no edge on a table that fits", () => {
    const { article, wrap } = buildTable();
    layOut(wrap, 320, 320);

    enhanceTables(article);

    expect(wrap).not.toHaveAttribute("data-more");
    scrollTo(wrap, 0);
    expect(wrap).not.toHaveAttribute("data-more");
  });

  it("marks the element that scrolls when the post wraps the table itself", () => {
    const article = document.createElement("article");
    const scroll = document.createElement("div");
    scroll.className = "article-table-scroll";
    const { wrap, table } = buildTable();
    wrap.remove();
    scroll.append(wrap);
    article.append(scroll);
    document.body.append(article);
    layOut(scroll, 900, 320);
    layOut(wrap, 900, 320);

    enhanceTables(article);

    expect(scroll).toHaveAttribute("data-more", "end");
    expect(wrap).not.toHaveAttribute("data-more");
    expect(table).not.toHaveAttribute("data-more");
  });

  it("marks a table whose first column is held like any other, and writes nothing else", () => {
    const { article, wrap, table } = buildTable();
    layOut(wrap, 700, 320);
    const first = table.rows[0]?.cells[0];
    expect(first).toBeDefined();
    first!.style.position = "sticky";

    const stop = enhanceTables(article);

    // The stylesheet fades the start from the held column itself: the
    // scroller only needs to know which edges have columns past them.
    expect(wrap).toHaveAttribute("data-more", "end");
    scrollTo(wrap, 190);
    expect(wrap).toHaveAttribute("data-more", "both");
    expect(wrap).not.toHaveAttribute("style");
    stop();
    expect(wrap).not.toHaveAttribute("data-more");
    expect(wrap).not.toHaveAttribute("style");
  });

  it("looks again when the table or its column changes size, until it is stopped", () => {
    const callbacks: Array<() => void> = [];
    const observed: Element[] = [];
    const disconnect = vi.fn();
    vi.stubGlobal(
      "ResizeObserver",
      class {
        constructor(callback: () => void) {
          callbacks.push(callback);
        }
        observe(element: Element) {
          observed.push(element);
        }
        unobserve() {}
        disconnect = disconnect;
      },
    );
    const { article, wrap, table } = buildTable();
    layOut(wrap, 320, 320);

    const stop = enhanceTables(article);
    expect(wrap).not.toHaveAttribute("data-more");
    expect(observed).toEqual([wrap, table]);

    // The window narrows: the table no longer fits its column.
    layOut(wrap, 700, 320);
    callbacks.forEach((callback) => callback());
    expect(wrap).toHaveAttribute("data-more", "end");

    // It widens again: the whole table is in view.
    layOut(wrap, 700, 700);
    callbacks.forEach((callback) => callback());
    expect(wrap).not.toHaveAttribute("data-more");

    stop();
    expect(disconnect).toHaveBeenCalled();
    layOut(wrap, 700, 320);
    callbacks.forEach((callback) => callback());
    expect(wrap).not.toHaveAttribute("data-more");
  });

  it("does nothing in an article without tables", () => {
    const article = document.createElement("article");
    article.innerHTML = "<p>No table here.</p>";
    document.body.append(article);

    const stop = enhanceTables(article);

    expect(article.querySelector("[data-more]")).toBeNull();
    expect(stop).not.toThrow();
  });
});
