import { isHomePath } from "../../../app/preloadHeroScene";
import type { SpaceScene } from "./SpaceScene";

type SpaceSceneComponent = typeof SpaceScene;

let loaded: SpaceSceneComponent | null = null;
let pending: Promise<SpaceSceneComponent> | null = null;

/**
 * The Space scene is its own chunk, so the other themes do not download its
 * drawing. The hero and the app entry (early fetch for Space visitors) both
 * go through this loader, so it is requested once.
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

/**
 * Starts downloading the Space scene while the app boots, for a visitor who
 * opens the home page in the Space theme: the home page is itself a lazy
 * route, and without this the scene would only be requested once it has
 * rendered, one more round trip with an empty sky.
 *
 * `theme` is what the inline script in index.html put on <html>.
 */
export function preloadSpaceScene(
  theme: string | undefined,
  pathname: string,
  basePath: string,
  load: () => Promise<unknown> = loadSpaceScene,
): boolean {
  if (theme !== "rocket" || !isHomePath(pathname, basePath)) {
    return false;
  }

  // A failed fetch is not fatal here: the hero asks for the chunk again when
  // it renders, and that request goes through the usual preload recovery.
  load().catch(() => undefined);
  return true;
}
