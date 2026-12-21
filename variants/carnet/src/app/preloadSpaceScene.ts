import { loadSpaceHero } from "../shared/components/parallax/loadSceneHeroes";
import { loadSpaceScene } from "../shared/components/parallax/loadSpaceScene";
import { isHomePath } from "./preloadHeroScene";

/** The Space hero (plate, flight, camera) and Chart II, each its own chunk. */
function loadSpaceSceneChunks(): Promise<unknown> {
  return Promise.all([loadSpaceHero(), loadSpaceScene()]);
}

/**
 * Starts downloading the Space hero and Chart II while the app boots, for a
 * Space visitor landing on the home page (as preloadHeroScene does for the
 * Trail hero and its map): otherwise the chunks are only requested once the
 * home page has rendered, and the stage stands without its plate, then the
 * plate without its sky, for more round trips.
 *
 * `theme` is what the inline script in index.html put on <html>.
 */
export function preloadSpaceScene(
  theme: string | undefined,
  pathname: string,
  basePath: string,
  load: () => Promise<unknown> = loadSpaceSceneChunks,
): boolean {
  if (theme !== "rocket" || !isHomePath(pathname, basePath)) {
    return false;
  }

  // A failed fetch is not fatal here: the hero asks for the chunk again when
  // it renders, and that request goes through the usual preload recovery.
  load().catch(() => undefined);
  return true;
}
