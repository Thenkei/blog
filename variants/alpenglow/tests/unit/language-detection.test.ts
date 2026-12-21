import { afterEach, describe, expect, it, vi } from "vitest";

function setBrowserLanguages(languages: string[]) {
  Object.defineProperty(window.navigator, "languages", {
    configurable: true,
    value: languages,
  });
  Object.defineProperty(window.navigator, "language", {
    configurable: true,
    value: languages[0],
  });
}

async function detectLanguage(languages: string[]): Promise<string | undefined> {
  localStorage.clear();
  // index.html is served with lang="en" to every reader.
  document.documentElement.lang = "en";
  setBrowserLanguages(languages);
  vi.resetModules();
  const { default: i18n } = await import("../../src/i18n/config");
  return i18n.resolvedLanguage;
}

describe("language detection", () => {
  afterEach(() => {
    localStorage.clear();
    vi.resetModules();
  });

  it.each([
    // Safari reports the regional code and nothing else.
    [["fr-FR"], "fr"],
    [["fr-CA", "en-US"], "fr"],
    [["fr", "fr-FR", "en"], "fr"],
    [["en-GB"], "en"],
    [["de-DE"], "en"],
  ])("resolves a browser reporting %j to %s", async (languages, expected) => {
    expect(await detectLanguage(languages)).toBe(expected);
  });

  it("stores the language code, not the regional one", async () => {
    await detectLanguage(["fr-FR"]);

    expect(localStorage.getItem("i18nextLng")).toBe("fr");
  });
});
