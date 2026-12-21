import { afterEach, describe, expect, it, vi } from "vitest";

const originalTimeZone = process.env.TZ;

afterEach(() => {
  process.env.TZ = originalTimeZone;
  vi.resetModules();
});

describe("formatPostDate", () => {
  it.each(["America/Los_Angeles", "Europe/Paris", "Pacific/Auckland"])(
    "shows the publication day itself to a reader in %s",
    async (timeZone) => {
      process.env.TZ = timeZone;
      vi.resetModules();
      const { formatPostDate } = await import("../../src/shared/formatPostDate");

      // The day first in both languages, as the notebook writes it.
      expect(formatPostDate("2026-12-18", "en")).toBe("18 December 2026");
      expect(formatPostDate("2026-12-18", "fr")).toBe("18 décembre 2026");
      expect(formatPostDate("2026-01-01", "en")).toBe("1 January 2026");
    },
  );

  it("runs the first case west of UTC, where local formatting is a day early", () => {
    process.env.TZ = "America/Los_Angeles";

    expect(new Date("2026-12-18T00:00:00.000Z").getDate()).toBe(17);
  });
});
