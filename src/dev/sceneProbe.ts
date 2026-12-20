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
//   padding   a text closer than 0.3 em to the left or right edge of the
//             surface it is set on (the last painted rect under its centre),
//             or past it: the value is that inset, negative past the edge;
//             also such a surface (a chip) closer than 2 units to the side
//             of the card it sits in
//   past-box  a text's letters past that surface's top or bottom edge (the
//             same inset, vertically, from about 0.25 em under the top of the
//             text's box to its descenders)
//   kicker    a text, or a shape, under the scene's title (the kicker)
// The lab compares the tiles drawn under a compact canvas's lift with the same
// frames drawn at lift 0 (`diffProbe`): a lift may only make type larger, so
// anything it adds, or makes worse, is a finding.

export type ProbeKind = "overlap" | "run-in" | "covered" | "outside" | "padding" | "past-box" | "kicker";
/**
 * `v` is the measure (a gap, an inset, a share, units). A gap or an inset
 * (run-in, padding, past-box) counts below `limit`; `share` is how much of
 * the shorter text the other one overlaps.
 */
export type ProbeFinding = { frame: string; kind: ProbeKind; a: string; b?: string | undefined; v: number; limit?: number | undefined; share?: number | undefined };

type Box = { left: number; right: number; top: number; bottom: number };
type Drawn = { el: SVGGraphicsElement; order: number; box: Box; opacity: number };
type DrawnText = Drawn & { text: string; size: number };

const SHAPES = "rect, circle, ellipse, polygon, path";
/** How much worse than at lift 0 a finding may get before it counts, per kind (in its own unit; a run-in's gap gets worse as it shrinks). */
const TOLERANCE: Record<ProbeKind, number> = { overlap: .1, "run-in": .5, covered: .05, outside: 1, padding: .5, "past-box": .5, kicker: 6 };
/** Kinds whose value is a gap or an inset: smaller is worse, a fault below its limit. */
const GAP_KINDS = new Set<ProbeKind>(["run-in", "padding", "past-box"]);
/** Two lines' boxes meeting over this share of the smaller one's height read as touching. */
const LINES_TOUCH = .25;
/** Same-line pairs closer than this (units) are recorded, whether or not they run in. */
const RUN_IN_WATCH = 12;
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
      if (text && opacity * Number(style.fillOpacity || 1) >= .5) texts.push({ el, order, box, opacity, text, size: parseFloat(style.fontSize) * scale });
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
    return w < stage.right * .9 && w > 12 && h > 10 && (paintAlpha(style.fill) * Number(style.fillOpacity) > .05 || paintAlpha(style.stroke) * Number(style.strokeOpacity) > .05);
  });
  // The surface a text is set on: the last rect painted before it under its centre.
  const holders = new Map(texts.map((t) => {
    const cx = (t.box.left + t.box.right) / 2, cy = (t.box.top + t.box.bottom) / 2;
    return [t, painted.filter((s) => s.order < t.order && s.box.left <= cx && cx <= s.box.right && s.box.top <= cy && cy <= s.box.bottom)
      .sort((p, q) => q.order - p.order)[0]] as const;
  }));
  for (const t of texts) {
    const holder = holders.get(t);
    if (!holder) continue;
    // Insets are recorded up to RUN_IN_WATCH, so that the diff can tell an
    // inset the lift narrowed from one that was already tight at lift 0.
    const inset = Math.min(t.box.left - holder.box.left, holder.box.right - t.box.right);
    if (inset < Math.max(RUN_IN_WATCH, .3 * t.size)) push("padding", t.text, inset, card(holder), .3 * t.size);
    // Vertically, the ink: a text's box runs from the font's ascent to its
    // descent (1.3 em), its letters from about 0.25 em below that top (capitals,
    // ascenders) to the descenders.
    const insetY = Math.min(t.box.top + .25 * t.size - holder.box.top, holder.box.bottom - (t.box.bottom - .05 * t.size));
    if (insetY < RUN_IN_WATCH) push("past-box", t.text, insetY, card(holder), 0);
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
    if (inset < RUN_IN_WATCH) push("padding", card(chip), inset, card(outer), CHIP_INSET);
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
 * What `current` has that `reference` (the same frames at lift 0) does not, or
 * has in a milder form. A padding or past-box counts when the inset is under
 * its limit and the lift narrowed it (a padding, from a positive one). A run-in counts when the pair is closer than 0.3 em
 * and the lift narrowed a gap that was positive at lift 0, or made a pair
 * that already overlapped at lift 0 overlap over a larger share of the
 * shorter text (a cross-fade, one text over the other at both lifts, does
 * not count for growing with its type).
 */
export function diffProbe(reference: readonly ProbeFinding[], current: readonly ProbeFinding[]) {
  const pool = new Map<string, ProbeFinding[]>();
  for (const f of reference) pool.set(keyOf(f), [...(pool.get(keyOf(f)) ?? []), f]);
  return current.filter((f) => {
    if (!isFault(f)) return false;
    const candidates = pool.get(keyOf(f)) ?? [];
    const worse = (base: ProbeFinding) => f.kind === "run-in"
      ? base.v >= 0 ? f.v < base.v - TOLERANCE[f.kind] : (f.share ?? 0) > (base.share ?? 0) + .1
      // An inset the lift narrowed; a padding already negative at lift 0 is a
      // label set across an edge on purpose (a zone's name on its frame).
      : f.kind === "padding" ? base.v >= 0 && f.v < base.v - TOLERANCE[f.kind]
      : GAP_KINDS.has(f.kind) ? f.v < base.v - TOLERANCE[f.kind]
      // Two lines that only crowded at lift 0 must not come to touch (a quarter of a line's height).
      : f.v > base.v + TOLERANCE[f.kind] || (f.kind === "overlap" && base.v < LINES_TOUCH && f.v >= LINES_TOUCH);
    const match = candidates.findIndex((base) => !worse(base));
    if (match < 0) return true;
    candidates.splice(match, 1);
    return false;
  });
}
