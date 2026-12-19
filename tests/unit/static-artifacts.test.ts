import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const publicArtifact = (name: string) =>
  readFileSync(`${process.cwd()}/public/${name}`, "utf8");

describe("static publication artifacts", () => {
  it("leaves route-specific robot directives to PageMeta", () => {
    const sourceHtml = readFileSync(`${process.cwd()}/index.html`, "utf8");

    expect(sourceHtml).not.toContain('name="robots"');
  });

  it.each(["rss.xml", "rss.fr.xml", "sitemap.xml"])(
    "keeps Rocket transmissions out of %s",
    (artifactName) => {
      const artifact = publicArtifact(artifactName);

      expect(artifact).not.toContain("stars-volcanoes-childhood-curiosity");
      expect(artifact).not.toContain("spacex-engineering-ambivalence");
      expect(artifact).not.toContain("heavencraft-first-systems");
      expect(artifact).toContain("postgresql-unique-nulls");
    },
  );

  it("lists the home page of each language in the sitemap", () => {
    const sitemap = publicArtifact("sitemap.xml");

    expect(sitemap).toContain("<loc>https://thenkei.github.io/blog/en</loc>");
    expect(sitemap).toContain("<loc>https://thenkei.github.io/blog/fr</loc>");
  });

  it.each([
    ["rss.xml", "en", "/en/posts/"],
    ["rss.fr.xml", "fr", "/fr/posts/"],
  ])("publishes %s as a self-describing %s feed", (artifactName, language, postPath) => {
    const feed = publicArtifact(artifactName);
    const links = [...feed.matchAll(/<item>[\s\S]*?<link>([^<]+)<\/link>/g)].map(
      (match) => match[1] ?? "",
    );

    expect(feed).toContain(`<language>${language}</language>`);
    expect(feed).toContain("<lastBuildDate>");
    expect(feed).toContain(
      `<atom:link href="https://thenkei.github.io/blog/${artifactName}" rel="self"`,
    );
    expect(links.length).toBeGreaterThan(10);
    for (const link of links) {
      expect(link).toContain(postPath);
    }
  });

  it("lets readers and feed readers discover both feeds from the page", () => {
    const sourceHtml = readFileSync(`${process.cwd()}/index.html`, "utf8");

    expect(sourceHtml).toContain('type="application/rss+xml" title="Morgan\'s Blog" hreflang="en" href="%BASE_URL%rss.xml"');
    expect(sourceHtml).toContain('hreflang="fr" href="%BASE_URL%rss.fr.xml"');
  });

  it("marks every page-specific tag of index.html so the app can replace it", () => {
    const sourceHtml = readFileSync(`${process.cwd()}/index.html`, "utf8");
    const block = /<!-- page-head:start -->([\s\S]*?)<!-- page-head:end -->/.exec(sourceHtml)?.[1] ?? "";
    const tags = block.match(/<(?:meta|link)\b[^>]*>/g) ?? [];

    expect(tags.length).toBeGreaterThan(5);
    for (const tag of tags) {
      expect(tag).toContain("data-page-head");
    }
    // Outside the block, nothing may describe one page in particular.
    const outside = sourceHtml.replace(block, "");
    expect(outside).not.toMatch(/rel="canonical"|property="og:|name="description"|name="twitter:/);
  });

  it.each([
    ["icon-192.png", 192],
    ["icon-512.png", 512],
    ["icon-maskable-512.png", 512],
    ["apple-touch-icon.png", 180],
  ])("ships the %s install icon at %i px, as the manifest declares it", (name, size) => {
    const png = readFileSync(`${process.cwd()}/public/icons/${name}`);

    // PNG signature, then the IHDR chunk: width and height as 32-bit integers.
    expect(png.subarray(1, 4).toString("latin1")).toBe("PNG");
    expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([size, size]);

    const reference = name === "apple-touch-icon.png"
      ? readFileSync(`${process.cwd()}/index.html`, "utf8")
      : readFileSync(`${process.cwd()}/vite.config.ts`, "utf8");
    expect(reference).toContain(`icons/${name}`);
  });
});
