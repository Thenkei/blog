import type * as SpacePlateModule from "./spacePlate";

/** The Space plate's geometry and arithmetic (spacePlate.ts and its data). */
export type SpacePlate = typeof SpacePlateModule;

let loaded: SpacePlate | null = null;
let pending: Promise<SpacePlate> | null = null;

/**
 * The Space plate's drawing (stars, rings, the course, the velocity profile)
 * and the arithmetic that frames it are their own chunk: only Space visitors
 * download them. The scene and the app entry (early fetch for Space visitors
 * on the home page) go through this loader, so it is requested once.
 */
export function loadSpacePlate(): Promise<SpacePlate> {
  pending ??= import("./spacePlate").then(
    (module) => {
      loaded = module;
      return module;
    },
    (error: unknown) => {
      // Let the next caller try again instead of keeping a rejected promise.
      pending = null;
      throw error;
    },
  );

  return pending;
}

/** The plate if its chunk has already arrived, without waiting. */
export function getLoadedSpacePlate(): SpacePlate | null {
  return loaded;
}
