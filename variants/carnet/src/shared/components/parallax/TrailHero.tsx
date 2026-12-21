import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import type { ThemeMode } from "../../../app/providers/ThemeProvider";
import { getLoadedMountainScene, loadMountainScene } from "./loadMountainScene";
import { TrailStage } from "./SceneStages";
import { TrailLegend, TrailPlate } from "./TrailPlate";
import { useMultiplaneCamera } from "./useMultiplaneCamera";

export type SceneHeroProps = {
  themeMode: ThemeMode;
  /** The hero copy ParallaxHero sets for every theme. */
  heroContent: ReactNode;
  compact: boolean;
  isReducedMotion: boolean;
};

/**
 * The Trail hero: the plate, its camera and the map. Its own chunk
 * (loadSceneHeroes.ts), so the readers of the other themes never download
 * the route, the journey and the camera.
 */
export function TrailHero({ themeMode, heroContent, compact, isReducedMotion }: SceneHeroProps) {
  const shellRef = useRef<HTMLElement | null>(null);
  const stageRef = useRef<HTMLElement | null>(null);

  // The map carries its own geometry, so it is a chunk of its own too. It is
  // held in state rather than behind `lazy` + Suspense: React delays the
  // reveal of suspended content by about 300 ms, which showed as an empty
  // stage even when the chunk was already there.
  const [MountainScene, setMountainScene] = useState(getLoadedMountainScene);
  // A map already loaded when the hero first renders is shown at once; one
  // that arrives later fades in over the route already drawn.
  const [mapArrivesLate] = useState(() => getLoadedMountainScene() === null);

  useEffect(() => {
    if (MountainScene) {
      return;
    }

    let cancelled = false;
    loadMountainScene().then(
      (scene) => {
        if (!cancelled) {
          setMountainScene(() => scene);
        }
      },
      () => {
        // The title stays on the plain stage; the chunk failure itself is
        // handled by the preload-error recovery.
      },
    );

    return () => {
      cancelled = true;
    };
  }, [MountainScene]);

  const { refresh } = useMultiplaneCamera({
    shellRef,
    stageRef,
    enabled: true,
    isReducedMotion,
    compactLayout: compact,
  });

  // The map brings the sunrise bands: lay the plate out again, before paint.
  useLayoutEffect(() => {
    if (MountainScene) {
      refresh();
    }
  }, [MountainScene, refresh]);

  return (
    <TrailStage
      compact={compact}
      themeMode={themeMode}
      heroContent={heroContent}
      shellRef={shellRef}
      stageRef={stageRef}
      plate={<TrailPlate compact={compact} Map={MountainScene} fadeInMap={mapArrivesLate} />}
      notes={<TrailLegend cells="key" />}
    />
  );
}
