// Head of a page, shared by PageMeta (in the app) and scripts/postbuild.mjs
// (the static copy of each route), so a crawler that does not run JavaScript
// reads the same title, canonical and Open Graph tags as one that does.
// Keep this file to erasable TypeScript: Node imports it without a build step.

export type PageHeadInput = {
  title: string;
  description: string;
  /** Route inside the site, with its locale: "/en/posts/<slug>". */
  path: string;
  siteName: string;
  /** Public address of the site, without a trailing slash. */
  siteUrl: string;
  type?: "article" | "website" | undefined;
  indexable?: boolean | undefined;
  /** Absolute URL of the picture shown in link previews. */
  image?: string | undefined;
};

export type PageHeadTag = {
  tag: "meta" | "link";
  /** React prop names; `renderPageHeadHtml` lowercases them for HTML. */
  attrs: Record<string, string>;
};

export type PageHead = {
  title: string;
  tags: PageHeadTag[];
};

const LOCALES = ["en", "fr"] as const;
const LOCALE_PREFIX_PATTERN = /^\/(en|fr)(?=\/|$)/;
const OPEN_GRAPH_LOCALES: Record<string, string> = { en: "en_US", fr: "fr_FR" };
/** Readers whose language is neither are sent to the English page. */
const DEFAULT_LOCALE = "en";

function localizedPath(path: string, locale: string): string {
  return path.replace(LOCALE_PREFIX_PATTERN, `/${locale}`);
}

export function buildPageHead({
  title,
  description,
  path,
  siteName,
  siteUrl,
  type = "article",
  indexable = true,
  image,
}: PageHeadInput): PageHead {
  // The home page is titled after the site; repeating it reads as a glitch.
  const fullTitle = title === siteName ? siteName : `${title} | ${siteName}`;
  const canonical = `${siteUrl}${path}`;
  const locale = LOCALE_PREFIX_PATTERN.exec(path)?.[1];
  const meta = (attrs: Record<string, string>): PageHeadTag => ({ tag: "meta", attrs });
  const link = (attrs: Record<string, string>): PageHeadTag => ({ tag: "link", attrs });

  const tags: PageHeadTag[] = [
    meta({ name: "description", content: description }),
    meta({
      name: "robots",
      content: indexable ? "index,follow" : "noindex,nofollow,noarchive",
    }),
    link({ rel: "canonical", href: canonical }),
  ];

  if (indexable && locale) {
    for (const alternate of LOCALES) {
      tags.push(
        link({
          rel: "alternate",
          hrefLang: alternate,
          href: `${siteUrl}${localizedPath(path, alternate)}`,
        }),
      );
    }
    tags.push(
      link({
        rel: "alternate",
        hrefLang: "x-default",
        href: `${siteUrl}${localizedPath(path, DEFAULT_LOCALE)}`,
      }),
    );
  }

  tags.push(
    meta({ property: "og:title", content: fullTitle }),
    meta({ property: "og:description", content: description }),
    meta({ property: "og:url", content: canonical }),
    meta({ property: "og:site_name", content: siteName }),
    meta({ property: "og:type", content: type }),
  );

  const openGraphLocale = locale ? OPEN_GRAPH_LOCALES[locale] : undefined;
  if (openGraphLocale) {
    tags.push(meta({ property: "og:locale", content: openGraphLocale }));
  }

  if (image) {
    tags.push(meta({ property: "og:image", content: image }));
  }

  tags.push(
    // A large card without a picture renders as an empty frame.
    meta({ name: "twitter:card", content: image ? "summary_large_image" : "summary" }),
    meta({ name: "twitter:title", content: fullTitle }),
    meta({ name: "twitter:description", content: description }),
  );

  if (image) {
    tags.push(meta({ name: "twitter:image", content: image }));
  }

  return { title: fullTitle, tags };
}

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

/** Attribute the app uses to find and remove the static copy before it renders its own. */
export const STATIC_PAGE_HEAD_ATTRIBUTE = "data-page-head";

/** The head as HTML, for the static copy of a route. */
export function renderPageHeadHtml(head: PageHead, indent = "    "): string {
  const lines = [
    `<title ${STATIC_PAGE_HEAD_ATTRIBUTE}>${escapeHtml(head.title)}</title>`,
  ];

  for (const { tag, attrs } of head.tags) {
    const attributes = Object.entries(attrs)
      .map(([name, value]) => `${name.toLowerCase()}="${escapeHtml(value)}"`)
      .join(" ");
    lines.push(`<${tag} ${attributes} ${STATIC_PAGE_HEAD_ATTRIBUTE} />`);
  }

  return lines.map((line) => `${indent}${line}`).join("\n");
}

/** Site-relative asset URL ("/blog/assets/…") to the absolute one a crawler needs. */
export function toAbsoluteUrl(assetUrl: string, siteUrl: string): string {
  return new URL(assetUrl, `${siteUrl}/`).href;
}
