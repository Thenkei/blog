import { cleanup, render, waitFor } from "@testing-library/react";
import { HelmetProvider } from "react-helmet-async";
import { afterEach, describe, expect, it } from "vitest";
import "../../src/i18n/config";
import { PageMeta } from "../../src/shared/seo/PageMeta";
import { buildPageHead, renderPageHeadHtml } from "../../src/shared/seo/pageHead";
import { removeStaticPageTags } from "../../src/shared/seo/staticPageHead";

const count = (selector: string) => document.head.querySelectorAll(selector).length;

// The head a crawler receives for a route, as the build writes it.
function serveStaticHead(path: string, title: string) {
  document.head.innerHTML = renderPageHeadHtml(
    buildPageHead({
      title,
      description: "Static description",
      path,
      siteName: "Morgan's Blog",
      siteUrl: "https://thenkei.github.io/blog",
      image: "https://thenkei.github.io/blog/assets/posts/static.jpg",
    }),
  );
}

describe("document head once the app has started", () => {
  afterEach(() => {
    // React removes the tags it rendered; they must still be there for that.
    cleanup();
    document.head.innerHTML = "";
  });

  it("keeps the static title, and only it, until a page renders", () => {
    serveStaticHead("/en/posts/a", "Static title");

    removeStaticPageTags();

    expect(document.title).toBe("Static title | Morgan's Blog");
    expect(count("meta, link")).toBe(0);
  });

  it("leaves one title, one canonical and one description for the page shown", async () => {
    serveStaticHead("/en/posts/a", "Static title");
    removeStaticPageTags();

    render(
      <HelmetProvider>
        <PageMeta title="Live title" description="Live description" path="/en/posts/b" />
      </HelmetProvider>,
    );

    await waitFor(() => {
      expect(document.title).toBe("Live title | Morgan's Blog");
    });
    expect(count("title")).toBe(1);
    expect(count('link[rel="canonical"]')).toBe(1);
    expect(count('meta[name="description"]')).toBe(1);
    expect(count('meta[property="og:url"]')).toBe(1);
    expect(count("[data-page-head]")).toBe(0);
    expect(
      document.head.querySelector('link[rel="canonical"]')?.getAttribute("href"),
    ).toBe("https://thenkei.github.io/blog/en/posts/b");
    // The static page's picture does not outlive the page it belonged to.
    expect(count('meta[property="og:image"]')).toBe(0);
  });
});
