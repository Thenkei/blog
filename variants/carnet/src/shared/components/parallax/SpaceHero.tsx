import { useEffect, useRef, useState } from "react";
import { getLoadedSpaceScene, loadSpaceScene } from "./loadSpaceScene";
import { SpaceStage } from "./SceneStages";
import { SpaceLegend, SpacePlate } from "./SpacePlate";
import type { SceneHeroProps } from "./TrailHero";
import { useRocketCamera } from "./useRocketCamera";

/**
 * The Space hero: the plate, its camera and Chart II. Its own chunk
 * (loadSceneHeroes.ts), so the readers of the other themes never download
 * the course, the flight and the camera.
 */
export function SpaceHero({ themeMode, heroContent, compact, isReducedMotion }: SceneHeroProps) {
  const shellRef = useRef<HTMLElement | null>(null);
  const stageRef = useRef<HTMLElement | null>(null);

  // Chart II, the sky of the plate, is a chunk of its own too, held in state
  // as the Trail map is; the course and the ship are drawn without it.
  const [SpaceChart, setSpaceChart] = useState(getLoadedSpaceScene);
  const [chartArrivesLate] = useState(() => getLoadedSpaceScene() === null);

  useEffect(() => {
    if (SpaceChart) {
      return;
    }

    let cancelled = false;
    loadSpaceScene().then(
      (chart) => {
        if (!cancelled) {
          setSpaceChart(() => chart);
        }
      },
      () => {
        // The plate keeps its course and fixes on plain paper; the chunk
        // failure itself is handled by the preload-error recovery.
      },
    );

    return () => {
      cancelled = true;
    };
  }, [SpaceChart]);

  const { refresh } = useRocketCamera({
    shellRef,
    stageRef,
    enabled: true,
    isReducedMotion,
    compactLayout: compact,
  });

  // The plate at rest keeps the ship's readout off the chart's lettering:
  // plan it again once the chart is drawn.
  useEffect(() => {
    if (SpaceChart) {
      refresh();
    }
  }, [SpaceChart, refresh]);

  return (
    <SpaceStage
      compact={compact}
      themeMode={themeMode}
      heroContent={heroContent}
      shellRef={shellRef}
      stageRef={stageRef}
      plate={<SpacePlate compact={compact} Chart={SpaceChart} fadeInChart={chartArrivesLate} />}
      notes={<SpaceLegend cells="key" />}
    />
  );
}
