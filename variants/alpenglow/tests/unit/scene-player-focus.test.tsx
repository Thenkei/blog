import { act, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import "../../src/i18n/config";
import BespokePlayer from "../../src/features/posts/motion/bespoke/BespokePlayer";
import FigureMotionPlayer from "../../src/features/posts/motion/FigureMotionPlayer";
import {
  bespokeSceneIds,
  loadBespokeScene,
} from "../../src/features/posts/motion/bespoke/registry";
import type { BespokeScene } from "../../src/features/posts/motion/bespoke/types";
import { assetSceneIds, getAssetScene } from "../../src/features/posts/motion/figureScenes";

function Page({ scene, withPlayers }: { scene: BespokeScene; withPlayers: boolean }) {
  return (
    <>
      <button type="button">Where the reader is</button>
      {withPlayers ? (
        <>
          <BespokePlayer scene={scene} locale="en" />
          <FigureMotionPlayer scene={getAssetScene(assetSceneIds[0], "en")} />
        </>
      ) : null}
    </>
  );
}

// A scene mounts and starts playing when it scrolls into view, while the
// reader's focus is somewhere else on the page: on a heading link, in the
// table of contents, on the theme control. Remotion's player focuses its own
// play button whenever playback starts or stops, unless its space-key
// shortcut is off; the reader would lose their place in the page.
describe("scene players", () => {
  it("leave the focus where the reader put it, while they mount and play", async () => {
    const firstScene = bespokeSceneIds[0];
    expect(firstScene).toBeDefined();
    const scene = await loadBespokeScene(firstScene!);
    const { rerender } = render(<Page scene={scene} withPlayers={false} />);
    const place = screen.getByRole("button", { name: "Where the reader is" });
    place.focus();

    rerender(<Page scene={scene} withPlayers />);
    // Both players autoplay: let them mount their controls and start.
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 400));
    });

    expect(screen.getAllByRole("button").length).toBeGreaterThan(1);
    expect(place).toHaveFocus();
  });
});
