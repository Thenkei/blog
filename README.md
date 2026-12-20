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
figure enters the viewport, plays once, and offers play, pause, replay and
step-by-step controls (`SceneControls.tsx`). Narrow screens use a vertical
composition. Readers who request reduced motion see the
same three beats as a static figure. A failed Player load also falls back to
that figure, so the article text remains available.

## Design System (2026 Redesign)

The full art-direction reference is documented in [`ART_DIRECTION.md`](./ART_DIRECTION.md).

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
All visual tokens live in `src/styles/tokens.css`, in this order:
- what every theme shares: font families, the type scale (`--type-*`
  shorthands with their `--track-*`, stepping down at 1180px and 760px), the
  spacing scale `--s1`…`--s10` (4 to 128px), the grid (`--page`, `--gutter`,
  `--col-margin`, `--col-gap`, `--col-text`, `--col-aside`, `--header-h`,
  `--control-h`), the lines (`--line`, `--line-strong`, `--line-ink`,
  `--line-plate`), radius, focus and motion tokens
- the four palettes, in one vocabulary: `--bg-color` (= `--paper`),
  `--paper-2`, `--ink`, `--ink-2`, `--ink-3`, `--rule`, `--rule-strong`,
  `--spot`, `--on-spot`, `--second`, `--plate-edge`, `--plate-mat`; Trail adds
  the map inks (`--map-*`)
- the inks of the diagrams (`--visual-*`)
- the few tokens a surface adds, each under a comment naming that surface

The token names of the previous design (`--text-primary`, `--accent-*`,
`--surface-*`, `--card-*`, `--shadow-*`, `--content-width`, ...) are gone.
`index.html` and `THEME_COLORS` in `ThemeProvider.tsx` repeat each theme's
`--bg-color`.

### Stylesheets
`src/main.tsx` imports one stylesheet per surface, in cascade order. Each file
holds the rules of its surface for every theme, its narrow-screen rules and its
keyframes, so a change to one surface touches one file.

| File | Surface |
| --- | --- |
| `fonts.css`, `tokens.css` | font faces; colour, type, spacing and motion tokens of the four themes |
| `base.css` | reset, document, focus, primitives shared by every surface |
| `shell.css` | skip link, header, theme and language controls, footer (colophon), not-found and load-error pages |
| `home.css` | light and dark masthead, hero text shared by the scenes, lead story, discovery controls, the dated index, Logbook |
| `topics.css`, `about.css` | topics index and topic page; about page |
| `article.css` | article grid, header, prose, code and its syntax colours, tables, route card and contents, copy buttons, end of article |
| `figures.css` | figure frame and numbered caption, system diagrams, editorial artwork, media, video, games, inline motion figures and their controls |
| `article-scenes.css` | bespoke animated scenes of the articles |
| `reading.css`, `reading-trail.css`, `reading-space.css` | reading progress: the line under the header, the head of the route card and what the devices share; the Trail profile; the Space course |
| `scene-trail.css`, `scene-space.css` | home scene of the Trail and Space themes (Plate I, Chart II) |

No highlight.js theme is imported: `article.css` colours the syntax with the
theme's tokens and makes the `code` of a block the element that scrolls
sideways.

### Motion Architecture
Nothing moves except the two home scenes and the reading devices; everything
else only changes colour, over `--motion-fast` (0.15s). Durations and easing
come from the tokens (`--motion-fast`, `--motion-base`, `--motion-slow`,
`--motion-ease-standard`).

Key points:
- the scenes and the devices are driven by scroll through one passive listener
  and one `requestAnimationFrame`, and write transforms and opacities only
- no SVG filter, `backdrop-filter`, CSS `blur()` or blend mode on a large or
  animated layer
- a theme change suspends transitions for one frame (`data-theme-switching`)
- `prefers-reduced-motion: reduce` turns animations off and transitions to
  0.01ms in `base.css`; each scene and device then shows a still

### Hero + Background System
The hero of the four themes is `src/shared/components/ParallaxHero.tsx`, with
`src/styles/home.css` (light and dark masthead, hero text), `scene-trail.css`
and `scene-space.css`.

- `light` / `dark`: a title page rather than a hero. An ink rule, a margin note
  (kicker and entry count), the title, the italic tagline, a short bio, and a
  pencil sketch of the Trail route mounted as a plate
  (`src/features/posts/MastheadSketch.tsx`, loaded on its own, hidden under
  1100px)
- `mountain` (Trail): Plate I, a topographic map with the route
- `rocket` (Space): Chart II, a star chart with the flyby course, followed by
  the Logbook

The Trail and Space heroes (`parallax/TrailHero.tsx`, `parallax/SpaceHero.tsx`)
are chunks of their own, loaded by `parallax/loadSceneHeroes.ts`: light and
dark readers never download them. Until a chunk arrives,
`parallax/SceneStages.tsx` sets the stage with its title and without its
plate. Both plates sit in a sticky stage inside a shell whose scroll travel is
`clamp(1000px, 160svh, 1700px)` (`clamp(760px, 120svh, 1100px)` on compact
layouts); `parallax/useCinematicScroll.ts` turns that scroll into a progress
from 0 to 1. The title block over a wide plate stays whole until its double
rule reaches the header, then fades out and stops taking the pointer
(`parallax/stageCopy.ts`).

### Mountain Multiplane Camera
The Trail homepage hero is Plate I: a daylight topographic map in a ticked
neatline, with one route climbing from Localhost to Release Pass (7.7 km,
+1233 m). Scrolling walks the runner up the route and lifts the sunrise
shadows.

Core architecture:
- the map (`parallax/MountainScene.tsx`, its own chunk via
  `loadMountainScene.ts`): 20 m contours with index lines, soil, rock with
  hachures, the Legacy Glacier, forest, Data Lake, streams, a hut, grid
  coordinates, place names, and four sunrise shadow bands; the three earliest
  (06:10, 06:50, 07:40) are layers of their own that fade as the clock passes
  them, the 08:40 band stays
- the plate (`parallax/TrailPlate.tsx`): the route with its kilometre ticks, the
  walked line lit piece by piece, the start, checkpoints 1 Cache Hut and
  2 Data Lake as rings, the flag at Release Pass, the runner and its readout
  (`clock · km · altitude`), the caption and a legend with the true elevation
  profile, the checkpoint list, a scale bar and the contour interval
- geometry is generated by `node scripts/generate-mountain-scene.mjs`
  (modules in `scripts/trail-map/`), a port of the design comp's Python
  terrain generator; `--comp DIR` also writes the comp's own SVG, byte for
  byte, which is how the port is checked. The output is committed
  (`mountainSceneGeometry.ts`, `trailRoute.ts`); the app never runs the
  generator. It takes about ten seconds and needs no dependency

Scene choreography (`parallax/trailJourney.ts`, written by
`useMultiplaneCamera.ts` as transforms and opacities only):
- a wide plate rests on the whole sheet, closes in on the runner, follows it to
  the pass and pulls back at the end; the walked line always ends at the
  runner, checkpoints light as it passes them
- the clock runs from 05:40 at the trailhead to 08:12 at the pass
- the readout is hidden at 760px wide or less and 520px tall or less

Framing and fallbacks:
- compact layouts (`TRAIL_COMPACT_LAYOUT_QUERY` in `parallax/trailLayout.ts`:
  width up to 900px, a window squarer than 6:5, or up to 520px tall) show a
  crop of the same sheet; the runner goes from km 5.5 to the pass, the title
  sits above the plate, the profile under it and the checkpoint list after the
  scene
- `prefers-reduced-motion: reduce`: a still poster at km 5.5 (07:29), no scroll
  travel and no cue
- `src/app/preloadHeroScene.ts` fetches the Trail hero and its map for a Trail
  visitor landing on the home page

### Rocket Multiplane Camera
The Space homepage hero is Chart II: the sky around Taurus and Orion at epoch
J2000, with a ringed planet engraved on the ecliptic and the ship's hyperbolic
flyby plotted to periapsis at 1.6 planet radii. Scrolling flies the ship along
the course.

Core architecture:
- the same sticky stage and normalized scroll as Trail
- the chart (`parallax/SpaceChart.tsx`, its own chunk via `loadSpaceScene.ts`):
  the Milky Way, the graticule, the equator, the ecliptic with its ticks,
  constellation figures, stars sized by magnitude, star names (translated where
  French has its own form) and Bayer letters, and the ringed planet drawn in
  front of and behind its globe
- the plate (`parallax/SpacePlate.tsx`): the course with hour ticks, the flown
  line lit piece by piece, the periapsis mark, one numbered fix per Logbook
  post (a fix without a post is not drawn), the ship
  (`src/shared/components/rocket/RocketShipArtwork.tsx`) and its readout
  (flight clock and distance in planet radii), the caption and a "Flight plan"
  legend listing the Logbook titles against the fixes' numbers
- geometry is generated by `node scripts/generate-space-scene.mjs` (modules in
  `scripts/space-chart/`), a port of the design comp's Python sky generator,
  from the committed star extract `scripts/space-chart/data/catalogue.json`.
  The output is committed (`spaceChartGeometry.ts`, `spaceCourse.ts`); the app
  never runs the generator. The star data comes from d3-celestial: see
  [Third-Party Notices](#third-party-notices)

Scene choreography (`parallax/spaceJourney.ts`, written by
`useRocketCamera.ts` as transforms and opacities only):
- a wide plate rests on the whole chart, closes in on the ship, follows it with
  the planet kept in frame and pulls back on arrival
- fixes fill as the ship reaches them; the readout hands over to the periapsis
  mark as the ship arrives
- the title block holds the signal link to the Logbook; once the block has
  gone the link takes no pointer, and a keyboard focus inside it scrolls the
  page back to it

Fallbacks:
- compact layouts (`COMPACT_LAYOUT_QUERY` in `ParallaxHero.tsx`: width up to
  900px or a window narrower than 4:5) fly the ship across a still frame from
  just before the third fix, with no readout; the title sits above the plate
- `prefers-reduced-motion: reduce`: a still with the course flown, the fixes lit
  and the ship at the periapsis mark
- `src/app/preloadSpaceScene.ts` fetches the Space hero and its chart for a
  Space visitor landing on the home page

### Editorial Cover Artwork

The blog uses two complementary visual languages:

- `PostEditorialArt` provides article-specific raster artwork for the index
  thumbnails, the lead story, the Rocket Logbook, the next recommended post and
  article headers, each mounted as a plate (a mat inside a thin frame). The current set uses polished,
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

These figures do not appear in the index or in article headers. They use the same visual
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
Mapped artwork is used by the index, the lead story, the Rocket Logbook, the
end of an article and the article header. The mapping is deliberately separate from frontmatter so that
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

Each placement declares the width it renders at (`ARTWORK_SIZES`: index
thumbnail, `featured`, `logbook`, `next`, header), so the browser picks the
right source. Lists use lazy loading and an empty `alt` (the title next to the
cover is the link); the article header loads eagerly with a high fetch
priority. The lead story and the article header caption their plate with the
cover's alt text. Every cover needs English and French alt text, and the same slug
must resolve in both locales. A draft article may have artwork prepared while
remaining absent from public discovery until its frontmatter is published.

### Reading Progress Variants
Implemented in `src/features/reading/ReadingProgressBar.tsx`, with
`TrailReadingDevice.tsx`, `SpaceReadingDevice.tsx`, `DeviceStops.tsx`,
`src/styles/reading.css`, `reading-trail.css` and `reading-space.css`.

Progress is measured over the article's text only. On wide screens it heads
the route card in the aside: the label "Reading" and the percentage over an
ink rule, the theme's device, then the contents.

Variants:
- `light` / `dark`: the route card's head, and a 2px spot line under the sticky
  header, as long as the page column
- `mountain`: the device is the true elevation profile of Plate I's route, on a
  ground line carrying the article's sections as numbered rings. The runner
  climbs it linearly with reading and passes over each ring as its section
  starts; the walked line follows in the spot colour and the readout gives the
  plate's clock, distance and altitude
- `rocket`: the device is Chart II's course in miniature, from T+00:00 to
  periapsis under the planet, over a base line carrying the sections. The ship
  flies it at an even pace with reading; the readout gives the flight clock and
  the distance in planet radii

At 1180px and below (`FOLDED_ROUTE_QUERY`) the aside folds and every theme
shows the line, which is then the page's `progressbar`; elsewhere the route
card's head carries that role. The devices are not rendered at 900px wide or
less, nor in windows 520px tall or less (`COMPACT_READING_QUERY`), where the
line takes their place, and their modules are fetched only by a Trail or Space
reader on a wide screen (`loadReadingDevice`). Under reduced motion the runner
or the ship rests at the start of the section being read. The line and the
route card are hidden in print.

The header is sticky, so the line hangs from its bottom edge. `GlobalHeader` publishes its measured height as `--global-header-height`; anything pinned below the header should use that token rather than a fixed offset.

The devices share one `requestAnimationFrame`-coalesced scroll driver and move
by transforms only.

## UI Components Updated for Themes
- `src/shared/components/ThemeSwitcher.tsx`
  - the four themes inline, as one group of native radio inputs labelled
    Light, Dark, Trail and Space (theme ids stay `light`, `dark`, `mountain`,
    `rocket`); one tab stop, arrow keys move between themes. The current
    theme's name is written before four line glyphs, and the selected glyph is
    underlined in the spot colour
- `src/shared/components/GlobalHeader.tsx`, `LanguageSwitcher.tsx`, `SiteFooter.tsx`
  - the ring mark, the navigation, the EN / FR control, the colophon footer
- `src/shared/components/PostVisual.tsx`
  - localized technical SVG system for card, header, and inline article diagrams
- `src/shared/components/PostEditorialArt.tsx`
  - localized responsive editorial covers, mounted as plates
- `src/shared/components/ArticleMedia.tsx`
  - localized motion figures for article-only mechanisms and deliberate meme-style pauses
- `src/features/posts/motion/SceneControls.tsx`
  - play, pause or replay, previous and next step, and full screen under a scene
- `src/shared/components/PostHeader.tsx`
- `src/shared/components/ParallaxHero.tsx`, `src/shared/components/parallax/`
- `src/features/posts/PostListPage.tsx`, `PostIndexList.tsx`, `MastheadSketch.tsx`, `RocketLogbook.tsx`
- `src/features/posts/PostPage.tsx`, `PostEnd.tsx`
- `src/features/reading/TableOfContents.tsx`, `ReadingProgressBar.tsx`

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
- **Page height on return**: after a reload or a back/forward visit,
  `src/app/usePageHeightHold.ts` keeps the page at the height it had when the
  reader left (kept in `sessionStorage`) until its content has grown back, for
  at most 2.5s, so the position is restored at once and a hero scene does not
  paint its first frame at a clamped position.
- **Unknown addresses** render `src/features/not-found/NotFoundPage.tsx`
  (`noindex`). An address without a locale (`/about`, `/posts/<slug>`) is
  redirected to the same page in the reader's language. A Space transmission
  opened outside the Space theme still goes back to the listing. One that is
  already on screen stays there when the reader changes theme (the theme
  control selects on arrow keys, and the page must not unload under them);
  it then links to public posts only.
- **Keyboard**: `j` / `k` move focus through the entries of the home page, from
  top to bottom (the Logbook in Space, the lead story, then the index), and
  Enter opens the focused one; they also work while a theme option has the focus, since a
  radio does nothing with a letter. Arrow keys are not intercepted. A skip link is the first tab
  stop, and where the aside is folded (1180px and below) the contents are a
  button-driven disclosure (Escape and an outside click close it).
- **Post entries**: an entry of the index, the lead story or the Logbook is a
  block whose title is its only link (`.post-card-title-link`); the stylesheet
  stretches that link over the entry.
  The link is named by the title alone, so the list of headings reads as a
  list of titles. `j` / `k` focus the title link.
- **Code blocks**: a block that overflows sideways becomes a focusable, named
  group (`enhanceCodeBlocks`), so its scroll is reachable from the keyboard.
  A block that fits adds no tab stop. It is a group and not a region, so an
  article with several of them does not gain as many landmarks. `article.css`
  makes the `code` under the block's head row the element that scrolls, so it
  is the `code` that takes the focus.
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
- **Tables in articles** are wrapped in a scrolling container automatically, so
  a wide table never widens the page on a phone. While the table is wider than
  it, the container is a focusable, named group; a table that fits adds no tab
  stop. Above 760px, a table whose narrowest layout is wider than the text
  column takes the wide measure of a figure (`article-wide`) instead of
  scrolling.
- **Article figures** (diagrams, motion scenes) are loaded on demand from
  `mdxComponents.tsx`; the home, topic and about pages do not download them.

## Typography

`src/styles/fonts.css` self-hosts the two families of the art direction from
the `@fontsource` packages:
- **Literata** (`@fontsource-variable/literata`), for titles, text, labels and
  the interface: one variable file per style, with the weight axis (200 to
  900) and the optical-size axis (7 to 72), so a large title is drawn finer
  than body text from the same family
- **IBM Plex Mono** (`@fontsource/ibm-plex-mono`), 400, 400 italic and 500, for
  code and every measured number (readouts, counts)

The Latin subset loads by default; `unicode-range` fetches Latin Extended only
for a page that uses one of its characters, and the Greek italic subset only
for the Bayer letters of the Space star chart. `index.html` preloads the Latin
roman. Nothing is requested from a third party, and the service worker
precaches the files. While a font loads, the stacks in `tokens.css` show
`Literata Fallback`, Georgia scaled to Literata's metrics. `base.css` sets
`font-synthesis: none`, so a weight or style not declared is never faked. The
font files carry no old-style figures and no small caps: figures are lining
(tabular where they align) and labels are tracked capitals.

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
- `tests/unit/global-header.test.tsx`
  - order of the header's controls in one row, two rows on phones, three under 360px
- `tests/unit/reading-progress-bar.test.tsx`
  - the route card's head and the line, the Trail and Space devices (a stop per
    section, linear travel, the current section circled), one frame per scroll
    burst, reduced motion, narrow and short windows
- `tests/unit/reading-progress-state.test.ts`
  - text measurement, whole percentages, section reach, the reduced-motion rest
    and the devices' geometry
- `tests/unit/reading-device-loading.test.tsx`
  - device modules fetched only for the theme's own device on a wide screen
- `tests/unit/parallax-hero-mountain.test.tsx`
  - Trail and Space heroes as chunks of their own; Plate I's sticky shell, map
    arrival, decorative drawing, compact layout and first frame
- `tests/unit/multiplane-camera.test.ts`
  - Trail route, clock and readout; wide and compact journeys, the
    reduced-motion poster, still frames, the walked line and the legend
- `tests/unit/space-plate.test.tsx`, `tests/unit/rocket-camera.test.ts`
  - Chart II's shell, chart arrival, words, French locale, compact layout and
    poster; the course, fixes, readout hand-over and the wide and compact flights
- `tests/unit/cinematic-scroll.test.ts`, `tests/unit/preload-hero-scene.test.ts`
  - scroll progress of the scenes; the Trail and Space preloads on the home page
- `tests/unit/post-index.test.ts`
  - month grouping of the index, two-figure days, Logbook numbers, counts
- `tests/unit/page-height-hold.test.tsx`
  - the page keeps its height on reload or back/forward until its content is back
- `tests/unit/scene-player-focus.test.tsx`
  - scene players leave the focus where the reader put it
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

## Third-Party Notices

The star chart of the Space home scene is drawn from the star catalogue of
d3-celestial (BSD 3-Clause). What was taken, what ships and the licence text
are in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
