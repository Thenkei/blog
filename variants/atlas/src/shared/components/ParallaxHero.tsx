import { Fragment, useEffect, useState, type CSSProperties } from "react";
import {
  getLoadedMountainScene,
  loadMountainScene,
} from "./parallax/loadMountainScene";
import {
  getLoadedSpaceScene,
  loadSpaceScene,
} from "./parallax/loadSpaceScene";
import { MastheadMap } from "../../features/posts/masthead/MastheadMap";
import type { ThemeMode } from "../../app/providers/ThemeProvider";

const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";
const COMPACT_LAYOUT_QUERY =
  "(max-width: 900px), (max-aspect-ratio: 4 / 5)";

function matchesMediaQuery(query: string): boolean {
  if (typeof window === "undefined" || !window.matchMedia) {
    return false;
  }

  return window.matchMedia(query).matches;
}

/** The caption of a scene, set like the caption of a plate in a book. */
export type HeroPlate = {
  /** "Plate I" */
  label: string;
  /** What the drawing shows. */
  caption: string;
  /** The invitation to scroll, which a scene may hide once it has moved. */
  cue: string;
};

type ParallaxHeroProps = {
  themeMode: ThemeMode;
  title: string;
  /** The tagline, authored as "A / B / C": printed as a label above the title. */
  subtitle: string;
  /** The introduction under the title. */
  standfirst?: string | undefined;
  plate?: HeroPlate | undefined;
  signal?: string | undefined;
};

export function ParallaxHero({
  themeMode,
  title,
  subtitle,
  standfirst,
  plate,
  signal,
}: ParallaxHeroProps) {
  const [isReducedMotion, setIsReducedMotion] = useState(() =>
    matchesMediaQuery(REDUCED_MOTION_QUERY),
  );
  const [isCompactLayout, setIsCompactLayout] = useState(() =>
    matchesMediaQuery(COMPACT_LAYOUT_QUERY),
  );

  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) {
      return;
    }

    const reducedMotionMedia = window.matchMedia(REDUCED_MOTION_QUERY);
    const compactLayoutMedia = window.matchMedia(COMPACT_LAYOUT_QUERY);

    const handleReducedMotionChange = (event: MediaQueryListEvent) => {
      setIsReducedMotion(event.matches);
    };

    const handleCompactLayoutChange = (event: MediaQueryListEvent) => {
      setIsCompactLayout(event.matches);
    };

    setIsReducedMotion(reducedMotionMedia.matches);
    setIsCompactLayout(compactLayoutMedia.matches);

    reducedMotionMedia.addEventListener("change", handleReducedMotionChange);
    compactLayoutMedia.addEventListener("change", handleCompactLayoutChange);

    return () => {
      reducedMotionMedia.removeEventListener(
        "change",
        handleReducedMotionChange,
      );
      compactLayoutMedia.removeEventListener(
        "change",
        handleCompactLayoutChange,
      );
    };
  }, []);

  const mountainMode = themeMode === "mountain";
  const rocketMode = themeMode === "rocket";

  // The scene carries its own geometry and its camera, so only Mountain
  // visitors download them. It is held in state rather than behind `lazy` + Suspense: React delays
  // the reveal of suspended content by about 300 ms, which showed as an empty
  // stage even when the chunk was already there.
  const [MountainScene, setMountainScene] = useState(getLoadedMountainScene);
  // Whether the drawing lands after the stage is on screen: it then settles
  // on the stage's placeholder instead of appearing at once.
  const [mountainSceneLate, setMountainSceneLate] = useState(false);

  useEffect(() => {
    if (!mountainMode || MountainScene) {
      return;
    }

    let cancelled = false;
    loadMountainScene().then(
      (scene) => {
        if (!cancelled) {
          setMountainSceneLate(true);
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
  }, [mountainMode, MountainScene]);

  // The Space scene and its camera are a chunk of their own too, held in
  // state for the same reason as the Mountain scene. When it arrives after the stage is on
  // screen, its drawing fades in rather than appearing at once.
  const [SpaceScene, setSpaceScene] = useState(getLoadedSpaceScene);
  const [spaceSceneLate, setSpaceSceneLate] = useState(false);

  useEffect(() => {
    if (!rocketMode || SpaceScene) {
      return;
    }

    let cancelled = false;
    loadSpaceScene().then(
      (scene) => {
        if (!cancelled) {
          setSpaceSceneLate(true);
          setSpaceScene(() => scene);
        }
      },
      () => {
        // The copy stays on the plain sky of the stage; the chunk failure
        // itself is handled by the preload-error recovery.
      },
    );

    return () => {
      cancelled = true;
    };
  }, [rocketMode, SpaceScene]);

  // The hero copy, shared by the four themes: a label, the name of the site,
  // its introduction, and the Space signal. home.css sets its type; each
  // scene places the block. The length of the name goes with it: the
  // stylesheet sizes the name so it holds on one line, whatever the language.
  // A scene's caption is not part of the block, which a scene may move and
  // fade: it follows it, and home.css stands it at the foot of the scene.
  const heroContent = (
    <>
      <div
        className="hero-content"
        style={{ "--hero-title-chars": title.length } as CSSProperties}
      >
        <p className="hero-subtitle meta-inline">
          {/* A line breaks between two whole items only (each holds
              together, home.css), where the <wbr> allows it: the label
              then balances its two lines, never one word alone. */}
          {subtitle.split(" / ").map((part, index) => (
            <Fragment key={part}>
              {index > 0 ? <wbr /> : null}
              <span>{part}</span>
            </Fragment>
          ))}
        </p>
        <h1 className="hero-title">
          <span className="hero-title-text">{title}</span>
        </h1>
        {standfirst ? <p className="hero-standfirst">{standfirst}</p> : null}
        {signal ? (
          <div className="hero-signal-slot" aria-live="polite">
            <a className="hero-signal" href="#rocket-logbook">
              {signal}
            </a>
          </div>
        ) : null}
      </div>
      {plate ? (
        // The caption describes a drawing that is itself hidden from
        // assistive technology, and its cue only makes sense on screen.
        <p className="hero-plate" aria-hidden="true">
          <span className="hero-plate-label">{plate.label}</span>
          <span className="hero-plate-caption">
            {plate.caption} <span className="hero-plate-cue">{plate.cue}</span>
          </span>
        </p>
      ) : null}
    </>
  );

  if (mountainMode) {
    return (
      <section className="mountain-camera-shell">
        <div className="mountain-camera-sticky">
          <section
            key="mountain-camera"
            className="parallax-container mountain-camera-stage"
            data-hero-theme={themeMode}
          >
            {MountainScene ? (
              <MountainScene
                compact={isCompactLayout}
                late={mountainSceneLate}
                isReducedMotion={isReducedMotion}
              />
            ) : null}
            {heroContent}
          </section>
        </div>
      </section>
    );
  }

  if (rocketMode) {
    return (
      <section className="rocket-camera-shell">
        <div className="rocket-camera-sticky">
          <section
            key="rocket-camera"
            className="parallax-container rocket-camera-stage"
            data-hero-theme={themeMode}
          >
            {SpaceScene ? (
              <SpaceScene
                compact={isCompactLayout}
                late={spaceSceneLate}
                isReducedMotion={isReducedMotion}
              />
            ) : null}
            {heroContent}
          </section>
        </div>
      </section>
    );
  }

  // Light and Dark have no scene: a masthead, with the course of the Trail
  // scene drawn as a contour map beside the name.
  return (
    <section
      className="parallax-container simple-theme-hero"
      data-hero-theme={themeMode}
    >
      <MastheadMap />
      {heroContent}
    </section>
  );
}
