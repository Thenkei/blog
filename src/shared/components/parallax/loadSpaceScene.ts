import type { SpaceChart } from "./SpaceChart";

type SpaceChartComponent = typeof SpaceChart;

let loaded: SpaceChartComponent | null = null;
let pending: Promise<SpaceChartComponent> | null = null;

/**
 * Chart II is its own chunk (the sky and the planet; the course is drawn
 * with the plate). The hero and the app entry (an early fetch for Space
 * visitors landing on the home page) both go through this loader, so the
 * chunk is requested once.
 */
export function loadSpaceScene(): Promise<SpaceChartComponent> {
  pending ??= import("./SpaceChart").then(
    (module) => {
      loaded = module.SpaceChart;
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

/** The chart if its chunk has already arrived, without waiting. */
export function getLoadedSpaceScene(): SpaceChartComponent | null {
  return loaded;
}
