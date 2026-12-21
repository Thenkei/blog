import { describe, expect, it, vi } from "vitest";
import { preloadHeroScene, preloadSpaceScene } from "../../src/app/preloadHeroScene";
import {
  getLoadedSpacePlate,
  loadSpacePlate,
} from "../../src/shared/components/parallax/loadSpacePlate";

describe("Space plate preload", () => {
  it("fetches the plate for a Space visitor landing on the home page", () => {
    const load = vi.fn(() => Promise.resolve());

    expect(preloadSpaceScene("rocket", "/blog/", "/blog/", load)).toBe(true);
    expect(preloadSpaceScene("rocket", "/blog/fr", "/blog/", load)).toBe(true);
    expect(load).toHaveBeenCalledTimes(2);
  });

  it("does nothing for other themes or other pages", () => {
    const load = vi.fn(() => Promise.resolve());

    expect(preloadSpaceScene("mountain", "/blog/", "/blog/", load)).toBe(false);
    expect(preloadSpaceScene("light", "/blog/en", "/blog/", load)).toBe(false);
    expect(preloadSpaceScene(undefined, "/blog/", "/blog/", load)).toBe(false);
    expect(
      preloadSpaceScene("rocket", "/blog/en/posts/stars-volcanoes-childhood-curiosity", "/blog/", load),
    ).toBe(false);
    expect(preloadSpaceScene("rocket", "/blog/fr/about", "/blog/", load)).toBe(false);
    expect(load).not.toHaveBeenCalled();
  });

  it("is one early fetch per scene: the Trail preload leaves Space alone and the reverse", () => {
    const trail = vi.fn(() => Promise.resolve());
    const space = vi.fn(() => Promise.resolve());

    expect(preloadHeroScene("rocket", "/blog/", "/blog/", trail)).toBe(false);
    expect(preloadSpaceScene("mountain", "/blog/", "/blog/", space)).toBe(false);
    expect(trail).not.toHaveBeenCalled();
    expect(space).not.toHaveBeenCalled();
  });

  it("leaves a failed download to the scene's own request", async () => {
    const load = vi.fn(() => Promise.reject(new Error("offline")));

    expect(preloadSpaceScene("rocket", "/blog/", "/blog/", load)).toBe(true);
    // The rejection is handled: nothing reaches the unhandled-rejection hook.
    await Promise.resolve();
  });

  it("requests the chunk once, and hands it over without waiting once it is here", async () => {
    expect(getLoadedSpacePlate()).toBeNull();

    const first = loadSpacePlate();
    const second = loadSpacePlate();
    expect(second).toBe(first);

    const plate = await first;
    expect(getLoadedSpacePlate()).toBe(plate);
    expect(plate.SPACE_FLYBY.transmissions).toHaveLength(3);
    expect(typeof plate.computeSpaceLayout).toBe("function");
  });
});
