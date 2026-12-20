import { render, screen, within } from "@testing-library/react";
import { useRef } from "react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, describe, expect, it } from "vitest";
import "../../src/i18n/config";
import { TableOfContents } from "../../src/features/reading/TableOfContents";
import {
  findSectionHeadings,
  readHeadingText,
  setEntryText,
} from "../../src/features/reading/readingSections";

afterEach(() => {
  document.body.innerHTML = "";
});

describe("the sections of an article", () => {
  it("counts the headings of the text that have words, not those of the end matter", () => {
    document.body.innerHTML = `
      <div class="post-body">
        <div class="post-document">
          <h2 id="one">One</h2>
          <h2>   </h2>
          <h3>One and a half</h3>
          <h2>Two</h2>
        </div>
        <section><h2>Next recommended</h2></section>
      </div>`;

    expect(
      findSectionHeadings(document.body).map((heading) => heading.textContent),
    ).toEqual(["One", "Two"]);
    expect(
      findSectionHeadings(document.body, "h2, h3").map(
        (heading) => heading.textContent,
      ),
    ).toEqual(["One", "One and a half", "Two"]);
  });

  it("counts no section while the text is not there", () => {
    document.body.innerHTML = `<div class="post-body"><h2>Next recommended</h2></div>`;

    expect(findSectionHeadings(document.body)).toEqual([]);
  });

  it("reads a heading's words without its copy button, keeping its no-break spaces", () => {
    document.body.innerHTML = `<h2>Le col\u00a0:
        la   montée<button class="copy-link-button">Copier le lien</button></h2>`;
    const heading = document.querySelector("h2");

    expect(heading).not.toBeNull();
    expect(readHeadingText(heading as HTMLElement)).toBe(
      "Le col\u00a0: la montée",
    );
  });

  it("keeps French punctuation with its word in a contents entry", () => {
    expect(setEntryText("Le tueur silencieux : connexions TCP", "fr")).toBe(
      "Le tueur silencieux\u00a0: connexions TCP",
    );
    expect(setEntryText("Pourquoi ? Parce que ; enfin !", "fr")).toBe(
      "Pourquoi\u00a0? Parce que\u00a0; enfin\u00a0!",
    );
    expect(setEntryText("« Le col »", "fr")).toBe("«\u00a0Le col\u00a0»");
    // Only spaces change: the words and the apostrophe stay as written.
    expect(setEntryText("L'option : le polling", "fr")).toBe(
      "L'option\u00a0: le polling",
    );
  });

  it("leaves an English entry as written", () => {
    expect(setEntryText("Approach C : bounded? Yes!", "en")).toBe(
      "Approach C : bounded? Yes!",
    );
  });
});

function ContentsHarness() {
  const articleRef = useRef<HTMLElement | null>(null);

  return (
    <article ref={articleRef}>
      <div className="post-document">
        <h2>Le dilemme ultime du SaaS</h2>
        <h2>L'option que tout le monde déteste : le polling</h2>
        <h3>1. Le tueur silencieux : connexions TCP</h3>
      </div>
      <TableOfContents articleRef={articleRef} contentKey="post" />
    </article>
  );
}

describe("the contents of a French article", () => {
  it("sets its entries with no-break spaces, and links them to the headings as written", () => {
    render(
      <MemoryRouter initialEntries={["/fr/posts/test"]}>
        <Routes>
          <Route path="/:locale/*" element={<ContentsHarness />} />
        </Routes>
      </MemoryRouter>,
    );

    const contents = screen.getByRole("navigation", { name: "Sommaire" });
    const links = within(contents).getAllByRole("link");
    expect(links.map((link) => link.textContent)).toEqual([
      "Le dilemme ultime du SaaS",
      "L'option que tout le monde déteste\u00a0: le polling",
      "1. Le tueur silencieux\u00a0: connexions TCP",
    ]);

    // The headings keep their words as written; each entry links to its own.
    const headings = Array.from(
      document.querySelectorAll<HTMLElement>(".post-document :is(h2, h3)"),
    );
    expect(headings.map((heading) => heading.textContent)).toEqual([
      "Le dilemme ultime du SaaS",
      "L'option que tout le monde déteste : le polling",
      "1. Le tueur silencieux : connexions TCP",
    ]);
    headings.forEach((heading, index) => {
      expect(heading.id).not.toBe("");
      expect(links[index]).toHaveAttribute("href", `#${heading.id}`);
    });
  });
});
