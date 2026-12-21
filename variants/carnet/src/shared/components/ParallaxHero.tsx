import { useEffect, useState, type ReactNode } from "react";
import {
  getLoadedSpaceHero,
  getLoadedTrailHero,
  loadSpaceHero,
  loadTrailHero,
} from "./parallax/loadSceneHeroes";
import { SpaceStage, TrailStage } from "./parallax/SceneStages";
import { useTrailCompactLayout } from "./parallax/trailLayout";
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

/**
 * The Space signal ("Signal detected // 3 personal transmissions") in two
 * runs that each keep to one line, so a narrow column breaks it after the
 * slashes, never between the count and its noun. The words, and so the
 * link's name, are unchanged.
 */
function SignalWords({ signal }: { signal: string }) {
  const split = signal.indexOf("// ");
  if (split < 0) {
    return signal;
  }
  // One item for the link's flex box, the two runs and their space inside it.
  return (
    <span className="hero-signal-text">
      <span className="hero-signal-run">{signal.slice(0, split + 2)}</span>{" "}
      <span className="hero-signal-run">{signal.slice(split + 3)}</span>
    </span>
  );
}

type ParallaxHeroProps = {
  themeMode: ThemeMode;
  title: string;
  subtitle: string;
  signal?: string | undefined;
  /** A label above the title over a scene, in the margin of the light and dark masthead. */
  kicker?: string | undefined;
  /** The scroll hint over the Trail and Space scenes (decorative). */
  cue?: string | undefined;
  /** Light and dark masthead only: the margin note, a paragraph under the subtitle, a figure beside them. */
  note?: ReactNode;
  bio?: string | undefined;
  figure?: ReactNode;
};

export function ParallaxHero({
  themeMode,
  title,
  subtitle,
  signal,
  kicker,
  cue,
  note,
  bio,
  figure,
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

  // The Trail and Space heroes (their plates, journeys and cameras) are
  // chunks of their own, so only the readers of that theme download them.
  // Each is held in state rather than behind `lazy` + Suspense: React delays
  // the reveal of suspended content by about 300 ms, which showed as an empty
  // stage even when the chunk was already there. Until it arrives, the stage
  // is set without its plate (SceneStages.tsx).
  const [TrailHero, setTrailHero] = useState(getLoadedTrailHero);
  const [SpaceHero, setSpaceHero] = useState(getLoadedSpaceHero);

  useEffect(() => {
    if (!mountainMode || TrailHero) {
      return;
    }

    let cancelled = false;
    loadTrailHero().then(
      (hero) => {
        if (!cancelled) {
          setTrailHero(() => hero);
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
  }, [mountainMode, TrailHero]);

  useEffect(() => {
    if (!rocketMode || SpaceHero) {
      return;
    }

    let cancelled = false;
    loadSpaceHero().then(
      (hero) => {
        if (!cancelled) {
          setSpaceHero(() => hero);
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
  }, [rocketMode, SpaceHero]);

  // The Trail plate turns compact in a squarer window than the Space one
  // does: a wide plate shows the whole sheet (TRAIL_COMPACT_LAYOUT_QUERY).
  const isTrailCompact = useTrailCompactLayout();

  // The hero copy of the four themes. Over a scene it carries the kicker and
  // the scroll hint; on the light and dark masthead the kicker moves to the
  // margin and a paragraph follows the subtitle. Typography in home.css; each
  // scene places the block from its own stylesheet.
  const sceneTheme = mountainMode || rocketMode;
  const heroContent = (
    <div className="hero-content">
      {kicker && sceneTheme ? <p className="hero-kicker">{kicker}</p> : null}
      <h1 className="hero-title">{title}</h1>
      <p className="hero-subtitle">{subtitle}</p>
      {bio && !sceneTheme ? <p className="hero-bio">{bio}</p> : null}
      {cue && sceneTheme ? (
        <p className="hero-cue" aria-hidden="true">
          {cue}
          <svg
            className="hero-cue-icon"
            viewBox="0 0 16 16"
            focusable="false"
          >
            <path d="M8 2.5V13M4 9l4 4 4-4" />
          </svg>
        </p>
      ) : null}
      {signal ? (
        <div className="hero-signal-slot" aria-live="polite">
          <a className="hero-signal" href="#rocket-logbook">
            <SignalWords signal={signal} />
          </a>
        </div>
      ) : null}
    </div>
  );

  if (mountainMode) {
    return TrailHero ? (
      <TrailHero
        themeMode={themeMode}
        heroContent={heroContent}
        compact={isTrailCompact}
        isReducedMotion={isReducedMotion}
      />
    ) : (
      <TrailStage compact={isTrailCompact} themeMode={themeMode} heroContent={heroContent} />
    );
  }

  if (rocketMode) {
    return SpaceHero ? (
      <SpaceHero
        themeMode={themeMode}
        heroContent={heroContent}
        compact={isCompactLayout}
        isReducedMotion={isReducedMotion}
      />
    ) : (
      <SpaceStage compact={isCompactLayout} themeMode={themeMode} heroContent={heroContent} />
    );
  }

  // Light and dark: a title page on plain paper. The margin column holds the
  // kicker and the note, the main column the hero copy and the figure.
  return (
    <section
      className="parallax-container simple-theme-hero"
      data-hero-theme={themeMode}
    >
      <div className="masthead container">
        <div className="masthead-spread spread">
          <div className="masthead-margin">
            {kicker ? <p className="label">{kicker}</p> : null}
            {note ? <p className="note masthead-note">{note}</p> : null}
          </div>
          <div className="masthead-main">
            {heroContent}
            {figure ? <div className="masthead-figure">{figure}</div> : null}
          </div>
        </div>
      </div>
    </section>
  );
}
