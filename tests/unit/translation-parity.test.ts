import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const postsDir = join(process.cwd(), "content", "posts");
const slugs = readdirSync(postsDir);

function read(slug: string, locale: "en" | "fr") {
  const source = readFileSync(join(postsDir, slug, `${locale}.mdx`), "utf8");
  const [, frontmatter = "", ...rest] = source.split(/^---$/m);
  const body = rest.join("---");
  const codeBlocks = [...body.matchAll(/^```([A-Za-z0-9_+-]*)\n([\s\S]*?)^```$/gm)];
  const withoutCode = body.replace(/^```[\s\S]*?^```$/gm, " ");
  const prose = withoutCode.replace(/<[^>]+>/g, " ");

  return {
    readTimeMinutes: Number(/^readTimeMinutes:\s*(\d+)/m.exec(frontmatter)?.[1]),
    codeLanguages: codeBlocks.map((block) => block[1]),
    codeLines: codeBlocks.reduce(
      (total, block) => total + (block[2] ?? "").split("\n").length,
      0,
    ),
    sections: [...prose.matchAll(/^(#{2,3}) /gm)].map((heading) => heading[1]),
    components: [...withoutCode.matchAll(/<([A-Z][A-Za-z]+)[\s/>]/g)].map((tag) => tag[1]).sort(),
    words: prose.match(/[\p{L}\p{N}'’-]+/gu)?.length ?? 0,
  };
}

describe.each(slugs)("%s in English and French", (slug) => {
  const en = read(slug, "en");
  const fr = read(slug, "fr");

  it("has the same sections, code and embedded components", () => {
    expect(fr.sections).toEqual(en.sections);
    expect(fr.codeLanguages).toEqual(en.codeLanguages);
    expect(fr.components).toEqual(en.components);
    // A translated comment may wrap differently; a shortened example may not.
    expect(Math.abs(fr.codeLines - en.codeLines)).toBeLessThanOrEqual(2);
  });

  it("is a full translation, not a summary", () => {
    // French runs 5 to 20% longer than English on this blog, never shorter.
    expect(fr.words / en.words).toBeGreaterThan(0.9);
    expect(fr.words / en.words).toBeLessThan(1.35);
  });

  it.each([
    ["en", en],
    ["fr", fr],
  ] as const)("declares a %s read time a reader can meet", (_, post) => {
    // 300 words a minute is already skimming.
    expect(post.words / post.readTimeMinutes).toBeLessThanOrEqual(300);
  });
});
