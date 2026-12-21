import fs from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";
import {
  LOCALES,
  escapeXml,
  listStaticRoutes,
  loadEntries,
  loadTranslations,
  publicationDay,
  publishedEntries,
  scheduledEntries,
  siteUrl,
} from "./lib/site.mjs";
import { resolveVariant } from "../variants/index.ts";

const FEED_FILES = { en: "rss.xml", fr: "rss.fr.xml" };
const FEED_DESCRIPTIONS = {
  en: "Engineering deep dives, architecture notes, and backend lessons.",
  fr: "Analyses techniques, notes d'architecture et retours d'expérience backend.",
};

export function buildSitemap(routes) {
  const urls = routes.map((route) => {
    const lastmod = route.lastmod ? `<lastmod>${route.lastmod}</lastmod>` : "";
    return `<url><loc>${escapeXml(`${siteUrl}${route.path}`)}</loc>${lastmod}</url>`;
  });

  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join("\n")}\n</urlset>\n`;
}

function rfc822(date) {
  return new Date(`${date}T00:00:00.000Z`).toUTCString();
}

export function buildRss(entries, locale, siteName) {
  const localeEntries = entries
    .filter((entry) => entry.locale === locale)
    .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt) || a.slug.localeCompare(b.slug));

  const items = localeEntries
    .map((entry) => {
      const link = `${siteUrl}/${locale}/posts/${entry.slug}`;
      return `<item>\n<title>${escapeXml(entry.title)}</title>\n<link>${escapeXml(link)}</link>\n<guid>${escapeXml(link)}</guid>\n<description>${escapeXml(entry.summary)}</description>\n<pubDate>${rfc822(entry.publishedAt)}</pubDate>\n</item>`;
    })
    .join("\n");

  // The newest article, not the build time: the daily rebuild then leaves the
  // file untouched on days nothing is published.
  const newest = localeEntries[0]?.publishedAt;
  const channel = [
    `<title>${escapeXml(siteName)}</title>`,
    `<link>${escapeXml(`${siteUrl}/${locale}`)}</link>`,
    `<description>${escapeXml(FEED_DESCRIPTIONS[locale])}</description>`,
    `<language>${locale}</language>`,
    newest ? `<lastBuildDate>${rfc822(newest)}</lastBuildDate>` : null,
    `<atom:link href="${escapeXml(`${siteUrl}/${FEED_FILES[locale]}`)}" rel="self" type="application/rss+xml" />`,
  ].filter(Boolean);

  return `<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">\n<channel>\n${channel.join("\n")}\n${items}\n</channel>\n</rss>\n`;
}

// Crawlers only read robots.txt at the root of a host, and this site is served
// from the "/blog/" path of one. The file is kept for a custom domain; until
// then the sitemap has to be submitted to the search consoles by hand.
function buildRobots() {
  return `User-agent: *\nAllow: /\n\nSitemap: ${siteUrl}/sitemap.xml\n`;
}

async function main() {
  const today = publicationDay();
  const allEntries = await loadEntries();
  // Only the site title is read here, and it is the same in every variant.
  const translations = await loadTranslations(resolveVariant(process.env));

  // Feeds are built once per deploy: scheduled posts join them on the first
  // build on or after their date (see the daily run in deploy.yml).
  const scheduled = scheduledEntries(allEntries, today);
  if (scheduled.length > 0) {
    console.log(`Scheduled after ${today}: ${scheduled.map((entry) => `${entry.slug} (${entry.publishedAt})`).join(", ")}`);
  }

  const entries = publishedEntries(allEntries, today);
  const publicDir = path.join(process.cwd(), "public");

  await fs.mkdir(publicDir, { recursive: true });
  await fs.writeFile(
    path.join(publicDir, "sitemap.xml"),
    buildSitemap(listStaticRoutes(entries, translations)),
    "utf8",
  );
  for (const locale of LOCALES) {
    await fs.writeFile(
      path.join(publicDir, FEED_FILES[locale]),
      buildRss(entries, locale, translations[locale].header.title),
      "utf8",
    );
  }
  await fs.writeFile(path.join(publicDir, "robots.txt"), buildRobots(), "utf8");

  console.log("Generated sitemap.xml, rss.xml, rss.fr.xml, and robots.txt");
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((error) => {
    console.error(error);
    process.exit(1);
  });
}
