import { act, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import "../../src/i18n/config";
import { bespokeSceneIds, loadBespokeScene } from "../../src/features/posts/motion/bespoke/registry";
import { isCompactSceneWidth, WIDE_SCENE_MIN_WIDTH } from "../../src/features/posts/motion/bespoke/sceneLayout";
import { SCENE_TOP_INSETS } from "../../src/features/posts/motion/bespoke/sceneTopInsets";
import { MotionScene } from "../../src/shared/components/MotionScene";

// jsdom lays nothing out: the figure's root is given the width a column
// would give it, every other box stays 0 wide.
let figureWidth = 0;
const clientWidth = Object.getOwnPropertyDescriptor(Element.prototype, "clientWidth");

beforeEach(() => {
  Object.defineProperty(Element.prototype, "clientWidth", {
    configurable: true,
    get(this: Element) {
      return this.classList.contains("inline-motion-root") ? figureWidth : 0;
    },
  });
});

afterEach(() => {
  if (clientWidth) Object.defineProperty(Element.prototype, "clientWidth", clientWidth);
});

describe("the composition a scene draws in an article", () => {
  it("follows the figure's width: compact under 900px", () => {
    expect(WIDE_SCENE_MIN_WIDTH).toBe(900);
    expect(isCompactSceneWidth(WIDE_SCENE_MIN_WIDTH - 1)).toBe(true);
    expect(isCompactSceneWidth(WIDE_SCENE_MIN_WIDTH)).toBe(false);
    // A tablet in portrait (768px: a 688px column) and a laptop (1440px: 966px).
    expect(isCompactSceneWidth(688)).toBe(true);
    expect(isCompactSceneWidth(966)).toBe(false);
  });

  it.each([
    { width: 688, layout: "compact", viewBox: "0 0 540 520" },
    { width: 966, layout: "wide", viewBox: "0 0 960 420" },
  ] as const)("draws the $layout stage in a figure $width px wide, whatever the window", async ({ width, layout, viewBox }) => {
    figureWidth = width;
    const id = "websocket-reconnect-jitter";
    // Reduced motion (the poster), and a window wider than the phone query:
    // only the figure's width can make the stage compact.
    const originalMatchMedia = window.matchMedia.bind(window);
    const media = vi.spyOn(window, "matchMedia").mockImplementation((query) => ({
      ...originalMatchMedia(query),
      matches: query === "(prefers-reduced-motion: reduce)",
    }));
    try {
      const scene = await loadBespokeScene(id);
      const view = await act(async () => {
        const rendered = render(<MotionScene id={id} />);
        await loadBespokeScene(id);
        return rendered;
      });
      try {
        const figure = await screen.findByRole("figure", { name: scene.title.en });
        expect(view.container.querySelector(".inline-motion-root")).toHaveAttribute("data-scene-layout", layout);
        expect(figure.querySelector("svg.bespoke-scene-stage")).toHaveAttribute("viewBox", viewBox);
        expect(figure.querySelector(".bespoke-scene-poster")?.classList.contains("is-compact")).toBe(layout === "compact");

        // The crop leaves out the band the scene never draws in.
        const inset = SCENE_TOP_INSETS[id]![layout];
        expect(inset).toBeGreaterThan(0);
        const stage = figure.querySelector<HTMLElement>(".bespoke-scene-viewport");
        expect(stage?.style.getPropertyValue("--scene-top")).toBe(String(inset));
      } finally {
        view.unmount();
      }
    } finally {
      media.mockRestore();
    }
  });
});

describe("the band over each scene's drawing", () => {
  it("is measured for every scene, in whole units within the 48-unit band", () => {
    expect(Object.keys(SCENE_TOP_INSETS).sort()).toEqual([...bespokeSceneIds].sort());
    for (const [id, inset] of Object.entries(SCENE_TOP_INSETS)) {
      for (const value of [inset.wide, inset.compact]) {
        expect(Number.isInteger(value), id).toBe(true);
        expect(value, id).toBeGreaterThanOrEqual(0);
        expect(value, id).toBeLessThanOrEqual(48);
      }
    }
  });
});
