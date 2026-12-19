import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { waitFor } from "@testing-library/react";
import { enhanceCodeBlocks } from "../../src/features/reading/enhanceCodeBlocks";

const postsDir = join(process.cwd(), "content", "posts");

// Diagrams are drawn by their own component, not highlighted as code.
const NOT_CODE = new Set(["mermaid"]);

function fencedLanguages(): string[] {
  const languages = new Set<string>();

  for (const slug of readdirSync(postsDir)) {
    for (const locale of ["en", "fr"]) {
      const source = readFileSync(join(postsDir, slug, `${locale}.mdx`), "utf8");
      for (const match of source.matchAll(/^\s*```([A-Za-z0-9_+-]+)/gm)) {
        const language = (match[1] ?? "").toLowerCase();
        if (!NOT_CODE.has(language)) {
          languages.add(language);
        }
      }
    }
  }

  return [...languages].sort();
}

function renderBlock(language: string, source: string): HTMLElement {
  const article = document.createElement("article");
  const pre = document.createElement("pre");
  const code = document.createElement("code");
  code.className = `language-${language}`;
  code.textContent = source;
  pre.append(code);
  article.append(pre);
  document.body.append(article);
  enhanceCodeBlocks(article);
  return code;
}

describe("code highlighting", () => {
  afterEach(() => {
    document.body.replaceChildren();
  });

  it.each(fencedLanguages())("knows the %s language used in an article", async (language) => {
    const code = renderBlock(language, "value = 1");

    await waitFor(() => {
      expect(code).toHaveAttribute("data-highlighted", "yes");
    });
  });

  it.each([
    ["python", "def export(rows):\n    return [row for row in rows if row is not None]", ".hljs-keyword"],
    ["tsx", "const view = <Panel title=\"Logs\">{rows.length}</Panel>;", ".hljs-tag"],
    ["http", "POST /api/exports HTTP/1.1\nHost: example.test\nContent-Type: application/json", ".hljs-attribute"],
    ["css", ".hero { filter: blur(4px); }", ".hljs-attribute"],
    ["hcl", "resource \"snowflake_role\" \"analyst\" {\n  name = \"ANALYST\" # read only\n}", ".hljs-keyword"],
    ["terraform", "variable \"env\" {\n  default = \"prod\"\n}", ".hljs-string"],
  ])("marks up a %s block", async (language, source, selector) => {
    const code = renderBlock(language, source);

    await waitFor(() => {
      expect(code.querySelector(selector)).not.toBeNull();
    });
    expect(code.textContent).toBe(source);
  });

  it("leaves a block in an unknown language readable and untouched", async () => {
    const known = renderBlock("python", "x = 1");
    const unknown = renderBlock("brainfuck", "+++.");

    await waitFor(() => {
      expect(known).toHaveAttribute("data-highlighted", "yes");
    });
    expect(unknown).not.toHaveAttribute("data-highlighted");
    expect(unknown.textContent).toBe("+++.");
  });
});
