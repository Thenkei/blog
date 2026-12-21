import { render } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from "vitest";
import "../../src/i18n/config";
import { ParallaxHero } from "../../src/shared/components/ParallaxHero";
import type { ThemeMode } from "../../src/app/providers/ThemeProvider";

const HERO_ROOTS = ".simple-theme-hero, .mountain-camera-shell, .rocket-camera-shell";

function heroFor(themeMode: ThemeMode) {
  return (
    <MemoryRouter initialEntries={["/en"]}>
      <ParallaxHero
        themeMode={themeMode}
        title="Morgan's Blog"
        subtitle="Engineering, running, evolution"
      />
    </MemoryRouter>
  );
}

/** Where the hero on the page sits in the window (jsdom lays nothing out). */
function placeHero(top: number, height: number) {
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(
    function (this: HTMLElement) {
      const box = this.matches(HERO_ROOTS)
        ? { top, height, width: 1440 }
        : { top: 0, height: 0, width: 0 };
      return {
        ...box,
        x: 0,
        y: box.top,
        left: 0,
        right: box.width,
        bottom: box.top + box.height,
        toJSON: () => box,
      };
    },
  );
}

let scrollTo: MockInstance<typeof window.scrollTo>;

beforeEach(() => {
  // The test setup's window.scrollTo is a shared mock: start each test from
  // no calls.
  scrollTo = vi.spyOn(window, "scrollTo").mockImplementation(() => {});
  scrollTo.mockClear();
  // jsdom's window: 1024 x 768.
  expect(window.innerHeight).toBe(768);
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("ParallaxHero on a change of theme", () => {
  it("starts the new hero from its top while the reader is still at the masthead", () => {
    const view = render(heroFor("light"));
    // The masthead (343px at 1440 x 900), 100px of it scrolled by.
    placeHero(-100, 343);

    view.rerender(heroFor("mountain"));

    expect(view.container.querySelector(".mountain-camera-shell")).toBeTruthy();
    expect(scrollTo).toHaveBeenCalledTimes(1);
    expect(scrollTo).toHaveBeenCalledWith(0, 0);
  });

  it("leaves the posts in view where they are once the masthead is mostly scrolled by", () => {
    const view = render(heroFor("dark"));
    // 300px of 343 scrolled by: the lead story fills the window.
    placeHero(-300, 343);

    view.rerender(heroFor("rocket"));

    expect(view.container.querySelector(".rocket-camera-shell")).toBeTruthy();
    expect(scrollTo).not.toHaveBeenCalled();
  });

  it("starts the masthead from its top when the theme changes inside a scene", () => {
    const view = render(heroFor("rocket"));
    // Deep in the pinned scene (an 1800px shell): most of the window is still
    // the stage.
    placeHero(-900, 1800);

    view.rerender(heroFor("light"));

    expect(view.container.querySelector(".simple-theme-hero")).toBeTruthy();
    expect(scrollTo).toHaveBeenCalledWith(0, 0);
  });

  it("moves nothing between Light and Dark, which share the masthead", () => {
    const view = render(heroFor("light"));
    placeHero(-100, 343);

    view.rerender(heroFor("dark"));

    expect(scrollTo).not.toHaveBeenCalled();
  });
});
