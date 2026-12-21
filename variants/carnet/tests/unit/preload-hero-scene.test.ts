import { describe, expect, it, vi } from "vitest";
import { isHomePath, preloadHeroScene } from "../../src/app/preloadHeroScene";
import { preloadSpaceScene } from "../../src/app/preloadSpaceScene";
import {
  getLoadedMountainScene,
  loadMountainScene,
} from "../../src/shared/components/parallax/loadMountainScene";
import {
  getLoadedSpaceScene,
  loadSpaceScene,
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
  it("fetches Chart II for a Space visitor landing on the home page, in either language", () => {
    const load = vi.fn(() => Promise.resolve());

    expect(preloadSpaceScene("rocket", "/blog/en", "/blog/", load)).toBe(true);
    expect(load).toHaveBeenCalledTimes(1);
    expect(preloadSpaceScene("rocket", "/blog/fr/", "/blog/", load)).toBe(true);
    expect(load).toHaveBeenCalledTimes(2);
  });

  it("does nothing for other themes or other pages", () => {
    const load = vi.fn(() => Promise.resolve());

    for (const theme of ["light", "dark", "mountain", undefined]) {
      expect(preloadSpaceScene(theme, "/blog/en", "/blog/", load)).toBe(false);
    }
    expect(preloadSpaceScene("rocket", "/blog/en/posts/some-post", "/blog/", load)).toBe(false);
    expect(preloadSpaceScene("rocket", "/blog/fr/about", "/blog/", load)).toBe(false);
    expect(load).not.toHaveBeenCalled();
  });

  it("leaves a failed download to the hero's own request", async () => {
    const load = vi.fn(() => Promise.reject(new Error("offline")));

    expect(preloadSpaceScene("rocket", "/blog/", "/blog/", load)).toBe(true);
    // The rejection is handled: nothing reaches the unhandled-rejection hook.
    await Promise.resolve();
  });
});

describe("Space scene chunk", () => {
  it("is requested once by the entry and the hero, and known as loaded once it has arrived", async () => {
    expect(getLoadedSpaceScene()).toBeNull();

    const early = loadSpaceScene();
    expect(loadSpaceScene()).toBe(early);
    const chart = await early;

    expect(typeof chart).toBe("function");
    expect(getLoadedSpaceScene()).toBe(chart);
    await expect(loadSpaceScene()).resolves.toBe(chart);
  });

  it("is requested again after a failed download", async () => {
    // A fresh copy of the loader, whose chunk fails the first time.
    vi.resetModules();
    let attempts = 0;
    vi.doMock("../../src/shared/components/parallax/SpaceChart", () => {
      attempts += 1;
      if (attempts === 1) {
        throw new Error("Failed to fetch dynamically imported module");
      }
      return { SpaceChart: () => null };
    });

    try {
      const fresh = await import("../../src/shared/components/parallax/loadSpaceScene");
      await expect(fresh.loadSpaceScene()).rejects.toThrow();
      expect(fresh.getLoadedSpaceScene()).toBeNull();

      const chart = await fresh.loadSpaceScene();
      expect(attempts).toBe(2);
      expect(fresh.getLoadedSpaceScene()).toBe(chart);
    } finally {
      vi.doUnmock("../../src/shared/components/parallax/SpaceChart");
      vi.resetModules();
    }
  });
});

describe("Mountain scene chunk", () => {
  it("is requested once by the entry and the hero, and known as loaded once it has arrived", async () => {
    // Until it arrives the hero shows the plate without its map.
    expect(getLoadedMountainScene()).toBeNull();

    const early = loadMountainScene();
    expect(loadMountainScene()).toBe(early);
    const scene = await early;

    expect(typeof scene).toBe("function");
    expect(getLoadedMountainScene()).toBe(scene);
    // Later requests resolve to the same component without another download.
    await expect(loadMountainScene()).resolves.toBe(scene);
  });
});
