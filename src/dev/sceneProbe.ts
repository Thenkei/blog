// Dev-only: the scene lab's probe (frame=probe). It reads the drawn tiles of a
// scene and lists what a reader would see as broken, in stage units:
//   overlap   two texts on different lines whose boxes meet (over 15% of the
//             smaller one's height, over 1 unit across)
//   run-in    two texts on the same line closer than 0.3 em (of the larger
//             one), or overlapping: the words fuse; also a text and the edge
//             of a mark on its line, any rect, circle or ellipse that shows
//             (a card, a chip, a translucent legend swatch, a hatched bar)
//   overlap   (also) two cards or chips running into each other
//   covered   a text under an opaque shape painted after it, by at least
//             1.5 × 3 units (a chip that cuts the end of a word counts);
//             measured as the share of the text's width it hides
//   outside   a text, a card or a chip past the stage's edge
//   padding   a text's ink closer than 0.3 em to the left or right edge of
//             the surface it is set on, or past it: the value is that inset,
//             negative past the edge. The surface is the last rect painted
//             under the text's centre whose fill shows at 0.2 or more (a card,
//             a chip, a code panel, a plot as wide as the stage's margins; not
//             a code line's translucent highlight band, nor a knock-out filled
//             with the colour of the ground under it), or a frame drawn by its
//             stroke on the edges of such a fill (the card's border)
//   past-box  the same, vertically: the top of the letters and the foot of
//             the descenders against that surface's top and bottom (see `inkOf`)
//   chip      such a surface (a chip) closer than 2 units to the side of the
//             card it sits in
//   kicker    a text, or a shape, under the scene's title (the kicker)
//   corner    a knock-out (the patch that breaks a zone's frame behind its
//             caption) reaching past the straight part of the frame's top or
//             bottom edge, into a rounded corner or beyond the side: the value
//             is how far, in units
// The lab compares the tiles drawn under a compact canvas's lift with the same
// frames drawn at lift 0 (`diffProbe`): a lift may only make type larger, so
// anything it adds, or makes worse, is a finding. For an inset (padding,
// past-box) that means: under 0.3 em at the lift where it was at least 0.3 em
// at lift 0, or less than half of what it was where lift 0 already set it
// closer (a text that rests on its card's border after the lift counts, even
// though it does not cross it), in either case by more than the measure's
// precision (0.3 units); a text already across an edge at lift 0 counts only
// if its letters go 0.5 units further out (`insetWorse`). A knock-out counts
// when it reaches into a corner of its frame that lift 0 left whole (a caption
// set wider than its zone already crosses the corner at lift 0). Insets are what a label keeps while it stands still,
// so the lab counts them at every frame it draws (`HELD_KINDS`); the other
// kinds at the frames where a scene rests or passes the middle of a beat.

export type ProbeKind = "overlap" | "run-in" | "covered" | "outside" | "padding" | "past-box" | "chip" | "kicker" | "corner";
/**
 * `v` is the measure (a gap, an inset, a share, units). A gap or an inset
 * (run-in, padding, past-box) counts below `limit`; `share` is how much of
 * the shorter text the other one overlaps.
 */
export type ProbeFinding = { frame: string; kind: ProbeKind; a: string; b?: string | undefined; v: number; limit?: number | undefined; share?: number | undefined };

type Box = { left: number; right: number; top: number; bottom: number };
type Drawn = { el: SVGGraphicsElement; order: number; box: Box; opacity: number };
/** `ink`: the string's own ink (the sides of its first and last letters, the top of its letters, the foot of its descenders), in stage units (see `inkOf`). */
type DrawnText = Drawn & { text: string; size: number; ink: Box };

const SHAPES = "rect, circle, ellipse, polygon, path";
/** How much worse than at lift 0 a finding may get before it counts, per kind (in its own unit; a run-in's gap gets worse as it shrinks). */
const TOLERANCE: Record<ProbeKind, number> = { overlap: .1, "run-in": .5, covered: .05, outside: 1, padding: .5, "past-box": .5, chip: .5, kicker: 6, corner: 0 };
/** Kinds whose value is a gap or an inset: smaller is worse, a fault below its limit. */
const GAP_KINDS = new Set<ProbeKind>(["run-in", "padding", "past-box", "chip"]);
/**
 * The kinds the lab counts at every frame it draws (`every=<n>`): a text's
 * inset from its own card, which it keeps for as long as the card stands. The
 * others count at the probe's own frames (the beats' middles and landings, the
 * poster, the last frame): between those, a comet or a token in flight that
 * brushes a label, or a chip on its way across a card, is motion, not layout.
 */
export const HELD_KINDS: ReadonlySet<ProbeKind> = new Set<ProbeKind>(["padding", "past-box"]);
/** Two lines' boxes meeting over this share of the smaller one's height read as touching. */
const LINES_TOUCH = .25;
/** Same-line pairs closer than this (units) are recorded, whether or not they run in. */
const RUN_IN_WATCH = 12;
/** Fill alpha (opacity included) from which a rect is a surface a text is set on. */
const SURFACE_ALPHA = .2;
/** Units a stroke-only frame may sit off a surface's edges and still be its border. */
const FRAME_ON_EDGE = 1.5;
/** Units a chip keeps between its edge and the side of the card it sits in. */
const CHIP_INSET = 2;

function effectiveOpacity(el: Element, root: Element) {
  let opacity = 1;
  for (let node: Element | null = el; node && node !== root.parentElement; node = node.parentElement) {
    const style = getComputedStyle(node);
    if (style.display === "none" || style.visibility === "hidden") return 0;
    opacity *= Number(style.opacity);
  }
  return opacity;
}

/** Alpha of a computed paint: `rgba(… a)`, `color(srgb … / a)`, 1 for an opaque colour, 0 for none. */
function paintAlpha(paint: string) {
  if (!paint || paint === "none" || paint === "transparent") return 0;
  const slash = /\/\s*([\d.]+)(%?)\s*\)$/.exec(paint);
  if (slash) return Number(slash[1]) / (slash[2] ? 100 : 1);
  const rgba = /^rgba\([^)]*,\s*([\d.]+)\s*\)$/.exec(paint);
  return rgba ? Number(rgba[1]) : 1;
}

let inkCanvas: CanvasRenderingContext2D | null | undefined;
/**
 * The string's own ink, in stage units: the left of its first letter, the
 * right of its last, the top of its letters and the foot of its descenders (a
 * canvas measures them at 1000px, scaled to the drawn size: at 100px it
 * rounds the ascent to whole pixels, up to 0.08 units at 16). They are taken
 * from where the browser sets the glyphs (`getStartPositionOfChar`: the first
 * and the last letter's origin on the baseline, the text's y), half the font's
 * x-height lower for `dominant-baseline: middle`. Against an 8x render of the
 * letters alone (ink where a pixel is a third covered) this is good to about
 * 0.25 units, the render's edge about 0.1 inside the outline; the text's box is not a base
 * for it (its height comes from the font's ascent rounded to whole pixels at
 * each size, so it drifted by up to 0.8 units between two lifts, and its sides
 * are the advance, not the letters). A rotated text, a baseline the probe does
 * not know, or no canvas: the box, less 0.25 em at the top; a text set on
 * several lines: the box across.
 */
function inkOf(el: SVGTextElement, text: string, style: CSSStyleDeclaration, box: Box, size: number, unit: (screen: DOMPoint) => { x: number; y: number }) {
  const fallback = { ...box, top: box.top + .25 * size, bottom: box.bottom - .05 * size };
  inkCanvas ??= document.createElement("canvas").getContext("2d");
  const ctm = el.getScreenCTM();
  const baseline = style.dominantBaseline;
  if (!inkCanvas || !ctm || Math.abs(ctm.b) > 1e-6 || Math.abs(ctm.c) > 1e-6 || !["auto", "alphabetic", "middle", "central"].includes(baseline)) return fallback;
  let first: DOMPoint, last: DOMPoint, count: number;
  try {
    count = el.getNumberOfChars();
    first = el.getStartPositionOfChar(0);
    last = el.getStartPositionOfChar(Math.max(0, count - 1));
  } catch {
    return fallback;
  }
  inkCanvas.font = `${style.fontStyle} ${style.fontWeight} 1000px ${style.fontFamily}`;
  const shown = style.textTransform === "uppercase" ? text.toUpperCase() : text;
  const ink = inkCanvas.measureText(shown);
  // One canvas pixel at 1000px, in stage units at the drawn size.
  const per = size / 1000;
  const shift = baseline === "middle" ? inkCanvas.measureText("x").actualBoundingBoxAscent / 2
    : baseline === "central" ? (ink.fontBoundingBoxAscent - ink.fontBoundingBoxDescent) / 2 : 0;
  const start = unit(new DOMPoint(first.x, first.y).matrixTransform(ctm)), end = unit(new DOMPoint(last.x, last.y).matrixTransform(ctm));
  const vertical = { top: Math.min(start.y, end.y) + (shift - ink.actualBoundingBoxAscent) * per, bottom: Math.max(start.y, end.y) + (shift + ink.actualBoundingBoxDescent) * per };
  // Across: the first letter's ink from its origin, the last letter's from
  // its own (so a letter-spacing is not counted as ink), on one line only.
  if (count !== shown.length || Math.abs(start.y - end.y) > .5) return { left: box.left, right: box.right, ...vertical };
  const head = inkCanvas.measureText(shown[0]!), tail = inkCanvas.measureText(shown[shown.length - 1]!);
  return { left: start.x - head.actualBoundingBoxLeft * per, right: end.x + tail.actualBoundingBoxRight * per, ...vertical };
}

const width = (box: Box) => box.right - box.left;
const height = (box: Box) => box.bottom - box.top;
const across = (a: Box, b: Box) => Math.min(a.right, b.right) - Math.max(a.left, b.left);
const down = (a: Box, b: Box) => Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
const meet = (a: Box, b: Box) => Math.max(0, across(a, b)) * Math.max(0, down(a, b));
const label = (text: string) => text.slice(0, 40);

/** Extent (across, down) of the part of `box` that `shape`'s fill covers, sampled every half unit. */
function coveredExtent(shape: SVGGeometryElement, box: Box, shapeBox: Box, toScreen: (x: number, y: number) => DOMPoint) {
  const left = Math.max(box.left, shapeBox.left), right = Math.min(box.right, shapeBox.right);
  const top = Math.max(box.top, shapeBox.top), bottom = Math.min(box.bottom, shapeBox.bottom);
  if (right <= left || bottom <= top) return [0, 0] as const;
  if (shape instanceof SVGRectElement && !shape.transform.baseVal.numberOfItems) return [right - left, bottom - top] as const;
  const inverse = shape.getScreenCTM()?.inverse();
  if (!inverse) return [0, 0] as const;
  const step = .5;
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (let y = top + step / 2; y < bottom; y += step) for (let x = left + step / 2; x < right; x += step) {
    if (shape.isPointInFill(toScreen(x, y).matrixTransform(inverse))) {
      minX = Math.min(minX, x); maxX = Math.max(maxX, x); minY = Math.min(minY, y); maxY = Math.max(maxY, y);
    }
  }
  return minX > maxX ? [0, 0] as const : [maxX - minX + step, maxY - minY + step] as const;
}

/** Findings for one lab tile (a `[data-frame]` or `[data-reference-frame]` element). */
export function probeTile(tile: HTMLElement, frame: string): ProbeFinding[] {
  const svg = tile.querySelector<SVGSVGElement>("svg.bespoke-scene-stage");
  if (!svg) return [];
  const stagePx = svg.getBoundingClientRect();
  const scale = svg.viewBox.baseVal.width / stagePx.width;
  // Everything below is in stage units, from the stage's top-left corner.
  const unitBox = (rect: DOMRect): Box => ({ left: (rect.left - stagePx.left) * scale, right: (rect.right - stagePx.left) * scale, top: (rect.top - stagePx.top) * scale, bottom: (rect.bottom - stagePx.top) * scale });
  const toScreen = (x: number, y: number) => new DOMPoint(stagePx.left + x / scale, stagePx.top + y / scale);
  const stage: Box = { left: 0, top: 0, right: svg.viewBox.baseVal.width, bottom: svg.viewBox.baseVal.height };
  const out: ProbeFinding[] = [];
  const round = (v: number) => Math.round(v * 100) / 100;
  // Shapes are named by paint order, which is the same at every lift.
  const card = (s: Drawn) => `card#${s.order}`;
  const mark = (s: Drawn) => `${s.el.tagName}#${s.order}`;
  const push = (kind: ProbeKind, a: string, v: number, b?: string, limit?: number, share?: number) => out.push({
    frame, kind, a: label(a), b: b === undefined ? undefined : label(b), v: round(v),
    limit: limit === undefined ? undefined : round(limit), share: share === undefined ? undefined : round(share),
  });

  const elements = [...svg.querySelectorAll<SVGGraphicsElement>(`text, ${SHAPES}`)].filter((el) => !el.closest("defs, clipPath, mask, pattern, marker"));
  const texts: DrawnText[] = [];
  const shapes: Drawn[] = [];
  elements.forEach((el, order) => {
    const opacity = effectiveOpacity(el, svg);
    const rect = el.getBoundingClientRect();
    if (opacity <= 0 || rect.width <= 0) return;
    const box = unitBox(rect);
    if (el instanceof SVGTextElement) {
      const text = (el.textContent ?? "").trim();
      const style = getComputedStyle(el);
      // The drawn size, a scaled group's transform included.
      const ctm = el.getScreenCTM();
      const size = parseFloat(style.fontSize) * (ctm ? Math.hypot(ctm.a, ctm.b) : 1) * scale;
      if (text && opacity * Number(style.fillOpacity || 1) >= .5) texts.push({ el, order, box, opacity, text, size, ink: inkOf(el, text, style, box, size, (p) => ({ x: (p.x - stagePx.left) * scale, y: (p.y - stagePx.top) * scale })) });
    } else shapes.push({ el, order, box, opacity });
  });

  // Text against text: run-in on a shared line, overlap across lines.
  for (let i = 0; i < texts.length; i++) for (let k = i + 1; k < texts.length; k++) {
    const a = texts[i]!, c = texts[k]!;
    const [first, second] = a.box.left <= c.box.left ? [a, c] : [c, a];
    const minHeight = Math.min(height(a.box), height(c.box));
    const vertical = down(a.box, c.box);
    if (vertical >= .5 * minHeight) {
      // Same line: the gap from the end of the first to the start of the second
      // (negative when they overlap). Pairs up to RUN_IN_WATCH apart are kept,
      // so that the diff can tell a gap the lift narrowed from one it found.
      // The space two words need is set by the larger one.
      const gap = second.box.left - Math.min(first.box.right, second.box.right);
      const share = Math.max(0, -gap) / Math.min(width(a.box), width(c.box));
      const limit = .3 * Math.max(a.size, c.size);
      if (gap < Math.max(RUN_IN_WATCH, limit)) push("run-in", first.text, gap, second.text, limit, share);
    } else if (across(a.box, c.box) >= 1 && vertical > .15 * minHeight) push("overlap", first.text, vertical / minHeight, second.text);
  }

  // Text against the stage's edge.
  for (const t of texts) {
    const past = Math.max(stage.left - t.box.left, t.box.right - stage.right, stage.top - t.box.top, t.box.bottom - stage.bottom);
    if (past > .5) push("outside", t.text, past);
  }

  // Shapes that are painted (fill or stroke), for padding, past-box and the kicker.
  const painted = shapes.filter((s) => {
    if (!(s.el instanceof SVGRectElement) || s.opacity < .3) return false;
    const style = getComputedStyle(s.el);
    const w = width(s.box), h = height(s.box);
    // Not the stage's own ground (a rect as wide as the stage), but a card
    // or a plot as wide as the composition's margins allow is a surface.
    return w < stage.right * .97 && w > 12 && h > 10 && (paintAlpha(style.fill) * Number(style.fillOpacity) > .05 || paintAlpha(style.stroke) * Number(style.strokeOpacity) > .05);
  });
  // A knock-out does not show: a rect filled with the very colour of the
  // ground under it and no stroke (the patch that breaks a zone's frame
  // behind its caption). Its edges are nowhere on screen, so a text is not
  // measured against them.
  const under = (s: Drawn) => {
    const cx = (s.box.left + s.box.right) / 2, cy = (s.box.top + s.box.bottom) / 2;
    return shapes.filter((g) => g.el instanceof SVGRectElement && g.order < s.order && g.box.left <= cx && cx <= g.box.right && g.box.top <= cy && cy <= g.box.bottom
      && g.opacity >= .99 && paintAlpha(getComputedStyle(g.el).fill) * Number(getComputedStyle(g.el).fillOpacity) >= .99).sort((p, q) => q.order - p.order)[0];
  };
  const shows = (s: Drawn) => {
    const style = getComputedStyle(s.el);
    if (paintAlpha(style.stroke) * Number(style.strokeOpacity) > .05 && parseFloat(style.strokeWidth) > 0) return true;
    const ground = under(s);
    return !ground || getComputedStyle(ground.el).fill !== style.fill;
  };
  // A surface is opaque enough to read as one: its fill shows at SURFACE_ALPHA
  // or more (a card, a chip, a code panel; not a code line's translucent
  // highlight band, which the text sits in, not on). A frame drawn by its
  // stroke alone on the edges of such a fill (a card's border painted over
  // it, or a chip drawn as a knock-out and its outline) is where that surface
  // visibly ends, so it stands for it.
  const fillAlpha = (s: Drawn) => { const style = getComputedStyle(s.el); return s.opacity * paintAlpha(style.fill) * Number(style.fillOpacity); };
  const stroked = (s: Drawn) => { const style = getComputedStyle(s.el); return paintAlpha(style.stroke) * Number(style.strokeOpacity) > .05 && parseFloat(style.strokeWidth) > 0; };
  const opaqueFills = painted.filter((s) => fillAlpha(s) >= SURFACE_ALPHA);
  const onEdges = (frame: Box, fill: Box) => Math.max(Math.abs(frame.left - fill.left), Math.abs(frame.right - fill.right), Math.abs(frame.top - fill.top), Math.abs(frame.bottom - fill.bottom)) <= FRAME_ON_EDGE;
  const surfaces = [...opaqueFills.filter(shows), ...painted.filter((s) => fillAlpha(s) < SURFACE_ALPHA && stroked(s) && opaqueFills.some((c) => c.order < s.order && onEdges(s.box, c.box)))];
  // The surface a text is set on: the last of those painted before it under
  // its centre.
  const holders = new Map(texts.map((t) => {
    const cx = (t.box.left + t.box.right) / 2, cy = (t.box.top + t.box.bottom) / 2;
    return [t, surfaces.filter((s) => s.order < t.order && s.box.left <= cx && cx <= s.box.right && s.box.top <= cy && cy <= s.box.bottom)
      .sort((p, q) => q.order - p.order)[0]] as const;
  }));
  for (const t of texts) {
    const holder = holders.get(t);
    if (!holder) continue;
    // Insets are recorded up to RUN_IN_WATCH, so that the diff can tell an
    // inset the lift narrowed from one that was already tight at lift 0.
    // On the ink, across and down: the sides of the letters, their top and
    // the foot of the string's descenders (a text's box runs about 0.3 em
    // higher and 0.1 em lower, and to the ends of its advance).
    const inset = Math.min(t.ink.left - holder.box.left, holder.box.right - t.ink.right);
    if (inset < Math.max(RUN_IN_WATCH, .3 * t.size)) push("padding", t.text, inset, card(holder), .3 * t.size);
    const insetY = Math.min(t.ink.top - holder.box.top, holder.box.bottom - t.ink.bottom);
    if (insetY < Math.max(RUN_IN_WATCH, .3 * t.size)) push("past-box", t.text, insetY, card(holder), .3 * t.size);
  }
  // A chip (a rect a text is set on) against the left or right edge of the
  // card it sits in (a filled rect, not a frame drawn by its stroke alone: a
  // zone, a bar's outline): it must keep CHIP_INSET units inside it.
  const filled = painted.filter((s) => { const style = getComputedStyle(s.el); return paintAlpha(style.fill) * Number(style.fillOpacity) > .05; });
  for (const chip of new Set(holders.values())) {
    if (!chip) continue;
    const cx = (chip.box.left + chip.box.right) / 2, cy = (chip.box.top + chip.box.bottom) / 2;
    const area = width(chip.box) * height(chip.box);
    const outer = filled.filter((s) => s.order < chip.order && width(s.box) * height(s.box) > area * 1.5 && height(s.box) > height(chip.box) && s.box.left <= cx && cx <= s.box.right && s.box.top <= cy && cy <= s.box.bottom)
      .sort((p, q) => q.order - p.order)[0];
    if (!outer) continue;
    const inset = Math.min(chip.box.left - outer.box.left, outer.box.right - chip.box.right);
    if (inset < RUN_IN_WATCH) push("chip", card(chip), inset, card(outer), CHIP_INSET);
  }

  // Text under an opaque shape painted after it.
  const opaque = shapes.filter((s) => {
    const style = getComputedStyle(s.el);
    return s.opacity * paintAlpha(style.fill) * Number(style.fillOpacity) >= .6 && width(s.box) <= stage.right * .8 && width(s.box) > 2.5;
  });
  for (const t of texts) for (const s of opaque) {
    if (s.order <= t.order || meet(t.box, s.box) <= 0) continue;
    const [x, y] = coveredExtent(s.el as SVGGeometryElement, t.box, s.box, toScreen);
    // Measured as the share of the text's width under the shape, so that a text
    // already hidden at lift 0 (a cross-fade) does not count for growing.
    if (x >= 1.5 && y >= 3) { push("covered", t.text, x / width(t.box), s.el.tagName); break; }
  }

  // Cards and chips (opaque rects), named by paint order, which is the same at
  // every lift: one running into another (neither holds the other), one past
  // the stage, one crowding a text on its line (a run-in with the card's edge).
  const cards = opaque.filter((s) => s.el instanceof SVGRectElement && width(s.box) >= 6 && height(s.box) >= 8);
  const holds = (outer: Box, inner: Box) => inner.left >= outer.left - .5 && inner.right <= outer.right + .5 && inner.top >= outer.top - .5 && inner.bottom <= outer.bottom + .5;
  for (let i = 0; i < cards.length; i++) for (let k = i + 1; k < cards.length; k++) {
    const a = cards[i]!, c = cards[k]!;
    if (holds(a.box, c.box) || holds(c.box, a.box) || across(a.box, c.box) < 1 || down(a.box, c.box) < 1) continue;
    push("overlap", card(a), meet(a.box, c.box) / Math.min(width(a.box) * height(a.box), width(c.box) * height(c.box)), card(c));
  }
  for (const s of cards) {
    const past = Math.max(stage.left - s.box.left, s.box.right - stage.right, stage.top - s.box.top, s.box.bottom - stage.bottom);
    if (past > 1) push("outside", card(s), past);
  }
  // Marks a text can run into: any rect, circle or ellipse that shows, opaque
  // or not (a translucent legend swatch, a hatched bar), but not a ring (a
  // circle drawn only by its stroke: a pulse, a halo).
  const marks = shapes.filter((s) => {
    if (!(s.el instanceof SVGRectElement || s.el instanceof SVGCircleElement || s.el instanceof SVGEllipseElement)) return false;
    const style = getComputedStyle(s.el);
    const fill = s.opacity * paintAlpha(style.fill) * Number(style.fillOpacity);
    const stroke = s.el instanceof SVGRectElement ? s.opacity * paintAlpha(style.stroke) * Number(style.strokeOpacity) * .5 : 0;
    return Math.max(fill, stroke) >= .12 && width(s.box) >= 6 && height(s.box) >= 6 && width(s.box) <= stage.right * .8;
  });
  for (const t of texts) for (const s of marks) {
    const cx = (t.box.left + t.box.right) / 2, cy = (t.box.top + t.box.bottom) / 2;
    if ((s.box.left <= cx && cx <= s.box.right && s.box.top <= cy && cy <= s.box.bottom) || down(t.box, s.box) < .5 * height(t.box)) continue;
    // Not a mark under the opaque surface the text is set on (hidden by it),
    // nor a fill of the text's surface (a progress fill as tall as its chip).
    const ground = opaque.filter((o) => o.el instanceof SVGRectElement && o.order < t.order && o.box.left <= cx && cx <= o.box.right && o.box.top <= cy && cy <= o.box.bottom)
      .sort((p, q) => q.order - p.order)[0];
    if (ground && s.order < ground.order) continue;
    const holder = holders.get(t);
    if (holder && s.el instanceof SVGRectElement && s.box.top <= holder.box.top + 2 && s.box.bottom >= holder.box.bottom - 2 && s.box.left >= holder.box.left - 1 && s.box.right <= holder.box.right + 1) continue;
    const gap = s.box.left >= cx ? s.box.left - t.box.right : t.box.left - s.box.right;
    // A mark painted after the text that reaches over it hides it, or passes
    // over it (a comet's trail): that is for 'covered', not a run-in.
    if (s.order > t.order && gap < 0) continue;
    if (gap < Math.max(RUN_IN_WATCH, .3 * t.size)) push("run-in", t.text, gap, mark(s), .3 * t.size, Math.max(0, -gap) / width(t.box));
  }

  // A zone's frame (a rect drawn by its stroke alone) and a knock-out painted
  // after it across its top or bottom edge: the knock-out must stay on the
  // straight part of that edge, off the rounded corners, or it erases them.
  const frames = shapes.filter((s) => s.el instanceof SVGRectElement && fillAlpha(s) <= .05 && stroked(s) && width(s.box) > 12 && height(s.box) > 10);
  // A knock-out has no border of its own: a card on a card of its colour,
  // its border drawn on its edges just after it, shows by that border.
  const bordered = (s: Drawn) => shapes.some((g) => g.order > s.order && g.el instanceof SVGRectElement && stroked(g) && onEdges(g.box, s.box));
  const knockOuts = shapes.filter((s) => { const style = getComputedStyle(s.el); return s.el instanceof SVGRectElement && !stroked(s) && paintAlpha(style.fill) * Number(style.fillOpacity) >= .99 && !shows(s) && !bordered(s); });
  for (const zone of frames) {
    const ctm = zone.el.getScreenCTM();
    const r = Number((zone.el as SVGRectElement).rx.baseVal.value) * (ctm ? Math.hypot(ctm.a, ctm.b) : 1) * scale;
    for (const cut of knockOuts) {
      if (cut.order < zone.order || across(cut.box, zone.box) <= 0) continue;
      const onEdge = [zone.box.top, zone.box.bottom].some((edge) => cut.box.top < edge && edge < cut.box.bottom);
      if (!onEdge) continue;
      const past = Math.max(zone.box.left + r - cut.box.left, cut.box.right - (zone.box.right - r));
      if (past > 0) push("corner", mark(zone), past, mark(cut));
    }
  }

  // The kicker (the scene's title, set over the stage's top-left corner).
  const kicker = tile.querySelector(".bespoke-scene-kicker");
  if (kicker) {
    const range = document.createRange();
    range.selectNodeContents(kicker);
    const k = unitBox(range.getBoundingClientRect());
    for (const t of texts) if (meet(k, t.box) > 4) push("kicker", t.text, meet(k, t.box));
    for (const s of painted) if (meet(k, s.box) > 30) push("kicker", `rect ${Math.round(s.box.left)},${Math.round(s.box.top)}`, meet(k, s.box));
  }
  return out;
}

const keyOf = (f: ProbeFinding) => `${f.frame}|${f.kind}|${f.a}|${f.b ?? ""}`;

/** Whether a finding is a fault on its own (a recorded same-line pair is one only under its limit). */
export const isFault = (f: ProbeFinding) => !GAP_KINDS.has(f.kind) || f.v < (f.limit ?? 0);

/**
 * Units an inset must lose before the loss counts: the ink is measured to
 * about 0.15 units either side of an 8x render's (`inkOf`; an 8x render itself
 * steps by 0.125), so the difference of two measures (at the lift, at lift 0)
 * to about 0.3.
 */
const INSET_PRECISION = .3;

/**
 * Whether an inset (padding, past-box, chip) under its limit at the lift is
 * worse than `base`, the same inset at lift 0, by more than `INSET_PRECISION`:
 * it was at its limit or more there (0.3 em of the type at lift 0, 2 units for
 * a chip in its card), or it was already under it and the lift took away more
 * than half of it. An inset already negative at lift 0 is a label set across
 * an edge on purpose (a zone's name on its frame): a padding does not count
 * for growing; a past-box counts if the letters go a tolerance (0.5 units)
 * further out.
 */
function insetWorse(base: ProbeFinding, f: ProbeFinding) {
  if (f.v >= base.v - INSET_PRECISION) return false;
  if (base.v >= (base.limit ?? 0)) return true;
  if (base.v >= 0) return f.v < base.v / 2;
  return f.kind === "past-box" && f.v < base.v - TOLERANCE[f.kind];
}

/**
 * What `current` has that `reference` (the same frames at lift 0) does not, or
 * has in a milder form. A padding, past-box or chip counts when the inset is
 * under its limit (0.3 em, 2 units for a chip) and `insetWorse` than at lift 0. A run-in counts when the pair is closer than 0.3 em
 * and the lift narrowed a gap that was positive at lift 0, or made a pair
 * that already overlapped at lift 0 overlap over a larger share of the
 * shorter text (a cross-fade, one text over the other at both lifts, does
 * not count for growing with its type). A corner counts when lift 0 left
 * that corner whole.
 */
export function diffProbe(reference: readonly ProbeFinding[], current: readonly ProbeFinding[]) {
  const pool = new Map<string, ProbeFinding[]>();
  for (const f of reference) pool.set(keyOf(f), [...(pool.get(keyOf(f)) ?? []), f]);
  return current.filter((f) => {
    if (!isFault(f)) return false;
    const candidates = pool.get(keyOf(f)) ?? [];
    const worse = (base: ProbeFinding) => f.kind === "run-in"
      ? base.v >= 0 ? f.v < base.v - TOLERANCE[f.kind] : (f.share ?? 0) > (base.share ?? 0) + .1
      : f.kind === "padding" || f.kind === "past-box" || f.kind === "chip" ? insetWorse(base, f)
      // A corner lift 0 had already crossed (a caption wider than its zone) does not count for growing.
      : f.kind === "corner" ? false
      // Two lines that only crowded at lift 0 must not come to touch (a quarter of a line's height).
      : f.v > base.v + TOLERANCE[f.kind] || (f.kind === "overlap" && base.v < LINES_TOUCH && f.v >= LINES_TOUCH);
    const match = candidates.findIndex((base) => !worse(base));
    if (match < 0) return true;
    candidates.splice(match, 1);
    return false;
  });
}
