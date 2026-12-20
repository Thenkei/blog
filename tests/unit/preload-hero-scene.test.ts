import { describe, expect, it, vi } from "vitest";
import { isHomePath, preloadHeroScene } from "../../src/app/preloadHeroScene";
import {
  getLoadedSpaceScene,
  loadSpaceScene,
  preloadSpaceScene,
} from "../../src/shared/components/parallax/loadSpaceScene";

describe("home path detection", () => {
  it("accepts the base path with or without a locale", () => {
    expect(isHomePath("/blog/", "/blog/")).toBe(true);
    expect(isHomePath("/blog", "/blog/")).toBe(true);
    expect(isHomePath("/blog/fr", "/blog/")).toBe(true);
    expect(isHomePath("/blog/en/", "/blog/")).toBe(true);
    expect(isHomePath("/", "/")).toBe(true);
    expect(isHomePath("/fr", "/")).toBe(true);
  });

  it("rejects every other page", () => {
    expect(isHomePath("/blog/fr/about", "/blog/")).toBe(false);
    expect(isHomePath("/blog/en/posts/some-post", "/blog/")).toBe(false);
    expect(isHomePath("/blog/about", "/blog/")).toBe(false);
  });
});

describe("hero scene preload", () => {
  it("fetches the scene for a Mountain visitor landing on the home page", () => {
    const load = vi.fn(() => Promise.resolve());

    expect(preloadHeroScene("mountain", "/blog/fr", "/blog/", load)).toBe(true);
    expect(load).toHaveBeenCalledTimes(1);
  });

  it("does nothing for other themes or other pages", () => {
    const load = vi.fn(() => Promise.resolve());

    expect(preloadHeroScene("rocket", "/blog/fr", "/blog/", load)).toBe(false);
    expect(preloadHeroScene(undefined, "/blog/", "/blog/", load)).toBe(false);
    expect(
      preloadHeroScene("mountain", "/blog/fr/posts/some-post", "/blog/", load),
    ).toBe(false);
    expect(load).not.toHaveBeenCalled();
  });

  it("leaves a failed download to the hero's own request", async () => {
    const load = vi.fn(() => Promise.reject(new Error("offline")));

    expect(preloadHeroScene("mountain", "/blog/", "/blog/", load)).toBe(true);
    // The rejection is handled: nothing reaches the unhandled-rejection hook.
    await Promise.resolve();
  });
});

describe("Space scene preload", () => {
  it("fetches the scene once for a Space visitor landing on the home page", () => {
    for (const pathname of ["/blog/", "/blog", "/blog/fr", "/blog/en/"]) {
      const load = vi.fn(() => Promise.resolve());

      expect(preloadSpaceScene("rocket", pathname, "/blog/", load)).toBe(true);
      expect(load).toHaveBeenCalledTimes(1);
    }
  });

  it("does nothing for other themes or other pages", () => {
    const load = vi.fn(() => Promise.resolve());

    for (const theme of ["light", "dark", "mountain", undefined]) {
      expect(preloadSpaceScene(theme, "/blog/fr", "/blog/", load)).toBe(false);
    }
    expect(
      preloadSpaceScene("rocket", "/blog/fr/posts/some-post", "/blog/", load),
    ).toBe(false);
    expect(preloadSpaceScene("rocket", "/blog/en/about", "/blog/", load)).toBe(false);
    expect(load).not.toHaveBeenCalled();
  });

  it("leaves a failed download to the hero's own request", async () => {
    const unhandled = vi.fn();
    process.on("unhandledRejection", unhandled);
    try {
      const load = vi.fn(() => Promise.reject(new Error("offline")));

      expect(preloadSpaceScene("rocket", "/blog/", "/blog/", load)).toBe(true);
      expect(load).toHaveBeenCalledTimes(1);
      // Past the turn in which Node reports a rejection nobody handled.
      await new Promise((resolve) => setTimeout(resolve, 0));
      expect(unhandled).not.toHaveBeenCalled();
    } finally {
      process.off("unhandledRejection", unhandled);
    }
  });

  it("fetches under reduced motion too, as the Trail scene does: the still needs the drawing", () => {
    const matchMedia = vi.spyOn(window, "matchMedia").mockImplementation(
      (query: string) =>
        ({
          matches: query === "(prefers-reduced-motion: reduce)",
          media: query,
          onchange: null,
          addEventListener: () => {},
          removeEventListener: () => {},
          addListener: () => {},
          removeListener: () => {},
          dispatchEvent: () => false,
        }) as MediaQueryList,
    );
    try {
      const space = vi.fn(() => Promise.resolve());
      const trail = vi.fn(() => Promise.resolve());

      expect(preloadSpaceScene("rocket", "/blog/en", "/blog/", space)).toBe(true);
      expect(preloadHeroScene("mountain", "/blog/en", "/blog/", trail)).toBe(true);
      expect(space).toHaveBeenCalledTimes(1);
      expect(trail).toHaveBeenCalledTimes(1);
    } finally {
      matchMedia.mockRestore();
    }
  });

  it("shares one request between the boot preload and the hero", async () => {
    const first = loadSpaceScene();

    expect(loadSpaceScene()).toBe(first);
    const scene = await first;
    expect(scene).toBe((await import("../../src/shared/components/parallax/SpaceScene")).SpaceScene);
    expect(getLoadedSpaceScene()).toBe(scene);
  });
});
