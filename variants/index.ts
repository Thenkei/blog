// The four designs of the blog and the week each one is live.
//
// Every variant is a whole app under variants/<id>/src, sharing the posts
// (content/), the images (src/assets/) and the content model and page head
// (src/core/). A build ships exactly one of them: the one this schedule gives
// for the day of the build, unless BLOG_VARIANT names another. The daily
// scheduled deploy (.github/workflows/deploy.yml) is what switches the site
// over on Monday.
//
// Plain TypeScript with no imports: vite.config.ts, the Node build scripts
// (through type stripping) and the tests all load this file as is.

export const VARIANT_IDS = ["instrument", "carnet", "atlas", "alpenglow"] as const;

export type VariantId = (typeof VARIANT_IDS)[number];

/** The page colours behind each theme, as --bg-color in the variant's tokens.css. */
export interface ThemeColors {
  light: string;
  dark: string;
  mountain: string;
  rocket: string;
}

export interface VariantDefinition {
  id: VariantId;
  title: string;
  /** Pull request the design was drawn in. */
  pullRequest: number;
  /** Painted before the stylesheet loads, so a theme never flashes another colour. */
  themeColors: ThemeColors;
  /**
   * The font files every page sets its first screen in (the variant's
   * fonts.css). Preloaded from index.html; Vite rewrites each path to the same
   * hashed file the @font-face rules point at.
   */
  fontPreloads: readonly string[];
}

export const VARIANTS: Readonly<Record<VariantId, VariantDefinition>> = {
  instrument: {
    id: "instrument",
    title: "Instrument",
    pullRequest: 68,
    themeColors: { light: "#F6F5F1", dark: "#101112", mountain: "#0F1A17", rocket: "#070A12" },
    fontPreloads: [
      "/node_modules/@fontsource-variable/inter/files/inter-latin-opsz-normal.woff2",
      "/node_modules/@fontsource-variable/geist-mono/files/geist-mono-latin-wght-normal.woff2",
    ],
  },
  carnet: {
    id: "carnet",
    title: "Carnet",
    pullRequest: 69,
    themeColors: { light: "#faf8f2", dark: "#191b1f", mountain: "#f0e8d5", rocket: "#14183d" },
    fontPreloads: [
      "/node_modules/@fontsource-variable/literata/files/literata-latin-opsz-normal.woff2",
    ],
  },
  atlas: {
    id: "atlas",
    title: "Atlas",
    pullRequest: 70,
    themeColors: { light: "#f5f0e6", dark: "#171614", mountain: "#0e1e1b", rocket: "#080c15" },
    fontPreloads: [
      "/node_modules/@fontsource-variable/source-serif-4/files/source-serif-4-latin-opsz-normal.woff2",
    ],
  },
  alpenglow: {
    id: "alpenglow",
    title: "Alpenglow",
    pullRequest: 71,
    themeColors: { light: "#f4f4f1", dark: "#0e1826", mountain: "#0d2126", rocket: "#0a0b1d" },
    fontPreloads: [
      "/node_modules/@fontsource-variable/fraunces/files/fraunces-latin-opsz-normal.woff2",
      "/node_modules/@fontsource-variable/hanken-grotesk/files/hanken-grotesk-latin-wght-normal.woff2",
    ],
  },
};

/**
 * Monday 21 December 2026, 00:00 UTC: the first week of the rotation, which
 * runs in the order of VARIANT_IDS. Counting whole weeks from a fixed Monday,
 * rather than taking the ISO week number modulo four, keeps the order
 * unbroken across years with 53 weeks.
 */
export const ROTATION_START_MS = Date.UTC(2026, 11, 21);

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

/** The variant live during the UTC week (Monday to Sunday) that holds `date`. */
export function variantForDate(date: Date): VariantId {
  const time = date.getTime();
  if (Number.isNaN(time)) {
    throw new RangeError("variantForDate needs a valid date");
  }
  const weeks = Math.floor((time - ROTATION_START_MS) / WEEK_MS);
  const count = VARIANT_IDS.length;
  // Double modulo: weeks before the start are negative.
  return VARIANT_IDS[((weeks % count) + count) % count] as VariantId;
}

export function isVariantId(value: string): value is VariantId {
  return (VARIANT_IDS as readonly string[]).includes(value);
}

/**
 * The variant a build ships: BLOG_VARIANT when it is set, to preview or pin
 * one, otherwise the week's. An unknown name fails the build instead of
 * quietly shipping the week's design.
 */
export function resolveVariant(
  env: Readonly<Record<string, string | undefined>>,
  now: Date = new Date(),
): VariantId {
  const requested = env.BLOG_VARIANT?.trim();
  if (!requested) {
    return variantForDate(now);
  }
  if (!isVariantId(requested)) {
    throw new Error(
      `BLOG_VARIANT="${requested}" is not a design variant. Use one of: ${VARIANT_IDS.join(", ")}.`,
    );
  }
  return requested;
}

/** Name of the meta tag that records, in every built page, which variant it is. */
export const VARIANT_META_NAME = "blog-variant";

/** Reads the variant a built index.html was made with (see VARIANT_META_NAME). */
export function readBuiltVariant(html: string): VariantId {
  const match = new RegExp(`<meta name="${VARIANT_META_NAME}" content="([^"]*)"`).exec(html);
  const id = match?.[1];
  if (!id || !isVariantId(id)) {
    throw new Error(`The built page has no valid <meta name="${VARIANT_META_NAME}"> tag`);
  }
  return id;
}
