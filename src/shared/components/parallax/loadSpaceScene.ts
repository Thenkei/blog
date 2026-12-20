import type { SpaceHeroScene } from "./SpaceHeroScene";

type SpaceSceneComponent = typeof SpaceHeroScene;

let loaded: SpaceSceneComponent | null = null;
let pending: Promise<SpaceSceneComponent> | null = null;

/**
 * The Space scene is its own chunk, like the Mountain one, with its camera
 * and course. Both the hero and the app entry (early fetch for Space
 * visitors) go through this loader, so it is requested once.
 */
export function loadSpaceScene(): Promise<SpaceSceneComponent> {
  pending ??= import("./SpaceHeroScene").then(
    (module) => {
      loaded = module.SpaceHeroScene;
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
