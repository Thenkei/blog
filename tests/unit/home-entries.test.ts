import { describe, expect, it } from "vitest";
import { getPostTopic } from "../../src/features/posts/content/discovery";
import {
  HOME_CARD_COUNT,
  LONG_LEAD_TITLE_LENGTH,
  TOPIC_CARD_COUNT,
  formatPublicationMonth,
  formatShortPostDate,
  getFirstPublicationDate,
  getLeadTitleSize,
  reconcileSearchField,
  revealStripLabel,
  sortNewestFirst,
  splitHomeEntries,
  splitUnbreakableRuns,
  type SearchField,
} from "../../src/features/posts/homeEntries";

const post = (slug: string, publishedAt = "2026-01-01") => ({ slug, publishedAt });

// Twelve posts, newest first: p01 is the newest.
const posts = Array.from({ length: 12 }, (_, index) =>
  post(`p${String(index + 1).padStart(2, "0")}`, `2026-01-${String(30 - index).padStart(2, "0")}`),
);
const slugs = (list: readonly { slug: string }[]) => list.map((entry) => entry.slug);

describe("splitHomeEntries", () => {
  it("starts the list after the lead story in the default state", () => {
    const entries = splitHomeEntries({ posts, matches: posts, leadStandsFirst: true });

    expect(entries.lead?.slug).toBe("p01");
    expect(slugs(entries.cards)).toEqual(["p02", "p03", "p04", "p05", "p06", "p07"]);
    expect(slugs(entries.rows)).toEqual(["p08", "p09", "p10", "p11", "p12"]);
    expect(entries.cards).toHaveLength(HOME_CARD_COUNT);
    // The lead counts as the first result: the rows run from 8 to 12.
    expect(entries.firstRowPosition).toBe(8);
    expect(entries.total).toBe(12);
    // Every post appears once: the lead, then each entry of the list.
    expect([entries.lead?.slug, ...slugs(entries.cards), ...slugs(entries.rows)]).toEqual(
      slugs(posts),
    );
  });

  it("keeps the lead in place and lists every match once a filter applies", () => {
    const matches = [posts[0]!, posts[3]!, posts[7]!];
    const entries = splitHomeEntries({ posts, matches, leadStandsFirst: false });

    // The lead story does not move; the list holds every match, the lead's
    // post included, as an ordinary entry.
    expect(entries.lead?.slug).toBe("p01");
    expect(slugs(entries.cards)).toEqual(["p01", "p04", "p08"]);
    expect(entries.rows).toEqual([]);
    expect(entries.firstRowPosition).toBe(4);
    expect(entries.total).toBe(3);
  });

  it("lists the lead's post among the matches in the oldest-first order", () => {
    const oldestFirst = [...posts].reverse();
    const entries = splitHomeEntries({ posts, matches: oldestFirst, leadStandsFirst: false });

    expect(entries.lead?.slug).toBe("p01");
    expect(slugs(entries.cards)).toEqual(["p12", "p11", "p10", "p09", "p08", "p07"]);
    expect(slugs(entries.rows)).toEqual(["p06", "p05", "p04", "p03", "p02", "p01"]);
    expect(entries.firstRowPosition).toBe(7);
    expect(entries.total).toBe(12);
  });

  it("does not skip a post when the default list does not hold the lead", () => {
    const matches = posts.slice(1, 4);
    const entries = splitHomeEntries({ posts, matches, leadStandsFirst: true });

    expect(slugs(entries.cards)).toEqual(["p02", "p03", "p04"]);
    expect(entries.firstRowPosition).toBe(4);
    expect(entries.total).toBe(3);
  });

  it("has no entry and a zero count when nothing matches", () => {
    const entries = splitHomeEntries({ posts, matches: [], leadStandsFirst: false });

    expect(entries.lead?.slug).toBe("p01");
    expect(entries.cards).toEqual([]);
    expect(entries.rows).toEqual([]);
    expect(entries.total).toBe(0);
  });

  it("has no lead story without posts", () => {
    const entries = splitHomeEntries({ posts: [], matches: [], leadStandsFirst: true });

    expect(entries.lead).toBeNull();
    expect(entries.cards).toEqual([]);
    expect(entries.firstRowPosition).toBe(1);
  });

  it("sets a topic page's first entries as cards and the rest as rows", () => {
    const entries = splitHomeEntries({
      posts: [],
      matches: posts.slice(0, 5),
      leadStandsFirst: false,
      cardCount: TOPIC_CARD_COUNT,
    });

    expect(slugs(entries.cards)).toEqual(["p01", "p02"]);
    expect(slugs(entries.rows)).toEqual(["p03", "p04", "p05"]);
    expect(entries.firstRowPosition).toBe(3);
  });
});

describe("getLeadTitleSize", () => {
  it("sets a title of up to the threshold large, a longer one smaller", () => {
    expect(getLeadTitleSize("x".repeat(LONG_LEAD_TITLE_LENGTH))).toBe("default");
    expect(getLeadTitleSize("x".repeat(LONG_LEAD_TITLE_LENGTH + 1))).toBe("long");
    expect(getLeadTitleSize(`  ${"x".repeat(LONG_LEAD_TITLE_LENGTH)}  `)).toBe("default");
    expect(
      getLeadTitleSize(
        "Refondre l'expérience cloud : les compromis d'une architecture serverless à grande échelle",
      ),
    ).toBe("long");
    expect(getLeadTitleSize("What I Accepted in 2026: I Am a Nerd")).toBe("default");
  });
});

describe("dates printed next to the lists", () => {
  it("prints an index row's date short, in the reader's language", () => {
    expect(formatShortPostDate("2026-12-04", "en")).toBe("Dec 4, 2026");
    expect(formatShortPostDate("2026-12-04", "fr")).toBe("4 déc. 2026");
  });

  it("reads a publication date as a calendar day, never the day before", () => {
    expect(formatShortPostDate("2026-01-01", "en")).toBe("Jan 1, 2026");
    expect(formatShortPostDate("2026-01-01", "fr")).toBe("1 janv. 2026");
  });

  it("prints the month of the first publication", () => {
    expect(formatPublicationMonth("2021-05-01", "en")).toBe("May 2021");
    expect(formatPublicationMonth("2021-05-01", "fr")).toBe("mai 2021");
  });

  it("finds the earliest publication date", () => {
    expect(getFirstPublicationDate([])).toBeNull();
    expect(
      getFirstPublicationDate([
        post("b", "2023-02-10"),
        post("a", "2021-05-01"),
        post("c", "2026-12-31"),
      ]),
    ).toBe("2021-05-01");
  });
});

describe("sortNewestFirst", () => {
  it("orders by date, newest first, then by slug, without touching its input", () => {
    const input = [
      post("b", "2024-01-01"),
      post("c", "2025-06-01"),
      post("a", "2024-01-01"),
    ];
    const snapshot = slugs(input);

    expect(slugs(sortNewestFirst(input))).toEqual(["c", "a", "b"]);
    expect(slugs(input)).toEqual(snapshot);
  });
});

describe("reconcileSearchField", () => {
  it("keeps the text while the URL answers the field's own writes", () => {
    // Typed "red" quickly: the URL answers "r", then "re", then "red".
    let field: SearchField = { text: "red", pending: ["r", "re", "red"] };
    field = reconcileSearchField(field, "r");
    expect(field).toEqual({ text: "red", pending: ["re", "red"] });
    field = reconcileSearchField(field, "re");
    expect(field).toEqual({ text: "red", pending: ["red"] });
    field = reconcileSearchField(field, "red");
    expect(field).toEqual({ text: "red", pending: [] });
  });

  it("keeps the text when the URL skips some writes", () => {
    const field = reconcileSearchField({ text: "redis", pending: ["r", "re", "red", "redi", "redis"] }, "red");

    expect(field).toEqual({ text: "redis", pending: ["redi", "redis"] });
  });

  it("forgets every write once the URL holds the text", () => {
    // Typed "redis", then erased the last letter: the URL went straight to "redi".
    const field = reconcileSearchField(
      { text: "redi", pending: ["r", "re", "red", "redi", "redis", "redi"] },
      "redi",
    );

    expect(field).toEqual({ text: "redi", pending: [] });
  });

  it("takes a query set from elsewhere: a reset, a link to the bare list", () => {
    expect(reconcileSearchField({ text: "bull", pending: [] }, "")).toEqual({
      text: "",
      pending: [],
    });
    expect(reconcileSearchField({ text: "bull", pending: ["bu", "bul"] }, "redis")).toEqual({
      text: "redis",
      pending: [],
    });
  });
});

describe("revealStripLabel", () => {
  // The FR strip at 320: 256px of room before the edge (64px), 24px of
  // padding at the start; "Parcours" spans 419 to 506 in the content.
  const strip = { scrollLeft: 0, width: 320, paddingStart: 24, paddingEnd: 64 };

  it("brings a label past the right edge clear of it", () => {
    expect(revealStripLabel({ ...strip, labelStart: 419, labelEnd: 506 })).toBe(250);
  });

  it("leaves the strip where it is when the label is already clear", () => {
    expect(revealStripLabel({ ...strip, labelStart: 152, labelEnd: 246 })).toBe(0);
    expect(revealStripLabel({ ...strip, scrollLeft: 120, labelStart: 152, labelEnd: 246 })).toBe(120);
  });

  it("brings a label before the start back with the start padding", () => {
    expect(revealStripLabel({ ...strip, scrollLeft: 200, labelStart: 8, labelEnd: 148 })).toBe(-16);
  });

  it("keeps the start of a label wider than the room in view", () => {
    expect(revealStripLabel({ ...strip, labelStart: 300, labelEnd: 700 })).toBe(276);
  });
});

describe("splitUnbreakableRuns", () => {
  it("keeps a French colon, question mark and guillemets with their words", () => {
    expect(splitUnbreakableRuns("Ce que j'ai accepté en 2026 : je suis un nerd", "fr")).toEqual([
      { text: "Ce que j'ai accepté en ", together: false },
      { text: "2026 :", together: true },
      { text: " ", together: false },
      { text: "je suis", together: true },
      { text: " un nerd", together: false },
    ]);
    expect(splitUnbreakableRuns("Est-ce qu'on referait ce choix ?", "fr")).toEqual([
      { text: "Est-ce", together: true },
      { text: " qu'on referait ce ", together: false },
      { text: "choix ?", together: true },
    ]);
    expect(splitUnbreakableRuns("L'ingestion, ce problème « déjà résolu »", "fr")).toEqual([
      { text: "L'ingestion, ce problème ", together: false },
      { text: "« déjà", together: true },
      { text: " ", together: false },
      { text: "résolu »", together: true },
    ]);
    expect(splitUnbreakableRuns("le « Server-Sent »", "fr")).toEqual([
      { text: "le ", together: false },
      { text: "« Server-Sent »", together: true },
    ]);
  });

  it("keeps a hyphenated compound whole, in both languages", () => {
    expect(
      splitUnbreakableRuns(
        "Breaking Through Firewalls: Why We Chose Server-Sent Events (SSE) for Agent Communication",
        "en",
      ),
    ).toEqual([
      { text: "Breaking Through Firewalls: Why We Chose ", together: false },
      { text: "Server-Sent", together: true },
      { text: " Events (SSE) for Agent Communication", together: false },
    ]);
    expect(splitUnbreakableRuns("Quinze heures sur le Trail du Saint-Jacques : 100 km", "fr")).toEqual([
      { text: "Quinze heures sur le Trail du ", together: false },
      { text: "Saint-Jacques :", together: true },
      { text: " 100 km", together: false },
    ]);
    expect(splitUnbreakableRuns("self-hosted-only setup", "en")).toEqual([
      { text: "self-hosted-only", together: true },
      { text: " setup", together: false },
    ]);
  });

  it("keeps a word of one letter, or a French subject pronoun, with the next word", () => {
    expect(splitUnbreakableRuns("What I Accepted in 2026: I Am a Nerd", "en")).toEqual([
      { text: "What ", together: false },
      { text: "I Accepted", together: true },
      { text: " in 2026: ", together: false },
      { text: "I Am", together: true },
      { text: " ", together: false },
      { text: "a Nerd", together: true },
    ]);
    // A compound after the short word stays in the same run.
    expect(splitUnbreakableRuns("a self-hosted-only setup", "en")).toEqual([
      { text: "a self-hosted-only", together: true },
      { text: " setup", together: false },
    ]);
    // The word after it keeps its French mark; "on" and "il" are pronouns,
    // "un" and "ce" are not.
    expect(splitUnbreakableRuns("Où en est-on : il faut le dire à l'écran ?", "fr")).toEqual([
      { text: "Où en ", together: false },
      { text: "est-on :", together: true },
      { text: " ", together: false },
      { text: "il faut", together: true },
      { text: " le dire ", together: false },
      { text: "à l'écran ?", together: true },
    ]);
    // English binds no word of two letters.
    expect(splitUnbreakableRuns("We go on to it", "en")).toEqual([
      { text: "We go on to it", together: false },
    ]);
  });

  it("changes no character", () => {
    const title = "Reverse ETL : de quand date le chiffre à l'écran ? Un post-mortem « en direct »";
    expect(
      splitUnbreakableRuns(title, "fr")
        .map((run) => run.text)
        .join(""),
    ).toBe(title);
  });

  it("leaves a text without compounds or spaced marks in one run", () => {
    expect(splitUnbreakableRuns("HeavenCraft: When My Code Met Its First Real Players", "en")).toEqual([
      { text: "HeavenCraft: When My Code Met Its First Real Players", together: false },
    ]);
    // English sets no space before a colon: a spaced one is left to the line.
    expect(splitUnbreakableRuns("Reverse ETL : the note", "en")).toEqual([
      { text: "Reverse ETL : the note", together: false },
    ]);
    // A dash between spaces is not a compound.
    expect(splitUnbreakableRuns("Before - after", "en")).toEqual([
      { text: "Before - after", together: false },
    ]);
    expect(splitUnbreakableRuns("", "fr")).toEqual([]);
  });
});

describe("getPostTopic", () => {
  it("files an entry under the topic of its first tag that has one", () => {
    expect(getPostTopic(["redis", "ai"])?.slug).toBe("architecture");
    expect(getPostTopic(["ai", "redis"])?.slug).toBe("ai");
    // Tags outside every topic are passed over.
    expect(getPostTopic(["personal", "science", "running"])?.slug).toBe("running");
  });

  it("reads a French or variant spelling as its canonical tag", () => {
    expect(getPostTopic(["ia"])?.slug).toBe("ai");
    expect(getPostTopic(["course"])?.slug).toBe("running");
  });

  it("has no topic when no tag belongs to one", () => {
    expect(getPostTopic(["personal", "science"])).toBeNull();
    expect(getPostTopic([])).toBeNull();
  });
});
