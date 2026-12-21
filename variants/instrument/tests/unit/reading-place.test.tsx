import { createRef } from "react";
import { act, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  measureReadingPlace,
  scrollToReadingPlace,
} from "../../src/features/reading/readingPlace";
import { ReadingPlaceKeeper } from "../../src/features/reading/ReadingPlaceKeeper";
import { READING_LINE_OFFSET_PX } from "../../src/features/reading/useReadingEngine";

// jsdom lays nothing out: each element says where it is in the page
// (data-top, data-height), and its box follows the window's scroll.
let scrollY = 0;
function box(this: HTMLElement): DOMRect {
  const top = Number(this.dataset.top ?? 0) - scrollY;
  const height = Number(this.dataset.height ?? 0);
  return {
    top,
    bottom: top + height,
    height,
    left: 0,
    right: 0,
    width: 0,
    x: 0,
    y: top,
    toJSON: () => ({}),
  };
}

type Block = { tag: "h2" | "p" | "pre"; text: string; height: number };

// A body whose blocks follow one another, with 20px between them.
function bodyHtml(blocks: Block[], top = 1000): string {
  let y = top;
  const html = blocks.map(({ tag, text, height }) => {
    const element = `<${tag} data-top="${y}" data-height="${height}">${text}</${tag}>`;
    y += height + 20;
    return element;
  });
  return `<div class="post-document" data-top="${top}" data-height="${y - 20 - top}">${html.join("")}</div>`;
}

function makeBody(blocks: Block[], top = 1000): HTMLElement {
  const host = document.createElement("div");
  host.innerHTML = bodyHtml(blocks, top);
  document.body.append(host);
  return host.firstElementChild as HTMLElement;
}

const ENGLISH: Block[] = [
  { tag: "p", text: "Opening.", height: 100 },
  { tag: "h2", text: "The problem", height: 40 },
  { tag: "p", text: "A paragraph.", height: 200 },
  { tag: "pre", text: "select 1;", height: 300 },
  { tag: "h2", text: "The fix", height: 40 },
  { tag: "p", text: "The end.", height: 100 },
];
// The same text in French: every block a little longer.
const FRENCH: Block[] = [
  { tag: "p", text: "Ouverture.", height: 140 },
  { tag: "h2", text: "Le problème", height: 40 },
  { tag: "p", text: "Un paragraphe.", height: 260 },
  { tag: "pre", text: "select 1;", height: 300 },
  { tag: "h2", text: "La solution", height: 40 },
  { tag: "p", text: "La fin.", height: 120 },
];

const scrollTo = vi.fn();

beforeEach(() => {
  scrollY = 0;
  Object.defineProperty(window, "scrollY", { configurable: true, get: () => scrollY });
  vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function (
    this: Element,
  ) {
    return box.call(this as HTMLElement);
  });
  scrollTo.mockClear();
  window.scrollTo = scrollTo;
});

afterEach(() => {
  vi.restoreAllMocks();
  Reflect.deleteProperty(window, "scrollY");
  document.body.innerHTML = "";
});

describe("the reader's place in the text", () => {
  it("names the section, the block and how far into it", () => {
    const body = makeBody(ENGLISH);
    // The listing runs from 1000 + 120 + 60 + 220 = 1400 to 1700 (its slot to 1720).
    scrollY = 1400 + 90 - 100;
    expect(measureReadingPlace(body, 100)).toMatchObject({
      kind: "text",
      section: 0,
      sections: 2,
      block: 2,
      blocks: 3,
      inBlock: 90 / 320,
    });
  });

  it("finds the same passage in the other language", () => {
    scrollY = 1400 + 90 - 100;
    const place = measureReadingPlace(makeBody(ENGLISH), 100);
    document.body.innerHTML = "";
    const french = makeBody(FRENCH);
    expect(place).not.toBeNull();
    scrollToReadingPlace(french, place!, 100);

    // The French listing opens at 1000 + 160 + 60 + 280 = 1500: the same
    // 90px of its 320px slot sits on the line again.
    expect(scrollTo).toHaveBeenCalledWith({ top: 1500 + 90 - 100, behavior: "instant" });
  });

  it("falls back to the share of the text when the outlines differ", () => {
    scrollY = 1000 + 400 - 100;
    const place = measureReadingPlace(makeBody(ENGLISH), 100);
    document.body.innerHTML = "";
    const french = makeBody(FRENCH.filter((block) => block.text !== "La solution"));
    scrollToReadingPlace(french, place!, 100);

    const englishShare = 400 / 880;
    const frenchHeight = 140 + 40 + 260 + 300 + 120 + 4 * 20;
    expect(scrollTo).toHaveBeenCalledWith({
      top: 1000 + englishShare * frenchHeight - 100,
      behavior: "instant",
    });
  });

  it("leaves the reader above the text alone and keeps their distance below it", () => {
    const body = makeBody(ENGLISH);
    scrollY = 0;
    expect(measureReadingPlace(body, 100)).toBeNull();

    scrollY = 1000 + 880 + 300 - 100;
    expect(measureReadingPlace(body, 100)).toEqual({ kind: "after", offset: 300 });
  });
});

describe("ReadingPlaceKeeper", () => {
  function Page({ locale, ready, blocks }: { locale: string; ready: boolean; blocks: Block[] }) {
    return (
      <article ref={articleRef}>
        <ReadingPlaceKeeper articleRef={articleRef} locale={locale} slug="post" ready={ready}>
          <div key={locale} dangerouslySetInnerHTML={{ __html: bodyHtml(blocks) }} />
        </ReadingPlaceKeeper>
      </article>
    );
  }
  const articleRef = createRef<HTMLElement>();

  it("puts the reader back on the passage they were reading once the other language is ready", () => {
    const frames: FrameRequestCallback[] = [];
    vi.spyOn(window, "requestAnimationFrame").mockImplementation((callback) => {
      frames.push(callback);
      return frames.length;
    });
    // The reading line, with no header in the page.
    const line = READING_LINE_OFFSET_PX;
    const view = render(<Page locale="en" ready blocks={ENGLISH} />);
    scrollY = 1400 + 90 - line;

    // The other language's body arrives; the page has not measured it yet.
    view.rerender(<Page locale="fr" ready={false} blocks={FRENCH} />);
    expect(frames).toHaveLength(0);

    view.rerender(<Page locale="fr" ready blocks={FRENCH} />);
    act(() => frames.forEach((frame) => frame(0)));
    expect(scrollTo).toHaveBeenCalledWith({ top: 1500 + 90 - line, behavior: "instant" });
  });

  it("does nothing when the article itself changes", () => {
    const view = render(<Page locale="en" ready blocks={ENGLISH} />);
    scrollY = 1400;
    view.rerender(<Page locale="en" ready blocks={FRENCH} />);
    expect(scrollTo).not.toHaveBeenCalled();
  });
});
