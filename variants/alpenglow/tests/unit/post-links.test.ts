import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";

const postsDir = join(process.cwd(), "content", "posts");
const slugs = readdirSync(postsDir);

describe("links between articles", () => {
  it("only names articles that exist", () => {
    const missing: string[] = [];

    for (const slug of slugs) {
      for (const locale of ["en", "fr"]) {
        const source = readFileSync(join(postsDir, slug, `${locale}.mdx`), "utf8");
        for (const match of source.matchAll(/\]\((?:\.\.?\/|\/)?posts\/([a-z0-9-]+)\/?(?:#[^)]*)?\)/g)) {
          if (!slugs.includes(match[1] ?? "")) {
            missing.push(`${slug}/${locale} -> ${match[1]}`);
          }
        }
      }
    }

    expect(missing).toEqual([]);
  });
});

describe("getPostLinkState", () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  // The production rule: tests otherwise run with the dev preview, where a
  // scheduled post is already visible.
  async function loadProductionContent(today: string) {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(`${today}T12:00:00.000Z`));
    vi.stubEnv("DEV", false);
    vi.resetModules();
    return import("../../src/features/posts/content");
  }

  it("holds back a link to an article until the day it is published", async () => {
    const before = await loadProductionContent("2026-12-19");
    expect(before.getPostLinkState("en", "short-film-ci-lunch-break", "public")).toBe("scheduled");
    expect(before.getPostLinkState("en", "short-film-redis-memory", "public")).toBe("available");

    const after = await loadProductionContent("2026-12-21");
    expect(after.getPostLinkState("fr", "short-film-ci-lunch-break", "public")).toBe("available");
  });

  it("does not announce a Rocket transmission outside Rocket, nor an unknown slug", async () => {
    const content = await loadProductionContent("2026-12-19");

    expect(content.getPostLinkState("en", "heavencraft-first-systems", "public")).toBe("unavailable");
    expect(content.getPostLinkState("en", "heavencraft-first-systems", "rocket")).toBe("available");
    expect(content.getPostLinkState("en", "not-a-post", "public")).toBe("unavailable");
  });
});
