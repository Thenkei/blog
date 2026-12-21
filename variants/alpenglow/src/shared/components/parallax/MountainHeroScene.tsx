import type { RefObject } from "react";
import { MountainScene } from "./MountainScene";
import type { MountainFraming } from "./mountainFraming";
import { useMultiplaneCamera } from "./useMultiplaneCamera";

type MountainHeroSceneProps = {
  shellRef: RefObject<HTMLElement | null>;
  stageRef: RefObject<HTMLElement | null>;
  isReducedMotion: boolean;
  framing: MountainFraming;
};

/**
 * The trail scene with the camera that drives it. Both travel in the scene's
 * own chunk (loadMountainScene), so a theme without the scene downloads
 * neither. The camera has nothing to move before the planes are there; its
 * layout effects run once they are in the DOM, before the first paint.
 */
export function MountainHeroScene({
  shellRef,
  stageRef,
  isReducedMotion,
  framing,
}: MountainHeroSceneProps) {
  const { refresh } = useMultiplaneCamera({
    shellRef,
    stageRef,
    enabled: true,
    isReducedMotion,
    framing,
  });

  return <MountainScene framing={framing} onReady={refresh} />;
}
