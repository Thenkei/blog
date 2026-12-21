// What the site publishes, shared by the feed generator and the post-build
// step, so the sitemap, the RSS feeds and the static copy of each route are
// built from one list of pages.
import fs from "node:fs/promises";
import path from "node:path";
import matter from "gray-matter";
import { z } from "zod";
import { isPublished, isScheduled, utcToday } from "../../src/core/posts/publication.ts";
import { topics } from "../../src/core/posts/topics.ts";

export const LOCALES = ["en", "fr"];

export const siteUrl = (process.env.SITE_URL || "https://thenkei.github.io/blog").replace(/\/$/, "");

/** PUBLISH_DATE (YYYY-MM-DD) pins the clock for previews and reproducible builds. */
export function publicationDay() {
  return process.env.PUBLISH_DATE || utcToday();
}

const frontmatterSchema = z.object({
  title: z.string().min(1),
  subtitle: z.string().min(1),
  summary: z.string().min(1),
  publishedAt: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  updatedAt: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  readTimeMinutes: z.number().int().positive(),
  tags: z.array(z.string().min(1)).min(1),
  seriesId: z.string().min(1).optional(),
  seriesOrder: z.number().int().positive().optional(),
  visibility: z.enum(["public", "rocket"]).default("public"),
  draft: z.boolean().optional(),
});

/** Every article in both locales, validated, whatever its publication state. */
export async function loadEntries(root = process.cwd()) {
  const contentDir = path.join(root, "content", "posts");
  const slugDirs = await fs.readdir(contentDir, { withFileTypes: true });
  const entries = [];

  for (const dirent of slugDirs) {
    if (!dirent.isDirectory()) {
      continue;
    }

    const slug = dirent.name;
    const localized = {};

    for (const locale of LOCALES) {
      const filePath = path.join(contentDir, slug, `${locale}.mdx`);
      let source;
      try {
        source = await fs.readFile(filePath, "utf8");
      } catch {
        throw new Error(`Missing locale file for ${slug}: ${locale}.mdx`);
      }

      const meta = frontmatterSchema.parse(matter(source).data);
      if (meta.updatedAt && meta.updatedAt < meta.publishedAt) {
        throw new Error(`updatedAt cannot be before publishedAt for ${slug}/${locale}`);
      }

      localized[locale] = { slug, locale, ...meta };
    }

    if (localized.en.visibility !== localized.fr.visibility) {
      throw new Error(`Locale variants must share visibility for slug ${slug}`);
    }

    if (Boolean(localized.en.draft) !== Boolean(localized.fr.draft)) {
      throw new Error(`Locale variants must share draft status for slug ${slug}`);
    }

    entries.push(localized.en, localized.fr);
  }

  return entries.sort((a, b) => a.slug.localeCompare(b.slug) || a.locale.localeCompare(b.locale));
}

/** Public articles live on `today`: the ones a feed or a crawler may see. */
export function publishedEntries(entries, today) {
  return entries.filter(
    (entry) => isPublished(entry, { today, includeScheduled: false }) && entry.visibility === "public",
  );
}

export function scheduledEntries(entries, today) {
  return entries.filter((entry) => !entry.draft && entry.locale === "en" && isScheduled(entry, today));
}

/**
 * The interface strings of one design variant. Page titles and descriptions
 * come from them, so the static head of a route says what the variant's app
 * renders there.
 */
export async function loadTranslations(variant, root = process.cwd()) {
  const translations = {};
  for (const locale of LOCALES) {
    const file = path.join(root, "variants", variant, "src", "i18n", "locales", `${locale}.json`);
    translations[locale] = JSON.parse(await fs.readFile(file, "utf8"));
  }
  return translations;
}

/**
 * Every indexable page of the site, with what its component passes to
 * PageMeta. Keep it in step with PostListPage, AboutPage, TopicPage and
 * PostPage: a route missing here is served by the 404 fallback, and a crawler
 * reads that as a missing page.
 */
export function listStaticRoutes(entries, translations) {
  const routes = [];

  for (const locale of LOCALES) {
    const t = translations[locale];
    const siteName = t.header.title;

    routes.push(
      { path: `/${locale}`, locale, siteName, title: siteName, description: t.header.subtitle, type: "website" },
      { path: `/${locale}/about`, locale, siteName, title: t.about.title, description: t.about.summary, type: "website" },
      { path: `/${locale}/topics`, locale, siteName, title: t.ui.topics, description: t.ui.topicsDescription, type: "website" },
      ...topics.map((topic) => ({
        path: `/${locale}/topics/${topic.slug}`,
        locale,
        siteName,
        title: topic.title[locale],
        description: topic.description[locale],
        type: "website",
      })),
    );
  }

  for (const entry of entries) {
    routes.push({
      path: `/${entry.locale}/posts/${entry.slug}`,
      locale: entry.locale,
      siteName: translations[entry.locale].header.title,
      title: entry.title,
      description: entry.summary,
      type: "article",
      slug: entry.slug,
      lastmod: entry.updatedAt || entry.publishedAt,
    });
  }

  return routes;
}

export function escapeXml(value) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
}
