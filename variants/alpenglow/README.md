# Morgan's Blog

A React + TypeScript blog focused on engineering content, with a theme-driven visual system and polished motion design.

## Stack
- React 19
- TypeScript
- Vite 8
- React Router 7
- i18next (EN/FR)
- Vitest + Testing Library

## Run Locally

This repository uses **npm**. The committed `package-lock.json` is the source of truth; do not use Yarn for this project.

Node.js `24.19.0` LTS is pinned in `.nvmrc`. It includes the npm version declared in `package.json`.

```bash
nvm use
npm ci
npm run dev
```

Vite prints the local URL after startup, normally `http://localhost:5173/blog/`.

## Publishing an Article

Each article must have the same slug directory with both `en.mdx` and `fr.mdx`.
The MDX frontmatter drives whether the article is available in the application:

- `draft: true` keeps the article out of the listing, search, topic pages, and
  direct post resolution.
- Remove the `draft` field (or set it to `false`) in both locale files when the
  article is ready to publish.
- `visibility: rocket` publishes a personal transmission only inside the
  persisted Rocket theme. It stays out of public discovery, RSS, and the
  sitemap, and its direct route resolves only while Rocket is active.
- Omit `visibility` for a normal public article. English and French variants
  must share both visibility and draft status.
- Keep `publishedAt` as the date displayed by the application and emitted in
  the generated RSS feed and sitemap.
- A future `publishedAt` schedules the article. `npm run dev` shows it
  immediately; production hides it from every publication path until that
  day (UTC). The RSS feeds, the sitemap and the article's static page only
  exist for articles live at build time, so the deploy workflow also runs
  daily at 00:05 UTC to add scheduled articles on their date. GitHub starts
  scheduled runs late under load, sometimes by hours, and disables the
  schedule after 60 days without repository activity: run the workflow by
  hand when the hour matters. Set `PUBLISH_DATE=YYYY-MM-DD` when running
  `npm run generate:static` to preview the feeds for another day. The rule
  lives in `src/features/posts/content/publication.ts`, shared by the app and
  the generator. Like Rocket visibility, scheduling hides an article from
  discovery; it does not keep its content out of the shipped bundle.
- A link to an article that is not published yet is safe to write: until that
  day it renders as plain text followed by "(coming soon)", and becomes a link
  on its own.
- The French file is a full translation: same sections, same code samples,
  same embedded figures. `tests/unit/translation-parity.test.ts` fails on an
  abridged one, and on a `readTimeMinutes` no reader could meet.
- Give every article at least one tag that belongs to a topic in
  `src/features/posts/content/topics.ts`. The categories of the list filter
  are the sum of their topics, so they need no separate upkeep.
- Add an English and French three-beat sequence in
  `src/features/posts/motion/stories.ts`. The coverage test requires a sequence
  for every slug. Each beat should state a concrete step in the article's
  argument, not repeat the section heading.

Before opening the change, run `npm run check` and verify the new article in
both `/en` and `/fr`, including its direct `/posts/<slug>` route. The build
regenerates `public/rss.xml`, `public/rss.fr.xml` and `public/sitemap.xml`;
include those generated changes when the publication set changes.

Rocket visibility is an interface and indexing boundary, not access control.
This is a static client application: MDX chunks still ship with the build and
can be inspected. Content requiring confidentiality needs a server-side
authorization boundary.

## Static Pages, Feeds and Deployment

GitHub Pages has no rewrite rule, so an address without a file is answered by
`404.html` with status 404, which a crawler does not index and a link preview
does not read. `scripts/postbuild.mjs` therefore writes one HTML file per
published address (`dist/en/posts/<slug>.html`, `dist/en/topics.html`, ...).
Each is the application shell with that page's own title, description,
canonical link, `hreflang` alternates and Open Graph tags, the article cover as
`og:image`. The page content itself is still rendered by the browser.

- `src/shared/seo/pageHead.ts` builds those tags for both the script and
  `PageMeta`, so the static file and the running app agree.
- Tags written into the HTML carry `data-page-head`. `src/main.tsx` removes
  them before React renders its own, so a page never has two canonical links
  or two descriptions. Keep page-specific tags in `index.html` inside the
  `page-head` comment markers.
- `dist/404.html` stays the fallback for unknown addresses and is `noindex`.
- `scripts/generate-static-artifacts.mjs` writes the sitemap (home pages
  included) and one feed per language: `rss.xml` (English) and `rss.fr.xml`.
  Both are linked from every page head and from the footer.
- `public/robots.txt` is served at `/blog/robots.txt`. Crawlers only read
  `robots.txt` at the root of a host, which this project site does not own:
  submit `sitemap.xml` in Search Console instead.
- `.github/workflows/deploy.yml` builds and deploys in two jobs. Deploying in
  the job that uploaded the artifact failed intermittently with "found 0
  artifacts".

## Quality Gates
```bash
npm run lint
npm run typecheck
npm run test
npm run build
```

The article motion uses Remotion's client-side Player. It loads only when the
figure enters the viewport and plays once. Its only control is one round
button under the plate, on the caption's first line, that pauses, plays and
replays it (`MotionPlayerToggle.tsx`); the player's own bar and scrubbing are
off. Narrow screens use a vertical composition. Readers who request reduced
motion see the same three beats as a static figure. A failed Player load also
falls back to that figure, so the article text remains available.

## Design System (2026 Redesign)

The full art-direction reference is documented in [`ART_DIRECTION.md`](./ART_DIRECTION.md).
The current design is the "Alpenglow" direction: each theme is one cool tonal
field and one warm light, Fraunces for the voice and Hanken Grotesk for
everything else, one line language (warm trace, dotted ghost, ring
checkpoints, dashed boundary) shared by the scenes, the reading rails and the
figures, and every page ending on a horizon.

### Theme Model
The app uses four explicit themes:
- `light`
- `dark`
- `mountain`
- `rocket`

Theme state is managed in `src/app/providers/ThemeProvider.tsx`.

Behavior:
- First visit derives initial theme from OS preference (`dark` or `light`)
- Explicit user choice is persisted in `localStorage.themeMode`
- When storage is unavailable (blocked site data, some private modes) the
  theme still works for the visit; it is not remembered
- Legacy values are migrated (`themeMode=system`, legacy `theme` key)

### Theme Tokens
All visual tokens live in `src/styles/tokens.css`:
- type: the three family stacks (`--font-display` Fraunces, `--font-main`
  Hanken Grotesk, `--font-mono` IBM Plex Mono), the `--step-*` scale with its
  leading, weight and tracking, and `--type-*` shorthands
- grid and spacing: `--page-max`, `--page-pad`, `--gutter`, `--grid-columns`,
  `--measure`, `--space-1` to `--space-11`, `--header-height`,
  `--header-pinned`, `--scroll-offset`
- lines: `--hairline`, `--radius`, `--radius-small`, `--focus-width`,
  `--focus-offset`, and the derived `--rule`, `--rule-strong`, `--rule-field`,
  `--focus-outline`
- motion: `--motion-fast`, `--motion-base`, `--motion-zoom`, `--motion-ease`
- per theme: page and surfaces (`--bg-color`, `--surface-1/2`), three text inks,
  `--accent-primary` for lines and `--accent-text` for text (they differ in
  `light` only), `--accent-cool`, dividers, `--cover-edge`, `--selection`,
  `--focus-ring`, the horizon (`--ridge-1` to `--ridge-4`, `--horizon-light`)
  and `--visual-danger`
- derived once for every theme: the figure tokens (`--visual-*`), the code
  inks (`--code-*`) and the inks set over a scene (`--on-scene*`)

There are no shadow tokens: the only `box-shadow` left in the stylesheets is a
1px inset hairline around covers and inline code.

### Stylesheets
`src/main.tsx` imports one stylesheet per surface, in cascade order. Each file
holds the rules of its surface for every theme, its narrow-screen rules and its
keyframes, so a change to one surface touches one file.

| File | Surface |
| --- | --- |
| `fonts.css`, `tokens.css` | font faces (Fraunces, Hanken Grotesk, IBM Plex Mono); colour, type, spacing, line and motion tokens of the four themes |
| `base.css` | reset, document, focus, primitives shared by every surface |
| `shell.css` | skip link, header, theme and language controls, footer and its horizon, shared page head of the small pages, not-found and load-error pages |
| `home.css` | light and dark masthead, hero text shared by the scenes, featured post, discovery controls, cover cards and index rows, Logbook |
| `topics.css`, `about.css` | topics index and topic page; about page |
| `article.css` | article header, prose, code (including its syntax colours), tables, table of contents, copy buttons, end-of-article navigation and recommendations |
| `figures.css` | the figure frame (plate and numbered caption), system diagrams, editorial artwork, media, films, games, the motion player's toggle |
| `article-scenes.css` | bespoke animated scenes of the articles |
| `reading.css`, `reading-trail.css`, `reading-space.css` | reading progress: the line and the rail placement, the Trail climb, the Space flight |
| `scene-trail.css`, `scene-space.css` | home hero scenes of the Trail (`mountain`) and Space (`rocket`) themes |

No highlight.js theme is imported: code is coloured by `article.css` from the
four `--code-*` inks of the active theme, and the `code` element of a block is
what scrolls sideways.

### Motion Architecture
Keyframes live in the stylesheet of the surface they animate; durations and
easings come from the tokens.

Key points:
- shared timing via tokens: `--motion-fast` 0.18s, `--motion-base` 0.32s,
  `--motion-zoom` 0.9s, one easing `cubic-bezier(0.22, 1, 0.36, 1)`
- a page change fades in (`viewSwap`, `base.css`); a theme change cross-fades
  the page colours; the hero scenes fade in once (0.6s) and then move only with
  the scroll
- no `filter`, `backdrop-filter`, blur or blend mode anywhere; scenes and rails
  change transforms and opacities only
- `prefers-reduced-motion: reduce` stops animations and shortens transitions to
  0.01ms (`base.css`); each scene, rail and diagram has its own still state

### Hero + Background System
Hero layering is implemented in `src/shared/components/ParallaxHero.tsx`, with
`src/styles/home.css` (light and dark hero, hero text), `scene-trail.css` and
`scene-space.css`.

Design intent (see `ART_DIRECTION.md`): each theme is one cool tonal field
and one warm light, with atmosphere from layered tone rather than objects.
- `light` / `dark`: a short masthead (the title, the tagline, an introduction
  and the post count) over a low horizon of three ridges (`HorizonRidges.tsx`),
  so the featured post starts above the fold; the two differ by tokens only
- `mountain` (Trail): a mountain at first light, with the runner on the trail
- `rocket` (Space): a planet limb, its rings and a moon, with the ship as a
  point of light on a dotted course; a text link under the tagline leads to
  the Logbook

The scenes are loaded into state (`loadMountainScene.ts`, `loadSpaceScene.ts`)
and mounted once the stage is in place; `src/app/preloadHeroScene.ts` fetches
the scene early for a visitor who lands on the home page in that theme. When
the theme changes while the reader is still at the hero, the new hero starts
from its top. On the home page the header floats over a scene's sky while the
scene is at rest and becomes the solid page-colour bar once the picture moves
up under it.

### Mountain Multiplane Camera
The Trail homepage hero is a mountain at first light: seven tonal layers without outlines, a hairline trail that catches the light, two open-ring checkpoints, a flag at the pass and a small runner. Scrolling runs the trail and brings the sun up.

Core architecture:
- a `100svh` sticky stage (`top: 0`, under the floating header) inside a bounded long-scroll shell of `100svh + --trail-scroll`: `clamp(600px, 100svh, 1000px)`, `clamp(480px, 85svh, 760px)` at 640px wide and under, `clamp(420px, 140svh, 600px)` at 500px tall and under
- three inline-SVG depth planes in `src/shared/components/parallax/MountainScene.tsx`:
  - sky (a gradient from `#081820` to a rose band, a radial dawn glow, stars in three magnitudes, the sun as a small SVG of its own)
  - far (the far ranges and the twin-summit massif; the alpenglow on its faces is a small SVG of its own)
  - near (the trail slope, the foreground filled with the page colour, the trail, the checkpoints, the flag, the runner)
- one coordinate system for all three planes: a `1920 × 1080` scene fitted to the stage height and anchored bottom-right. The trail and the runner are drawn inside the near plane, so they stay on the slope whatever the camera or the aspect ratio does. Artwork continues past the left and bottom edges of the viewBox, and the foot of the scene fades into the page colour
- geometry (ranges, lit faces, trees, trail, checkpoints, stars) is generated by `scripts/generate-mountain-scene.mjs` (seeded, midpoint displacement, Chaikin smoothing for the far ranges) and committed as `mountainSceneGeometry.ts`; re-run the script to change the art. Stars are kept clear of the hero text in each framing
- the scene and its camera are one lazy chunk (`MountainHeroScene.tsx`, `loadMountainScene.ts`)
- one normalized scroll driver in `src/shared/components/parallax/useCinematicScroll.ts`, shared by both cinematic themes, one frame per `requestAnimationFrame`
- no filter, mask or clip anywhere in the scene

Scene choreography (`useMultiplaneCamera.ts`):
- the sky does not move; the far plane rises 27 scene units and the near plane 54, by translation only (no scale)
- the runner goes from 7.5% of the route (`ROUTE_START`) to 18 units below the flag, never backwards, on a table of trail points read once per layout (no SVG geometry is read while scrolling); he shrinks as the trail recedes, leans partly with the slope (at most 14°) and alternates two stride poses
- the lit part of the route always ends at the runner; each checkpoint fills once he has passed it (`--route-fraction` on the trail group)
- dawn follows the scroll: the stars fade, the alpenglow comes up on the summits, the sun rises 160 units and drifts 28 to the left
- each frame writes transforms and opacities on the moving elements only, never on the stage
- the title stays in open sky on one line, in the scene ink, readable for the whole journey

Framing and fallbacks (`mountainFraming.ts`):
- portrait at `(max-aspect-ratio: 5/4)` looks at the right-hand part of the same scene under a taller sky; low at `(max-height: 500px)`; the run starts where the trail enters the frame, and the runner is drawn larger where the crop shows the scene smaller
- `prefers-reduced-motion: reduce`: a one-screen static poster, the runner between the two checkpoints, the last stars, the summits in alpenglow and the sun still half hidden
- forced colours: the planes are hidden and the shell is one screen

### Rocket Multiplane Camera
The Space homepage hero is the limb of a ringed planet entering the frame from below, a small moon on a dotted orbit, and a ship that is only a point of light flying a dotted course from the lower left to the moon.

Core architecture:
- the same bounded sticky-stage shell and normalized scroll driver as Mountain; framings in `spaceFraming.ts`: portrait at `(max-aspect-ratio: 5 / 4)`, low at `(max-height: 600px)`
- three inline-SVG planes in `src/shared/components/parallax/SpaceScene.tsx`, sharing one `1920 × 1080` coordinate system anchored bottom-right:
  - stars (a seeded field in three magnitudes; none is drawn in the clearings measured around the hero copy at layout, `computeStarClearings`, and the plane starts below the header)
  - planet (radius 1000, centred below the frame; bands cut to the disc, hairline rings tilted 20°, the moon and its orbit)
  - flight (the dotted course, the wake in pieces, two ring checkpoints, the ship `SpaceShipMark` from `src/shared/components/rocket/RocketShipArtwork.tsx`)
- the flight plane moves with the planet plane, so the course and the planet can never drift apart
- geometry is generated by `scripts/generate-space-scene.mjs` into `spaceSceneGeometry.ts`, with the course as a table of points in `spaceCourse.ts`; the scene and its camera are one lazy chunk (`SpaceHeroScene.tsx`, `loadSpaceScene.ts`)
- no filter, mask or clip anywhere; there are no asteroids and no raster or separate SVG layer files

Scene choreography (`useRocketCamera.ts`):
- the stars do not move; the planet and flight planes sink 40 scene units together (`SPACE_SINK`)
- the ship flies the visible course from `FLIGHT_START` (a fifth of the course) to the moon's orbit, never backwards; each wake piece and checkpoint lights once passed, and the orbit lights over the last stretch (from 84%)
- the ship is drawn at `SHIP_SCALE` 1.15 (wide), 1.44 (portrait), 1.8 (low)
- at layout the planes are lowered where needed so that the orbit stays clear of the header and the limb and the course pass under the copy, never against it
- under the tagline, the signal link to the Logbook (`.hero-signal`) is the scene's only control

Fallbacks:
- `prefers-reduced-motion: reduce`: a one-screen static poster with the ship at 55% of the course (`POSTER_ROUTE`), its wake behind it and the moon ahead
- forced colours: the planes are hidden and the shell is one screen

### Editorial Cover Artwork

The blog uses two complementary visual languages:

- `PostEditorialArt` provides article-specific raster artwork for post-list cards,
  article headers, and Rocket Logbook cards. The current set uses polished,
  original editorial illustration, including manga-inspired, cartoon, pixel-art,
  sports, and pop-culture-adjacent visual language.
- `PostVisual` and `ArticleDiagram` remain the technical SVG system for figures
  inside the article body: architecture, protocols, workflows, security,
  reliability, and other concepts that require precise system relationships.

The cover image establishes one memorable focal idea related to the article. It
is not generic decoration and does not replace a technical explanation.
Editorial influences must remain original: do not copy recognizable characters,
logos, franchise assets, or legible text from an existing work.

The frame belongs to the placement, not to the artwork: `figures.css` gives
`.post-editorial-art` no border, radius or shadow, and the image fills whatever
box it is given (`object-fit: cover`, with the per-slug focal point). The
placements set the frame, each with a 3px radius, a `--surface-1` ground while
loading and a 1px inset `--cover-edge` hairline: 16:10 for the cover cards
(`.post-card-cover`, `home.css`), 16:9 for the featured post, 3:2 for the
Logbook and for the article header (`.post-hero-cover`, `article.css`), and a
square thumbnail for related posts on phones. On hover a card's image scales to
1.018 over `--motion-zoom` (not under reduced motion).

### Article Motion and Meme Figures

`src/shared/components/ArticleMedia.tsx` provides localized, article-only SVG
figures for moments where time, pressure, repetition, or a handoff is the idea:

- SSE polling versus an open stream, plus reconnect storms;
- Redis memory pressure and backpressure propagation;
- debounce trigger storms;
- CI artifact reconciliation and AI code-review meme panels;
- the Product OS loop and document lifecycle.

These figures do not appear in post cards or headers. They use the same visual
tokens as the technical diagrams, include accessible `title`, `desc`, and
captions, and stop time-based animation under `prefers-reduced-motion`. The
meme-style figures are original compositions, not copied internet memes or
franchise imagery. Use `<ArticleMedia mediaId="..." />` only when motion adds
information or gives a dense section a deliberate pause.

### Rendered Films

`src/shared/components/ArticleVideo.tsx` embeds a rendered MP4 in an article:
`<ArticleVideo id="...">caption</ArticleVideo>`. Each film has one export and
one poster per locale under `src/assets/videos/posts/<article>/<name>.<locale>.mp4`
and `.jpg`, because its on-screen copy is part of the picture. The component
owns the id registry, the accessible title and a one-sentence description of
what happens on screen, shown in the caption for readers who do not play it.

The element uses `preload="none"`, so only the poster loads until the reader
presses play; it never autoplays. Keep films short, silent or meaningful when
muted, and small: the painted films are 540p, H.264 CRF 42 and HE-AAC 32 kb/s,
about 15 KB per second, under 600 KB for 40 seconds (recipe in `docs/artwork/short-films-series.md`). A film without a `sound` entry in the registry is
silent and marked muted. `sound: "music"` and `sound: "voice"` play with their
sound on. A film with a voice also needs a `<name>.<locale>.vtt` caption file
next to each MP4, offered as a captions track the reader turns on. They build into `assets/videos/`, which the service
worker neither precaches nor serves from cache: the `assets/posts/` cache does
not answer the range requests a video makes.

`src/shared/components/PostEditorialArt.tsx` owns the slug-to-artwork mapping,
localized alt text, responsive `<picture>` sources, and card/header behavior.
Mapped artwork is used by the standard post list, the Rocket Logbook, and the
article header. The mapping is deliberately separate from frontmatter so that
the editorial cover can evolve without changing the article content contract.
The current mapping covers all 29 post slugs; draft visibility rules still
control whether a prepared cover appears publicly.

For each mapped slug, the component expects these generated files in
`src/assets/images/posts/editorial/`:

- `<slug>-source-960.avif`
- `<slug>-source-1600.avif`
- `<slug>-source-960.webp`
- `<slug>-source-1600.webp`
- `<slug>-source-1600.jpg`

Covers load lazily, except the article header and the featured post in light
and dark, which are the largest paint of their page; each placement declares
its rendered width (`ARTWORK_SIZES`) so the browser picks the right file. Every cover needs English and French alt text, and the same slug
must resolve in both locales. A draft article may have artwork prepared while
remaining absent from public discovery until its frontmatter is published.

### Reading Progress Variants
Implemented in `src/features/reading/ReadingProgressBar.tsx`, with `src/styles/reading.css`,
`reading-trail.css` and `reading-space.css`. One reading value drives every
variant: reading starts when the top of the article is at 20% of the window
(`computeArticleReadingProgress` in `readingProgressState.ts`).

Variants:
- `light` / `dark`, and every theme in a window under `1180px` wide or `600px`
  tall: a `2px` line in `--accent-primary`, fixed flush under the sticky header
  (`--header-pinned`), filled by `scaleX` (`role="progressbar"`)
- `mountain`, "the climb" (`MountainReadingProgress.tsx`): a `156 × 452`
  miniature of the home scene in the two right columns of the article grid,
  with exaggerated relief; a dotted route that turns into the lit trace behind
  the runner, who climbs with reading, turns round when the reader scrolls
  back up and stops at the flag
- `rocket`, "the flight" (`RocketReadingProgress.tsx`): the home course turned
  to climb the rail, a miniature ringed planet at the bottom and the scene's
  stars; the ship moves linearly with reading, waits on the launch pad until
  reading starts, and at the end the dotted orbit of the moon gives way to the
  lit orbit (`data-flight-state`: launch, flight, orbit)

Both rails (`readingRail.tsx`) carry one ring per H2 section at its scroll
position: open ahead, filled once passed, filled and circled for the section
being read. The value is printed under the drawing and given to assistive
technology as `aria-valuetext` ("58% of the climb", "58 % de l’ascension").
The rails are loaded lazily and never rendered when
`(max-width: 900px), (max-height: 520px)` matches (`COMPACT_READING_QUERY`);
they show only when `(min-width: 1180px) and (min-height: 600px)` matches
(`READING_RAIL_QUERY`). Progress is read once per animation frame however many
scroll events arrive; sections are measured on layout changes only. Under
reduced motion the runner keeps one pose. In forced colours the line is
`Highlight` and the rails keep their own inks.

The header is sticky, so the line hangs from its bottom edge. `GlobalHeader` publishes its measured height as `--global-header-height`; anything pinned below the header should use `--header-pinned` (the header height, or `0` when the header stops being sticky in windows `520px` tall or less) rather than a fixed offset.

## UI Components Updated for Themes
- `src/shared/components/GlobalHeader.tsx`
  - sticky header of fixed height per breakpoint; publishes its height, sets
    `data-scrolled` (hairline), `data-scene-passed` (solid bar again once a home
    scene moves up under it) and `data-title-passed` (the brand shows once the
    home title has gone up under it)
- `src/shared/components/ThemeSwitcher.tsx`
  - the four themes inline, as one group of native radio inputs labelled
    Light, Dark, Trail and Space (theme ids stay `light`, `dark`, `mountain`,
    `rocket`), drawn as four line glyphs (sun, moon, peak, ringed planet) with
    the current theme's name beside them and a short accent line under the
    current one; one tab stop, arrow keys move between themes
- `src/shared/components/LanguageSwitcher.tsx`
  - EN / FR codes; each button is named by the language's own name
- `src/shared/components/SiteFooter.tsx`, `src/features/posts/HorizonRidges.tsx`
  - footer on the grid, ending on the theme's horizon: ridges in light, dark
    and mountain, the planet limb in rocket
- `src/features/posts/PostEntries.tsx`, `src/features/posts/homeEntries.ts`
  - the featured post, cover cards and index rows; which post takes which form
- `src/features/posts/RocketLogbook.tsx`
  - the Space-only Logbook under the scene
- `src/features/posts/motion/MotionPlayerToggle.tsx`
  - the one play / pause / replay control of a motion figure
- `src/shared/components/PostVisual.tsx`
  - localized technical SVG system for card, header, and inline article diagrams
- `src/shared/components/PostEditorialArt.tsx`
  - localized responsive editorial covers for cards and article headers
- `src/shared/components/ArticleMedia.tsx`
  - localized motion figures for article-only mechanisms and deliberate meme-style pauses
- `src/shared/components/PostHeader.tsx`
- `src/shared/components/ParallaxHero.tsx`
- `src/features/posts/PostListPage.tsx`
- `src/features/posts/PostPage.tsx`

## Navigation and Reading Behaviour

- **Scroll position** is owned by `src/app/useScrollManagement.ts`. A new page
  opens at the top; back, forward and reload return to where the reader was,
  once the lazy route is tall enough; filter changes, in-page anchors and a
  language switch keep the current position. Browser restoration is switched
  off because it runs before lazy content exists. The hook tells the pages how
  it opened the current location (`useScrollArrival`): a page that scrolls to
  an anchor of its own on arrival, as the post list does for `#posts`, does
  so only when the location was opened at the top, never over a restored
  position.
- **Unknown addresses** render `src/features/not-found/NotFoundPage.tsx`
  (`noindex`). An address without a locale (`/about`, `/posts/<slug>`) is
  redirected to the same page in the reader's language. A Space transmission
  opened outside the Space theme still goes back to the listing. One that is
  already on screen stays there when the reader changes theme (the theme
  control selects on arrow keys, and the page must not unload under them);
  it then links to public posts only.
- **Keyboard**: `j` / `k` move focus through the post cards and Enter opens the
  focused one; they also work while a theme option has the focus, since a
  radio does nothing with a letter. Arrow keys are not intercepted. A skip link is the first tab
  stop. From `1180px` wide the table of contents is a list pinned in the
  article's left margin, the section being read marked with
  `aria-current="location"`; under that it is a button-driven disclosure
  (Escape closes it and returns the focus to the button, an outside click
  closes it), and once it has scrolled away a round button at the bottom of
  the window brings the reader back to it. Client navigation moves the focus
  to the new page's `h1`, or to the anchor it opens at, without scrolling
  (`useScrollManagement.ts`).
- **Post entries**: the featured post, a cover card and an index row are each
  a block whose title is its only link (`.post-card-title-link`); the
  stylesheet stretches that link over the entry and draws the focus ring
  around the whole entry. The link is named by the title alone, so the list of
  headings reads as a list of titles. `j` / `k` focus the title link.
- **Code blocks**: a block that overflows sideways becomes a focusable, named
  group (`enhanceCodeBlocks`), so its scroll is reachable from the keyboard.
  A block that fits adds no tab stop. It is a group and not a region, so an
  article with several of them does not gain as many landmarks. `article.css`
  makes the `code` the element that scrolls, inside a `pre` that clips: the
  focus ring is drawn on the `pre`, and a fade marks the right edge of a block
  that scrolls.
- **Article tags** link to the post list filtered on that tag, at the list
  itself (`#posts`, the anchor of the list and its controls) rather than at
  the hero above it. A tag no public post carries (some tags of the Space
  transmissions) is plain text.
- **Scene players** never take the reader's focus. Remotion's space-key
  shortcut is off on both players: with it on, the player focuses its play
  button each time playback starts or stops, which is every time a scene
  scrolls into view and plays.
- **Links in articles** go through `src/app/mdxComponents.tsx`. Write links to
  another post as `../posts/<slug>`: they are routed inside the app in the
  active locale. A link to a scheduled article shows as text until it is
  published. External links open in a new tab.
- **Code blocks** are highlighted by `src/features/reading/enhanceCodeBlocks.ts`.
  TypeScript, JavaScript (and JSX/TSX), SQL, JSON, Bash, YAML and Handlebars
  are always available; Python, CSS, HTTP, HTML/XML and HCL/Terraform are
  fetched when an article uses them. Add a grammar there before using a new
  fence language: `tests/unit/code-highlighting.test.ts` fails otherwise.
- **Failed loads**: when a page or article chunk cannot be fetched (offline,
  or a tab left open across a deployment), `src/app/LoadErrorBoundary.tsx`
  shows a message with a retry instead of a blank page.
- **Embedded games** run in a sandboxed frame without `allow-same-origin`:
  they are hosted on this site's origin and would otherwise share its storage.
  Scores are only kept in the full game, opened from the link under the frame.
- **Tables in articles** are wrapped in a scrollable, focusable, named group
  automatically (`ArticleTable` in `mdxComponents.tsx`), so a wide table never
  widens the page on a phone. A fade with a chevron shows at the right edge
  only while more of the table lies to the right
  (`@container scroll-state(scrollable: right)`); tables keep their columns on
  phones and scroll rather than stacking.
- **Article figures** (diagrams, motion scenes) are loaded on demand from
  `mdxComponents.tsx`; the home, topic and about pages do not download them.

## Typography

`src/styles/fonts.css` self-hosts the three families of the art direction
from the `@fontsource` packages: Fraunces (`@fontsource-variable/fraunces`,
variable weight and optical size; titles, the site name, quotes and italic
subtitles), Hanken Grotesk (`@fontsource-variable/hanken-grotesk`, variable
weight; prose and the whole interface) and IBM Plex Mono 400
(`@fontsource/ibm-plex-mono`; code only). Only the Latin and Latin-extended
subsets are declared, and `unicode-range` keeps Latin-extended off the wire
unless a page uses one of its characters. `index.html` preloads the two roman
Latin files every page uses (Fraunces and Hanken Grotesk). Nothing is
requested from a third party, and the service worker precaches the files. The
stacks in `tokens.css` list the system fallbacks shown while a font loads
(`font-display: swap`); `base.css` turns synthetic bold off. The type scale is
the `--step-*` tokens; `ART_DIRECTION.md` lists where each size is used.

## Internationalization
Locale files:
- `src/i18n/locales/en.json`
- `src/i18n/locales/fr.json`

Theme labels are `lightTheme`, `darkTheme`, `mountainTheme` and `rocketTheme`; the control itself is named by `appearance`. A pointer selects a theme without taking the focus, so the next arrow key scrolls the page instead of selecting the neighbouring theme; from the keyboard the radios keep the focus, as any radio group does.

A first visit without a locale in the address follows the browser language,
regional variants included (`fr-FR`, `fr-CA` open `/fr`); anything else opens
`/en`. The choice is stored as `i18nextLng`.

Dates are formatted in UTC: `publishedAt` is a calendar day, shown as that day
in every timezone (`src/shared/formatPostDate.ts`).

`<html lang>` follows the locale in the URL. The saved theme is applied by a
small inline script in `index.html` before the first paint; keep its colour
map in sync with `--bg-color` in `tokens.css` and `THEME_COLORS` in
`ThemeProvider.tsx`.

## Testing Coverage
Relevant tests for the redesign:
- `tests/integration/router-and-ux.test.tsx`
  - verifies 4-theme selector and persistence across navigation
- `tests/unit/theme-provider.test.tsx`
  - theme initialization + migration behavior
- `tests/unit/reading-progress-bar.test.tsx`
  - the line, the rails never rendered on phones and short windows, the climb
    (progressbar value, runner up the trail and turned round on scroll-up,
    section rings, one pose under reduced motion), the flight (linear ship,
    launch / flight / orbit), one read per animation frame
- `tests/unit/reading-progress-state.test.ts`
  - article mapping, section starts and the section being read, ring spacing,
    the flight from the launch pad to the moon
- `tests/unit/multiplane-camera.test.ts`, `tests/unit/parallax-hero-mountain.test.tsx`
  - Trail camera math (depth by translation, runner from 7.5% to the pass,
    dawn, no dead scroll, continuity, reduced-motion poster) and the rendered
    scene (three planes, trail and runner in the slope plane, per-element
    hooks, decorative planes, portrait crop)
- `tests/unit/rocket-camera.test.ts`, `tests/unit/space-hero.test.tsx`
  - Space camera math (40-unit sink, the whole course, orbit at the end,
    continuity, reduced-motion poster), the course table, and the rendered
    scene (no filter, mask or clip; star clearings around the copy; portrait
    and low crops; the signal link as the only control)
- `tests/unit/cinematic-scroll.test.ts`, `tests/unit/preload-hero-scene.test.ts`, `tests/unit/preload-space-scene.test.ts`
  - the shared scroll progress and the early scene fetch for a home visitor
- `tests/unit/hero-place.test.tsx`
  - a theme change at the masthead starts the new hero from its top
- `tests/unit/home-entries.test.ts`
  - the fixed lead story, cards and index rows, the printed range and dates
- `tests/unit/table-of-contents.test.tsx`
  - the section marked as being read, and its edge under the header
- `tests/unit/bespoke-scenes.test.tsx`
  - bespoke scenes: determinism, posters with their narration, the one
    play / pause toggle
- `tests/unit/typeset.test.ts`
  - the typographic apostrophe in interface strings
- `tests/unit/post-editorial-art.test.tsx`
  - complete slug registration, localized alt text, responsive sources, loading behavior, and unknown-slug fallback
- `tests/unit/scroll-management.test.tsx`
  - top on a new page, restoration on back, untouched on filters and language switch
- `tests/unit/post-keyboard-navigation.test.tsx`
  - `j` / `k` focus movement, arrow keys and fields left alone
- `tests/unit/article-links.test.ts`
  - post links resolved to in-app routes, external links left to the browser
- `tests/unit/post-links.test.ts`
  - every link between articles names an existing one; unpublished targets are held back
- `tests/unit/page-head.test.ts`, `tests/unit/static-artifacts.test.ts`
  - per-page head tags, static route files, sitemap and both feeds
- `tests/unit/translation-parity.test.ts`
  - same sections, code and figures in both languages; plausible read times
- `tests/unit/post-discovery.test.ts`
  - every article in a topic and a category; a topic always inside its category
- `tests/unit/load-error-boundary.test.tsx`, `tests/unit/language-detection.test.ts`,
  `tests/unit/format-post-date.test.ts`, `tests/unit/code-highlighting.test.ts`
  - failed chunk fallback, browser language, UTC dates, fence languages

Run all tests:
```bash
npm run test
```

## Post Image Workflow

When adding editorial cover artwork, place the source image under
`src/assets/images/posts/editorial/`, using a `-source.png` suffix. Generate
responsive variants and remove the large source from the repository:

```bash
npm run optimize:image -- \
  --input src/assets/images/posts/editorial/my-post-slug-source.png \
  --widths 960,1600 \
  --remove-source
```

The optimizer generates:
- `-960.avif`
- `-1600.avif`
- `-960.webp`
- `-1600.webp`
- `-1600.jpg` (fallback)

`PostEditorialArt` consumes these files through Vite's eager asset glob. Add a
localized alt-text entry for the slug in
`src/shared/components/PostEditorialArt.tsx`; do not wire the generated image
directly into individual MDX files.

Use `PostVisual`/`ArticleDiagram` for precise technical SVGs that belong inside
the reasoning of an article. Keep the technical figure and the editorial cover
conceptually related, but do not force the cover to reproduce the diagram.
