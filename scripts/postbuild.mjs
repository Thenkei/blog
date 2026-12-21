// Runs after `vite build`. GitHub Pages only answers 200 for a file that
// exists, and the app is a single page: without this step every address but
// "/blog/" is served by 404.html, with a 404 status and the home page's head.
//
// For each published route this writes a copy of index.html carrying that
// route's own title, canonical and Open Graph tags. The copies are named
// "<route>.html", which Pages serves at "<route>" without a redirect; a route
// that is also a directory ("/en", "/en/topics") gets "<route>/index.html" as
// well, for the trailing-slash form.
import fs from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";
import {
  buildPageHead,
  renderPageHeadHtml,
  toAbsoluteUrl,
} from "../src/core/seo/pageHead.ts";
import { readBuiltVariant } from "../variants/index.ts";
import {
  listStaticRoutes,
  loadEntries,
  loadTranslations,
  publicationDay,
  publishedEntries,
  siteUrl,
} from "./lib/site.mjs";

const HEAD_BLOCK_PATTERN = /[ \t]*<!-- page-head:start -->[\s\S]*?<!-- page-head:end -->/;

/** index.html with the head block and the document language of one route. */
export function renderRouteHtml(template, head, locale) {
  if (!HEAD_BLOCK_PATTERN.test(template)) {
    throw new Error("index.html has no page-head block to replace");
  }

  return template
    .replace(HEAD_BLOCK_PATTERN, () => renderPageHeadHtml(head))
    .replace(/<html lang="[^"]*">/, `<html lang="${locale}">`);
}

/**
 * Link-preview pictures: the 1600px JPEG of each article's cover, as the
 * bundler emitted it ("assets/posts/<slug>-source-1600-<hash>.jpg").
 */
async function findCoverImages(distDir, basePath) {
  const dir = path.join(distDir, "assets", "posts");
  const covers = new Map();
  let files = [];
  try {
    files = await fs.readdir(dir);
  } catch {
    return covers;
  }

  for (const file of files) {
    const match = /^(.+)-source-1600-[\w-]+\.jpg$/.exec(file);
    if (match) {
      covers.set(match[1], `${basePath}assets/posts/${file}`);
    }
  }
  return covers;
}

async function writeFile(file, content) {
  await fs.mkdir(path.dirname(file), { recursive: true });
  await fs.writeFile(file, content, "utf8");
}

async function main() {
  const distDir = path.join(process.cwd(), "dist");
  const template = await fs.readFile(path.join(distDir, "index.html"), "utf8");
  const basePath = `${new URL(`${siteUrl}/`).pathname}`;
  // The variant the bundle was built with, not the week's: a build that
  // straddles Monday midnight still gets heads that match its app.
  const translations = await loadTranslations(readBuiltVariant(template));
  const entries = publishedEntries(await loadEntries(), publicationDay());
  const routes = listStaticRoutes(entries, translations);
  const covers = await findCoverImages(distDir, basePath);
  const directories = new Set(routes.map((route) => path.posix.dirname(route.path)));

  for (const route of routes) {
    const cover = route.slug ? covers.get(route.slug) : undefined;
    const head = buildPageHead({
      title: route.title,
      description: route.description,
      path: route.path,
      siteName: route.siteName,
      siteUrl,
      type: route.type,
      image: cover ? toAbsoluteUrl(cover, siteUrl) : undefined,
    });
    const html = renderRouteHtml(template, head, route.locale);

    await writeFile(path.join(distDir, `${route.path}.html`), html);
    if (directories.has(route.path)) {
      await writeFile(path.join(distDir, route.path, "index.html"), html);
    }
  }

  // Everything else (unknown addresses, Rocket transmissions, a post that went
  // live since the last build) still boots the app from the 404 fallback.
  const fallbackHead = buildPageHead({
    title: translations.en.ui.notFoundTitle,
    description: translations.en.ui.notFoundText,
    path: "",
    siteName: translations.en.header.title,
    siteUrl,
    type: "website",
    indexable: false,
  });
  // No canonical: the fallback answers for many addresses, none of them this one.
  fallbackHead.tags = fallbackHead.tags.filter(
    ({ attrs }) => attrs.rel !== "canonical" && attrs.property !== "og:url",
  );
  await writeFile(path.join(distDir, "404.html"), renderRouteHtml(template, fallbackHead, "en"));

  console.log(`Generated ${routes.length} static route pages and dist/404.html`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((error) => {
    console.error(error);
    process.exit(1);
  });
}
