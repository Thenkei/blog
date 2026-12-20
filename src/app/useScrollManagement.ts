import { createContext, useContext, useEffect, useLayoutEffect, useRef } from "react";
import { NavigationType, useLocation, useNavigationType } from "react-router-dom";

const STORAGE_KEY = "blog:scroll-positions";
const MAX_STORED_POSITIONS = 60;
/** Routes are lazy: the page is rarely tall enough on the first frame. */
const RESTORE_TIMEOUT_MS = 2500;
const INTERRUPTING_EVENTS = ["wheel", "touchstart", "keydown", "mousedown"] as const;

export type ScrollNavigationState = {
  /** Keep the reader where they are, e.g. when only the language changes. */
  preserveScroll?: boolean;
};

/**
 * How the current location was opened: at the top of the page ("top"), or at
 * a position that was kept or restored ("kept": back, forward, a reload, a
 * language switch, a filter change, an in-page anchor).
 */
export type ScrollArrival = "top" | "kept";

type ScrollArrivalRef = { readonly current: ScrollArrival };

const ScrollArrivalContext = createContext<ScrollArrivalRef>({ current: "top" });

/** Hands the value returned by `useScrollManagement` to the pages. */
export const ScrollArrivalProvider = ScrollArrivalContext.Provider;

/**
 * For a page that scrolls to an anchor of its own when it is opened. Read
 * `.current` from an effect, and only move the reader when it says "top":
 * otherwise the scroll manager has just put them back where they were.
 */
export function useScrollArrival(): ScrollArrivalRef {
  return useContext(ScrollArrivalContext);
}

type LocationSnapshot = {
  key: string;
  pathname: string;
  search: string;
};

function readStoredPositions(): Map<string, number> {
  try {
    const raw = window.sessionStorage.getItem(STORAGE_KEY);
    const entries: unknown = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(entries)) {
      return new Map();
    }

    return new Map(
      entries.filter(
        (entry): entry is [string, number] =>
          Array.isArray(entry) &&
          typeof entry[0] === "string" &&
          typeof entry[1] === "number",
      ),
    );
  } catch {
    // Storage can be disabled or hold stale data; both mean "start at the top".
    return new Map();
  }
}

function writeStoredPositions(positions: Map<string, number>): void {
  try {
    const recent = Array.from(positions).slice(-MAX_STORED_POSITIONS);
    window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(recent));
  } catch {
    // Losing the position of a past page is not worth surfacing.
  }
}

function isReloadOrHistoryTraversal(): boolean {
  const [entry] = window.performance?.getEntriesByType?.("navigation") ?? [];
  const type = (entry as PerformanceNavigationTiming | undefined)?.type;
  return type === "reload" || type === "back_forward";
}

/** Focus nobody holds: the page, or an element gone with the previous page. */
function isFocusUnclaimed(active: Element | null): boolean {
  return (
    !active ||
    active === document.body ||
    active === document.documentElement ||
    !active.isConnected
  );
}

const FOCUSABLE = "a[href], button, input, select, textarea, summary, [tabindex]";

/**
 * Moves the focus, without scrolling, to the element `find` returns once the
 * lazy route has drawn it, as long as `mayTake` says the reader has not put
 * the focus somewhere in the meantime. A heading or section takes the focus
 * for the time it holds it only (`data-route-focus`, no ring: base.css).
 * Returns a function that gives up.
 */
function focusWhenReady(
  find: () => HTMLElement | null,
  mayTake: () => boolean,
): () => void {
  const deadline = Date.now() + RESTORE_TIMEOUT_MS;
  let frame: number | null = null;

  const attempt = () => {
    frame = null;
    if (!mayTake()) {
      return;
    }
    const target = find();
    if (!target) {
      if (Date.now() < deadline) {
        frame = window.requestAnimationFrame(attempt);
      }
      return;
    }
    if (!target.matches(FOCUSABLE)) {
      target.setAttribute("tabindex", "-1");
      target.setAttribute("data-route-focus", "");
      target.addEventListener(
        "blur",
        () => {
          target.removeAttribute("tabindex");
          target.removeAttribute("data-route-focus");
        },
        { once: true },
      );
    }
    target.focus({ preventScroll: true });
  };

  attempt();
  return () => {
    if (frame !== null) {
      window.cancelAnimationFrame(frame);
    }
  };
}

/**
 * Where a new page is announced: the anchor the link named, else its title
 * (in `main`, or in the hero above it on the home page), once the page is
 * there. The header holds no heading.
 */
function findArrivalTarget(hash: string): HTMLElement | null {
  if (!document.getElementById("main-content")) {
    return null;
  }
  const anchor = hash ? document.getElementById(decodeURIComponent(hash.slice(1))) : null;
  return (
    anchor ??
    document.querySelector<HTMLElement>("#main-content h1") ??
    document.querySelector<HTMLElement>("h1")
  );
}

/** The link that opened the next page, found again on the page it was on. */
function findOpenedLink(href: string): HTMLElement | null {
  const links = document.querySelectorAll<HTMLElement>("#main-content a[href]");
  for (const link of links) {
    if (link.getAttribute("href") === href && link.getClientRects().length > 0) {
      return link;
    }
  }
  // jsdom lays nothing out: the first match then.
  return Array.from(links).find((link) => link.getAttribute("href") === href) ?? null;
}

/**
 * Owns the window scroll position across client-side navigations:
 *
 * - a new page opens at the top, instead of inheriting the previous scroll;
 * - back/forward (and reload) return to where the reader was, once the lazy
 *   route is tall enough to scroll there;
 * - filter changes, in-page anchors and language switches leave it alone.
 *
 * It moves the focus the same way, since a link that opened a page is gone
 * with it: a new page gives it to its title (or to the anchor the link named),
 * so a screen reader announces the page; back and forward give it to the link
 * the reader had followed from that page, once its place is restored, so the
 * keyboard goes on from the entry they opened. Focus the reader put somewhere
 * themselves is left there.
 *
 * It returns how it opened the current location (`ScrollArrival`), for the
 * pages that scroll to an anchor of their own on arrival.
 *
 * The browser's own restoration runs before lazy content exists, so it lands
 * short; it is switched off while this hook is mounted.
 */
export function useScrollManagement(): ScrollArrivalRef {
  const location = useLocation();
  const navigationType = useNavigationType();
  const positionsRef = useRef<Map<string, number> | null>(null);
  const previousLocationRef = useRef<LocationSnapshot | null>(null);
  const currentKeyRef = useRef(location.key);
  const lastScrollYRef = useRef(0);
  const cancelRestoreRef = useRef<(() => void) | null>(null);
  const isTraversingRef = useRef(false);
  const arrivalRef = useRef<ScrollArrival>("top");
  // For each entry, the link in the page the reader followed from it.
  const openedLinksRef = useRef(new Map<string, string>());
  const cancelFocusRef = useRef<(() => void) | null>(null);

  // The router only keys the entries it creates. A reload and a native anchor
  // click both leave "default", so the path and the hash tell them apart.
  const positionKey = `${location.key}:${location.pathname}${location.hash}`;

  useEffect(() => {
    const { history } = window;
    if (!("scrollRestoration" in history)) {
      return;
    }

    const previous = history.scrollRestoration;
    history.scrollRestoration = "manual";
    return () => {
      history.scrollRestoration = previous;
    };
  }, []);

  useEffect(() => {
    let frame: number | null = null;

    const remember = () => {
      frame = null;
      // While a restoration is pending the page is still growing; the browser
      // clamps the scroll in the meantime and that value must not be saved.
      if (cancelRestoreRef.current || isTraversingRef.current) {
        return;
      }

      lastScrollYRef.current = window.scrollY;
      positionsRef.current?.set(currentKeyRef.current, window.scrollY);
    };

    const handleScroll = () => {
      if (frame === null) {
        frame = window.requestAnimationFrame(remember);
      }
    };

    const persist = () => {
      if (positionsRef.current) {
        writeStoredPositions(positionsRef.current);
      }
    };

    // An anchor click scrolls first and reaches the router a moment later.
    // Until the new location is rendered, the scroll belongs to an entry this
    // hook has not seen yet and must not be saved under the previous one.
    let traversalTimeout: number | null = null;
    const handlePopState = () => {
      isTraversingRef.current = true;
      if (traversalTimeout !== null) {
        window.clearTimeout(traversalTimeout);
      }
      // Safety net for a popstate the router ignores.
      traversalTimeout = window.setTimeout(() => {
        isTraversingRef.current = false;
      }, 300);
    };

    // The link followed from a page, for the way back to it (by mouse or
    // keyboard: Enter on a link is a click too).
    const handleClick = (event: MouseEvent) => {
      const link =
        event.target instanceof Element
          ? event.target.closest("#main-content a[href]")
          : null;
      const href = link?.getAttribute("href");
      if (href) {
        openedLinksRef.current.set(currentKeyRef.current, href);
      }
    };

    window.addEventListener("scroll", handleScroll, { passive: true });
    window.addEventListener("popstate", handlePopState);
    window.addEventListener("pagehide", persist);
    document.addEventListener("click", handleClick, true);
    return () => {
      window.removeEventListener("scroll", handleScroll);
      window.removeEventListener("popstate", handlePopState);
      window.removeEventListener("pagehide", persist);
      document.removeEventListener("click", handleClick, true);
      if (frame !== null) {
        window.cancelAnimationFrame(frame);
      }
      if (traversalTimeout !== null) {
        window.clearTimeout(traversalTimeout);
      }
      persist();
    };
  }, []);

  useLayoutEffect(() => {
    const positions = (positionsRef.current ??= readStoredPositions());
    const previous = previousLocationRef.current;
    isTraversingRef.current = false;
    // React re-runs effects for the same location in StrictMode.
    if (previous?.key === positionKey) {
      return;
    }

    const departingScrollY = lastScrollYRef.current;
    previousLocationRef.current = {
      key: positionKey,
      pathname: location.pathname,
      search: location.search,
    };
    currentKeyRef.current = positionKey;
    cancelRestoreRef.current?.();
    cancelFocusRef.current?.();
    cancelFocusRef.current = null;

    const settle = () => {
      positions.set(positionKey, window.scrollY);
      lastScrollYRef.current = window.scrollY;
    };

    // Each branch below that leaves the reader in place says so; the others
    // go through `restore`, which records where it opens the page.
    arrivalRef.current = "top";

    const restore = (top: number, onSettled?: () => void) => {
      arrivalRef.current = top > 0 ? "kept" : "top";
      if (top <= 0) {
        window.scrollTo(0, 0);
        positions.set(positionKey, 0);
        lastScrollYRef.current = 0;
        onSettled?.();
        return;
      }

      const deadline = Date.now() + RESTORE_TIMEOUT_MS;
      let frame: number | null = null;

      // The page's own height, without the hold below: the body holds the
      // whole app (header, page, footer).
      const pageMaxScroll = () => document.body.scrollHeight - window.innerHeight;

      // The page is often shorter than the place on its first frame (a lazy
      // route, its fallback, a body still loading). Scrolled now, the reader
      // would stop at its end and move again once it has grown, and what
      // draws itself from the scroll as it mounts (a hero scene) would first
      // draw that stop. So the document is held tall enough for the place (a
      // min-height on <html>, below everything), the reader is there from
      // the first frame the page draws, and the hold goes once the page
      // reaches the place itself, or gives up. Scroll anchoring is off for
      // that time: it would keep what the reader sees while waiting (the
      // footer under the fallback) in view as the page grows above it.
      const root = document.documentElement;
      const holdsHeight = pageMaxScroll() < top;
      if (holdsHeight) {
        root.style.minHeight = `${top + window.innerHeight}px`;
        root.style.overflowAnchor = "none";
      }
      window.scrollTo(0, top);

      const release = () => {
        if (frame !== null) {
          window.cancelAnimationFrame(frame);
          frame = null;
        }
        INTERRUPTING_EVENTS.forEach((type) =>
          window.removeEventListener(type, interrupt),
        );
        if (holdsHeight) {
          root.style.removeProperty("min-height");
          root.style.removeProperty("overflow-anchor");
        }
        cancelRestoreRef.current = null;
      };

      // The reader taking over always wins against a pending restoration.
      const interrupt = () => {
        release();
        settle();
      };

      const attempt = () => {
        const maxScroll = pageMaxScroll();
        if (maxScroll < top && Date.now() < deadline) {
          frame = window.requestAnimationFrame(attempt);
          return;
        }

        frame = null;
        window.scrollTo(0, Math.min(top, Math.max(maxScroll, 0)));
        release();
        settle();
        onSettled?.();
      };

      INTERRUPTING_EVENTS.forEach((type) =>
        window.addEventListener(type, interrupt, { passive: true }),
      );
      // A newer navigation abandons this one without recording a position:
      // the target it was waiting for is still the right one for this entry.
      positions.set(positionKey, top);
      cancelRestoreRef.current = release;
      attempt();
    };

    const state = location.state as ScrollNavigationState | null;
    const saved = positions.get(positionKey);

    if (!previous) {
      // First render of the session entry: only a reload or a history
      // traversal has a position worth returning to.
      if (saved !== undefined && !location.hash && isReloadOrHistoryTraversal()) {
        restore(saved);
      }
      return;
    }

    if (navigationType === NavigationType.Pop) {
      const openedLink = openedLinksRef.current.get(positionKey);
      const refocus = openedLink
        ? () => {
            cancelFocusRef.current = focusWhenReady(
              () => findOpenedLink(openedLink),
              () => isFocusUnclaimed(document.activeElement),
            );
          }
        : undefined;
      if (saved !== undefined) {
        restore(saved, refocus);
      } else if (location.hash) {
        // An unseen entry with a hash is an in-page anchor the browser has
        // already scrolled to.
        arrivalRef.current = "kept";
        settle();
      } else {
        restore(0, refocus);
      }
      return;
    }

    if (state?.preserveScroll) {
      restore(departingScrollY);
      // Kept even at the very top: the reader asked to stay where they are.
      arrivalRef.current = "kept";
      return;
    }

    const isSamePage =
      previous.pathname === location.pathname &&
      previous.search === location.search;

    if (previous.pathname !== location.pathname) {
      // Hash targets on the new page are scrolled to by the page itself once
      // its content exists; start from the top either way.
      restore(0);
      // The followed link, or the focus it left behind, goes to the new page.
      const departingFocus = document.activeElement;
      if (isFocusUnclaimed(departingFocus) || departingFocus?.matches("a[href]")) {
        const hash = location.hash;
        cancelFocusRef.current = focusWhenReady(
          () => findArrivalTarget(hash),
          () =>
            document.activeElement === departingFocus ||
            isFocusUnclaimed(document.activeElement),
        );
      }
    } else if (isSamePage && navigationType === NavigationType.Push && !location.hash) {
      // Following a link to the page already open, e.g. the site title.
      restore(0);
    } else {
      // Filters and in-page anchors keep the reader where they are.
      arrivalRef.current = "kept";
      settle();
    }
  }, [
    location.hash,
    location.pathname,
    location.search,
    location.state,
    navigationType,
    positionKey,
  ]);

  useEffect(
    () => () => {
      // Forget the last location too, so a remount (including the StrictMode
      // one) evaluates its entry again instead of treating it as handled.
      cancelRestoreRef.current?.();
      cancelFocusRef.current?.();
      previousLocationRef.current = null;
    },
    [],
  );

  return arrivalRef;
}
