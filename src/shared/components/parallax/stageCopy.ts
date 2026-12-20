// What the Trail and Space cameras both read of their stage on a wide plate:
// where an element lies in it, and how the title block over the plate leaves
// with the page. Small on purpose: each scene's chunk imports it, and neither
// imports the other's journey.

/** An element's offset within one of its offset ancestors (px, transforms ignored), or null if it is not one. */
export function offsetWithin(element: HTMLElement, ancestor: HTMLElement): { x: number; y: number } | null {
  let x = 0;
  let y = 0;
  let node: Element | null = element;
  while (node instanceof HTMLElement && node !== ancestor) {
    x += node.offsetLeft;
    y += node.offsetTop;
    node = node.offsetParent;
  }
  return node === ancestor ? { x, y } : null;
}

/** The title block's double rule: 4px of paper, then 1px of rule, outside its box (scene-trail.css, scene-space.css). */
export const TITLE_RULE = 5;

/**
 * Whether the title block shows (1) or has gone (0) once the page has moved
 * it up by `shift` px. The block leaves with the page and the header's edge
 * would take it from the top. It is never cut and never left half faded: it
 * stands whole until its outer edge (the double rule) reaches the header,
 * and is gone from then on. The stylesheet fades it between the two states
 * (a short opacity transition), so wherever the scroll comes to rest the
 * block is either whole or gone. `top` is where its outer edge starts below
 * the header's edge, unmoved (px); a block already under it at rest (`top`
 * below 0) still shows until the page moves.
 */
export function titleBlockShown(shift: number, top: number): 0 | 1 {
  return shift <= Math.max(0, top) ? 1 : 0;
}

/**
 * Shows the title block (1) or takes it away (0): its opacity, which the
 * stylesheet fades, and data-shown, which takes the pointer from a block
 * that has gone (scene-trail.css, scene-space.css): no hand cursor over an
 * invisible link, no click through it. The block stays in the tab order: a
 * reader who tabs to its link is taken back to where it shows whole
 * (useRocketCamera).
 */
export function showTitleBlock(copy: HTMLElement, shown: 0 | 1): void {
  copy.style.opacity = String(shown);
  copy.dataset.shown = String(shown);
}

/**
 * Where the title block's outer edge (its double rule) starts under the
 * stage's top edge, unmoved (px); null when the block is not laid out in
 * the stage.
 */
export function measureTitleBlock(stage: HTMLElement, copy: HTMLElement | null): number | null {
  const at = copy ? offsetWithin(copy, stage) : null;
  return at ? at.y - TITLE_RULE : null;
}
