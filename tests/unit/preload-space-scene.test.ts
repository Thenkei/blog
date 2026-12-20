import { describe, expect, it, vi } from "vitest";
import { preloadSpaceScene } from "../../src/app/preloadHeroScene";

describe("Space scene preload", () => {
  it("fetches the scene for a Space visitor landing on the home page", () => {
    const load = vi.fn(() => Promise.resolve());

    expect(preloadSpaceScene("rocket", "/blog/fr", "/blog/", load)).toBe(true);
    expect(preloadSpaceScene("rocket", "/blog/", "/blog/", load)).toBe(true);
    expect(load).toHaveBeenCalledTimes(2);
  });

  it("does nothing for other themes or other pages", () => {
    const load = vi.fn(() => Promise.resolve());

    expect(preloadSpaceScene("mountain", "/blog/fr", "/blog/", load)).toBe(false);
    expect(preloadSpaceScene("light", "/blog/", "/blog/", load)).toBe(false);
    expect(preloadSpaceScene(undefined, "/blog/", "/blog/", load)).toBe(false);
    expect(preloadSpaceScene("rocket", "/blog/en/posts/some-post", "/blog/", load)).toBe(
      false,
    );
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
