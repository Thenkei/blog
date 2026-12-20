# Bespoke article scenes

A bespoke scene is a short Remotion explainer (8–20 s) that makes **one precise
mechanism of one article** visible: the bug, the protocol exchange, the queue
collapsing, the decision boundary. It replaces the generic three-stage
storyboard for that figure.

Reference implementation: `scenes/postgresql-unique-nulls.tsx`.

## Wiring

- One file per scene: `scenes/<figure-id>.tsx`, `export default defineScene({...})`.
  The file name is the id. It is picked up by `registry.ts` via `import.meta.glob`
  and becomes its own lazily loaded chunk.
- Existing MDX figures switch automatically when a scene file matches their id:
  `<ArticleDiagram visualId>`, `<ArticleMedia mediaId>`, `<InlineArticleDiagram assetId>`,
  `<ConceptMotionFigure assetId>`, `<ImageMotionFigure assetId>`.
- New pin-point figures go anywhere in an article with `<MotionScene id="<figure-id>" />`
  (optional children become the figcaption). Place it at the **same semantic spot in
  `en.mdx` and `fr.mdx`**.

## Contract

- `Stage` is a pure function of `frame` (30 fps). No `useCurrentFrame`, no timers,
  no randomness without a fixed seed: the same function draws the static poster at
  `posterFrame` (reduced motion, print) and, at frame 0, the player's stand-in until
  the player takes over.
- Two canvases, both must be designed: wide `960×420` and compact `540×520` (phones).
  Compact is usually a vertical re-flow, not a scaled-down wide layout. Keep the
  top-left ~48 px free for the kicker (the scene title). On compact, the poster
  frame keeps the whole top 48 px free: a phone's still sets the title as page
  type, wider than the composition's, and a long French title reaches the right
  corner at 320 px.
- Minimum text size: 13 px in stage units for labels, 15–16 px for anything the reader
  must read. Mono for code, identifiers and measurements; the default (Hanken) for
  actors and labels.
- On the compact canvas the type is lifted (`primitives.tsx`, `typeSize`): a phone
  draws 540 units at 0.72 (390 px) or 0.59 (320 px), so each size under 22 units is
  raised toward 22 by the scene's `compactTypeLift` (0 to 0.6). Chips, tags, flights,
  tokens, boundary labels and code panels keep the box they were laid out at and
  grow only by their text's real width. The lift may only make type larger: what
  reads as separate at lift 0 must stay separate. The lab's probe
  (`scene-lab.html?id=<id>&compact=1&frame=probe&lift=<n>`, `src/dev/sceneProbe.ts`)
  draws the beat middles, the beat landings, the poster and the last frame at that
  lift and again at lift 0, and lists what the lift adds or makes worse: two lines
  whose text boxes come to touch; two texts on one line closer than 0.3 em (of the
  larger), or overlapping, where lift 0 left a gap (a run-in: the words fuse), and
  the same between a text and the edge of any mark on its line, opaque or not (a
  card, a chip, a translucent legend swatch, a hatched bar; not a mark hidden under
  the text's own opaque chip, nor a fill of that chip); two chips or cards running
  into each other; a text under an opaque shape painted after it by 1.5 × 3 units
  or more (a chip cutting the end of a word); a text closer than 0.3 em to the left
  or right edge of the surface it is set on, or its letters past that surface's top
  or bottom (a text overflowing its own card); a chip closer than 2 units to the
  side of the card it sits in; a text, chip or card past the stage; anything under
  the kicker. A label already set across an edge at lift 0 (a zone's name on its
  frame) does not count for growing. The verdict is
  printed under the tiles and set on `window.__sceneProbe`. A scene's lift is the
  largest multiple of 0.05 at which, and at every step under it, the probe finds
  nothing new in EN and in FR; lift 0 is always acceptable. Three scenes sit lower
  than the probe allows (agents-behind-the-engine 0.1, websocket-reconnect-jitter
  0.15, cloud-lambda-pool-exhaustion 0.5): a check of the drawn pixels found their
  text pressed against the edge of its own card, which the probe does not yet
  measure. A label or chip placed
  after another at a fixed x follows the first one's drawn width
  (`textWidth(text, useTypeSize(size))`, exactly the same at lift 0). Lay a new
  compact canvas out with room for it, then measure it the same way.
- Colours only through `TONE` / `tint()` / `--scene-*` tokens; never a theme accent
  (`var(--accent-*)`) directly: use `TONE.ok` for success. Semantics from
  `ART_DIRECTION.md`: `line` normal step, `ok` correct outcome, `hot` checkpoint /
  boundary / human decision, `danger` failure or escalation. Never convey meaning by
  colour alone: pair it with a word, glyph (✓ ✗ ≠ ≡) or shape.
- `beats` are the narration strip, 3–6 lines, each `{ at, text: { en, fr } }`. Each beat
  says what the reader is seeing *now*, in the article's own vocabulary and facts. The
  beat list is also the accessible text alternative, so together they must tell the
  whole story without the picture. Budget: ≤ 110 characters per beat (French
  included), otherwise the compact narration strip overflows. Use a no-break space
  before French `: ; ? !` (escape it as `\u00a0` inside template literals: ESLint
  rejects a literal one there).
- `title` (short, kicker) and `caption` (one or two sentences, the takeaway) in both
  locales. MDX children passed to asset figures override the caption.
- Every on-stage word is localized (`locale` prop) except code, identifiers and
  protocol names.
- Motion has meaning: something moves because data, time, pressure or responsibility
  moves in the article. Prefer one main direction per scene, a before/after or a replay
  of the same input under a changed rule. Hold the final state ≥ 2 s.
- Facts come from the article. Do not invent numbers, products or claims.

## Design language

The bar is an editorial plate, the figures of a printed monograph: the variant's
line language (warm trace, dotted ghost for what lies ahead, open rings for
checkpoints, dashed boundaries) on a flat plate. Reference:
`scenes/postgresql-unique-nulls.tsx`.

- **Cut-outs on a plate.** The stage is one flat tone (`--scene-plate`). Actors are
  `Box` cards cut out of it in the page colour, their tone carried by a hairline
  edge; focus adds a second hairline around the card. No shadow, glow, gradient
  wash or soft corner: surfaces have the variant's 3-unit radius (`SCENE_RADIUS`).
  Regions are `Boundary` (dashed, with a small-caps label on a cut in the edge) or
  `Box variant="ghost"`. Never draw your own `<rect stroke=… strokeWidth={2}>` for
  an actor or panel.
- **Hairlines.** Structural lines are 1–1.5 px in `var(--scene-hairline)`; only the
  path that matters right now gets tone and 1.75 px. Avoid thick strokes (> 2.5 px).
- **Type.** Labels are Hanken Grotesk (`Text`'s default font, weights 400–600);
  `caps` makes a small-caps label (Hanken 600, +0.12 em) whatever the font asked;
  `display` (Fraunces, 350–500) is for a voice or a large figure; `mono` (IBM Plex
  Mono, 400 only) for code, identifiers and measurements. Lay text out with
  `textWidth()` (measured advances).
- **Chips over labels.** Verdicts, measurements and states are `Tag`s: a small
  framed label, not a pill. Section titles inside a card are 11 px `caps` in `muted`.
- **Hierarchy through restraint.** `line` is the neutral ink of structure; at any
  moment one thing is in colour at full strength (`hot`, `ok` or `danger`); the
  rest is neutral or `dim()`-med. Colour is an event, not decoration.
- **Code is an editor.** Use `CodeBlock` (a card in the article's code inks, syntax
  colouring, typing caret). Title = a real-looking file name or context, as written.
- **Space.** 40 px outer margin wide, 20 px compact; 16–24 px gutters; align to a
  simple column grid. Leave air: a sparse, well-aligned stage reads as expensive.
- **Themes are tokens.** `Backdrop` draws the plate and article-scenes.css
  derives every `--scene-*` token from the active theme's tokens
  (`--visual-*`, `--code-*`, `--divider-strong`), so each theme restyles every
  scene. Scenes use only
  `TONE`, `tint()` and the `--scene-*` tokens (`--scene-card`,
  `--scene-hairline`, `--scene-ink`, `--scene-ink-soft`); never a theme token
  such as `--surface-1` or `--divider`, nor hex colours.
  For a playful per-theme touch, wrap purely decorative extras in
  `className="scene-only-light|dark|mountain|rocket"` (e.g. a summit flag in mountain,
  an orbit trail in rocket). Information must never live in a single theme.

## Motion language

- **Entrances**: `enter(frame, at)` / `<Enter>` (expo-out rise + fade, 18 f). Cascade
  siblings with `stagger(i, start, 4–6)`. Nothing pops in at full opacity on one frame.
- **Moves between states**: `ease()` (in-out). **Reveals / arrivals**: `easeOut()`.
  **Verdicts**: `pop()` spring on the chip or glyph, once.
- **Things travel**: data is a `Comet` along a path, a record is a card that flies to
  its destination (see the ghost row in the reference), a link carrying traffic is a
  `Wire` with `flow={frame}`. Prefer showing the object moving over an arrow appearing.
- **Attention**: `focus` on the deciding actor, `dim()` on the rest, `Pulse` once where
  something just happened. `Camera` only for slow drifts (zoom ≤ 1.06, it is clamped to
  the stage); never crop content to create emphasis.
- **Numbers count**: `Counter`, `Meter` fill with `easeOut`; thresholds via `Meter limit`.
- **Rhythm**: 3–6 beats, each with one clear action; 10–20 frames of overlap between
  an exit and the next entrance; hold the final state ≥ 2 s. Replays (before/after)
  should reuse the exact same positions so the change is the only thing that moves.

## Toolkit (`primitives.tsx`)

Timing: `ease` (Infinity-safe), `easeOut`, `pop`, `during`, `stagger`, `lerp`, `along`,
`curve` (quadratic Bézier), `hash` (seeded noise). Layout: `textWidth`, `tagWidth`.
Choreography: `enter`/`Enter` (pass extra fades as its `opacity` option: it owns the
group's opacity), `Camera`, `dim`, `Flight` (a chip/record flying to its destination). Type: `Text` (`caps` for
eyebrows), `Counter`. Surfaces: `Box` (`focus`, `fill`, `variant`), `Boundary`
(`labelAt`, `keepCase`). Signals: `Wire` (`flow`), `Arrow`, `Dot`, `Comet`, `Pulse` (`once` for a single ring), `Tag`,
`Checkpoint`. Instruments: `Meter`, `Axis`. Code: `CodeBlock` (typed lines via
`appearAt` at `typeRate` frames/char, indentation preserved, syntax colouring).
Don't use `caps` on text containing identifiers (`onError` would render `ONERROR`). Colour: `TONE`, `tint(tone, %)`.
Local helpers belong in the scene file; promote to `primitives.tsx` only when a second
scene needs them. `Stage` is a component, so `react-hooks` lint applies: derive values
with `map`/`reduce` instead of mutating `let` accumulators.

## Preview

With `npm run dev`, open `/blog/scene-lab.html?id=<figure-id>`: renders the midpoint of each beat,
the poster frame and the last frame side by side. Parameters: `frame=12,90`
(or `all`, `settled`: where each beat lands, `probe`: both, the poster and the last
frame, checked against the same frames at lift 0, see "Contract"), `compact=1`, `locale=fr`, `theme=light|dark|mountain|rocket`, `lift=0.3`
(the compact canvas's type lift in place of the scene's own), `play=1` (live player).
Check all four themes and both canvases before shipping a scene.
