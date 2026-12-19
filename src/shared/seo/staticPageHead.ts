import { STATIC_PAGE_HEAD_ATTRIBUTE } from "./pageHead";

// index.html, and the static copy of each route, ship a head for crawlers
// that do not run JavaScript. PageMeta renders the same tags for the current
// route, so the static ones have to go or every page would carry both.

const STATIC_TAG = `[${STATIC_PAGE_HEAD_ATTRIBUTE}]`;

/** Before the first render. The title stays, so the tab is never unnamed. */
export function removeStaticPageTags(target: Document = document): void {
  target.head
    .querySelectorAll(`${STATIC_TAG}:not(title)`)
    .forEach((element) => element.remove());
}

/** Once a page has rendered its own title. */
export function removeStaticPageTitle(target: Document = document): void {
  target.head.querySelector(`title${STATIC_TAG}`)?.remove();
}
