import { Component } from "react";
import type { ThemeMode } from "../../app/providers/ThemeProvider";

// The roots of the three heroes of ParallaxHero, the Space logbook
// (RocketLogbook) and the sticky header (GlobalHeader).
const HERO_SELECTOR =
  ".mountain-camera-shell, .rocket-camera-shell, .simple-theme-hero";
const LOGBOOK_ID = "rocket-logbook";
const HEADER_SELECTOR = ".global-header";

type HeroKind = "masthead" | "mountain" | "rocket";

type Place =
  /** At the hero: the scroll offset they had. */
  | { at: "hero"; scrollY: number }
  /** Further down: a block that outlives the change, and where it stood. */
  | { at: "block"; block: Element; top: number };

type ThemeSwitchPlaceProps = { themeMode: ThemeMode };

function heroKind(mode: ThemeMode): HeroKind {
  return mode === "mountain" || mode === "rocket" ? mode : "masthead";
}

function headerFoot(): number {
  return document.querySelector(HEADER_SELECTOR)?.getBoundingClientRect().bottom ?? 0;
}

/** The reader is at the hero while its foot is below the middle of the
    window, or less than half of it has gone under the header. */
function holdsReader(hero: Element, foot: number): boolean {
  const { top, bottom, height } = hero.getBoundingClientRect();
  return bottom > window.innerHeight / 2 || foot - top < height / 2;
}

/**
 * Where the reader of the index lands when they change the theme.
 *
 * A theme can bring a hero of another height (the masthead of Light and Dark
 * is under half a window, the Trail and Space scenes run for about two), and
 * Space alone opens its logbook under its scene. Left to itself, the browser
 * keeps the scroll offset, or a node of the hero that is about to go: a
 * reader looking at a scene landed in the middle of the list, and a reader in
 * the list could be thrown a screen up or down.
 *
 * This component draws nothing. It reads the page just before React swaps the
 * hero (`getSnapshotBeforeUpdate`, which no hook replaces) and puts the reader
 * back just after, before the browser paints:
 * - at the hero, they stay at the hero: at the same offset if the new one
 *   still holds them there, at its top otherwise;
 * - in the Space logbook, which the other themes do not have, they land on
 *   the list that followed it: where it stood if it was in the window, under
 *   the header otherwise;
 * - further down, the block in the middle of the window stays where it was.
 * Light and Dark share the masthead: between them nothing moves.
 */
export class ThemeSwitchPlace extends Component<ThemeSwitchPlaceProps> {
  getSnapshotBeforeUpdate(previous: Readonly<ThemeSwitchPlaceProps>): Place | null {
    if (heroKind(previous.themeMode) === heroKind(this.props.themeMode)) {
      return null;
    }

    const hero = document.querySelector(HERO_SELECTOR);
    if (!hero) {
      return null;
    }

    const foot = headerFoot();
    if (holdsReader(hero, foot)) {
      return { at: "hero", scrollY: window.scrollY };
    }

    const middle = window.innerHeight / 2;
    const logbook = document.getElementById(LOGBOOK_ID);
    // Documents without layout (jsdom) have no hit testing.
    const block =
      "elementFromPoint" in document
        ? document.elementFromPoint(window.innerWidth / 2, middle)
        : null;

    if (logbook) {
      const { top, bottom } = logbook.getBoundingClientRect();
      const inLogbook = top < middle && bottom > middle;
      if (inLogbook || (block && block.contains(logbook))) {
        const list = logbook.nextElementSibling;
        if (!list) {
          return null;
        }
        const listTop = list.getBoundingClientRect().top;
        return {
          at: "block",
          block: list,
          top: listTop < window.innerHeight ? listTop : foot,
        };
      }
    }

    if (!block || block === document.documentElement || block === document.body) {
      return null;
    }

    return { at: "block", block, top: block.getBoundingClientRect().top };
  }

  componentDidUpdate(
    _previous: Readonly<ThemeSwitchPlaceProps>,
    _state: unknown,
    place: Place | null,
  ) {
    if (!place) {
      return;
    }

    if (place.at === "hero") {
      window.scrollTo(0, place.scrollY);
      const hero = document.querySelector(HERO_SELECTOR);
      if (!hero || !holdsReader(hero, headerFoot())) {
        window.scrollTo(0, 0);
      }
      return;
    }

    if (!place.block.isConnected) {
      return;
    }

    const shift = place.block.getBoundingClientRect().top - place.top;
    if (Math.abs(shift) >= 1) {
      window.scrollTo(0, window.scrollY + shift);
    }
  }

  render() {
    return null;
  }
}
