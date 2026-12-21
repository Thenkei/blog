import { describe, expect, it } from "vitest";
import {
  buildPageHead,
  renderPageHeadHtml,
  toAbsoluteUrl,
} from "../../src/shared/seo/pageHead";
import { renderRouteHtml } from "../../scripts/postbuild.mjs";

const siteUrl = "https://example.test/blog";
const base = { siteName: "Morgan's Blog", siteUrl };
const values = (head: ReturnType<typeof buildPageHead>, key: string, value: string) =>
  head.tags.filter(({ attrs }) => attrs[key] === value);

describe("buildPageHead", () => {
  it("describes an article with its canonical, alternates and preview picture", () => {
    const head = buildPageHead({
      ...base,
      title: "A post",
      description: "What it says",
      path: "/fr/posts/a-post",
      image: toAbsoluteUrl("/blog/assets/posts/a-post-source-1600-abc.jpg", siteUrl),
    });

    expect(head.title).toBe("A post | Morgan's Blog");
    expect(values(head, "rel", "canonical")).toEqual([
      { tag: "link", attrs: { rel: "canonical", href: `${siteUrl}/fr/posts/a-post` } },
    ]);
    expect(values(head, "rel", "alternate").map(({ attrs }) => [attrs.hrefLang, attrs.href])).toEqual([
      ["en", `${siteUrl}/en/posts/a-post`],
      ["fr", `${siteUrl}/fr/posts/a-post`],
      ["x-default", `${siteUrl}/en/posts/a-post`],
    ]);
    expect(values(head, "property", "og:image")[0]?.attrs.content).toBe(
      "https://example.test/blog/assets/posts/a-post-source-1600-abc.jpg",
    );
    expect(values(head, "property", "og:locale")[0]?.attrs.content).toBe("fr_FR");
    expect(values(head, "name", "twitter:card")[0]?.attrs.content).toBe("summary_large_image");
  });

  it("does not repeat the site name on the home page, nor promise a picture it lacks", () => {
    const head = buildPageHead({
      ...base,
      title: "Morgan's Blog",
      description: "Home",
      path: "/en",
      type: "website",
    });

    expect(head.title).toBe("Morgan's Blog");
    expect(values(head, "name", "twitter:card")[0]?.attrs.content).toBe("summary");
    expect(values(head, "property", "og:image")).toEqual([]);
  });

  it("keeps a page out of the index without advertising alternates", () => {
    const head = buildPageHead({
      ...base,
      title: "Page not found",
      description: "Nothing here",
      path: "/en/nope",
      indexable: false,
    });

    expect(values(head, "name", "robots")[0]?.attrs.content).toBe("noindex,nofollow,noarchive");
    expect(values(head, "rel", "alternate")).toEqual([]);
  });

  it("emits each tag once", () => {
    const head = buildPageHead({ ...base, title: "A post", description: "d", path: "/en/posts/a" });
    const identities = head.tags.map(({ tag, attrs }) =>
      [tag, attrs.name ?? attrs.property ?? `${attrs.rel}:${attrs.hrefLang ?? ""}`].join(":"),
    );

    expect(new Set(identities).size).toBe(identities.length);
  });
});

describe("static route pages", () => {
  const template = [
    '<html lang="en">',
    "  <head>",
    "    <!-- page-head:start -->",
    "    <title>Site</title>",
    '    <link rel="canonical" href="https://example.test/blog/" data-page-head />',
    "    <!-- page-head:end -->",
    "  </head>",
    "</html>",
  ].join("\n");

  it("replaces the head block and the document language of the template", () => {
    const head = buildPageHead({
      ...base,
      title: 'Les "NULL" & nous',
      description: "Résumé <b>",
      path: "/fr/posts/a",
    });
    const html = renderRouteHtml(template, head, "fr");

    expect(html).toContain('<html lang="fr">');
    expect(html).toContain(
      "<title data-page-head>Les &quot;NULL&quot; &amp; nous | Morgan's Blog</title>",
    );
    expect(html).toContain('<meta name="description" content="Résumé &lt;b&gt;" data-page-head />');
    expect(html).toContain('hreflang="x-default"');
    expect(html.match(/rel="canonical"/g)).toHaveLength(1);
    expect(html).not.toContain("https://example.test/blog/\"");
    expect(html).not.toContain("<title>Site</title>");
  });

  it("marks every generated tag, title included, for removal by the app", () => {
    const head = buildPageHead({ ...base, title: "A", description: "d", path: "/en/a" });
    const [title, ...tags] = renderPageHeadHtml(head).split("\n");

    expect(title).toMatch(/^\s*<title data-page-head>/);
    expect(tags.length).toBeGreaterThan(5);
    for (const line of tags) {
      expect(line).toMatch(/ data-page-head \/>$/);
    }
  });

  it("fails loudly when index.html loses its head block", () => {
    const head = buildPageHead({ ...base, title: "A", description: "d", path: "/en/a" });

    expect(() => renderRouteHtml("<html lang=\"en\"></html>", head, "en")).toThrow(/page-head/);
  });
});
