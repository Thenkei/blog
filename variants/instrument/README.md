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
figure enters the viewport and plays once. `SceneControls` offers play, pause or
replay, the time in mono and full screen; there is no scrubbing. The
composition follows the width of the figure, not of the screen
(`src/features/posts/motion/bespoke/sceneLayout.ts`): the compact canvas below
900px, the wide one from 900px. Readers who request reduced motion see the
beats as a static figure. A failed Player load also falls back to that figure,
so the article text remains available.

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
All visual tokens live in `src/styles/tokens.css`:
- thirteen colours per theme: `--bg-color` (aliased as `--bg`), `--ink`,
  `--body`, `--muted`, `--rule`, `--rule-strong`, `--tone`, `--plate-tone`,
  `--signal`, `--on-signal` and the three plot inks `--plot-1/2/3` (the ink at
  about 20, 40 and 72% opacity). `--signal` is the one accent of a theme and
  marks only what is active (the current theme, the selected tab, the trace,
  the reader's position)
- diagram tokens: `--visual-*` (line, ink, muted, grid, surfaces, mapped onto
  the colours above) and three status hues per theme, `--visual-hot`,
  `--visual-danger` and `--visual-ok`
- type: the two families (`--font-main`, `--font-mono`; `--font-display` is
  the same as `--font-main`) and the scale as `font` shorthands (`--type-*`,
  with `--tracking-*`), each with its phone value at 760px and below
- spacing `--sp-1` to `--sp-10` (4 to 128px), the 12-column grid (`--margin`,
  `--gutter`, `--measure` 604px, `--measure-wide` 636px), page rhythm, header,
  band and anchor offsets
- lines (`--line`, `--line-strong`, `--line-signal`), `--radius` (0), control
  sizes, focus ring (`--focus-outline`, 2px in the signal colour)
- motion tokens (durations/easing)

Values, measured contrast ratios and where each token is used are in
[`ART_DIRECTION.md`](./ART_DIRECTION.md). There are no box shadows, gradients or
blurs, and no legacy aliases.

### Stylesheets
`src/main.tsx` imports one stylesheet per surface, in cascade order. Each file
holds the rules of its surface for every theme, its narrow-screen rules and its
keyframes, so a change to one surface touches one file.

| File | Surface |
| --- | --- |
| `fonts.css`, `tokens.css` | font faces; colour, type, spacing and motion tokens of the four themes |
| `base.css` | reset, document, focus, primitives shared by every surface |
| `shell.css` | skip link, header, theme and language controls, footer, status pages (404, load error) |
| `home.css` | light and dark masthead, hero text shared by the plates, lead story, discovery bar, post index rows, Logbook |
| `topics.css`, `about.css` | topics index and topic page; about page |
| `article.css` | article header, prose, code (including its four syntax roles), tables, table of contents, copy buttons, end-of-article navigation |
| `figures.css` | figure frames, system diagrams, editorial artwork, media, video, games, inline motion figures |
| `article-scenes.css` | bespoke animated scenes of the articles |
| `reading.css`, `reading-trail.css`, `reading-space.css` | reading progress: shared rules and the ruler on the header rule, the Trail band, the Space band |
| `scene-trail.css`, `scene-space.css` | home hero of the Trail and Space themes (Plate 01, Plate 02) |

No highlight.js theme is imported: the syntax colours are set in `article.css`
from the theme tokens, and the `code` element is what scrolls sideways.

### Motion Architecture
Keyframes live in the stylesheet of the surface they animate; durations and
easings come from the tokens (`--motion-fast` 0.12s, `--motion-base` 0.2s,
`--motion-slow` 0.4s).

Key points:
- shared timing via tokens
- reduced motion support via `prefers-reduced-motion`: `base.css` turns every
  animation off and makes transitions instant; the home plates show their
  poster, article figures their still, and the Space reading band leaves out
  its lift-off rings
- no duplicated motion primitives across stylesheets
- what moves is information: a page change is an opacity fade (`viewEnter`),
  the two home plates follow the scroll, article figures play once when they
  enter the viewport. There are no entrance animations on scroll and no
  parallax outside the plates

### Hero + Background System
Hero layering is implemented in `src/shared/components/ParallaxHero.tsx`, with
`src/styles/home.css` (light and dark masthead, hero text), `scene-trail.css`
and `scene-space.css`.

Design intent:
- `light` / `dark`: no illustration. A typographic masthead: the blog's name
  (`home.nameplate`) set as large as its nine columns allow, three figures
  (posts, topics, languages) in columns 10–12, an ink rule, the tagline and
  the one-sentence bio
- `mountain` (Trail): Plate 01, a plotted contour drawing of the climb to a pass
  above its elevation profile
- `rocket` (Space): Plate 02, a Saturn flyby above its velocity profile, then
  the Logbook

The two plates share one model: a `1440 × 726` scene-px drawing anchored
bottom-right, over a strip of `110px` (`96px` on phones), on a sticky stage
under the opaque header (`100svh` minus the header) inside a bounded scroll
shell. The only colour on a plate is the theme's `--signal`. Every number on a
plate comes from the geometry that is drawn. Each scene is its own chunk,
fetched early for a visitor who lands on the home page in that theme
(`src/app/preloadHeroScene.ts`). One normalized scroll driver,
`src/shared/components/parallax/useCinematicScroll.ts`, serves both.

Both generators are authoring tools: neither runs in the build or in the
browser, and their output is committed. Re-run them only to change a drawing.

### Mountain Multiplane Camera
Plate 01 (`src/shared/components/parallax/MountainScene.tsx`, framing and
labels in `trailPlate.ts`) is a hidden-line contour drawing in perspective: 50 m
contours, 250 m index contours, two summits and a side spot height (3183, 3054,
2325 m), and one dotted route in the signal colour from a trailhead at 1180 m
through two checkpoints (CP1 5.8 km, CP2 7.4 km) to a flag on the Col de l’Aube
(2483 m, 12.4 km). Wide plates add a bearing frame and the "First light 06:42 ·
az 073" note. The strip under it reads "Plate 01 · Elevation profile" with the
route totals, the contour interval, the live position and the profile.

Core architecture:
- the shell is the stage plus a journey of `clamp(560px, 110svh, 1100px)`
  (`.mountain-camera-shell`)
- three planes in one coordinate system: sky (dawn discs in `--plate-tone`,
  sun, its leaders), far (two ridges), near (contours, skyline, route). The
  drawing runs from x = -950 to 1700, so wide windows never show its edge
- geometry: `scripts/mountain-plate/export_plate.py` (Python; numpy and
  contourpy pinned in `requirements.txt`) writes `plate.json`, and
  `node scripts/generate-mountain-scene.mjs` turns it into
  `mountainRoute.ts` (route, checkpoints, profile; also read by the reading
  band) and `mountainSceneGeometry.ts` (the drawing)

Scene choreography (`useMultiplaneCamera.ts`):
- the runner, an HTML ring-and-dot marker, travels the route as
  `0.7p + 0.3·smoothstep(p)`; the segments behind it light up and the strip
  shows its position
- `dawn = smoothstep(0, 0.85, p)` raises the sun outline over the ridge (16
  scene px)
- the planes drift by at most 2, 6 and 12px (1, 3 and 6px in the compact
  layout), rounded to whole device pixels

Framing and fallbacks (`computePlateFraming`):
- a stage at least 1.15 times wider than tall shows the whole plate, shrunk in
  3% steps until its top lines clear the hero copy by 8px (floor: 0.6 of the
  fit); a taller stage looks at the climb under the copy (scale at most 1.25).
  Labels that find no place are dropped, never overlapped
- `prefers-reduced-motion: reduce` and windows 520px tall or less: no pinned
  scroll, a still with the runner about 9.6 km up the route

### Rocket Multiplane Camera
Plate 02 (`src/shared/components/parallax/SpaceScene.tsx`; the plate logic in
`spacePlate.ts`, loaded as its own chunk) is an orbital-mechanics drawing: a
hyperbolic flyby of Saturn (e 1.70, closest approach 2.6 R = 156 700 km at
25.57 km/s, turn 72.1°), seen 19° above the ring plane and tilted 7°. Rings at
their real proportions with the Cassini division, the lit globe in
`--plate-tone`, dotted orbits of Mimas, Enceladus and Tethys, the asymptote,
hour ticks, the TCM-3 burn mark, Canopus as the star-tracker reference and a
"To Sun · Earth" arrow. The strip reads "Plate 02 · Velocity profile" with the
live mission time and speed, squares for the three transmissions and the closest
approach mark. The "Signal detected // 3 personal transmissions" link
(`a.hero-signal`) leads to the Logbook.

Core architecture:
- the same sticky stage and normalized scroll as Trail, with a journey of
  `clamp(600px, 120svh, 1200px)` (`.rocket-camera-shell`)
- geometry: `node scripts/generate-space-scene.mjs`, a port of the designer's
  generator (positions by Kepler's equation, speeds by vis-viva, stars from a
  seeded random generator; no star catalogue), writes `spaceFlyby.ts` (course,
  speeds, marks; also read by the reading band) and `spaceSceneGeometry.ts`
  (the drawing)

Scene choreography (`useRocketCamera.ts`):
- the ship (`src/shared/components/rocket/ShipMarker.tsx`) flies the course
  from T−6.9 h to T+2.0 h; the course lights up behind it
- only the stars drift, by at most 10 and 4px (5 and 2px in the compact layout)

Fallbacks:
- the same aspect rule as Trail: a taller stage frames Saturn and the flyby
  under the copy (no frame ruler there, no moons on phones)
- `prefers-reduced-motion: reduce` and windows 520px tall or less: a still at
  T+1.7 h, past the third transmission

### Editorial Cover Artwork

The blog uses two complementary visual languages:

- `PostEditorialArt` provides article-specific raster artwork for the lead story
  and the rows of the post list, article headers, and the Rocket Logbook. The current set uses polished,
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

These figures do not appear in post-list rows or headers. They use the same visual
tokens as the technical diagrams, include accessible `title`, `desc`, and
captions, and stop time-based animation under `prefers-reduced-motion`. The
meme-style figures are original compositions, not copied internet memes or
franchise imagery. Use `<ArticleMedia mediaId="..." />` only when motion adds
information or gives a dense section a deliberate pause.

Every article figure sits in the same frame (`src/styles/figures.css`): no
margin, border, radius or shadow; a head drawn under an ink rule, "Fig. N ·
name", numbered across the article; the caption in `--muted` under a hairline,
led by "Fig. N" in mono. Bespoke scenes draw with the same line language as the
home plates: flat boxes in the page colour with a 1px edge, square corners,
hairlines in `--scene-hairline`, code on `--tone` with the four syntax roles of
the article's code blocks. The status hues (`--visual-ok`, `--visual-hot`,
`--visual-danger`) are kept for marks (a tag, a dot, a short mono readout, a
meter past its limit); structure is redrawn in the signal colour or in ink
(`structure()` in `src/features/posts/motion/bespoke/primitives.tsx`).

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
next to each MP4, offered as a captions track the reader turns on. The films
were rendered for the previous design and keep its type and colours; they sit
in the figure frame at 16:9 on `--tone`, with the browser's own controls. They build into `assets/videos/`, which the service
worker neither precaches nor serves from cache: the `assets/posts/` cache does
not answer the range requests a video makes.

`src/shared/components/PostEditorialArt.tsx` owns the slug-to-artwork mapping,
localized alt text, responsive `<picture>` sources, and card, logbook and header behavior.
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

Every cover is placed as it is: no radius, no shadow, no overlay, on the flat
`--tone` while it loads. Crops by placement: a 16:9 thumbnail at most 168px
wide in a post-list row, 16:9 for the lead story and the Logbook, between 2:1
and 3:2 beside the article title (2:1 under it at 1100px and below, 3:2 on
phones). `ARTWORK_SIZES` states the rendered width of each placement so the
browser picks the right source. List covers (`card`, `logbook`) load lazily;
article headers load eagerly with a high fetch priority. Every cover needs English and French alt text, and the same slug
must resolve in both locales. A draft article may have artwork prepared while
remaining absent from public discovery until its frontmatter is published.

### Reading Progress Variants
Implemented in `src/features/reading/ReadingProgressBar.tsx`, with `src/styles/reading.css`,
`reading-trail.css` and `reading-space.css`.

One instrument, three dials. `useReadingEngine` computes one progress value and
the positions of the article's H2 in a single `requestAnimationFrame`
(`readingStore.ts`); the reading line sits 32px under the header and band. The
table of contents marks the same current section. Each dial is a
`role="progressbar"` named "Reading N%".

Variants:
- `light` / `dark`: the ruler (`ReadingRuler.tsx`), portaled into the header and
  drawn on its bottom rule: a 2px signal line that grows with reading, an 8px
  tick per section (the current one 12px, in ink) and the section numbers in
  11px mono. On phones the ticks are 5 and 8px and the numbers are left out
- `mountain`: a 64px band pinned under the header (`ReadingBand.tsx`,
  `MountainReadingProgress.tsx`). Columns 1–3 carry the label and a live
  readout ("6.6 km · 1798 m"); columns 4–12 carry the route's real elevation
  profile (`mountainRoute.ts`), a tick and a number per section, the end label
  "Col de l’Aube · 2483 m", and the runner riding the profile
- `rocket`: the same band as an ascent to a 200 km orbit in 520 s
  (`RocketReadingProgress.tsx`). Mission time, and with it the ship
  (`ShipMarker`), moves linearly with reading; the altitude follows the drawn
  ascent curve. The readout is "T+mm:ss · km" and the end label "Orbit · 200 km".
  Leaving the pad by scrolling sends one pair of rings out (0.9s); they are not
  rendered under reduced motion
- every theme at `max-width: 900px` or `max-height: 520px`
  (`COMPACT_READING_QUERY`): the ruler

The band sets `--band-h` to 64px (`html:has(.reading-band)`), which moves the
anchor offset and the pinned table of contents down with it. The header is
sticky, so the ruler and the band hang from its bottom edge. `GlobalHeader`
publishes its measured height as `--global-header-height`; anything pinned below
the header should use that token rather than a fixed offset.

## UI Components Updated for Themes
- `src/shared/components/ThemeSwitcher.tsx`
  - the four themes inline, as one group of native radio inputs labelled
    Light, Dark, Trail and Space (theme ids stay `light`, `dark`, `mountain`,
    `rocket`); one tab stop, arrow keys move between themes. Each position is a
    6px ring and its name; the current one is in ink, weight 600, its ring
    filled with the signal colour
- `src/shared/components/GlobalHeader.tsx`, `BrandMark.tsx`,
  `LanguageSwitcher.tsx`, `SiteFooter.tsx`
  - the sticky header on one hairline (two rows on phones), the brand mark, EN /
    FR as text, the ruled footer
- `src/shared/components/PostVisual.tsx`
  - localized technical SVG system for card, header, and inline article diagrams
- `src/shared/components/PostEditorialArt.tsx`
  - localized responsive editorial covers for list rows, the lead story, the
    Logbook and article headers
- `src/shared/components/ArticleMedia.tsx`
  - localized motion figures for article-only mechanisms and deliberate meme-style pauses
- `src/features/posts/motion/SceneControls.tsx`
  - play, pause or replay, the time in mono and full screen under a figure
- `src/shared/components/PostHeader.tsx`
  - kicker, title, cover, and the title block (Published, Reading time, Topic, Tags)
- `src/shared/components/ParallaxHero.tsx`
  - the Light/Dark masthead, or the Trail and Space plates
- `src/features/posts/PostListPage.tsx`, `PostLeadStory.tsx`,
  `PostIndexEntry.tsx`, `RocketLogbook.tsx`
  - the lead story, the discovery bar, the post index as ruled rows, the Logbook
- `src/features/posts/PostPage.tsx`, `src/features/reading/TableOfContents.tsx`
- `src/features/not-found/StatusPage.tsx`
  - the 404 and load-error pages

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
- **Keyboard**: `j` / `k` move focus through the post entries and Enter opens the
  focused one; they also work while a theme option has the focus, since a
  radio does nothing with a letter. Arrow keys are not intercepted. A skip link is the first tab
  stop. From 1100px down the table of contents is a button-driven disclosure
  before the text: Escape closes it and returns the focus to its button, and a
  link closes it before the jump. Above 1100px it is a pinned list beside the
  text.
- **Post entries**: the lead story, each row of the post index and each Logbook
  entry is a block whose title is its only link (`.post-card-title-link`); the
  stylesheet stretches that link over the whole entry. The link is named by the
  title alone, so the list of headings reads as a list of titles. `j` / `k`
  focus the title link, and the focus ring is drawn round the whole entry.
- **Categories** on phones scroll sideways; the selected category is brought
  into view (smoothly, unless the reader asks for reduced motion).
- **Language switch**: the other locale starts loading on hover, touch or
  focus, and the link shows a pending state until it is ready. In an article
  the reader stays on the same passage in the other language
  (`src/features/reading/ReadingPlaceKeeper.tsx`).
- **Code blocks**: a block that overflows sideways becomes a focusable, named
  group (`enhanceCodeBlocks`), so its scroll is reachable from the keyboard.
  A block that fits adds no tab stop. It is a group and not a region, so an
  article with several of them does not gain as many landmarks. The syntax
  stylesheet makes the `code` the element that scrolls, and the focus ring is
  drawn on the `code` (inset on phones, where the block reaches the screen
  edges).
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
  automatically, so a wide table never widens the page on a phone. While it
  overflows, a note says it scrolls and how many columns it has. Animated
  figures too narrow for their compact canvas scroll the same way.
- **Article figures** (diagrams, motion scenes) are loaded on demand from
  `mdxComponents.tsx`; the home, topic and about pages do not download them.

## Typography

`src/styles/fonts.css` self-hosts the two families of the art direction from
`@fontsource-variable/inter` and `@fontsource-variable/geist-mono`, Latin
subsets only: Inter Variable with its optical-size axis (roman and italic) for
all text, and Geist Mono Variable for everything measured (dates, read times,
tags, counts, section numbers, plate annotations, code), plus its box-drawing
range for code. Weights run from 400 to 600, and `font-synthesis-weight: none`
keeps the browser from faking others. `index.html` preloads Inter roman and
Geist Mono. Nothing is requested from a third party, and the service worker
precaches the files. The stacks in `tokens.css` list the system fallbacks shown
while a font loads.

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
  - the ruler, the Trail and Space bands, theme isolation, semantic progress, lift-off and orbit
- `tests/unit/reading-progress-state.test.ts`
  - article mapping, linear Space travel, the ascent curve, mission time, the Trail route
- `tests/unit/reading-place.test.tsx`
  - the reader kept on the same passage across a language switch
- `tests/unit/parallax-hero-mountain.test.tsx`, `tests/unit/trail-plate.test.ts`,
  `tests/unit/multiplane-camera.test.ts`
  - the Light/Dark masthead; Plate 01: three planes, framing, labels, poster,
    whole-pixel drift, the runner's travel and first light
- `tests/unit/space-scene.test.tsx`, `tests/unit/space-plate.test.ts`,
  `tests/unit/rocket-camera.test.ts`
  - Plate 02: framing, French copy, poster, the flyby's speeds and course, star drift
- `tests/unit/preload-hero-scene.test.ts`, `tests/unit/preload-space-scene.test.ts`,
  `tests/unit/cinematic-scroll.test.ts`
  - early fetch of each plate's chunk, the shared scroll driver
- `tests/unit/post-index.test.ts`, `tests/unit/post-category-row.test.tsx`
  - derived topics, category counts, masthead figures and dates; the category
    row on phones
- `tests/unit/scene-layout.test.tsx`, `tests/unit/scene-inks.test.tsx`,
  `tests/unit/scrolls-sideways.test.tsx`
  - composition by figure width, the scenes' structure and status inks, the
    "scrolls" notes and focusable groups of figures and tables
- `tests/unit/language-switch.test.tsx`, `tests/unit/article-french-punctuation.test.tsx`
  - preloading and the pending state of the language link; French punctuation in figures
- `tests/unit/post-editorial-art.test.tsx`
  - complete slug registration, localized alt text, responsive sources and the
    stated width of each placement (lead story, Logbook), loading behavior, and
    unknown-slug fallback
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
