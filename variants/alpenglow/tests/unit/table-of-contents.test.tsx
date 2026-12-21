import { act, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { useRef } from "react";
import "../../src/i18n/config";
import { TableOfContents } from "../../src/features/reading/TableOfContents";

// Where each heading's top sits in the window, set by each test. With no
// header the section line is 32px under the window's top, and a heading
// has reached it once its top is above 33px (the line's 1px tolerance).
let headingTops: number[] = [];

function rect(top: number, height: number): DOMRect {
  return {
    top,
    bottom: top + height,
    left: 0,
    right: 600,
    width: 600,
    height,
    x: 0,
    y: top,
    toJSON: () => ({}),
  };
}

/** An IntersectionObserver the test wakes by hand, as a scroll would. */
class FakeObserver {
  static instances: FakeObserver[] = [];
  readonly targets: Element[] = [];

  constructor(
    readonly callback: IntersectionObserverCallback,
    readonly options: IntersectionObserverInit = {},
  ) {
    FakeObserver.instances.push(this);
  }

  observe(target: Element) {
    this.targets.push(target);
  }

  unobserve() {}

  disconnect() {
    this.targets.length = 0;
  }

  takeRecords() {
    return [];
  }

  /** Wakes the observer with one entry per target. */
  wake(isIntersecting = true) {
    const entries = this.targets.map(
      (target) => ({ target, isIntersecting }) as IntersectionObserverEntry,
    );
    act(() => {
      this.callback(entries, this as unknown as IntersectionObserver);
    });
  }
}

function headingObserver() {
  const found = FakeObserver.instances.find((observer) =>
    observer.targets.some((target) => target.tagName === "H2"),
  );
  if (!found) throw new Error("no heading observer");
  return found;
}

function endObserver() {
  const found = FakeObserver.instances.find((observer) =>
    observer.targets.some((target) => target.tagName === "ARTICLE"),
  );
  if (!found) throw new Error("no end observer");
  return found;
}

function ContentsHarness() {
  const articleRef = useRef<HTMLElement | null>(null);

  return (
    <article
      ref={(element) => {
        articleRef.current = element;
        element?.querySelectorAll<HTMLElement>("h2").forEach((heading, index) => {
          Object.defineProperty(heading, "getBoundingClientRect", {
            configurable: true,
            value: () => rect(headingTops[index] ?? 0, 40),
          });
        });
      }}
    >
      <TableOfContents articleRef={articleRef} contentKey="post:test" />
      <div className="post-document">
        <h2>Why</h2>
        <h2>How</h2>
        <h2>Closing</h2>
      </div>
    </article>
  );
}

function currentLink() {
  return screen
    .getAllByRole("link")
    .find((link) => link.getAttribute("aria-current") === "location")
    ?.textContent ?? null;
}

describe("TableOfContents current section", () => {
  const originalObserver = window.IntersectionObserver;

  beforeEach(() => {
    FakeObserver.instances = [];
    window.IntersectionObserver = FakeObserver as unknown as typeof IntersectionObserver;
    headingTops = [400, 900, 1400];
  });

  afterEach(() => {
    window.IntersectionObserver = originalObserver;
  });

  it("watches the headings from the line's edge and the article from 80% of the window", () => {
    render(<ContentsHarness />);

    expect(headingObserver().options.rootMargin).toBe("-33px 0px 100000px 0px");
    expect(headingObserver().targets.map((target) => target.textContent)).toEqual([
      "Why",
      "How",
      "Closing",
    ]);
    expect(endObserver().options.rootMargin).toBe("-80% 0px 100000px 0px");
  });

  it("marks the last section whose heading is above the edge", () => {
    render(<ContentsHarness />);
    expect(currentLink()).toBeNull();

    // On the edge: not reached yet.
    headingTops = [33, 500, 1000];
    headingObserver().wake();
    expect(currentLink()).toBeNull();

    // Half a pixel past it: reached.
    headingTops = [32.5, 499.5, 999.5];
    headingObserver().wake();
    expect(currentLink()).toBe("Why");

    headingTops = [-600, 10, 510];
    headingObserver().wake();
    expect(currentLink()).toBe("How");
  });

  it("marks the last section once the end of the article is read", () => {
    render(<ContentsHarness />);

    // A short last section: its heading stays under the line.
    headingTops = [-1200, -400, 260];
    headingObserver().wake();
    expect(currentLink()).toBe("How");

    // The article's end goes above 80% of the window.
    endObserver().wake(false);
    expect(currentLink()).toBe("Closing");

    // Back up into the article.
    endObserver().wake(true);
    expect(currentLink()).toBe("How");
  });

  it("moves the edge with the header when the window is resized", () => {
    // A header of one row (76px): the line is 108px down, the edge 109px.
    let headerHeight = 76;
    const header = document.createElement("header");
    header.className = "global-header";
    Object.defineProperty(header, "getBoundingClientRect", {
      configurable: true,
      value: () => rect(0, headerHeight),
    });
    document.body.append(header);

    try {
      render(<ContentsHarness />);
      expect(headingObserver().options.rootMargin).toBe("-109px 0px 100000px 0px");

      // Narrower: two rows (100px).
      headerHeight = 100;
      act(() => {
        window.dispatchEvent(new Event("resize"));
      });
      expect(headingObserver().options.rootMargin).toBe("-133px 0px 100000px 0px");

      // A heading 120px down has reached the new line (it was under the
      // old edge, and is above this one).
      headingTops = [120, 900, 1400];
      headingObserver().wake();
      expect(currentLink()).toBe("Why");

      // A short window: the header scrolls away and covers nothing.
      header.style.position = "relative";
      act(() => {
        window.dispatchEvent(new Event("resize"));
      });
      expect(headingObserver().options.rootMargin).toBe("-33px 0px 100000px 0px");
    } finally {
      header.remove();
    }
  });
});
