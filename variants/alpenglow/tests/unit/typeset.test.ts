import { describe, expect, it } from "vitest";
import { typeset } from "../../src/shared/typeset";

describe("typeset", () => {
  it("sets the apostrophe between two letters typographic", () => {
    expect(typeset("Refondre l'expérience cloud : les compromis d'une architecture")).toBe(
      "Refondre l’expérience cloud : les compromis d’une architecture",
    );
    expect(typeset("Morgan's Blog")).toBe("Morgan’s Blog");
  });

  it("leaves quotes around code and every other character as written", () => {
    expect(typeset("Ember.js 'if/else' templates")).toBe("Ember.js 'if/else' templates");
    expect(typeset("status = 'active'")).toBe("status = 'active'");
    expect(typeset('"save a row"')).toBe('"save a row"');
  });
});
