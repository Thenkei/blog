import { render, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import "../../src/i18n/config";
import BespokePlayer from "../../src/features/posts/motion/bespoke/BespokePlayer";
import { bespokeSceneIds, loadBespokeScene } from "../../src/features/posts/motion/bespoke/registry";
import FigureMotionPlayer from "../../src/features/posts/motion/FigureMotionPlayer";
import { getDiagramScene } from "../../src/features/posts/motion/figureScenes";

// Remotion's player focuses its play button each time playback starts or stops
// unless `spaceKeyToPlayOrPause` is off. Both players autoplay, so that took
// focus on page load, ahead of the skip link, and again when a scene ended.
describe("article motion players", () => {
  afterEach(() => {
    document.body.replaceChildren();
  });

  async function expectFocusLeftAlone(container: HTMLElement) {
    await waitFor(() => expect(container.querySelector("button")).not.toBeNull());
    expect(container.contains(document.activeElement)).toBe(false);
    expect(document.activeElement).toBe(document.body);
  }

  it("the bespoke scene player does not take focus when it mounts", async () => {
    const scene = await loadBespokeScene(bespokeSceneIds[0]!);
    const { container } = render(<BespokePlayer scene={scene} locale="en" />);
    await expectFocusLeftAlone(container);
  });

  it("the figure player does not take focus when it mounts", async () => {
    const { container } = render(<FigureMotionPlayer imageSrc="/figure.png" scene={getDiagramScene("agent-battle-2026", "en")} />);
    await expectFocusLeftAlone(container);
  });
});
