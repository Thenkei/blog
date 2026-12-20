import { afterEach, describe, expect, it, vi } from "vitest";
import {
  defaultDiscoveryFilters,
  filterPosts,
  getPostSummaries,
  getThemeExclusivePostSummaries,
  matchesPostCategory,
  postCategories,
  showsFeaturedPost,
  type PostDiscoveryFilters,
} from "../../src/features/posts/content";
import {
  chronologicalPosition,
  countPostsByCategory,
  firstPublication,
  formatLogNumber,
  formatPostDay,
  formatPostMonth,
  formatShortPostDate,
  groupByCategory,
  groupPostsByMonth,
  postMonthKey,
  splitLeadPost,
} from "../../src/features/posts/postIndex";
import { topics } from "../../src/features/posts/content/topics";

const post = (slug: string, publishedAt: string, tags: string[] = []) => ({
  slug,
  publishedAt,
  tags,
  title: slug,
  subtitle: "",
  summary: "",
});

function filters(patch: Partial<PostDiscoveryFilters>): PostDiscoveryFilters {
  return { ...defaultDiscoveryFilters, ...patch };
}

const originalTimeZone = process.env.TZ;

afterEach(() => {
  process.env.TZ = originalTimeZone;
  vi.resetModules();
});

describe("groupPostsByMonth", () => {
  const posts = [
    post("dec-21", "2026-12-21"),
    post("dec-08", "2026-12-08"),
    post("nov-27", "2026-11-27"),
    post("may-12", "2021-05-12"),
  ];

  it("groups a newest-first list into months, newest month first", () => {
    expect(
      groupPostsByMonth(posts).map((group) => [
        group.key,
        group.posts.map((entry) => entry.slug),
      ]),
    ).toEqual([
      ["2026-12", ["dec-21", "dec-08"]],
      ["2026-11", ["nov-27"]],
      ["2021-05", ["may-12"]],
    ]);
  });

  it("follows the order it is given, so oldest first stays oldest first", () => {
    const oldestFirst = [...posts].reverse();
    expect(groupPostsByMonth(oldestFirst).map((group) => group.key)).toEqual([
      "2021-05",
      "2026-11",
      "2026-12",
    ]);
    expect(groupPostsByMonth(oldestFirst).at(-1)?.posts.map((entry) => entry.slug))
      .toEqual(["dec-08", "dec-21"]);
  });

  it("never produces an empty month, and nothing for an empty list", () => {
    expect(groupPostsByMonth([])).toEqual([]);
    for (const group of groupPostsByMonth(posts)) {
      expect(group.posts.length).toBeGreaterThan(0);
    }
  });

  it("keeps every post of the real list exactly once", () => {
    const summaries = getPostSummaries("en", "public");
    const grouped = groupPostsByMonth(summaries).flatMap((group) => group.posts);
    expect(grouped.map((entry) => entry.slug)).toEqual(
      summaries.map((entry) => entry.slug),
    );
    for (const group of groupPostsByMonth(summaries)) {
      for (const entry of group.posts) {
        expect(postMonthKey(entry.publishedAt)).toBe(group.key);
      }
    }
  });
});

describe("dates in the index", () => {
  it("names a month in each language", () => {
    expect(formatPostMonth("2026-12", "en")).toBe("December 2026");
    expect(formatPostMonth("2026-12-21", "fr")).toBe("décembre 2026");
    expect(formatPostMonth("2021-05-12", "en")).toBe("May 2021");
  });

  it("writes the day on two figures, so the numerals align", () => {
    expect(formatPostDay("2026-12-08")).toBe("08");
    expect(formatPostDay("2026-12-21")).toBe("21");
  });

  it("shortens a date for a label, the day first in both languages", () => {
    expect(formatShortPostDate("2026-08-10", "en")).toBe("10 Aug 2026");
    expect(formatShortPostDate("2026-08-10", "fr")).toBe("10 août 2026");
  });

  it.each(["America/Los_Angeles", "Pacific/Auckland"])(
    "keeps the publication month and day for a reader in %s",
    async (timeZone) => {
      process.env.TZ = timeZone;
      vi.resetModules();
      const index = await import("../../src/features/posts/postIndex");

      expect(index.formatPostMonth("2026-12-01", "en")).toBe("December 2026");
      expect(index.formatShortPostDate("2026-12-01", "en")).toBe("1 Dec 2026");
    },
  );

  it("numbers the Logbook on three figures", () => {
    expect(formatLogNumber(1)).toBe("001");
    expect(formatLogNumber(12)).toBe("012");
    expect(formatLogNumber(undefined)).toBe("000");
  });
});

describe("derived counts", () => {
  it("finds the first publication of a list", () => {
    expect(
      firstPublication([post("b", "2024-03-01"), post("a", "2021-05-12"), post("c", "2026-12-21")]),
    ).toBe("2021-05-12");
    expect(firstPublication([])).toBeNull();
  });

  it("counts each category the way the filter selects it", () => {
    const posts = [
      post("run", "2026-01-01", ["course"]),
      post("data-ai", "2026-01-02", ["data-engineering", "ia"]),
      post("ai", "2026-01-03", ["llm"]),
    ];
    const counts = countPostsByCategory(posts);

    expect(counts.all).toBe(3);
    expect(counts.bySlug.running).toBe(1);
    expect(counts.bySlug.data).toBe(1);
    expect(counts.bySlug.ai).toBe(2);
    expect(counts.bySlug.career).toBe(0);
  });

  it.each(["en", "fr"] as const)(
    "gives each category of the real %s list the number of posts its button shows",
    (locale) => {
      const summaries = getPostSummaries(locale, "public");
      const counts = countPostsByCategory(summaries);

      expect(counts.all).toBe(summaries.length);
      for (const category of postCategories) {
        expect(counts.bySlug[category.slug], category.slug).toBe(
          filterPosts(summaries, filters({ category: category.slug })).length,
        );
        expect(counts.bySlug[category.slug]).toBe(
          summaries.filter((summary) => matchesPostCategory(summary.tags, category)).length,
        );
      }
    },
  );
});

describe("groupByCategory", () => {
  it("files items under their category, in the order of the filter, without empty categories", () => {
    const groups = groupByCategory([
      { name: "trail", category: "running" as const },
      { name: "redis", category: "engineering" as const },
      { name: "llm", category: "ai" as const },
      { name: "kafka", category: "engineering" as const },
    ]);

    expect(
      groups.map((group) => [group.category.slug, group.items.map((item) => item.name)]),
    ).toEqual([
      ["engineering", ["redis", "kafka"]],
      ["ai", ["llm"]],
      ["running", ["trail"]],
    ]);
    expect(groupByCategory([])).toEqual([]);
  });

  it("files every real topic exactly once, under the category the topic declares", () => {
    const groups = groupByCategory(topics);
    const filed = groups.flatMap((group) =>
      group.items.map((topic) => [group.category.slug, topic.slug]),
    );

    expect(filed).toHaveLength(topics.length);
    expect(new Set(filed.map(([, slug]) => slug)).size).toBe(topics.length);
    for (const [category, slug] of filed) {
      expect(topics.find((topic) => topic.slug === slug)?.category).toBe(category);
    }
    expect(groups.map((group) => group.category.slug)).toEqual(
      postCategories
        .map((category) => category.slug)
        .filter((slug) => topics.some((topic) => topic.category === slug)),
    );
  });
});

describe("chronologicalPosition", () => {
  const posts = [
    post("newest", "2026-12-21"),
    post("same-day-b", "2024-06-01"),
    post("same-day-a", "2024-06-01"),
    post("oldest", "2021-05-12"),
  ];

  it("numbers posts from the oldest, ties broken by slug", () => {
    expect(chronologicalPosition(posts, "oldest")).toEqual({ position: 1, total: 4 });
    expect(chronologicalPosition(posts, "same-day-a")).toEqual({ position: 2, total: 4 });
    expect(chronologicalPosition(posts, "same-day-b")).toEqual({ position: 3, total: 4 });
    expect(chronologicalPosition(posts, "newest")).toEqual({ position: 4, total: 4 });
  });

  it("returns null for a post that is not in the list", () => {
    expect(chronologicalPosition(posts, "missing")).toBeNull();
  });

  it("gives the same number to a post in both languages", () => {
    const english = getPostSummaries("en", "public");
    const french = getPostSummaries("fr", "public");
    for (const summary of english) {
      expect(chronologicalPosition(french, summary.slug)).toEqual(
        chronologicalPosition(english, summary.slug),
      );
    }
  });
});

describe("splitLeadPost", () => {
  const posts = [
    post("lead", "2026-12-31", ["personal"]),
    post("second", "2026-12-21", ["ci-cd"]),
    post("third", "2026-11-02", ["course"]),
  ];

  it("sets the newest post apart and lists every other one on the untouched list", () => {
    const untouched = filters({});
    const { lead, entries } = splitLeadPost(
      posts,
      filterPosts(posts, untouched),
      showsFeaturedPost(untouched),
    );

    expect(lead?.slug).toBe("lead");
    expect(entries.map((entry) => entry.slug)).toEqual(["second", "third"]);
  });

  it("keeps the same lead whatever the filters, and lists every match", () => {
    const running = filters({ category: "running" });
    const filtered = splitLeadPost(
      posts,
      filterPosts(posts, running),
      showsFeaturedPost(running),
    );
    expect(filtered.lead?.slug).toBe("lead");
    expect(filtered.entries.map((entry) => entry.slug)).toEqual(["third"]);

    const oldest = filters({ sort: "oldest" });
    const reversed = splitLeadPost(posts, filterPosts(posts, oldest), showsFeaturedPost(oldest));
    expect(reversed.lead?.slug).toBe("lead");
    // Reversing the order is a new reading of the whole list: the lead post
    // takes its place in it again.
    expect(reversed.entries.map((entry) => entry.slug)).toEqual(["third", "second", "lead"]);
  });

  it("has no lead and no entry when there is no post", () => {
    expect(splitLeadPost([], [], true)).toEqual({ lead: null, entries: [] });
  });

  it("shows each public post exactly once on the untouched home page", () => {
    const summaries = getPostSummaries("en", "public");
    const { lead, entries } = splitLeadPost(
      summaries,
      filterPosts(summaries, filters({})),
      true,
    );
    const shown = [lead?.slug, ...entries.map((entry) => entry.slug)];

    expect(new Set(shown).size).toBe(summaries.length);
    expect(shown).toHaveLength(summaries.length);
    expect(lead?.slug).toBe(summaries[0]?.slug);
  });

  it("never takes a Space-only post as the lead", () => {
    const rocketOnly = new Set(
      getThemeExclusivePostSummaries("en", "rocket").map((summary) => summary.slug),
    );
    const { lead } = splitLeadPost(getPostSummaries("en", "public"), [], true);
    expect(lead).not.toBeNull();
    expect(rocketOnly.has(lead?.slug ?? "")).toBe(false);
  });
});
