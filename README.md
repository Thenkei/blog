# Morgan's Blog

A React + TypeScript blog focused on engineering content. It has four complete designs and ships a different one every week (see [Design Variants](#design-variants)).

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
It serves the design of the current week; `BLOG_VARIANT=atlas npm run dev`
serves another one.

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
  lives in `src/core/posts/publication.ts`, shared by the app and
  the generator. Like Rocket visibility, scheduling hides an article from
  discovery; it does not keep its content out of the shipped bundle.
- A link to an article that is not published yet is safe to write: until that
  day it renders as plain text followed by "(coming soon)", and becomes a link
  on its own.
- The French file is a full translation: same sections, same code samples,
  same embedded figures. `tests/unit/translation-parity.test.ts` fails on an
  abridged one, and on a `readTimeMinutes` no reader could meet.
- Give every article at least one tag that belongs to a topic in
  `src/core/posts/topics.ts`. The categories of the list filter
  are the sum of their topics, so they need no separate upkeep.
- Add an English and French three-beat sequence in
  `src/core/posts/stories.ts`. The coverage test requires a sequence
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

- `src/core/seo/pageHead.ts` builds those tags for both the script and
  `PageMeta`, so the static file and the running app agree.
- Tags written into the HTML carry `data-page-head`. Each variant's `src/main.tsx` removes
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
npm run test            # shared tests, then each variant's
npm run build:variants  # builds all four designs, output discarded
npm run build           # the week's design, into dist/
```

`npm run check` runs all five, as the deploy workflow does.

The article motion uses Remotion's client-side Player. It loads only when the
figure enters the viewport, plays once, and offers replay and scrubbing. Narrow
screens use a vertical composition. Readers who request reduced motion see the
same three beats as a static figure. A failed Player load also falls back to
that figure, so the article text remains available.

## Design Variants

The blog has four designs, drawn in pull requests #68 to #71. Each is a whole
app; the site ships one of them per week.

| Variant | Direction | Docs |
|---|---|---|
| `instrument` | Hairline grid and plotted scenes | [README](variants/instrument/README.md), [art direction](variants/instrument/ART_DIRECTION.md) |
| `carnet` | A field notebook on four papers | [README](variants/carnet/README.md), [art direction](variants/carnet/ART_DIRECTION.md) |
| `atlas` | An engraved field atlas in one serif | [README](variants/atlas/README.md), [art direction](variants/atlas/ART_DIRECTION.md) |
| `alpenglow` | Tonal fields and one warm light | [README](variants/alpenglow/README.md), [art direction](variants/alpenglow/ART_DIRECTION.md) |

### Which design is live

`variants/index.ts` gives the variant for a date: whole UTC weeks (Monday
00:00 to Sunday 23:59) counted from Monday 21 December 2026, in the order of
the table. The build picks the variant of the day it runs, so the daily
deploy at 00:05 UTC switches the site on Monday. If GitHub starts that run
late or skips it, the previous design stays up until the next deploy.

- `BLOG_VARIANT=<name>` pins a variant for `npm run dev` and `npm run build`.
  A manual run of the deploy workflow offers the same choice. An unknown name
  fails the build.
- Every page records its variant in `<meta name="blog-variant">`: view the
  source of the live site to see which one is up.
- To roll back a broken week, run the deploy workflow by hand with another
  variant; the next daily run goes back to the schedule. A failed build
  leaves the previous deployment live.

### Layout

```
content/posts/        articles, shared
src/assets/           images and films, shared
src/core/             what every variant shares: post schema, manifest,
                      publication rules, topics, motion stories, page head
variants/index.ts     the variant list and the weekly schedule
variants/vite-plugin.ts
                      fills the {{ variant.* }} placeholders of index.html
                      and scene-lab.html, serves the variant's favicon
variants/<name>/
  src/                the variant's app: entry, routes, components, styles,
                      interface strings, bespoke article scenes
  tests/              its tests, run against its own app
  scripts/            generators of its hero scenes
  favicon.svg
  README.md, ART_DIRECTION.md
```

Code that is the same in every variant and depends on no variant code lives
in `src/core` and is imported as `@core/...`. Everything else is copied per
variant, so it changes per variant:

- Interface strings (`variants/<name>/src/i18n/locales/*.json`): a new key is
  added four times. The static page heads read the strings of the variant
  being built.
- Cover alt text (`variants/<name>/src/shared/components/PostEditorialArt.tsx`)
  is written in each variant.
- Bespoke article scenes (`variants/<name>/src/features/posts/motion/bespoke/scenes/`)
  are styled per variant: a new scene is written for each.
- A bug fix in a component that exists in several variants is made in each.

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
localized alt-text entry for the slug in each variant's
`src/shared/components/PostEditorialArt.tsx`; do not wire the generated image
directly into individual MDX files.

Use `PostVisual`/`ArticleDiagram` for precise technical SVGs that belong inside
the reasoning of an article. Keep the technical figure and the editorial cover
conceptually related, but do not force the cover to reproduce the diagram.
