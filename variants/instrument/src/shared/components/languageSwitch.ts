import { useSyncExternalStore } from "react";
import type { PostLocale } from "../../features/posts/content";

/**
 * A change of language between the click and the moment the page shows the
 * other language. On an article the switch is a held transition: the
 * departing text stays on screen until the other language's text has
 * loaded (PostPage.tsx), which on a slow connection takes seconds. Meanwhile
 * the language control shows the reader's choice and the article says it
 * is busy, so a tap is acknowledged at once.
 */
let pendingLocale: PostLocale | null = null;
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function setPendingLocale(locale: PostLocale | null) {
  if (pendingLocale === locale) {
    return;
  }
  pendingLocale = locale;
  listeners.forEach((listener) => listener());
}

/** The language the reader has asked for and is not on screen yet, if any. */
export function usePendingLocale(): PostLocale | null {
  return useSyncExternalStore(subscribe, () => pendingLocale, () => null);
}

/**
 * What the page on screen does to get another language ready before the
 * reader asks for it: an article starts loading the other language's text
 * when a pointer comes near the control or the keyboard reaches it, so the
 * switch itself is nearly always immediate.
 */
let preloader: ((locale: PostLocale) => void) | null = null;

export function registerLocalePreloader(preload: (locale: PostLocale) => void) {
  preloader = preload;
  return () => {
    if (preloader === preload) {
      preloader = null;
    }
  };
}

export function preloadLocale(locale: PostLocale) {
  preloader?.(locale);
}
