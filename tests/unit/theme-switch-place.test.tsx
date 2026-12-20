import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render } from "@testing-library/react";
import type { ThemeMode } from "../../src/app/providers/ThemeProvider";
import { ThemeSwitchPlace } from "../../src/features/posts/ThemeSwitchPlace";

// A window of 1440 x 900 under a 64px header, and the home page laid out as
// the stylesheets lay it out, in figures: the hero of the theme, the Space
// logbook under it, then the list with one entry far down.
const HEADER = 64;
const WINDOW_HEIGHT = 900;
const HERO_HEIGHT = { masthead: 360, mountain: 1736, rocket: 1826 } as const;
const ENTRY_OFFSET = 2000;

let scrollY = 0;
let logbookHeight = 600;

function heroClass(mode: ThemeMode): string {
  if (mode === "mountain") return "mountain-camera-shell";
  if (mode === "rocket") return "rocket-camera-shell";
  return "parallax-container simple-theme-hero";
}

function HomePage({ mode }: { mode: ThemeMode }) {
  return (
    <>
      <header className="global-header" />
      <ThemeSwitchPlace themeMode={mode} />
      <section className={heroClass(mode)} data-part="hero" />
      <main id="main-content">
        {mode === "rocket" ? <section id="rocket-logbook" data-part="logbook" /> : null}
        <div className="container" data-part="list">
          <article data-part="entry" />
        </div>
      </main>
    </>
  );
}

// Where each part starts in the document, read from the page as it stands:
// the hero's class gives its height, the logbook is there or not.
function layout(element: Element): { top: number; height: number } | null {
  const hero = document.querySelector("[data-part='hero']");
  const heroHeight = hero?.classList.contains("mountain-camera-shell")
    ? HERO_HEIGHT.mountain
    : hero?.classList.contains("rocket-camera-shell")
      ? HERO_HEIGHT.rocket
      : HERO_HEIGHT.masthead;
  const logbook = document.getElementById("rocket-logbook");
  const listTop = HEADER + heroHeight + (logbook ? logbookHeight : 0);

  switch (element.getAttribute("data-part")) {
    case "hero":
      return { top: HEADER, height: heroHeight };
    case "logbook":
      return { top: HEADER + heroHeight, height: logbookHeight };
    case "list":
      return { top: listTop, height: 6000 };
    case "entry":
      return { top: listTop + ENTRY_OFFSET, height: 200 };
    default:
      return null;
  }
}

function rect(top: number, height: number): DOMRect {
  return {
    top,
    bottom: top + height,
    height,
    left: 0,
    right: 1440,
    width: 1440,
    x: 0,
    y: top,
    toJSON: () => ({}),
  };
}

describe("ThemeSwitchPlace", () => {
  const scrollTo = vi.fn((_x: number, y: number) => {
    scrollY = Math.max(0, y);
  });

  beforeEach(() => {
    scrollY = 0;
    logbookHeight = 600;
    scrollTo.mockClear();
    Object.defineProperty(window, "scrollY", { configurable: true, get: () => scrollY });
    Object.defineProperty(window, "innerHeight", { configurable: true, value: WINDOW_HEIGHT });
    Object.defineProperty(window, "innerWidth", { configurable: true, value: 1440 });
    vi.spyOn(window, "scrollTo").mockImplementation(scrollTo);
    vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function (this: Element) {
      if (this.classList.contains("global-header")) {
        return rect(0, HEADER);
      }
      const box = layout(this);
      return box ? rect(box.top - scrollY, box.height) : rect(0, 0);
    });
    // The deepest part under the point, as the browser would find it.
    document.elementFromPoint = (_x: number, y: number) => {
      for (const part of ["entry", "logbook", "list", "hero"]) {
        const element = document.querySelector(`[data-part='${part}']`);
        if (!element) continue;
        const { top, bottom } = element.getBoundingClientRect();
        if (top <= y && bottom > y) return element;
      }
      return document.body;
    };
  });

  afterEach(() => {
    vi.restoreAllMocks();
    Reflect.deleteProperty(document, "elementFromPoint");
  });

  it("brings a reader who was watching a scene to the top of the masthead that replaces it", () => {
    const { rerender } = render(<HomePage mode="mountain" />);
    scrollY = 500;

    rerender(<HomePage mode="light" />);

    expect(scrollY).toBe(0);
  });

  it("leaves a reader at the hero where they are when the new hero still holds them", () => {
    const { rerender } = render(<HomePage mode="light" />);
    scrollY = 100;

    rerender(<HomePage mode="mountain" />);

    expect(scrollY).toBe(100);
  });

  it("keeps the block in the middle of the window in place further down the list", () => {
    const { rerender } = render(<HomePage mode="light" />);
    scrollY = 2000;
    const entry = document.querySelector("[data-part='entry']")!;
    const before = entry.getBoundingClientRect().top;
    expect(before).toBeLessThan(WINDOW_HEIGHT / 2);
    expect(entry.getBoundingClientRect().bottom).toBeGreaterThan(WINDOW_HEIGHT / 2);

    // Space brings a hero five times as tall, and its logbook.
    rerender(<HomePage mode="rocket" />);

    expect(entry.getBoundingClientRect().top).toBe(before);
    expect(scrollY).toBe(2000 + (HERO_HEIGHT.rocket - HERO_HEIGHT.masthead) + logbookHeight);
  });

  it("lands a reader of the Space logbook on the list that followed it, under the header", () => {
    logbookHeight = 1200;
    const { rerender } = render(<HomePage mode="rocket" />);
    // The logbook fills the window; the list starts below it.
    scrollY = HEADER + HERO_HEIGHT.rocket + 100 - HEADER;

    rerender(<HomePage mode="mountain" />);

    const list = document.querySelector("[data-part='list']")!;
    expect(list.getBoundingClientRect().top).toBe(HEADER);
    expect(scrollY).toBe(HERO_HEIGHT.mountain);
  });

  it("keeps the list where it stood when it was already in the window under the logbook", () => {
    const { rerender } = render(<HomePage mode="rocket" />);
    // The logbook across the middle of the window, the list below it at 750.
    scrollY = HEADER + HERO_HEIGHT.rocket - 150;
    const list = document.querySelector("[data-part='list']")!;
    expect(list.getBoundingClientRect().top).toBe(750);

    rerender(<HomePage mode="mountain" />);

    expect(list.getBoundingClientRect().top).toBe(750);
  });

  it("moves nothing between Light and Dark, which share the masthead", () => {
    const { rerender } = render(<HomePage mode="light" />);
    scrollY = 300;

    rerender(<HomePage mode="dark" />);

    expect(scrollTo).not.toHaveBeenCalled();
    expect(scrollY).toBe(300);
  });
});
