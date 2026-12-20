import { Component, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { HorizonRidges } from "../../features/posts/HorizonRidges";
import {
  getLoadedMountainScene,
  loadMountainScene,
} from "./parallax/loadMountainScene";
import { useMountainFraming } from "./parallax/mountainFraming";
import { getLoadedSpaceScene, loadSpaceScene } from "./parallax/loadSpaceScene";
import { useSpaceFraming } from "./parallax/spaceFraming";
import type { ThemeMode } from "../../app/providers/ThemeProvider";

const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";

function matchesMediaQuery(query: string): boolean {
  if (typeof window === "undefined" || !window.matchMedia) {
    return false;
  }

  return window.matchMedia(query).matches;
}

/**
 * The signal's words, what follows its slashes kept on one line: where the
 * link wraps (phones), the line breaks after "//", never between the count
 * and its noun. The link's name does not change.
 */
function signalWords(signal: string): ReactNode {
  const at = signal.indexOf(" // ");
  if (at < 0) {
    return signal;
  }

  return (
    <>
      {signal.slice(0, at + 4)}
      <span className="hero-signal-tail">{signal.slice(at + 4)}</span>
    </>
  );
}

type ParallaxHeroProps = {
  themeMode: ThemeMode;
  title: string;
  subtitle: string;
  signal?: string | undefined;
  /** The Light and Dark masthead's margin text, beside the title. */
  intro?: ReactNode;
};

/** The outer element of each hero: the masthead and the two scene shells. */
const HERO_ROOT_SELECTOR =
  ".simple-theme-hero, .mountain-camera-shell, .rocket-camera-shell";

function heroKind(mode: ThemeMode): string {
  return mode === "mountain" || mode === "rocket" ? mode : "masthead";
}

type HeroPlaceProps = { themeMode: ThemeMode; children: ReactNode };

/**
 * A change of theme swaps the hero for one of another height: the Light and
 * Dark masthead is shorter than the window, each scene is several windows
 * tall. A reader further down keeps the posts they were looking at where they
 * were (the browser's scroll anchoring; home.css leaves the heroes out of the
 * anchor choice). A reader still at the hero (most of the window on it, or
 * less than half of it scrolled by) would be left somewhere inside the new
 * one or past it: the new hero starts from its top. Light and Dark share the
 * masthead, so switching between them moves nothing.
 */
class HeroPlace extends Component<HeroPlaceProps> {
  getSnapshotBeforeUpdate(previous: Readonly<HeroPlaceProps>): boolean {
    if (heroKind(previous.themeMode) === heroKind(this.props.themeMode)) {
      return false;
    }

    // Read before the swap: the outgoing hero is still in the document.
    const hero = document.querySelector(HERO_ROOT_SELECTOR);
    if (!hero) {
      return false;
    }

    const { top, bottom, height } = hero.getBoundingClientRect();
    return bottom > window.innerHeight / 2 || -top < height / 2;
  }

  componentDidUpdate(
    _previous: Readonly<HeroPlaceProps>,
    _state: unknown,
    atHero: boolean,
  ) {
    if (atHero) {
      window.scrollTo(0, 0);
    }
  }

  render() {
    return this.props.children;
  }
}

export function ParallaxHero(props: ParallaxHeroProps) {
  return (
    <HeroPlace themeMode={props.themeMode}>
      <ThemeHero {...props} />
    </HeroPlace>
  );
}

function ThemeHero({
  themeMode,
  title,
  subtitle,
  signal,
  intro,
}: ParallaxHeroProps) {
  const mountainShellRef = useRef<HTMLElement | null>(null);
  const mountainStageRef = useRef<HTMLElement | null>(null);
  const rocketShellRef = useRef<HTMLElement | null>(null);
  const rocketStageRef = useRef<HTMLElement | null>(null);
  const [isReducedMotion, setIsReducedMotion] = useState(() =>
    matchesMediaQuery(REDUCED_MOTION_QUERY),
  );

  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) {
      return;
    }

    const reducedMotionMedia = window.matchMedia(REDUCED_MOTION_QUERY);

    const handleReducedMotionChange = (event: MediaQueryListEvent) => {
      setIsReducedMotion(event.matches);
    };

    setIsReducedMotion(reducedMotionMedia.matches);

    reducedMotionMedia.addEventListener("change", handleReducedMotionChange);

    return () => {
      reducedMotionMedia.removeEventListener(
        "change",
        handleReducedMotionChange,
      );
    };
  }, []);

  const mountainMode = themeMode === "mountain";
  const rocketMode = themeMode === "rocket";

  // A scene drives itself (its camera travels in its chunk) and reads the
  // shell and stage from their refs in its layout effects. Those run before
  // the refs of the elements around it are set, so the scene mounts once the
  // stage of this theme is in place: the state set here re-renders before
  // the browser paints, and the first frame is still the right one.
  const [stagedTheme, setStagedTheme] = useState<ThemeMode | null>(null);
  useLayoutEffect(() => {
    setStagedTheme(themeMode);
  }, [themeMode]);
  const stageInPlace = stagedTheme === themeMode;

  // The scene carries its own geometry and its camera, so only Mountain
  // visitors download them. It is held in state rather than behind `lazy` + Suspense: React delays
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

  // The trail scene has its own crops (mountainFraming.ts): a portrait crop
  // for upright screens and a low one for landscape phones.
  const mountainFraming = useMountainFraming(mountainMode);

  // The Space scene: its own chunk (with its camera and course), loaded and
  // framed the same way.
  const [SpaceScene, setSpaceScene] = useState(getLoadedSpaceScene);

  useEffect(() => {
    if (!rocketMode || SpaceScene) {
      return;
    }

    let cancelled = false;
    loadSpaceScene().then(
      (scene) => {
        if (!cancelled) {
          setSpaceScene(() => scene);
        }
      },
      () => {
        // The copy stays on the plain sky; the chunk failure itself is
        // handled by the preload-error recovery.
      },
    );

    return () => {
      cancelled = true;
    };
  }, [rocketMode, SpaceScene]);

  const spaceFraming = useSpaceFraming(rocketMode);

  // A title longer than "Morgan's Blog" ("Le blog de Morgan") takes the
  // smaller hero size where the stylesheet sets one (home.css).
  const heroContent = (
    <div className="hero-content">
      <h1 className={`hero-title${title.length > 14 ? " hero-title-long" : ""}`}>
        {title}
      </h1>
      <p className="hero-subtitle">{subtitle}</p>
      {signal ? (
        <div className="hero-signal-slot" aria-live="polite">
          {/* A ring before the words and an arrow down to the Logbook after
              them; the link's name is the words alone. */}
          <a className="hero-signal" href="#rocket-logbook">
            <svg
              className="hero-signal-ring"
              viewBox="0 0 14 14"
              aria-hidden="true"
              focusable="false"
            >
              <circle cx="7" cy="7" r="5" />
            </svg>
            <span className="hero-signal-text">{signalWords(signal)}</span>
            <svg
              className="hero-signal-arrow"
              viewBox="0 0 14 14"
              aria-hidden="true"
              focusable="false"
            >
              <path d="M7 1.5v11M2.8 8.3 7 12.5l4.2-4.2" />
            </svg>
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
            data-framing={mountainFraming}
            ref={mountainStageRef}
          >
            {MountainScene && stageInPlace ? (
              <MountainScene
                shellRef={mountainShellRef}
                stageRef={mountainStageRef}
                isReducedMotion={isReducedMotion}
                framing={mountainFraming}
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
      <section className="rocket-camera-shell" ref={rocketShellRef}>
        <div className="rocket-camera-sticky">
          <section
            key="rocket-camera"
            className="parallax-container rocket-camera-stage"
            data-hero-theme={themeMode}
            data-framing={spaceFraming}
            ref={rocketStageRef}
          >
            {SpaceScene && stageInPlace ? (
              <SpaceScene
                shellRef={rocketShellRef}
                stageRef={rocketStageRef}
                isReducedMotion={isReducedMotion}
                framing={spaceFraming}
              />
            ) : null}
            {heroContent}
          </section>
        </div>
      </section>
    );
  }

  // Light and Dark: a masthead on the page's grid, the title on eight columns
  // and the margin text on four, over a low horizon.
  return (
    <section className="simple-theme-hero" data-hero-theme={themeMode}>
      <div className="container simple-hero-grid">
        {heroContent}
        {intro ? <div className="simple-hero-intro">{intro}</div> : null}
      </div>
      <HorizonRidges className="simple-hero-horizon" />
    </section>
  );
}
