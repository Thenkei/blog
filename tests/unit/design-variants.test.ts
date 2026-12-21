import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  readBuiltVariant,
  resolveVariant,
  ROTATION_START_MS,
  VARIANT_IDS,
  VARIANTS,
  variantForDate,
} from "../../variants/index.ts";
import { fillVariantPlaceholders } from "../../variants/vite-plugin.ts";

const DAY_MS = 24 * 60 * 60 * 1000;
const WEEK_MS = 7 * DAY_MS;
const at = (iso: string) => new Date(iso);

describe("variantForDate", () => {
  it("starts the rotation on Monday 21 December 2026, UTC", () => {
    expect(new Date(ROTATION_START_MS).getUTCDay()).toBe(1);
    expect(variantForDate(at("2026-12-21T00:00:00Z"))).toBe("instrument");
  });

  it("keeps one variant from Monday 00:00 to Sunday 23:59:59.999 UTC", () => {
    expect(variantForDate(at("2026-12-27T23:59:59.999Z"))).toBe("instrument");
    expect(variantForDate(at("2026-12-28T00:00:00Z"))).toBe("carnet");
  });

  it("switches at midnight UTC, not at midnight in Paris", () => {
    // 00:30 on Monday in Paris is still Sunday in UTC.
    expect(variantForDate(at("2026-12-27T23:30:00Z"))).toBe("instrument");
  });

  it("gives each variant one week in turn, in the order of VARIANT_IDS", () => {
    const weeks = Array.from({ length: 8 }, (_, week) =>
      variantForDate(new Date(ROTATION_START_MS + week * WEEK_MS + 3 * DAY_MS)),
    );
    expect(weeks).toEqual([...VARIANT_IDS, ...VARIANT_IDS]);
  });

  it("does not repeat a variant across a year with 53 ISO weeks", () => {
    // 2026 has 53 ISO weeks: week 53 then week 1 of 2027 must still differ.
    expect(variantForDate(at("2026-12-30T12:00:00Z"))).toBe("carnet");
    expect(variantForDate(at("2027-01-06T12:00:00Z"))).toBe("atlas");
  });

  it("is defined before the start of the rotation", () => {
    expect(variantForDate(new Date(ROTATION_START_MS - 1))).toBe("alpenglow");
    expect(variantForDate(new Date(ROTATION_START_MS - 4 * WEEK_MS))).toBe("instrument");
  });

  it("refuses an invalid date", () => {
    expect(() => variantForDate(new Date(Number.NaN))).toThrow(RangeError);
  });
});

describe("resolveVariant", () => {
  const monday = at("2026-12-21T10:00:00Z");

  it("uses the week's variant when BLOG_VARIANT is unset or blank", () => {
    expect(resolveVariant({}, monday)).toBe("instrument");
    expect(resolveVariant({ BLOG_VARIANT: "  " }, monday)).toBe("instrument");
  });

  it("lets BLOG_VARIANT pin a variant", () => {
    expect(resolveVariant({ BLOG_VARIANT: "atlas" }, monday)).toBe("atlas");
  });

  it("fails on an unknown name instead of shipping the week's variant", () => {
    expect(() => resolveVariant({ BLOG_VARIANT: "Atlas" }, monday)).toThrow(/not a design variant/);
  });
});

describe("variant registry", () => {
  it("has a tree, a favicon and an entry for every variant", () => {
    for (const id of VARIANT_IDS) {
      expect(VARIANTS[id].id).toBe(id);
      for (const file of ["favicon.svg", "src/main.tsx", "src/dev/sceneLab.tsx", "src/styles/tokens.css"]) {
        expect(() => readFileSync(join(process.cwd(), "variants", id, file)), `${id}/${file}`).not.toThrow();
      }
    }
  });

  it("matches the light page colour of each variant's stylesheet", () => {
    for (const id of VARIANT_IDS) {
      const tokens = readFileSync(join(process.cwd(), "variants", id, "src/styles/tokens.css"), "utf8");
      expect(tokens.toLowerCase(), id).toContain(VARIANTS[id].themeColors.light.toLowerCase());
    }
  });

  it("preloads font files that are installed", () => {
    for (const id of VARIANT_IDS) {
      for (const href of VARIANTS[id].fontPreloads) {
        expect(() => readFileSync(join(process.cwd(), href)), href).not.toThrow();
      }
    }
  });
});

describe("HTML placeholders", () => {
  const indexHtml = readFileSync(join(process.cwd(), "index.html"), "utf8");

  it("fills every placeholder of index.html for every variant", () => {
    for (const id of VARIANT_IDS) {
      const html = fillVariantPlaceholders(indexHtml, VARIANTS[id]);
      expect(html).not.toMatch(/\{\{|\}\}/);
      expect(html).toContain(`src="/variants/${id}/src/main.tsx"`);
      expect(readBuiltVariant(html)).toBe(id);
      for (const href of VARIANTS[id].fontPreloads) {
        expect(html).toContain(`href="${href}"`);
      }
    }
  });

  it("gives the pre-paint script and styles the variant's theme colours", () => {
    const html = fillVariantPlaceholders(indexHtml, VARIANTS.carnet);
    const colors = VARIANTS.carnet.themeColors;
    expect(html).toContain(`var themeColors = ${JSON.stringify(colors)};`);
    expect(html).toContain(`<meta name="theme-color" content="${colors.light}" />`);
    expect(html).toContain(`html[data-theme="mountain"] { background: ${colors.mountain}; }`);
  });

  it("fails on a placeholder it does not know", () => {
    expect(() => fillVariantPlaceholders("{{ variant.nope }}", VARIANTS.atlas)).toThrow(/variant\.nope/);
  });

  it("refuses a page without the variant tag", () => {
    expect(() => readBuiltVariant("<html></html>")).toThrow(/blog-variant/);
  });
});
