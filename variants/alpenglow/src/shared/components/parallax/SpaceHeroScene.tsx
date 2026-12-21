import type { RefObject } from "react";
import { SpaceScene } from "./SpaceScene";
import type { SpaceFraming } from "./spaceFraming";
import { useRocketCamera } from "./useRocketCamera";

type SpaceHeroSceneProps = {
  shellRef: RefObject<HTMLElement | null>;
  stageRef: RefObject<HTMLElement | null>;
  isReducedMotion: boolean;
  framing: SpaceFraming;
};

/**
 * The Space scene with the camera that drives it and the course it flies.
 * All three travel in the scene's own chunk (loadSpaceScene), so a theme
 * without the scene downloads none of them. The camera has nothing to move
 * before the layers are there; its layout effects run once they are in the
 * DOM, before the first paint.
 */
export function SpaceHeroScene({
  shellRef,
  stageRef,
  isReducedMotion,
  framing,
}: SpaceHeroSceneProps) {
  const { refresh, clearings } = useRocketCamera({
    shellRef,
    stageRef,
    enabled: true,
    isReducedMotion,
    framing,
  });

  return <SpaceScene framing={framing} clearings={clearings} onReady={refresh} />;
}
