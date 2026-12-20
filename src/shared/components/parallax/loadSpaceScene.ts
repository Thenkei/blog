import type { SpaceScene } from "./SpaceScene";

type SpaceSceneComponent = typeof SpaceScene;

let loaded: SpaceSceneComponent | null = null;
let pending: Promise<SpaceSceneComponent> | null = null;

/**
 * The component that draws the Space plate is its own chunk, as the Trail
 * scene is: Light, Dark and Trail visitors never download it. Both the hero
 * and the app entry (early fetch for Space visitors on the home page) go
 * through this loader, so it is requested once. The plate's geometry is a
 * second chunk (loadSpacePlate.ts), fetched beside this one.
 */
export function loadSpaceScene(): Promise<SpaceSceneComponent> {
  pending ??= import("./SpaceScene").then(
    (module) => {
      loaded = module.SpaceScene;
      return loaded;
    },
    (error: unknown) => {
      // Let the next caller try again instead of keeping a rejected promise.
      pending = null;
      throw error;
    },
  );

  return pending;
}

/** The scene if its chunk has already arrived, without waiting. */
export function getLoadedSpaceScene(): SpaceSceneComponent | null {
  return loaded;
}
