// How far an entry's title stands below the top of the entry, for an entry
// whose layout puts a picture of varying height above the title: the lead
// story, whose plate (and, between 761 and 1020px, its caption) comes first.
// shell.css adds it to the title link's scroll-margin, so that a focused
// entry, whose outline frames the whole card, stops clear of the sticky
// header when the keyboard brings it into view (Shift+Tab from below). The
// Logbook's plates can say it in CSS (home.css); a caption's height cannot.
// The title's own height goes with it: on a window too short for the plate
// and the title, the margin gives way and the title stays in view.

/** The custom properties shell.css reads on the title link. */
export const ENTRY_TITLE_OFFSET = "--entry-title-offset";
export const ENTRY_TITLE_HEIGHT = "--entry-title-height";

function writePx(element: HTMLElement, property: string, value: number) {
  const text = `${Math.max(0, Math.ceil(value))}px`;
  if (element.style.getPropertyValue(property) !== text) {
    element.style.setProperty(property, text);
  }
}

/**
 * A callback ref for the entry: measures the title's offset whenever the
 * entry changes size (a new width, the fonts, the picture arriving) and
 * writes it on the entry. Anything above the title that changes height
 * changes the entry's height too. Layout is read in the observer only.
 */
export function observeEntryTitleOffset(entry: HTMLElement | null): (() => void) | undefined {
  if (!entry || typeof ResizeObserver === "undefined") {
    return undefined;
  }
  const write = () => {
    const title = entry.querySelector<HTMLElement>(".post-card-title-link");
    if (!title) {
      return;
    }
    const box = title.getBoundingClientRect();
    writePx(entry, ENTRY_TITLE_OFFSET, box.top - entry.getBoundingClientRect().top);
    writePx(entry, ENTRY_TITLE_HEIGHT, box.height);
  };
  const observer = new ResizeObserver(write);
  observer.observe(entry);
  return () => {
    observer.disconnect();
    entry.style.removeProperty(ENTRY_TITLE_OFFSET);
    entry.style.removeProperty(ENTRY_TITLE_HEIGHT);
  };
}
