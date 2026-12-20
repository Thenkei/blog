import { Component, type ReactNode, type RefObject } from "react";
import {
  measureReadingPlace,
  scrollToReadingPlace,
  type ReadingPlace,
} from "./readingPlace";
import { readReadingLine } from "./useReadingEngine";

type ReadingPlaceKeeperProps = {
  articleRef: RefObject<HTMLElement | null>;
  locale: string;
  slug: string;
  /** Whether the body of this locale and slug is on the page. */
  ready: boolean;
  children: ReactNode;
};

type PendingPlace = { locale: string; slug: string; place: ReadingPlace };

function readBody(articleRef: RefObject<HTMLElement | null>): HTMLElement | null {
  return articleRef.current?.querySelector<HTMLElement>(".post-document") ?? null;
}

/**
 * Keeps the reader's place in the text when the article changes language.
 * The scroll manager puts the window back at the same height, which is
 * another passage in the other language (longer or shorter above it); this
 * measures the place in the departing body just before it leaves the page
 * and, once the other language's body is ready, scrolls to the same place
 * in it (see `readingPlace.ts`).
 *
 * A class: the place has to be read from the departing body, and only
 * `getSnapshotBeforeUpdate` runs between the render of the other language
 * and the moment its body replaces the first in the page.
 */
export class ReadingPlaceKeeper extends Component<ReadingPlaceKeeperProps> {
  private pending: PendingPlace | null = null;
  private frame: number | null = null;

  getSnapshotBeforeUpdate(previous: ReadingPlaceKeeperProps): ReadingPlace | null {
    const { locale, slug } = this.props;
    if (previous.slug !== slug || previous.locale === locale || !previous.ready) {
      return null;
    }
    const body = readBody(previous.articleRef);
    return body ? measureReadingPlace(body, readReadingLine()) : null;
  }

  componentDidUpdate(
    _previous: ReadingPlaceKeeperProps,
    _state: unknown,
    place: ReadingPlace | null,
  ): void {
    const { articleRef, locale, slug, ready } = this.props;
    if (place) {
      this.pending = { locale, slug, place };
    }
    const pending = this.pending;
    if (!pending) {
      return;
    }
    if (pending.locale !== locale || pending.slug !== slug) {
      // The reader moved on before the body arrived.
      this.pending = null;
      return;
    }
    if (!ready || !readBody(articleRef)) {
      return;
    }
    this.pending = null;
    // On the next frame, before it is painted: the page finishes the body
    // (its listings) in the effects that follow this update.
    this.cancelFrame();
    this.frame = window.requestAnimationFrame(() => {
      this.frame = null;
      const body = readBody(articleRef);
      if (body) {
        scrollToReadingPlace(body, pending.place, readReadingLine());
      }
    });
  }

  componentWillUnmount(): void {
    this.cancelFrame();
  }

  private cancelFrame(): void {
    if (this.frame !== null) {
      window.cancelAnimationFrame(this.frame);
      this.frame = null;
    }
  }

  render(): ReactNode {
    return this.props.children;
  }
}
