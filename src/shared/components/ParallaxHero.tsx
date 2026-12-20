import {
  Fragment,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import {
  getLoadedMountainScene,
  loadMountainScene,
} from "./parallax/loadMountainScene";
import { loadSpacePlate } from "./parallax/loadSpacePlate";
import {
  getLoadedSpaceScene,
  loadSpaceScene,
} from "./parallax/loadSpaceScene";
import { useMultiplaneCamera } from "./parallax/useMultiplaneCamera";
import { useRocketCamera } from "./parallax/useRocketCamera";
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

export type HeroFigure = {
  label: string;
  value: number;
};

type ParallaxHeroProps = {
  themeMode: ThemeMode;
  title: string;
  subtitle: string;
  // The Space link to the Logbook. Its count and noun come wrapped in
  // span.hero-signal-count, which scene-space.css keeps on one line.
  signal?: ReactNode | undefined;
  // One sentence on who writes, under the tagline.
  about?: string | undefined;
  // The numerals of the Light and Dark masthead (posts, topics, languages).
  // The scenes do not show them.
  figures?: readonly HeroFigure[] | undefined;
};

// The masthead sizes the title from its length: Inter 600 at the nameplate's
// tracking averages 0.444em per character on the two site titles; 0.46
// leaves 4% of air so the title never runs into the figures.
const NAMEPLATE_EM_PER_CHARACTER = 0.46;

export function ParallaxHero({
  themeMode,
  title,
  subtitle,
  signal,
  about,
  figures,
}: ParallaxHeroProps) {
  const mountainShellRef = useRef<HTMLElement | null>(null);
  const mountainStageRef = useRef<HTMLElement | null>(null);
  const rocketShellRef = useRef<HTMLElement | null>(null);
  const rocketStageRef = useRef<HTMLElement | null>(null);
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

  // The scene carries its own geometry, so only Mountain visitors download
  // it. It is held in state rather than behind `lazy` + Suspense: React delays
  // the reveal of suspended content by about 300 ms, which showed as an empty
  // stage even when the chunk was already there.
  const [MountainScene, setMountainScene] = useState(getLoadedMountainScene);

  useEffect(() => {
    if (!mountainMode || MountainScene) {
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
  }, [mountainMode, MountainScene]);

  // The Space scene is loaded the same way, so only Space visitors download
  // it. Its plate's geometry is a chunk of its own, asked for beside it rather
  // than once the scene has arrived (the app entry does the same at boot).
  const [SpaceScene, setSpaceScene] = useState(getLoadedSpaceScene);

  useEffect(() => {
    if (!rocketMode || SpaceScene) {
      return;
    }

    let cancelled = false;
    loadSpacePlate().catch(() => undefined);
    loadSpaceScene().then(
      (scene) => {
        if (!cancelled) {
          setSpaceScene(() => scene);
        }
      },
      () => {
        // The copy stays on the plain stage; the chunk failure itself is
        // handled by the preload-error recovery.
      },
    );

    return () => {
      cancelled = true;
    };
  }, [rocketMode, SpaceScene]);

  const { attach: attachMountainScene } = useMultiplaneCamera({
    shellRef: mountainShellRef,
    stageRef: mountainStageRef,
    enabled: mountainMode,
    isReducedMotion,
    compactLayout: isCompactLayout,
  });

  const { attach: attachSpaceScene } = useRocketCamera({
    shellRef: rocketShellRef,
    stageRef: rocketStageRef,
    enabled: rocketMode,
    isReducedMotion,
    compactLayout: isCompactLayout,
  });

  const isSceneHero = mountainMode || rocketMode;
  // "Engineering / Running / Evolution": the slashes are drawn lighter than
  // the words, and stay in the text so the line reads the same. A narrow line
  // breaks before a slash (a no-break space ties it to the word after), never
  // inside "Course à pied".
  const taglineParts = subtitle.split(" / ");

  const heroContent = (
    <div className="hero-content">
      <h1
        className="hero-title"
        style={
          {
            "--hero-title-ems": (
              title.length * NAMEPLATE_EM_PER_CHARACTER
            ).toFixed(2),
          } as CSSProperties
        }
      >
        {title}
      </h1>
      <div className="hero-meta">
        <p className="hero-subtitle">
          {/* A slash stays with the part it introduces, so a tagline that
              must break carries it to the next line ("/ Evolution"). The
              space before it carries the slash's leading room, so the room
              goes with the space at a break and the line starts on the
              slash. */}
          {taglineParts.map((part, index) => (
            <Fragment key={`${index}-${part}`}>
              {index > 0 ? (
                <>
                  <span className="hero-subtitle-gap">{" "}</span>
                  <span className="hero-subtitle-separator">/</span>
                  {"\u00a0"}
                </>
              ) : null}
              <span className="hero-subtitle-part">{part}</span>
            </Fragment>
          ))}
        </p>
        {about ? <p className="hero-about">{about}</p> : null}
      </div>
      {!isSceneHero && figures && figures.length > 0 ? (
        <dl className="hero-figures">
          {figures.map((figure) => (
            <div key={figure.label} className="hero-figure">
              <dt>{figure.label}</dt>
              <dd>{figure.value}</dd>
            </div>
          ))}
        </dl>
      ) : null}
      {signal ? (
        <div className="hero-signal-slot" aria-live="polite">
          <a className="hero-signal" href="#rocket-logbook">
            {signal}
          </a>
        </div>
      ) : null}
    </div>
  );

  if (mountainMode) {
    return (
      <section className="mountain-camera-shell" ref={mountainShellRef}>
        <div className="mountain-camera-sticky">
          <section
            key="mountain-camera"
            className="parallax-container mountain-camera-stage"
            data-hero-theme={themeMode}
            ref={mountainStageRef}
          >
            {MountainScene ? (
              <MountainScene onReady={attachMountainScene} />
            ) : null}
            {heroContent}
          </section>
        </div>
      </section>
    );
  }

  if (rocketMode) {
    return (
      <section className="rocket-camera-shell" ref={rocketShellRef}>
        <div className="rocket-camera-sticky">
          <section
            key="rocket-camera"
            className="parallax-container rocket-camera-stage"
            data-hero-theme={themeMode}
            ref={rocketStageRef}
          >
            {/* The stage is sized by the stylesheet, so nothing moves when
                the scene arrives: it fills the stage (position: absolute). */}
            {SpaceScene ? <SpaceScene onReady={attachSpaceScene} /> : null}
            {heroContent}
          </section>
        </div>
      </section>
    );
  }

  // Light and Dark: a typographic masthead, no drawing.
  return (
    <section className="simple-theme-hero" data-hero-theme={themeMode}>
      {heroContent}
    </section>
  );
}
