import { describe, expect, it } from "vitest";
import { getPostSummaries } from "../../src/features/posts/content";
import {
  typesetDisplayText,
  typesetText,
} from "../../src/features/posts/typesetText";
import en from "../../src/i18n/locales/en.json";
import fr from "../../src/i18n/locales/fr.json";

describe("typesetText", () => {
  it("turns the typewriter apostrophe into the typographic one", () => {
    expect(typesetText("Morgan's Blog", "en")).toBe("Morgan\u2019s Blog");
    expect(typesetText("the doorman who can't tell NULLs apart", "en")).toBe(
      "the doorman who can\u2019t tell NULLs apart",
    );
    expect(typesetText("Lire l'article", "fr")).toBe("Lire l\u2019article");
    expect(typesetText("aujourd'hui, jusqu'à l'IA", "fr")).toBe(
      "aujourd\u2019hui, jusqu\u2019à l\u2019IA",
    );
  });

  it("sets a quoted phrase between single quotation marks", () => {
    expect(typesetText("from 'if/else' templates to flows", "en")).toBe(
      "from \u2018if/else\u2019 templates to flows",
    );
    expect(typesetText("what 'same output' means", "en")).toBe(
      "what \u2018same output\u2019 means",
    );
    expect(typesetText("'Quoted' at the start", "en")).toBe(
      "\u2018Quoted\u2019 at the start",
    );
  });

  it("sets typewriter double quotes as quotation marks, in each language's way", () => {
    expect(typesetText('Ingestion, the "solved" problem', "en")).toBe(
      "Ingestion, the \u201csolved\u201d problem",
    );
    expect(
      typesetText('agree on what "fixing a row" means.', "en"),
    ).toBe("agree on what \u201cfixing a row\u201d means.");
    expect(typesetText('"Quoted" first, then ("bracketed").', "en")).toBe(
      "\u201cQuoted\u201d first, then (\u201cbracketed\u201d).",
    );
    expect(typesetText('He said "it\'s fine."', "en")).toBe(
      "He said \u201cit\u2019s fine.\u201d",
    );
    // French takes guillemets, held to their words.
    expect(typesetText('ce problème "déjà résolu"', "fr")).toBe(
      "ce problème «\u00a0déjà résolu\u00a0»",
    );
  });

  it("keeps an elided year and a possessive plural as apostrophes", () => {
    expect(typesetText("the '90s", "en")).toBe("the \u201990s");
    expect(typesetText("the engineers' tools", "en")).toBe(
      "the engineers\u2019 tools",
    );
  });

  it("binds French high punctuation and guillemets to their words", () => {
    expect(typesetText("Est-ce qu'on referait ce choix ?", "fr")).toBe(
      "Est-ce qu\u2019on referait ce choix\u00a0?",
    );
    expect(typesetText("Refondre le cloud : les compromis", "fr")).toBe(
      "Refondre le cloud\u00a0: les compromis",
    );
    expect(typesetText("ce problème « déjà résolu »", "fr")).toBe(
      "ce problème «\u00a0déjà résolu\u00a0»",
    );
    expect(typesetText("Fini ! Vraiment ; oui", "fr")).toBe(
      "Fini\u00a0! Vraiment\u00a0; oui",
    );
  });

  it("leaves English spacing and text without these signs alone", () => {
    expect(typesetText("dbt CI: validate only what changed?", "en")).toBe(
      "dbt CI: validate only what changed?",
    );
    expect(typesetText("state:modified", "fr")).toBe("state:modified");
    expect(typesetText("Déjà composé\u00a0: l\u2019essai", "fr")).toBe(
      "Déjà composé\u00a0: l\u2019essai",
    );
  });

  it("leaves no typewriter apostrophe or double quote in any published title or subtitle", () => {
    for (const locale of ["en", "fr"] as const) {
      for (const post of getPostSummaries(locale, "public")) {
        const set = typesetText(
          `${post.title} ${post.subtitle} ${post.summary}`,
          locale,
        );

        expect(set).not.toContain("'");
        expect(set).not.toContain('"');
        if (locale === "fr") {
          expect(set).not.toMatch(/ [:;!?\u00bb]/);
        }
      }
    }
  });
});

describe("typesetDisplayText", () => {
  it("keeps a compound word in one piece", () => {
    expect(
      typesetDisplayText("field-tested lessons from backend systems", "en"),
    ).toBe("field-\u2060tested lessons from backend\u00a0systems");
  });

  it("leaves a hyphen that joins no two letters alone", () => {
    expect(
      typesetDisplayText("from 1 - 2 to 3-4, then - a dash in the open", "en"),
    ).toBe("from 1 - 2 to 3-4, then - a dash\u00a0in\u00a0the\u00a0open");
  });

  it("ties the closing words until they make a line of their own", () => {
    // One long word is not enough: the word before it comes along.
    expect(typesetDisplayText("systems and development.", "en")).toBe(
      "systems and\u00a0development.",
    );
    // Short words: as many as it takes, and no more.
    expect(typesetDisplayText("du développement assisté par l'IA.", "fr")).toBe(
      "du développement assisté\u00a0par\u00a0l\u2019IA.",
    );
    // A closing word that is long enough stays free.
    expect(typesetDisplayText("a note on internationalisation", "en")).toBe(
      "a note on internationalisation",
    );
  });

  it("returns a short text as one unbreakable line, and nothing as nothing", () => {
    expect(typesetDisplayText("Plate I", "en")).toBe("Plate\u00a0I");
    expect(typesetDisplayText("", "en")).toBe("");
  });

  it("sets the introduction of the masthead in both languages", () => {
    expect(typesetDisplayText(en.header.standfirst, "en")).toBe(
      "Engineering deep dives, architecture notes, and field-\u2060tested lessons from backend systems and AI-\u2060assisted\u00a0development.",
    );
    expect(typesetDisplayText(fr.header.standfirst, "fr")).toBe(
      "Analyses techniques, notes d\u2019architecture et retours d\u2019expérience issus des systèmes backend et du développement assisté\u00a0par\u00a0l\u2019IA.",
    );
  });
});
