import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { waitFor } from "@testing-library/react";
import { enhanceCodeBlocks } from "../../src/features/reading/enhanceCodeBlocks";

const postsDir = join(process.cwd(), "content", "posts");

// Diagrams are drawn by their own component, not highlighted as code.
const NOT_CODE = new Set(["mermaid"]);

function fencedLanguages(): string[] {
  const languages = new Set<string>();

  for (const slug of readdirSync(postsDir)) {
    for (const locale of ["en", "fr"]) {
      const source = readFileSync(join(postsDir, slug, `${locale}.mdx`), "utf8");
      for (const match of source.matchAll(/^\s*```([A-Za-z0-9_+-]+)/gm)) {
        const language = (match[1] ?? "").toLowerCase();
        if (!NOT_CODE.has(language)) {
          languages.add(language);
        }
      }
    }
  }

  return [...languages].sort();
}

function renderBlock(language: string, source: string): HTMLElement {
  const article = document.createElement("article");
  const pre = document.createElement("pre");
  const code = document.createElement("code");
  code.className = `language-${language}`;
  code.textContent = source;
  pre.append(code);
  article.append(pre);
  document.body.append(article);
  enhanceCodeBlocks(article);
  return code;
}

describe("code highlighting", () => {
  afterEach(() => {
    document.body.replaceChildren();
  });

  it.each(fencedLanguages())("knows the %s language used in an article", async (language) => {
    const code = renderBlock(language, "value = 1");

    await waitFor(() => {
      expect(code).toHaveAttribute("data-highlighted", "yes");
    });
  });

  it.each([
    ["python", "def export(rows):\n    return [row for row in rows if row is not None]", ".hljs-keyword"],
    ["tsx", "const view = <Panel title=\"Logs\">{rows.length}</Panel>;", ".hljs-tag"],
    ["http", "POST /api/exports HTTP/1.1\nHost: example.test\nContent-Type: application/json", ".hljs-attribute"],
    ["css", ".hero { filter: blur(4px); }", ".hljs-attribute"],
    ["hcl", "resource \"snowflake_role\" \"analyst\" {\n  name = \"ANALYST\" # read only\n}", ".hljs-keyword"],
    ["terraform", "variable \"env\" {\n  default = \"prod\"\n}", ".hljs-string"],
  ])("marks up a %s block", async (language, source, selector) => {
    const code = renderBlock(language, source);

    await waitFor(() => {
      expect(code.querySelector(selector)).not.toBeNull();
    });
    expect(code.textContent).toBe(source);
  });

  it("leaves a block in an unknown language readable and untouched", async () => {
    const known = renderBlock("python", "x = 1");
    const unknown = renderBlock("brainfuck", "+++.");

    await waitFor(() => {
      expect(known).toHaveAttribute("data-highlighted", "yes");
    });
    expect(unknown).not.toHaveAttribute("data-highlighted");
    expect(unknown.textContent).toBe("+++.");
  });
});

describe("code blocks that scroll sideways", () => {
  afterEach(() => {
    document.body.replaceChildren();
  });

  // jsdom lays nothing out: give an element the geometry and the overflow
  // style a real browser would report.
  function layOut(
    element: HTMLElement,
    { scrollWidth, clientWidth, overflowX = "auto" }: {
      scrollWidth: number;
      clientWidth: number;
      overflowX?: string;
    },
  ) {
    Object.defineProperty(element, "scrollWidth", { configurable: true, value: scrollWidth });
    Object.defineProperty(element, "clientWidth", { configurable: true, value: clientWidth });
    element.style.overflowX = overflowX;
  }

  function buildBlock(): { article: HTMLElement; pre: HTMLElement; code: HTMLElement } {
    const article = document.createElement("article");
    const pre = document.createElement("pre");
    const code = document.createElement("code");
    code.textContent = "const answer = 42;";
    pre.append(code);
    article.append(pre);
    document.body.append(article);
    return { article, pre, code };
  }

  it("turns an overflowing block into a named, focusable group and undoes it", () => {
    const { article, pre, code } = buildBlock();
    layOut(pre, { scrollWidth: 900, clientWidth: 320 });

    const stop = enhanceCodeBlocks(article, {
      scrollRegionLabel: "Code, scrolls sideways",
    });

    expect(pre).toHaveAttribute("tabindex", "0");
    // A group, not a region: several blocks must not become landmarks.
    expect(pre).toHaveAttribute("role", "group");
    expect(pre).toHaveAttribute("aria-label", "Code, scrolls sideways");
    expect(code).not.toHaveAttribute("tabindex");

    stop();
    expect(pre).not.toHaveAttribute("tabindex");
    expect(pre).not.toHaveAttribute("role");
    expect(pre).not.toHaveAttribute("aria-label");
  });

  it("marks the element that really scrolls when the stylesheet scrolls the code", () => {
    const { article, pre, code } = buildBlock();
    layOut(pre, { scrollWidth: 320, clientWidth: 320, overflowX: "visible" });
    layOut(code, { scrollWidth: 900, clientWidth: 320 });

    enhanceCodeBlocks(article, { scrollRegionLabel: "Code, scrolls sideways" });

    expect(code).toHaveAttribute("tabindex", "0");
    expect(code).toHaveAttribute("role", "group");
    expect(code).toHaveAttribute("aria-label", "Code, scrolls sideways");
    expect(pre).not.toHaveAttribute("tabindex");
  });

  it("adds no tab stop to a block that fits or that clips instead of scrolling", () => {
    const fits = buildBlock();
    layOut(fits.pre, { scrollWidth: 320, clientWidth: 320 });
    const clipped = buildBlock();
    layOut(clipped.pre, { scrollWidth: 900, clientWidth: 320, overflowX: "hidden" });

    enhanceCodeBlocks(fits.article, { scrollRegionLabel: "Code, scrolls sideways" });
    enhanceCodeBlocks(clipped.article, { scrollRegionLabel: "Code, scrolls sideways" });

    for (const element of [fits.pre, fits.code, clipped.pre, clipped.code]) {
      expect(element).not.toHaveAttribute("tabindex");
      expect(element).not.toHaveAttribute("role");
    }
  });

  it("follows a block that starts or stops overflowing, until it is stopped", () => {
    const callbacks: ResizeObserverCallback[] = [];
    const disconnect = vi.fn();
    class FakeResizeObserver {
      constructor(callback: ResizeObserverCallback) {
        callbacks.push(callback);
      }
      observe = vi.fn();
      unobserve = vi.fn();
      disconnect = disconnect;
    }
    vi.stubGlobal("ResizeObserver", FakeResizeObserver);

    try {
      const { article, pre } = buildBlock();
      layOut(pre, { scrollWidth: 320, clientWidth: 320 });
      const stop = enhanceCodeBlocks(article, {
        scrollRegionLabel: "Code, scrolls sideways",
      });
      const observer = {} as ResizeObserver;
      const resize = () => {
        for (const callback of [...callbacks]) {
          callback([], observer);
        }
      };
      expect(callbacks).toHaveLength(1);
      expect(pre).not.toHaveAttribute("tabindex");

      // The column narrows: the block starts to scroll.
      layOut(pre, { scrollWidth: 900, clientWidth: 320 });
      resize();
      expect(pre).toHaveAttribute("tabindex", "0");
      expect(pre).toHaveAttribute("role", "group");

      // It widens again: the tab stop goes away.
      layOut(pre, { scrollWidth: 320, clientWidth: 320 });
      resize();
      expect(pre).not.toHaveAttribute("tabindex");
      expect(pre).not.toHaveAttribute("role");

      // Once stopped, nothing is observed and a late notification changes
      // nothing.
      layOut(pre, { scrollWidth: 900, clientWidth: 320 });
      stop();
      expect(disconnect).toHaveBeenCalledTimes(1);
      resize();
      expect(pre).not.toHaveAttribute("tabindex");
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("looks again once highlighting has changed which element scrolls", async () => {
    // The highlight.js stylesheet scrolls `pre code.hljs`: the class that
    // highlighting adds moves the scroll from the pre to the code. jsdom has
    // no ResizeObserver, so only the check that follows highlighting can see
    // the move.
    const { article, pre, code } = buildBlock();
    code.className = "language-javascript";
    const highlighted = () => code.classList.contains("hljs");
    for (const element of [pre, code]) {
      element.style.overflowX = "auto";
      Object.defineProperty(element, "clientWidth", { configurable: true, value: 320 });
    }
    Object.defineProperty(pre, "scrollWidth", {
      configurable: true,
      get: () => (highlighted() ? 320 : 900),
    });
    Object.defineProperty(code, "scrollWidth", {
      configurable: true,
      get: () => (highlighted() ? 900 : 320),
    });

    enhanceCodeBlocks(article, { scrollRegionLabel: "Code, scrolls sideways" });
    expect(pre).toHaveAttribute("tabindex", "0");

    await waitFor(() => expect(code).toHaveAttribute("tabindex", "0"));
    expect(code).toHaveClass("hljs");
    expect(code).toHaveAttribute("role", "group");
    expect(pre).not.toHaveAttribute("tabindex");
    expect(pre).not.toHaveAttribute("role");
  });

  it("stays focusable without a label, but claims no region role", () => {
    const { article, pre } = buildBlock();
    layOut(pre, { scrollWidth: 900, clientWidth: 320, overflowX: "scroll" });

    enhanceCodeBlocks(article);

    expect(pre).toHaveAttribute("tabindex", "0");
    expect(pre).not.toHaveAttribute("role");
    expect(pre).not.toHaveAttribute("aria-label");
  });

  it("marks the edges that have code past them, as the block scrolls", () => {
    const { article, code } = buildBlock();
    layOut(code, { scrollWidth: 900, clientWidth: 320 });

    const stop = enhanceCodeBlocks(article, {
      scrollRegionLabel: "Code, scrolls sideways",
    });
    const scrollTo = (left: number) => {
      code.scrollLeft = left;
      code.dispatchEvent(new Event("scroll"));
    };

    // At rest the line goes on past the right edge only.
    expect(code).toHaveAttribute("data-more", "end");
    scrollTo(200);
    expect(code).toHaveAttribute("data-more", "both");
    // 900 - 320: the end of the longest line is in view.
    scrollTo(580);
    expect(code).toHaveAttribute("data-more", "start");
    scrollTo(0);
    expect(code).toHaveAttribute("data-more", "end");

    // Stopped: no mark is left, and a late scroll adds none.
    stop();
    expect(code).not.toHaveAttribute("data-more");
    scrollTo(200);
    expect(code).not.toHaveAttribute("data-more");
  });

  it("marks no edge on a block that fits", () => {
    const { article, pre, code } = buildBlock();
    layOut(pre, { scrollWidth: 320, clientWidth: 320 });
    layOut(code, { scrollWidth: 320, clientWidth: 320 });

    enhanceCodeBlocks(article, { scrollRegionLabel: "Code, scrolls sideways" });

    expect(code).not.toHaveAttribute("data-more");
    expect(pre).not.toHaveAttribute("data-more");
  });
});

describe("listings wider than their column", () => {
  // jsdom lays nothing out: the longest line is the width of a range over
  // the code, the column the width of the block's parent, capped by the
  // measure the stylesheet gives the block.
  let lineWidth = 0;

  beforeEach(() => {
    Object.defineProperty(Range.prototype, "getBoundingClientRect", {
      configurable: true,
      value: () => ({ width: lineWidth }),
    });
  });

  afterEach(() => {
    Reflect.deleteProperty(Range.prototype, "getBoundingClientRect");
    document.body.replaceChildren();
  });

  function buildListing({ column, measure }: { column: number; measure?: string }) {
    const article = document.createElement("div");
    article.className = "post-document";
    Object.defineProperty(article, "clientWidth", { configurable: true, value: column });
    const pre = document.createElement("pre");
    if (measure) {
      pre.style.setProperty("--measure", measure);
    }
    const code = document.createElement("code");
    code.textContent = "await Promise.all([pipeline(Readable.from(csvLines), body), upload.done()]);";
    pre.append(code);
    article.append(pre);
    document.body.append(article);
    return { article, pre, code };
  }

  it("gives the wide class to a listing whose longest line is wider than the measure", () => {
    lineWidth = 684;
    const { article, pre } = buildListing({ column: 640, measure: "640px" });

    const stop = enhanceCodeBlocks(article, { wideClass: "article-wide" });
    expect(pre).toHaveClass("article-wide");

    // Taken back when the work is stopped (the article changes).
    stop();
    expect(pre).not.toHaveClass("article-wide");
  });

  it("leaves a listing that fits the measure on it", () => {
    lineWidth = 612;
    const { article, pre } = buildListing({ column: 640, measure: "640px" });

    enhanceCodeBlocks(article, { wideClass: "article-wide" });

    expect(pre).not.toHaveClass("article-wide");
  });

  it("measures the column, not the widened block, so the class holds", () => {
    const callbacks: ResizeObserverCallback[] = [];
    class FakeResizeObserver {
      constructor(callback: ResizeObserverCallback) {
        callbacks.push(callback);
      }
      observe = vi.fn();
      unobserve = vi.fn();
      disconnect = vi.fn();
    }
    vi.stubGlobal("ResizeObserver", FakeResizeObserver);

    try {
      // A column wider than the measure (the rail folded, 1041 to 1279px):
      // the block sits on the measure, and the line is wider than that.
      lineWidth = 675;
      const { article, pre } = buildListing({ column: 683, measure: "640px" });
      enhanceCodeBlocks(article, { wideClass: "article-wide" });
      expect(pre).toHaveClass("article-wide");

      const resize = () => {
        for (const callback of [...callbacks]) {
          callback([], {} as ResizeObserver);
        }
      };
      // The block grew: it is resized, the decision stays.
      resize();
      expect(pre).toHaveClass("article-wide");

      // The window widens and the line now fits the measure: back on it.
      lineWidth = 600;
      resize();
      expect(pre).not.toHaveClass("article-wide");
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("widens nothing without the option, or where nothing is laid out", () => {
    lineWidth = 684;
    const plain = buildListing({ column: 640, measure: "640px" });
    enhanceCodeBlocks(plain.article);
    expect(plain.pre.className).toBe("");

    lineWidth = 0;
    const unlaid = buildListing({ column: 640, measure: "640px" });
    enhanceCodeBlocks(unlaid.article, { wideClass: "article-wide" });
    expect(unlaid.pre).not.toHaveClass("article-wide");
  });
});
