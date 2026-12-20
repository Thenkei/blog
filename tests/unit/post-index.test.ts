import { describe, expect, it } from "vitest";
import { getPostSummaries } from "../../src/features/posts/content";
import {
  formatPostDay,
  formatPostMonth,
  formatTransmissionNumber,
  groupPostsByMonth,
  groupPostsByYear,
  rankPostsByPublication,
} from "../../src/features/posts/postIndex";

const post = (slug: string, publishedAt: string) => ({ slug, publishedAt });

describe("post numbers", () => {
  it("numbers posts in order of publication, the oldest being 1", () => {
    const ranks = rankPostsByPublication([
      post("third", "2026-03-01"),
      post("first", "2021-05-10"),
      post("second", "2024-12-31"),
    ]);

    expect([...ranks.entries()].sort((a, b) => a[1] - b[1])).toEqual([
      ["first", 1],
      ["second", 2],
      ["third", 3],
    ]);
  });

  it("does not depend on the order it is given the posts in", () => {
    const posts = [
      post("b", "2026-01-14"),
      post("a", "2026-01-14"),
      post("c", "2025-10-02"),
    ];

    expect(rankPostsByPublication(posts)).toEqual(
      rankPostsByPublication([...posts].reverse()),
    );
  });

  it("counts down along the list, same-day posts included", () => {
    // The list is newest first, then by slug: "a" stands above "b".
    const ranks = rankPostsByPublication([
      post("a", "2026-01-14"),
      post("b", "2026-01-14"),
      post("c", "2025-10-02"),
    ]);

    expect(ranks.get("a")).toBe(3);
    expect(ranks.get("b")).toBe(2);
    expect(ranks.get("c")).toBe(1);
  });

  it("gives the published posts the numbers 1 to n, the first of the list the highest", () => {
    const posts = getPostSummaries("en", "public");
    const ranks = rankPostsByPublication(posts);

    expect(ranks.size).toBe(posts.length);
    expect(posts.map((summary) => ranks.get(summary.slug))).toEqual(
      posts.map((_, index) => posts.length - index),
    );
    // A post keeps its number in the other language.
    expect(rankPostsByPublication(getPostSummaries("fr", "public"))).toEqual(ranks);
  });
});

describe("month and year groups", () => {
  const newestFirst = [
    post("e", "2026-12-31"),
    post("d", "2026-12-04"),
    post("c", "2026-10-20"),
    post("b", "2025-10-02"),
    post("a", "2025-10-01"),
  ];

  it("opens one group per month that has a post, in the order of the list", () => {
    expect(
      groupPostsByMonth(newestFirst).map((group) => [
        group.key,
        group.posts.map((entry) => entry.slug),
      ]),
    ).toEqual([
      ["2026-12", ["e", "d"]],
      ["2026-10", ["c"]],
      ["2025-10", ["b", "a"]],
    ]);
  });

  it("follows the list when it is sorted oldest first", () => {
    expect(
      groupPostsByMonth([...newestFirst].reverse()).map((group) => group.key),
    ).toEqual(["2025-10", "2026-10", "2026-12"]);
  });

  it("regroups a filtered list without empty months", () => {
    const filtered = newestFirst.filter((entry) => entry.slug !== "c");

    expect(groupPostsByMonth(filtered).map((group) => group.key)).toEqual([
      "2026-12",
      "2025-10",
    ]);
    expect(groupPostsByMonth([])).toEqual([]);
  });

  it("keeps every post exactly once", () => {
    const posts = getPostSummaries("en", "public");
    const grouped = groupPostsByMonth(posts);

    expect(grouped.flatMap((group) => group.posts)).toEqual(posts);
    expect(new Set(grouped.map((group) => group.key)).size).toBe(grouped.length);
    expect(
      grouped.every((group) =>
        group.posts.every((entry) => entry.publishedAt.startsWith(group.key)),
      ),
    ).toBe(true);
  });

  it("groups by year for a topic's list", () => {
    expect(
      groupPostsByYear(newestFirst).map((group) => [group.key, group.posts.length]),
    ).toEqual([
      ["2026", 3],
      ["2025", 2],
    ]);
  });
});

describe("dates of the index", () => {
  it("names a month group in the reader's language", () => {
    expect(formatPostMonth("2026-12", "en")).toBe("December 2026");
    expect(formatPostMonth("2026-12", "fr")).toBe("décembre 2026");
    expect(formatPostMonth("2021-05", "en")).toBe("May 2021");
  });

  it("shortens the date of an entry, in the order of each language", () => {
    expect(formatPostDay("2026-12-04", "en")).toBe("Dec 4");
    expect(formatPostDay("2026-12-04", "fr")).toBe("4 déc.");
    expect(formatPostDay("2026-05-21", "fr")).toBe("21 mai");
  });

  it("treats a publication date as a calendar day, not an instant", () => {
    // The first and the last day of a month stay in that month everywhere.
    expect(formatPostDay("2026-12-31", "en")).toBe("Dec 31");
    expect(formatPostDay("2027-01-01", "en")).toBe("Jan 1");
    expect(formatPostMonth("2027-01", "fr")).toBe("janvier 2027");
  });
});

describe("transmission numbers", () => {
  it("pads the place in the series to three figures", () => {
    expect(formatTransmissionNumber(1)).toBe("001");
    expect(formatTransmissionNumber(12)).toBe("012");
    expect(formatTransmissionNumber(undefined)).toBe("000");
  });
});
