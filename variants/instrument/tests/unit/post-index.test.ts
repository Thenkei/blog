import { afterEach, describe, expect, it, vi } from "vitest";
import {
  defaultDiscoveryFilters,
  filterPosts,
  getPostSummaries,
  getTopicPosts,
  postCategories,
  topics,
} from "../../src/features/posts/content";
import {
  countPostTopics,
  countPostsByCategory,
  getPostTopic,
  getPostTopicLabel,
} from "../../src/features/posts/content/discovery";
import {
  bindFrenchPunctuation,
  formatPublicationYears,
  formatShortPostDate,
  getMastheadFigures,
  getPostDateParts,
} from "../../src/features/posts/postIndex";

const originalTimeZone = process.env.TZ;

afterEach(() => {
  process.env.TZ = originalTimeZone;
  vi.resetModules();
});

describe("derived topic", () => {
  it("files a post under the topic of its first tag that has one", () => {
    expect(getPostTopic(["games", "personal", "product"])?.slug).toBe("product");
    expect(getPostTopic(["architecture", "product"])?.slug).toBe("architecture");
    expect(getPostTopic(["product", "architecture"])?.slug).toBe("product");
  });

  it("reads French and variant spellings as their canonical tag", () => {
    expect(getPostTopic(["ia", "agents"])?.slug).toBe("ai");
    expect(getPostTopic(["course", "equipement"])?.slug).toBe("running");
    expect(getPostTopic(["personnel", "securite"])?.slug).toBe("security");
    expect(getPostTopic(["entrainement"])?.slug).toBe("running");
  });

  it("gives a tag shared by two topics to the first one of topics.ts", () => {
    // "startup" belongs to Career and to Product; Career comes first.
    expect(getPostTopic(["startup"])?.slug).toBe("career");
  });

  it("finds no topic when no tag maps to one", () => {
    expect(getPostTopic(["personal", "astronomy"])).toBeNull();
    expect(getPostTopic([])).toBeNull();
  });

  it("labels the topic in the reader's language, else shows the first tag as written", () => {
    expect(getPostTopicLabel(["video", "remotion", "ai"], "en")).toBe("AI and engineering");
    expect(getPostTopicLabel(["video", "remotion", "ia"], "fr")).toBe("IA et ingénierie");
    expect(getPostTopicLabel(["personnel", "astronomie"], "fr")).toBe("personnel");
    expect(getPostTopicLabel([], "en")).toBeNull();
  });

  it("files every public post under a topic, the same one in both languages", () => {
    const french = new Map(
      getPostSummaries("fr", "public").map((post) => [post.slug, post]),
    );

    for (const english of getPostSummaries("en", "public")) {
      const topic = getPostTopic(english.tags);
      expect(topic, english.slug).not.toBeNull();

      const translated = french.get(english.slug);
      if (translated) {
        expect(getPostTopic(translated.tags)?.slug, english.slug).toBe(topic?.slug);
      }
    }
  });
});

describe("category counts", () => {
  it("counts each post once per category it belongs to", () => {
    const posts = [
      { tags: ["ai", "backend"] },
      { tags: ["course"] },
      { tags: ["startup"] },
      { tags: ["personal"] },
    ];

    expect(countPostsByCategory(posts)).toEqual({
      engineering: 2,
      data: 0,
      ai: 1,
      running: 1,
      career: 1,
    });
  });

  it("agrees with the category filter on the real posts", () => {
    for (const locale of ["en", "fr"] as const) {
      const posts = getPostSummaries(locale, "public");
      const counts = countPostsByCategory(posts);

      for (const category of postCategories) {
        expect(counts[category.slug], `${locale} ${category.slug}`).toBe(
          filterPosts(posts, {
            ...defaultDiscoveryFilters,
            category: category.slug,
          }).length,
        );
      }
    }
  });
});

describe("masthead figures", () => {
  it("counts the posts, the topics that hold one and the distinct languages", () => {
    const posts = [
      { tags: ["redis"] },
      { tags: ["postgresql", "aws"] },
      { tags: ["personal"] },
    ];

    expect(countPostTopics(posts)).toBe(2);
    expect(getMastheadFigures(posts, ["en", "fr", "en"])).toEqual({
      posts: 3,
      topics: 2,
      languages: 2,
    });
    expect(getMastheadFigures([], ["en"])).toEqual({
      posts: 0,
      topics: 0,
      languages: 1,
    });
  });

  it("counts as many topics as the topics index has non-empty pages", () => {
    for (const locale of ["en", "fr"] as const) {
      const posts = getPostSummaries(locale, "public");
      const pagesWithPosts = topics.filter(
        (topic) => getTopicPosts(locale, topic.slug, "public").length > 0,
      ).length;

      expect(getMastheadFigures(posts, ["en", "fr"])).toEqual({
        posts: posts.length,
        topics: pagesWithPosts,
        languages: 2,
      });
    }
  });
});

describe("entry dates", () => {
  it("splits a day into a padded day, a short localized month and the year", () => {
    expect(getPostDateParts("2026-12-08", "en")).toEqual({
      day: "08",
      month: "Dec",
      year: "2026",
    });
    expect(getPostDateParts("2026-12-08", "fr")).toEqual({
      day: "08",
      month: "déc.",
      year: "2026",
    });
    expect(getPostDateParts("2021-05-15", "en").day).toBe("15");
  });

  it("writes the compact date of a kicker without padding the day", () => {
    expect(formatShortPostDate("2026-12-31", "en")).toBe("31 Dec 2026");
    expect(formatShortPostDate("2026-08-01", "fr")).toBe("1 août 2026");
  });

  it.each(["America/Los_Angeles", "Pacific/Auckland"])(
    "keeps the publication day for a reader in %s",
    async (timeZone) => {
      process.env.TZ = timeZone;
      vi.resetModules();
      const helpers = await import("../../src/features/posts/postIndex");

      expect(helpers.getPostDateParts("2026-01-01", "en")).toEqual({
        day: "01",
        month: "Jan",
        year: "2026",
      });
      expect(helpers.formatShortPostDate("2025-12-31", "fr")).toBe("31 déc. 2025");
    },
  );

  it("spans the years of a list, oldest first", () => {
    expect(formatPublicationYears([])).toBeNull();
    expect(formatPublicationYears([{ publishedAt: "2026-03-01" }])).toBe("2026");
    expect(
      formatPublicationYears([
        { publishedAt: "2026-03-01" },
        { publishedAt: "2021-05-12" },
        { publishedAt: "2023-09-01" },
      ]),
    ).toBe("2021\u20132026");
  });
});

describe("French punctuation", () => {
  it("never lets a line of a French title start with the punctuation", () => {
    expect(
      bindFrenchPunctuation("Petit film : le portier ; « vraiment » ? Oui !", "fr"),
    ).toBe("Petit film\u00a0: le portier\u00a0; «\u00a0vraiment\u00a0»\u00a0? Oui\u00a0!");
  });

  it("leaves English, and French without such spaces, as written", () => {
    const english = "Short film: a CI longer than lunch ; really ?";
    expect(bindFrenchPunctuation(english, "en")).toBe(english);
    expect(bindFrenchPunctuation("Data quality: what blocks", "fr")).toBe(
      "Data quality: what blocks",
    );
  });
});
