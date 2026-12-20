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
figure nears the viewport and plays once, with the Player's own controls off;
the figure's transport (a ring button and a timeline under the plate) pauses,
resumes and replays it. Narrow
screens use a vertical composition. Readers who request reduced motion see the
same three beats as a static figure. A failed Player load also falls back to
that figure, so the article text remains available.

## Design System (2026 Redesign)

The full art-direction reference is documented in [`ART_DIRECTION.md`](./ART_DIRECTION.md).

The current design is "Atlas": the blog as a field atlas in four editions.
One optical-size serif (Source Serif 4) with IBM Plex Mono for code and
measurements, hairlines instead of boxes, a ring-and-dot checkpoint as the only
ornament, one accent per theme and square corners. The Trail and Space themes
open on a drawn plate (a 100 km course to a pass; a celestial chart with a
fly-by); Light and Dark open on a masthead with a contour map of the same
course.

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
- per theme: paper (`--bg-color`, `--paper-2`), three inks (`--ink`, `--ink-2`,
  `--ink-3`), three rules (`--rule`, `--rule-2`, `--rule-strong`), one
  `--accent`, `--signal` (its own colour in Trail only), `--mark` (selection)
  and the diagram tokens `--visual-*`
- type roles (`--fs-*`, `--lh-*`, `--fw-*`, `--ls-*`: nameplate, h1, lead, h2,
  h3, title, abstract, subtitle, quote, body, ui, note, label, code,
  mono-inline, scene-label), with their narrow-screen values
- spacing (`--s1` to `--s9`), the 12-column grid and the article columns
  (`--rail`, `--measure`, `--margin`, `--gap`)
- line and shape (`--rule-w`, `--ring-w`, `--mark-w`, radius policy: 0, 2px for
  inline code, 50% for rings), focus geometry
- motion tokens (durations/easing)

There are no shadow, glow or component-specific variables. The page colour is
also written in `index.html`, `THEME_COLORS` in `ThemeProvider.tsx` and the
manifest in `vite.config.ts`; keep the four in sync.

### Stylesheets
`src/main.tsx` imports one stylesheet per surface, in cascade order. Each file
holds the rules of its surface for every theme, its narrow-screen rules and its
keyframes, so a change to one surface touches one file.

| File | Surface |
| --- | --- |
| `fonts.css`, `tokens.css` | font faces; colour, type, spacing and motion tokens of the four themes |
| `base.css` | reset, document, focus, primitives shared by every surface |
| `shell.css` | skip link, header, theme and language controls, footer, not-found and load-error pages |
| `home.css` | light and dark masthead and its map, hero text shared by the scenes, discovery controls, post list (featured story, cards, ledger), Logbook |
| `topics.css`, `about.css` | topics index and topic page; about page |
| `article.css` | article header, rail, abstract, prose, code listings and syntax colours, tables, table of contents, copy buttons, end of article |
| `figures.css` | figure numbering and captions, plates and transport, system diagrams, editorial artwork, media, video, games, inline motion figures |
| `article-scenes.css` | bespoke animated scenes of the articles |
| `reading.css`, `reading-trail.css`, `reading-space.css` | reading progress: the shared course and the Light/Dark ruled line, plus the 2px line under the header; the Trail elevation profile; the Space launch arc |
| `scene-trail.css`, `scene-space.css` | home plates of the Trail and Space themes |

No highlight.js theme is imported: the syntax colours are typographic and the
same in every theme (`article.css`), and the listing's `code` is the element
that scrolls sideways.

### Motion Architecture
Keyframes live in the stylesheet of the surface they animate; durations and
easings come from the tokens.

Key points:
- shared timing via tokens
- scroll-linked motion (the home plates, the reading course) changes only
  `transform` and `opacity`, on small layers of their own
- reduced motion support via `prefers-reduced-motion`: CSS animations stop, the
  plates show a still poster, figures show their static state
- no duplicated motion primitives across stylesheets

### Hero + Background System
Hero layering is implemented in `src/shared/components/ParallaxHero.tsx`, with
`src/styles/home.css` (light and dark masthead, hero text), `scene-trail.css` and
`scene-space.css`.

Per theme:
- `light` / `dark`: a masthead (kicker, the site name on one line, a
  standfirst) closed by a strong rule, with a contour map of the 100 km course
  on the right (`src/features/posts/masthead/`), a band under the text at
  900px and below. Its geometry is generated by
  `scripts/generate-masthead-map.mjs` into `mastheadMapGeometry.ts`.
- `mountain`: Plate I, the Trail lithograph (below)
- `rocket`: Plate II, the Space chart (below), then the Logbook

The plates are separate chunks (`loadMountainScene.ts`, `loadSpaceScene.ts`)
that include their camera; `src/main.tsx` starts downloading the one the saved
theme needs, and the masthead map, on the home page. A plate that lands after
the stage is on screen fades in as one picture. The layout is compact at
`(max-width: 900px), (max-aspect-ratio: 4 / 5)`. The plates are decorative
(`aria-hidden`); each carries a caption ("Plate I", "Plate II") and a scroll cue
that reduced motion hides.

### Mountain Multiplane Camera
The Trail homepage plate is a lithograph of one 100 km course climbing to a pass at first light. Scrolling runs the course and brings the day up.

Core architecture:
- a sticky stage under the header (`100svh` minus the header) inside a shell one stage plus `--mtn-run` tall (`clamp(560px, 100svh, 1080px)`; `clamp(520px, 90svh, 900px)` on compact layouts)
- three inline-SVG planes in `src/shared/components/parallax/MountainScene.tsx`, all in one `1920 × 1080` coordinate system anchored bottom-right:
  - sky (stars, dawn printed as 16 flattened bands, the sun behind the pass)
  - far (hatched ridges, arête, alpenglow)
  - near (hills, contour lines, three rows of firs, the course, the foreground)
- the course: a pale-gold dashed hairline cased in dark, ticks every 10 km, CP 1 at km 30, CP 2 at km 62 and the pass at km 100 with a pole and flag; its labels are set in the page's type at a constant size and left out when they do not fit (`data-fit`)
- the planes hold still; what scroll moves is drawn on top: the stars and dawn (opacity), the sun (transform), the runner on a layer the size of his figure (`svg.mountain-runner-layer`, transform), the run lit in 100 one-kilometre legs and the marks' cores (opacity), the headlamp (opacity)
- geometry is generated by `scripts/generate-mountain-scene.mjs` (a port of the design comp's generator) and committed as `mountainSceneGeometry.ts` and `mountainCourse.ts`; re-run the script to change the art
- one normalized scroll driver in `src/shared/components/parallax/useCinematicScroll.ts`, shared by both plates

Scene choreography (`useMultiplaneCamera.ts`):
- the runner moves from the first pixel of scroll and reaches the pass at 94% of it; the lit part of the course always ends at his feet, and each mark lights once he has passed it
- where the browser supports `ScrollTimeline`, the run is set up once as scroll-linked animations (`planRunKeyframes`, `startRunAnimations`) and a scroll frame runs no script; elsewhere a `requestAnimationFrame` path writes the same values
- the copy is aligned on the page's column and keeps the right-hand 600 scene units free

Framing and fallbacks:
- compact and portrait layouts look at the right-hand part of the same scene under a taller sky
- `prefers-reduced-motion: reduce`: one still, the light at 72% of the scroll (`POSTER_PROGRESS`) and the runner at 85% of the course (`POSTER_COURSE`), on the last climb to the pass

### Rocket Multiplane Camera
The Space homepage plate is a celestial chart with a plotted fly-by past a ringed planet.

Core architecture:
- the same sticky stage and normalized scroll driver as Trail; the shell adds `--space-run` (`clamp(600px, 110svh, 1100px)`; `clamp(520px, 100svh, 900px)` on compact layouts)
- three inline-SVG planes in `src/shared/components/parallax/SpaceScene.tsx`, in one `1920 × 1080` coordinate system:
  - chart (a graticule in a conic projection, stars in five magnitudes, three asterisms, right-ascension and declination labels, a "Magnitudes" legend)
  - planet (flat tonal bands, a hatched night side, a ring system, two moons on dotted orbits)
  - course (the plotted trajectory with time ticks, the flown leg in 80 segments, waypoints TX 001 to TX 003 for the three Logbook transmissions, "Closest approach")
- the ship (`SpaceShipShape` from `src/shared/components/rocket/RocketShipArtwork.tsx`) flies on its own small layer (`svg.rocket-ship-layer`)
- geometry is generated by `scripts/generate-space-scene.mjs` into `spaceSceneGeometry.ts` and `spaceCourse.ts`; the stars are a seeded random draw, not catalogue data

Scene choreography (`useRocketCamera.ts`):
- before the first paint the camera frames the scene for the window (`data-framing`, `data-plate`, `data-subject` on the stage), sets the labels and legend along the frame's edges and lays quiet zones of sky over the stars behind the copy, the caption and the course labels; the copy keeps the right-hand 770 scene units free
- the chart and the planet never move; scroll moves the ship (transform) and lights the flown legs and the waypoints (opacity)
- the flight ends as the ship leaves the frame

Fallbacks:
- the compact frame keeps the subject, from the last waypoint to the course under the planet; the caption gives its room back when the planet gets too small
- `prefers-reduced-motion: reduce`: one still, the ship 42% of the way from the closest approach to the last waypoint (`POSTER_SHARE`)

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

Covers are framed as plates: 16:9 on `--paper-2` with a faint ink edge in the
list (featured story, cards, end of article), 168px wide in the ledger, 112px
in a compact entry, 3:2 in the article header and in the Logbook. The `sizes`
of each placement are in `ARTWORK_SIZES`. Cards use lazy loading; article
headers use eager loading. Covers are not re-toned per theme. Every cover needs English and French alt text, and the same slug
must resolve in both locales. A draft article may have artwork prepared while
remaining absent from public discovery until its frontmatter is published.

### Reading Progress Variants
Implemented in `src/features/reading/ReadingProgressBar.tsx` and `ReadingCourse.tsx`
(geometry in `readingCourseGeometry.ts`, state in `readingProgressState.ts`), with
`src/styles/reading.css`, `reading-trail.css` and `reading-space.css`.

From 1041px wide the device stands at the top of the article's rail, above the
table of contents: a drawing 220 units wide, then a readout with the percentage
in mono and the minutes left in italic. Every section of the article is a ring
on the course, hollow ahead of the reader and full once reached.

Variants:
- `light` / `dark`: a ruled line between two end ticks; the read part grows in
  the accent and the reader is the site's ring and dot. "N min left", then
  "Finished".
- `mountain`: the course's elevation profile (hatched land, dotted levels,
  ticks every 25 km, the pass's pole and flag in `--signal`) with the hero's
  runner (`TrailRunnerFigure`). "N min to the pass", then "At the pass".
- `rocket`: a launch arc to a moon (stars, dotted orbits, a hatched limb, the
  pad, the moon and its shade) flown by the ship (`SpaceShipShape`) with a
  plume. The ship's place is strictly linear with reading; the flight phases
  are ignition, boost, approach and orbit (`data-flight-phase`). "N min to the
  moon", then "In orbit".

The Trail and Space drawings give way to the ruled line in a window lower than
641px (`COMPACT_READING_QUERY`). Up to 1040px wide (`READING_LINE_QUERY`), every
theme shows a 2px accent line fixed under the header instead.

The header is sticky, so the line hangs from its bottom edge. `GlobalHeader` publishes its measured height as `--global-header-height`; anything pinned below the header should use that token rather than a fixed offset.

One `requestAnimationFrame`-coalesced scroll driver writes `--read`, `--course`,
`--reached` and, in Space, `--boost` on the device and moves the marker; the
stylesheets read them in transforms and opacities only. Reading starts when the
text's top is 20% down the window and ends at 80% (`READING_END_LINE`). The
device is a `progressbar` named "Reading progress" with a text value. Under
reduced motion the marker still follows the reading, the runner holds one
stride and the plume keeps one length. It is hidden in print and handled in
forced-colours mode.

## UI Components Updated for Themes
- `src/shared/components/ThemeSwitcher.tsx`
  - the four themes inline, as one group of native radio inputs labelled
    Light, Dark, Trail and Space (theme ids stay `light`, `dark`, `mountain`,
    `rocket`); one tab stop, arrow keys move between themes. Each theme is a
    20px glyph (sun, moon, peak with flag, ringed planet); the name is visually
    hidden and repeated as a `title`, and the chosen theme carries an accent
    mark
- `src/shared/components/LanguageSwitcher.tsx`, `BrandMark.tsx`, `SiteFooter.tsx`
  - language codes with the language's own name as the accessible name; the
    ring-and-dot brand mark; the footer and its colophon
- `src/shared/components/OffCourseFigure.tsx`
  - the contour drawing of the not-found and load-error pages
- `src/shared/components/PostVisual.tsx`
  - localized technical SVG system for card and header fallbacks and inline
    diagrams; `ArticleDiagram` renders through `InlineMotionFigure`
- `src/shared/components/PostEditorialArt.tsx`
  - localized responsive editorial covers for cards and article headers
- `src/shared/components/ArticleMedia.tsx`
  - localized motion figures for article-only mechanisms and deliberate meme-style pauses
- `src/shared/components/PostHeader.tsx`
- `src/shared/components/ParallaxHero.tsx`
- `src/features/posts/PostListPage.tsx`, `PostEntry.tsx`, `RocketLogbook.tsx`
  - featured story, three cards, month-grouped ledger; the Space Logbook
- `src/features/posts/masthead/`
  - the Light/Dark masthead map
- `src/features/posts/PostPage.tsx`, `PostEnd.tsx`
- `src/features/reading/TableOfContents.tsx`, `ReadingCourse.tsx`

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
  stop. From 1041px the table of contents is a list in the article's rail; up
  to 1040px it is a button-driven disclosure ("Contents") that only a click or
  the keyboard opens, and Escape or an outside click closes.
- **Post cards**: a card is a block whose title is its only link
  (`.post-card-title-link`); the stylesheet stretches that link over the card.
  The link is named by the title alone, so the list of headings reads as a
  list of titles. `j` / `k` focus the title link. Tab and Shift+Tab bring the
  whole entry, topic row or discovery bar into view under the sticky header,
  not only the focused control (`useRevealOnTab`).
- **Changing theme on the home page** keeps the reader's place although the
  heroes differ in height (`ThemeSwitchPlace`): at the hero they stay at the
  hero; in the Space Logbook they land on the list that follows it; further
  down, the block in the middle of the window stays where it was.
- **Code blocks**: a block that overflows sideways becomes a focusable, named
  group (`enhanceCodeBlocks`), so its scroll is reachable from the keyboard.
  A block that fits adds no tab stop. It is a group and not a region, so an
  article with several of them does not gain as many landmarks. The `code` is
  the element that scrolls, inside a `pre` that clips: the focus ring is drawn
  on the `pre`. An overflowing edge is masked (`data-more`), and long listings
  take the wide column (`article-wide`).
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
  automatically, so a wide table never widens the page on a phone. Tables of
  three columns or more take the wide column, the edge that overflows is masked
  (`data-more`, `enhanceTables.ts`), and up to 600px the first column stays put
  while the rest scrolls; once columns have passed under it, that column draws
  the fade of the start edge itself, above the row rules, which run on unbroken.
- **Article figures** (diagrams, motion scenes) are loaded on demand from
  `mdxComponents.tsx`; the home, topic and about pages do not download them.

## Typography

`src/styles/fonts.css` self-hosts the two families of the art direction from
the `@fontsource` packages, Latin and Latin Extended subsets:

- Source Serif 4 Variable (`@fontsource-variable/source-serif-4`), roman and
  italic with the optical-size axis, for all text: titles, reading, interface
  and labels (`--font-display`, `--font-main`);
- IBM Plex Mono (`@fontsource/ibm-plex-mono`) 400, 400 italic and 500, for code
  and measurements (`--font-mono`).

`font-synthesis: none` keeps the browser from faking bold or italic, and
`index.html` preloads the Latin roman of Source Serif 4. Nothing is requested
from a third party, and the service worker precaches the files. The stacks in
`tokens.css` list the system fallbacks shown while a font loads. Typographic
quotes and French no-break spaces in interface strings and post titles come
from `src/features/posts/typesetText.ts`.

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
  - the ruled line, the Trail climb and the Space flight in the rail, section rings, readouts, reduced motion, the line under the header where the rail folds and on phones
- `tests/unit/reading-progress-state.test.ts`
  - article mapping, linear Space travel, independent boost envelope, completion threshold, section marks on the course
- `tests/unit/reading-course-geometry.test.ts`, `tests/unit/reading-sections.test.tsx`
  - the three course drawings, the marker and the runner's stride; the sections of an article and its contents entries
- `tests/unit/multiplane-camera.test.ts`, `tests/unit/rocket-camera.test.ts`, `tests/unit/cinematic-scroll.test.ts`
  - Trail and Space framing, posters, lit legs, runner and ship placement; the shared scroll progress
- `tests/unit/parallax-hero-mountain.test.tsx`, `tests/unit/preload-hero-scene.test.ts`, `tests/unit/masthead-map.test.tsx`
  - the hero per theme, early download of the plates and the masthead map, the map's course
- `tests/unit/post-index.test.ts`, `tests/unit/search-draft.test.tsx`
  - publication numbers, month and year groups, index dates; the search field's draft
- `tests/unit/site-frame.test.tsx`, `tests/unit/theme-switch-place.test.tsx`, `tests/unit/language-switch-place.test.tsx`, `tests/unit/reveal-on-tab.test.tsx`
  - header, footer and small pages; the reader's place across theme and language changes; Tab revealing whole blocks
- `tests/unit/typeset-text.test.ts`, `tests/unit/article-tables.test.ts`, `tests/unit/scene-player-focus.test.tsx`
  - typographic quotes and spaces; table edges, held first column included; players never taking focus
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
