import { getSectionHeadings } from "./sectionHeadings";

/**
 * Where the reader is in the text of an article, in terms that survive a
 * translation: the section (the `h2` above the reading line, -1 before the
 * first one), the block of that section (a paragraph, a listing, a figure:
 * a child of the body) and how far into it the line has gone. The two
 * languages of a post are written block for block, so the same block is the
 * same passage; where a section was not, its share of the section stands in,
 * and where the outline itself differs, the share of the whole text.
 */
export type ReadingPlace =
  | {
      kind: "text";
      section: number;
      sections: number;
      /** The block, counted from the first of its section. */
      block: number;
      blocks: number;
      /** From 0 to 1: how far into the block, into the section, into the text. */
      inBlock: number;
      inSection: number;
      inText: number;
    }
  /** Past the text (the end of the article, related posts): px below it. */
  | { kind: "after"; offset: number };

type Span = { top: number; bottom: number };

function share(value: number, span: Span): number {
  const height = span.bottom - span.top;
  return height > 0 ? Math.min(1, Math.max(0, (value - span.top) / height)) : 0;
}

function at(fraction: number, span: Span): number {
  return span.top + fraction * (span.bottom - span.top);
}

// The blocks of the body in order, each with its top, and the index of the
// block that opens each section. Measured in viewport coordinates.
function readOutline(body: HTMLElement) {
  const blocks = Array.from(body.children).filter(
    (child): child is HTMLElement => child instanceof HTMLElement,
  );
  const headings = new Set<Element>(getSectionHeadings(body));
  const starts = [0];
  blocks.forEach((block, index) => {
    if (headings.has(block)) {
      starts.push(index);
    }
  });
  const box = body.getBoundingClientRect();
  return {
    box,
    blocks,
    tops: blocks.map((block) => block.getBoundingClientRect().top),
    // Section -1, the opening, runs from the first block to the first heading.
    starts,
  };
}

// The blocks of a section, each spanning from its top to the next block's,
// so the space between two blocks belongs to the one above it.
function sectionSpans(
  outline: ReturnType<typeof readOutline>,
  section: number,
): Span[] {
  const first = outline.starts[section + 1] ?? 0;
  const end = outline.starts[section + 2] ?? outline.blocks.length;
  const spans: Span[] = [];
  for (let index = first; index < end; index += 1) {
    spans.push({
      top: index === 0 ? outline.box.top : (outline.tops[index] ?? 0),
      bottom:
        index + 1 < outline.blocks.length
          ? (outline.tops[index + 1] ?? 0)
          : outline.box.bottom,
    });
  }
  return spans;
}

/** The reader's place at `line`, a height in the viewport; null above the text. */
export function measureReadingPlace(
  body: HTMLElement,
  line: number,
): ReadingPlace | null {
  const outline = readOutline(body);
  const { box } = outline;
  if (outline.blocks.length === 0 || line < box.top) {
    return null;
  }
  if (line >= box.bottom) {
    return { kind: "after", offset: line - box.bottom };
  }

  const sections = outline.starts.length - 1;
  let section = -1;
  for (let index = 1; index < outline.starts.length; index += 1) {
    if ((outline.tops[outline.starts[index] ?? 0] ?? Infinity) <= line) {
      section = index - 1;
    }
  }
  const spans = sectionSpans(outline, section);
  let block = 0;
  spans.forEach((span, index) => {
    if (span.top <= line) {
      block = index;
    }
  });
  const sectionSpan: Span = {
    top: spans[0]?.top ?? box.top,
    bottom: spans[spans.length - 1]?.bottom ?? box.bottom,
  };

  const blockSpan = spans[block];
  return {
    kind: "text",
    section,
    sections,
    block,
    blocks: spans.length,
    inBlock: blockSpan ? share(line, blockSpan) : 0,
    inSection: share(line, sectionSpan),
    inText: share(line, box),
  };
}

/**
 * Scrolls the window so that `place`, measured in another body, sits at
 * `line` again in this one.
 */
export function scrollToReadingPlace(
  body: HTMLElement,
  place: ReadingPlace,
  line: number,
): void {
  const outline = readOutline(body);
  let target: number;

  if (place.kind === "after") {
    target = outline.box.bottom + place.offset;
  } else if (place.sections !== outline.starts.length - 1) {
    target = at(place.inText, outline.box);
  } else {
    const spans = sectionSpans(outline, place.section);
    const span = spans[place.block];
    target =
      spans.length === place.blocks && span
        ? at(place.inBlock, span)
        : at(place.inSection, {
            top: spans[0]?.top ?? outline.box.top,
            bottom: spans[spans.length - 1]?.bottom ?? outline.box.bottom,
          });
  }

  window.scrollTo({
    top: Math.max(0, window.scrollY + target - line),
    behavior: "instant",
  });
}
