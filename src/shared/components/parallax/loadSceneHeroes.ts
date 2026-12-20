import type { SpaceHero } from "./SpaceHero";
import type { TrailHero } from "./TrailHero";

/**
 * The Trail and Space heroes are chunks of their own: their plates,
 * journeys and cameras are downloaded by the readers of that theme only.
 * The hero and the app entry (an early fetch for a reader landing on the
 * home page in that theme) both go through these loaders, so each chunk is
 * requested once; the hero holds what has arrived in state, as it does the
 * map and the chart.
 */
function chunk<T>(fetch: () => Promise<T>) {
  let loaded: T | null = null;
  let pending: Promise<T> | null = null;
  return {
    load(): Promise<T> {
      pending ??= fetch().then(
        (value) => {
          loaded = value;
          return value;
        },
        (error: unknown) => {
          // Let the next caller try again instead of keeping a rejected promise.
          pending = null;
          throw error;
        },
      );
      return pending;
    },
    /** What has arrived, without waiting. */
    get(): T | null {
      return loaded;
    },
  };
}

const trail = chunk(() => import("./TrailHero").then((module) => module.TrailHero));
const space = chunk(() => import("./SpaceHero").then((module) => module.SpaceHero));

export function loadTrailHero(): Promise<typeof TrailHero> {
  return trail.load();
}

export function getLoadedTrailHero(): typeof TrailHero | null {
  return trail.get();
}

export function loadSpaceHero(): Promise<typeof SpaceHero> {
  return space.load();
}

export function getLoadedSpaceHero(): typeof SpaceHero | null {
  return space.get();
}
