import { isHomePath } from "../../../app/preloadHeroScene";
import type { MastheadMapArtwork } from "./MastheadMapArtwork";

type MastheadMapArtworkComponent = typeof MastheadMapArtwork;

let loaded: MastheadMapArtworkComponent | null = null;
let pending: Promise<MastheadMapArtworkComponent> | null = null;

/**
 * The map of the Light and Dark masthead is its own chunk, like the Trail
 * scene: the themes that never show it do not download its geometry. The
 * masthead and the app entry (early fetch) both go through this loader, so
 * the chunk is requested once.
 */
export function loadMastheadMap(): Promise<MastheadMapArtworkComponent> {
  pending ??= import("./MastheadMapArtwork").then(
    (module) => {
      loaded = module.MastheadMapArtwork;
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

/** The map if its chunk has already arrived, without waiting. */
export function getLoadedMastheadMap(): MastheadMapArtworkComponent | null {
  return loaded;
}

/**
 * Starts downloading the map while the app boots, for a visitor who lands on
 * the home page in Light or Dark. The home page is itself a lazy route:
 * without this the map would only be requested once that route has rendered.
 *
 * `theme` is what the inline script in index.html put on <html>; a document
 * without a theme is Light.
 */
export function preloadMastheadMap(
  theme: string | undefined,
  pathname: string,
  basePath: string,
  load: () => Promise<unknown> = loadMastheadMap,
): boolean {
  const showsScene = theme === "mountain" || theme === "rocket";
  if (showsScene || !isHomePath(pathname, basePath)) {
    return false;
  }

  // A failed fetch is not fatal here: the masthead asks for the chunk again
  // when it renders, and stands without its map if that fails too.
  load().catch(() => undefined);
  return true;
}
